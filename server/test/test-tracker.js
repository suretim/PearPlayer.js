'use strict'

// Node assertion script for pear-tracker WS ticket gate (T-A5).
// Spawns server/pear-tracker.js on a private port and drives ws states:
//   [calibration] text-frame valid ticket + matching info_hash -> announce response
//   1. no ticket -> terminate
//   2. bad ticket -> terminate
//   3. valid ticket A + text announce info_hash B -> terminate (20-byte binary info_hash in JSON)
//   4. valid ticket A + binary WS frame announce info_hash B -> terminate
//   5. scrape without info_hash -> terminate (library would list all torrents)
//   6. scrape info_hash B with ticket A -> terminate
//   [regression] text-frame announce own infohash -> announce response
// Plus secret gate check: empty PEAR_SHARED_SECRET -> exit code 1.

const assert = require('assert')
const path = require('path')
const { spawn, spawnSync } = require('child_process')
const WebSocket = require('ws')
const { signTicket } = require('../ticket')

const SECRET = 'pear-test-secret'
const PORT = Number(process.env.PEAR_TEST_PORT) || 18195
const TRACKER_JS = path.join(__dirname, '..', 'pear-tracker.js')

const INFOHASH_A = '0123456789abcdef0123456789abcdef01234567'
const INFOHASH_B = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'

function toBinary (hex) {
  return Buffer.from(hex, 'hex').toString('binary')
}

function announcePayload (infohashHex) {
  return JSON.stringify({
    action: 'announce',
    info_hash: toBinary(infohashHex),
    peer_id: 'A'.repeat(20),
    numwant: 0,
    left: 0,
    downloaded: 0,
    uploaded: 0,
    event: 'started'
  })
}

function makeTicket (tenant, infohash, opts = {}) {
  const secret = opts.secret || SECRET
  const exp = opts.exp != null ? opts.exp : Math.floor(Date.now() / 1000) + 3600
  return signTicket(secret, tenant, infohash, exp)
}

// Runs one ws scenario. Resolves { messages, closed } within timeout.
function runScenario ({ url, sendOnOpen }) {
  return new Promise(resolve => {
    const messages = []
    let closed = false
    let settled = false
    const ws = new WebSocket(url)

    const finish = () => {
      if (settled) return
      settled = true
      try { ws.terminate() } catch (err) {}
      resolve({ messages, closed })
    }

    const timer = setTimeout(finish, 2500)
    ws.on('message', data => {
      messages.push(data.toString())
    })
    ws.on('open', () => {
      if (sendOnOpen) ws.send(sendOnOpen)
    })
    ws.on('close', () => {
      closed = true
      clearTimeout(timer)
      // give buffered message events a tick to flush
      setImmediate(finish)
    })
    ws.on('error', () => {
      // ECONNRESET from server-side terminate is expected for negative cases
    })
  })
}

function waitForPositive ({ url, sendOnOpen }) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    let done = false
    const timer = setTimeout(() => {
      if (done) return
      done = true
      try { ws.terminate() } catch (err) {}
      reject(new Error('timeout waiting for announce response'))
    }, 2500)
    ws.on('open', () => { ws.send(sendOnOpen) })
    ws.on('message', data => {
      if (done) return
      done = true
      clearTimeout(timer)
      ws.close()
      resolve(data.toString())
    })
    ws.on('close', () => {
      if (done) return
      done = true
      clearTimeout(timer)
      reject(new Error('closed before receiving announce response'))
    })
    ws.on('error', err => {
      if (done) return
      done = true
      clearTimeout(timer)
      reject(err)
    })
  })
}

function startTracker () {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [TRACKER_JS], {
      env: Object.assign({}, process.env, {
        PEAR_SHARED_SECRET: SECRET,
        PEAR_TRACKER_PORT: String(PORT)
      }),
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let out = ''
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error(`tracker did not start; stdout=${out}`))
    }, 5000)
    child.stdout.on('data', chunk => {
      out += chunk.toString()
      if (out.includes('listening on')) {
        clearTimeout(timer)
        resolve(child)
      }
    })
    child.stderr.on('data', chunk => { out += chunk.toString() })
    child.on('exit', code => {
      clearTimeout(timer)
      reject(new Error(`tracker exited early code=${code}; output=${out}`))
    })
  })
}

let failed = 0
function report (name, ok, detail) {
  if (ok) console.log(`PASS ${name}`)
  else { failed++; console.log(`FAIL ${name}: ${detail}`) }
}

