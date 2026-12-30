#!/usr/bin/env node
// T-A4 fixture generator: emits examples/fixtures/timelapse-fixture.torrent with the
// same bencode rules as the timelapse worker (dict keys sorted by byte order,
// 1 MiB pieces, `pieces` = raw 20-byte sha1 concatenation, announce empty list, comment empty).
// Does NOT use the create-torrent package (brief T-A4 / rehearsal F5).
'use strict';

var crypto = require('crypto');
var fs = require('fs');
var path = require('path');

var PIECE_LENGTH = 1024 * 1024;
var MEDIA_NAME = 'timelapse-fixture.mp4';
// 2 pieces (1 MiB + 1 KiB) to exercise multi-piece `pieces` concatenation
var MEDIA_LENGTH = PIECE_LENGTH + 1024;

// Deterministic synthetic content: byte i = (i * 7 + 13) % 256. The media file itself is not shipped.
function makeContent(length) {
    var buf = Buffer.alloc(length);
    for (var i = 0; i < length; i++) buf[i] = (i * 7 + 13) & 0xff;
    return buf;
}

function encodeBytes(buf) {
    return Buffer.concat([Buffer.from(String(buf.length) + ':'), buf]);
}

function bencode(v) {
    if (Buffer.isBuffer(v)) return encodeBytes(v);
    if (typeof v === 'string') return encodeBytes(Buffer.from(v, 'utf8'));
    if (typeof v === 'number') return Buffer.from('i' + v + 'e');
    if (Array.isArray(v)) {
        return Buffer.concat([Buffer.from('l')].concat(v.map(bencode)).concat([Buffer.from('e')]));
    }
    if (v && typeof v === 'object') {
        var keys = Object.keys(v).map(function (k) { return Buffer.from(k, 'utf8'); });
        keys.sort(Buffer.compare); // byte order required by BEP-3 / worker
        var parts = [Buffer.from('d')];
        keys.forEach(function (kb) {
            parts.push(encodeBytes(kb));
            parts.push(bencode(v[kb.toString('utf8')]));
        });
        parts.push(Buffer.from('e'));
        return Buffer.concat(parts);
    }
    throw new Error('bencode: unsupported value');
}

function sha1(buf) {
    return crypto.createHash('sha1').update(buf).digest();
}

var content = makeContent(MEDIA_LENGTH);
var pieces = [];
for (var off = 0; off < MEDIA_LENGTH; off += PIECE_LENGTH) {
    pieces.push(sha1(content.slice(off, Math.min(off + PIECE_LENGTH, MEDIA_LENGTH))));
}

var info = {
    'length': MEDIA_LENGTH,
    'name': MEDIA_NAME,
    'piece length': PIECE_LENGTH,
    'pieces': Buffer.concat(pieces)
};
var torrent = { announce: [], comment: '', info: info };

var out = path.join(__dirname, '..', 'examples', 'fixtures', 'timelapse-fixture.torrent');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, bencode(torrent));

console.log('wrote ' + out + ' bytes=' + fs.statSync(out).size);
console.log('length=' + MEDIA_LENGTH + ' piece_length=' + PIECE_LENGTH + ' pieces=' + pieces.length);
console.log('pieces_sha1=' + pieces.map(function (p) { return p.toString('hex'); }).join(','));
console.log('infohash=' + sha1(bencode(info)).toString('hex'));
