'use strict'

// Private WebTorrent tracker for PearPlayer.
// - Secret gate: PEAR_SHARED_SECRET must be non-empty (fail-closed, A2-19).
// - WS connection layer: query ?ticket= verified against C2 ticket; bad -> terminate.
// - Announce binding: every announce message's info_hash must equal the ticket's
//   infohash, otherwise terminate (connection-level ticket alone is not binding, A2-03).

const { Server } = require('bittorrent-tracker')
const { verifyTicket } = require('./ticket')

const secret = process.env.PEAR_SHARED_SECRET
if (!secret) {
  console.error('[pear-tracker] PEAR_SHARED_SECRET is empty — refusing to start (fail-closed)')
  process.exit(1)
}

const port = Number(process.env.PEAR_TRACKER_PORT) || 18095

const server = new Server({ udp: false, http: false, ws: true })

function ticketFromRequest (req) {
  try {
    return new URL(req.url, 'http://localhost').searchParams.get('ticket')
  } catch (err) {
    return null
  }
}

// The library registers its own 'connection' listener in the constructor; ours
// runs right after it, still synchronously before any 'message' event can fire.
// ws 7.5.16 emits 'connection' as (ws, req) (websocket-server.js:375).
server.ws.on('connection', (socket, req) => {
  const ticket = ticketFromRequest(req)
  const claims = ticket ? verifyTicket(secret, ticket) : null
  if (!claims) {
    socket.terminate()
    return
  }
  // Lowercased hex so announce comparison is case-normalized.
  socket.__pearInfohash = claims.infohash.toLowerCase()
})

// Wrap _onWebSocketRequest (looked up dynamically on each message by the
// library's socket.onMessageBound closure) so the binding check runs BEFORE the
// library can parse/respond to the announce. A message listener added after
// the library's would run too late: the library responds synchronously.
const origOnWebSocketRequest = server._onWebSocketRequest.bind(server)
server._onWebSocketRequest = function (socket, opts, params) {
  // ws 7.5.16 delivers text frames as string but binary frames as Buffer;
  // both must be normalized before classification, else a binary frame skips
  // the binding check and the library still parses it via JSON.parse(Buffer).
  const raw = typeof params === 'string' ? params : (Buffer.isBuffer(params) ? params.toString('utf8') : null)
  let msg = null
  if (raw != null) {
    try {
      msg = JSON.parse(raw)
    } catch (err) {
      msg = null
    }
  }
  // WS tracker only permits announce: scraping (library falls back to all
  // torrents when info_hash is absent) would leak cross-tenant swarm counts.
  if (!msg || typeof msg !== 'object' || msg.action !== 'announce') {
    socket.terminate()
    return
  }
  // Wire format carries info_hash as a 20-char binary (latin1) string;
  // same conversion as lib/common.binaryToHex.
  const hex = typeof msg.info_hash === 'string' && msg.info_hash.length === 20
    ? Buffer.from(msg.info_hash, 'binary').toString('hex')
    : null
  if (!hex || hex !== socket.__pearInfohash) {
    socket.terminate()
    return
  }
  return origOnWebSocketRequest(socket, opts, raw)
}

let listening = false
server.on('error', err => {
  console.error('[pear-tracker] server error:', err && err.message)
  // 修复批 F2（pear-farm-fixes）：listen 阶段错误必须退码——EADDRINUSE/EACCES
  // 只打日志不退码 = 容器 restart 循环零诊断（docker logs 永远只有最后一行日志）。
  // 已成功 listen 后的运行期错误不退码（ws 单连接错误不上抛到这里，退码只会把
  // 瞬时抖动放大成全量重启）。
  if (!listening || err.code === 'EADDRINUSE' || err.code === 'EACCES') {
    process.exit(1)
  }
})

server.listen(port, '0.0.0.0', () => {
  listening = true
  console.log(`[pear-tracker] listening on 0.0.0.0:${port} (pid ${process.pid})`)
})