async function main () {
  // Secret fail-closed gate (A2-19)
  const gate = spawnSync(process.execPath, [TRACKER_JS], {
    env: Object.assign({}, process.env, { PEAR_SHARED_SECRET: '' }),
    encoding: 'utf8'
  })
  report('secret gate: empty PEAR_SHARED_SECRET exits 1',
    gate.status === 1 && /PEAR_SHARED_SECRET/.test(gate.stderr),
    `status=${gate.status} stderr=${gate.stderr}`)

  const child = await startTracker()
  try {
    const base = `ws://127.0.0.1:${PORT}/pear-tracker`
    const ticketA = makeTicket('tim', INFOHASH_A)
    const ticketB = makeTicket('tim', INFOHASH_B)

    // Calibration first: a known-valid connection must survive and get an
    // announce response, otherwise all negative green results are meaningless.
    try {
      const raw = await waitForPositive({
        url: `${base}?ticket=${encodeURIComponent(ticketA)}`,
        sendOnOpen: announcePayload(INFOHASH_A)
      })
      const msg = JSON.parse(raw)
      const ok = msg.action === 'announce' &&
        Buffer.from(msg.info_hash, 'binary').toString('hex') === INFOHASH_A
      report('calibration: valid ticket + matching info_hash gets announce response', ok, raw)
    } catch (err) {
      report('calibration: valid ticket + matching info_hash gets announce response', false, err.message)
    }

    // State 1: no ticket -> terminate
    {
      const res = await runScenario({ url: base })
      report('state 1: no ticket -> terminate (no announce response)',
        res.closed && res.messages.length === 0,
        `closed=${res.closed} messages=${JSON.stringify(res.messages)}`)
    }

    // State 2: wrong ticket (signed with wrong secret) -> terminate
    {
      const badTicket = makeTicket('tim', INFOHASH_A, { secret: 'wrong-secret' })
      const res = await runScenario({ url: `${base}?ticket=${encodeURIComponent(badTicket)}` })
      report('state 2: wrong ticket -> terminate (no announce response)',
        res.closed && res.messages.length === 0,
        `closed=${res.closed} messages=${JSON.stringify(res.messages)}`)
    }

    // State 3: valid ticket A + announce ticket B's infohash -> terminate
    {
      const res = await runScenario({
        url: `${base}?ticket=${encodeURIComponent(ticketA)}`,
        sendOnOpen: announcePayload(INFOHASH_B)
      })
      report('state 3: valid ticket A + announce infohash B -> terminate (no announce response)',
        res.closed && res.messages.length === 0,
        `closed=${res.closed} messages=${JSON.stringify(res.messages)}`)
    }

    // State 4: binary WS frame carrying announce B -> terminate (ws delivers Buffer)
    {
      const res = await runScenario({
        url: `${base}?ticket=${encodeURIComponent(ticketA)}`,
        sendOnOpen: Buffer.from(announcePayload(INFOHASH_B), 'utf8')
      })
      report('state 4: binary frame announce infohash B (ticket A) -> terminate (no announce response)',
        res.closed && res.messages.length === 0,
        `closed=${res.closed} messages=${JSON.stringify(res.messages)}`)
    }

    // State 5: scrape without info_hash (library would list all torrents) -> terminate
    {
      const res = await runScenario({
        url: `${base}?ticket=${encodeURIComponent(ticketA)}`,
        sendOnOpen: JSON.stringify({ action: 'scrape' })
      })
      report('state 5: scrape without info_hash -> terminate (no scrape response)',
        res.closed && res.messages.length === 0,
        `closed=${res.closed} messages=${JSON.stringify(res.messages)}`)
    }

    // State 6: scrape targeting infohash B (ticket A) -> terminate
    {
      const res = await runScenario({
        url: `${base}?ticket=${encodeURIComponent(ticketA)}`,
        sendOnOpen: JSON.stringify({ action: 'scrape', info_hash: [toBinary(INFOHASH_B)] })
      })
      report('state 6: scrape infohash B (ticket A) -> terminate (no scrape response)',
        res.closed && res.messages.length === 0,
        `closed=${res.closed} messages=${JSON.stringify(res.messages)}`)
    }

    // Positive regression after the fix: text-frame announce for own infohash
    // must still get an announce response.
    try {
      const raw = await waitForPositive({
        url: `${base}?ticket=${encodeURIComponent(ticketA)}`,
        sendOnOpen: announcePayload(INFOHASH_A)
      })
      const msg = JSON.parse(raw)
      const ok = msg.action === 'announce' &&
        Buffer.from(msg.info_hash, 'binary').toString('hex') === INFOHASH_A
      report('regression: text-frame announce own infohash gets announce response', ok, raw)
    } catch (err) {
      report('regression: text-frame announce own infohash gets announce response', false, err.message)
    }
  } finally {
    child.kill()
  }
}

main().then(() => {
  if (failed > 0) {
    console.log(`\nRESULT: FAIL (${failed} failures)`)
    process.exit(1)
  }
  console.log('\nRESULT: PASS (9 checks)')
}).catch(err => {
  console.error('FAIL harness error:', err && err.stack || err)
  process.exit(1)
})
