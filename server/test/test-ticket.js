'use strict'

// Node assertion script for C2 ticket + TURN credential (repo A has no test
// framework; this script is the verification lane for T-A5).
// Fixed vector must stay byte-identical with repo B tests/test_timelapse_ticket.py.

const assert = require('assert')
const { signTicket, verifyTicket, turnCredentials } = require('../ticket')

const SECRET = 'pear-test-secret'
const TENANT = 'tim'
const INFOHASH = '0123456789abcdef0123456789abcdef01234567'
const EXP = 1900000000

const EXPECTED_TICKET = 'v1.dGlt.MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWYwMTIzNDU2Nw.MTkwMDAwMDAwMA.0Z1tq-HFmOotWoZzgLFVWugdQlBPZfLSN_FyaXsojUc'
const EXPECTED_TURN_USERNAME = '1900000000:tim'
const EXPECTED_TURN_CREDENTIAL = 'WKmfX8wqajEpk32QmBn2V/imVTU='

let failed = 0
function check (name, fn) {
  try {
    fn()
    console.log(`PASS ${name}`)
  } catch (err) {
    failed++
    console.log(`FAIL ${name}: ${err.message}`)
  }
}

check('C2 fixed vector ticket literal matches', () => {
  const ticket = signTicket(SECRET, TENANT, INFOHASH, EXP)
  assert.strictEqual(ticket, EXPECTED_TICKET)
})

check('b64url has no padding "="', () => {
  assert.ok(!EXPECTED_TICKET.includes('='))
})

check('verifyTicket accepts valid ticket and returns claims', () => {
  const claims = verifyTicket(SECRET, EXPECTED_TICKET, EXP)
  assert.deepStrictEqual(claims, { tenant: TENANT, infohash: INFOHASH, exp: EXP })
})

check('verifyTicket rejects expired ticket (exp_ts < now)', () => {
  assert.strictEqual(verifyTicket(SECRET, EXPECTED_TICKET, EXP + 1), null)
})

check('verifyTicket rejects wrong secret', () => {
  assert.strictEqual(verifyTicket('other-secret', EXPECTED_TICKET, EXP), null)
})

check('verifyTicket rejects tampered payload', () => {
  const parts = EXPECTED_TICKET.split('.')
  parts[2] = Buffer.from('ffffffffffffffffffffffffffffffffffffffff', 'utf8').toString('base64url')
  assert.strictEqual(verifyTicket(SECRET, parts.join('.'), EXP), null)
})

check('signTicket with different secret differs from fixed vector', () => {
  assert.notStrictEqual(signTicket('other-secret', TENANT, INFOHASH, EXP), EXPECTED_TICKET)
})

check('TURN fixed vector literal matches', () => {
  const turn = turnCredentials(SECRET, TENANT, EXP)
  assert.strictEqual(turn.username, EXPECTED_TURN_USERNAME)
  assert.strictEqual(turn.credential, EXPECTED_TURN_CREDENTIAL)
})

check('TURN wrong secret does not match fixed vector', () => {
  const turn = turnCredentials('other-secret', TENANT, EXP)
  assert.notStrictEqual(turn.credential, EXPECTED_TURN_CREDENTIAL)
})

if (failed > 0) {
  console.log(`\nRESULT: FAIL (${failed} failures)`)
  process.exit(1)
}
console.log('\nRESULT: PASS (9 checks)')
