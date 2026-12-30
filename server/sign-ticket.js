'use strict'

// CLI: node server/sign-ticket.js <tenant> <infohash> [exp]
// Secret comes from env PEAR_SHARED_SECRET only (never argv).
// Output: three key=value lines (ticket, turn_username, turn_credential).

const { signTicket, turnCredentials } = require('./ticket')

const secret = process.env.PEAR_SHARED_SECRET
if (!secret) {
  console.error('[sign-ticket] PEAR_SHARED_SECRET is empty — refusing to sign (fail-closed)')
  process.exit(1)
}

const [tenant, infohash, expArg] = process.argv.slice(2)
if (!tenant || !infohash) {
  console.error('usage: node server/sign-ticket.js <tenant> <infohash> [exp]')
  process.exit(1)
}
let exp
if (expArg != null && expArg !== '') {
  if (!/^\d+$/.test(expArg)) {
    console.error('[sign-ticket] exp must be integer unix seconds')
    process.exit(1)
  }
  exp = Number(expArg)
} else {
  exp = Math.floor(Date.now() / 1000) + 3600 // default: now + 3600s (R3-A06)
}

const ticket = signTicket(secret, tenant, infohash, exp)
const turn = turnCredentials(secret, tenant, exp)

console.log(`ticket=${ticket}`)
console.log(`turn_username=${turn.username}`)
console.log(`turn_credential=${turn.credential}`)
