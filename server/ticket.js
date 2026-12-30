'use strict'

// Single source of truth for C2 ticket + TURN credential signing/verification.
// tracker (verify), sign-ticket CLI (sign), and future tests all import here so
// sign/verify can never drift apart.

const crypto = require('crypto')

function assertSecret (secret) {
  if (typeof secret !== 'string' || secret.length === 0) {
    throw new Error('PEAR_SHARED_SECRET is empty')
  }
}

function hmacSha256 (secret, input) {
  return crypto.createHmac('sha256', Buffer.from(secret, 'utf8')).update(input, 'utf8').digest()
}

function encodePart (value) {
  // 'base64url' in Node emits RFC4648 §5 URL-safe without padding ('=')
  const buf = Buffer.isBuffer(value) ? value : Buffer.from(String(value), 'utf8')
  return buf.toString('base64url')
}

function decodePart (str) {
  // Reject non-canonical encodings (padding / standard base64 chars) so a
  // ticket produced by a non-conforming signer can never verify by accident.
  if (typeof str !== 'string' || !/^[A-Za-z0-9_-]+$/.test(str)) return null
  const buf = Buffer.from(str, 'base64url')
  if (buf.toString('base64url') !== str) return null
  return buf
}

function signTicket (secret, tenant, infohash, exp) {
  assertSecret(secret)
  const expStr = String(exp)
  if (!/^\d+$/.test(expStr)) throw new Error('exp must be integer unix seconds')
  const mac = hmacSha256(secret, `${tenant}|${infohash}|${expStr}`)
  return ['v1', encodePart(tenant), encodePart(infohash), encodePart(expStr), encodePart(mac)].join('.')
}

// Returns {tenant, infohash, exp} on success, null on any failure.
// nowSec defaults to wall clock; callers may pass a fixed clock for tests.
function verifyTicket (secret, ticket, nowSec) {
  assertSecret(secret)
  if (typeof ticket !== 'string') return null
  const parts = ticket.split('.')
  if (parts.length !== 5 || parts[0] !== 'v1') return null
  const tenantBuf = decodePart(parts[1])
  const infohashBuf = decodePart(parts[2])
  const expBuf = decodePart(parts[3])
  const macBuf = decodePart(parts[4])
  if (!tenantBuf || !infohashBuf || !expBuf || !macBuf) return null

  const tenant = tenantBuf.toString('utf8')
  const infohash = infohashBuf.toString('utf8')
  const expStr = expBuf.toString('utf8')
  if (!/^\d+$/.test(expStr)) return null

  const expected = hmacSha256(secret, `${tenant}|${infohash}|${expStr}`)
  if (macBuf.length !== expected.length || !crypto.timingSafeEqual(macBuf, expected)) return null

  const now = nowSec == null ? Math.floor(Date.now() / 1000) : nowSec
  const exp = Number(expStr)
  if (exp < now) return null // exp_ts < now == expired
  return { tenant, infohash, exp }
}

// coturn use-auth-secret REST form: username "<exp>:<tenant>",
// credential base64(hmac_sha1(secret, username)) with standard padded base64.
function turnCredentials (secret, tenant, exp) {
  assertSecret(secret)
  const username = `${exp}:${tenant}`
  const credential = crypto.createHmac('sha1', Buffer.from(secret, 'utf8'))
    .update(username, 'utf8')
    .digest('base64')
  return { username, credential }
}

module.exports = { signTicket, verifyTicket, turnCredentials, assertSecret }
