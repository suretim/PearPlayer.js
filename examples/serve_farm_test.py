#!/usr/bin/env python3
"""Local static server for examples/pear-farm-test.html (T-A7, local segment).

Serves the repo root (page references ../dist/pear-player.js and fixtures/...)
and adds the two routes Python's stock http.server cannot express:
  /forbidden.mp4  -> 403 on GET and HEAD (negative-case fixture, assertion A4)
  /torrent        -> examples/fixtures/timelapse-fixture.torrent (torrentMetaUrl)

Run from anywhere (repo root is derived from this file's location):
    python examples/serve_farm_test.py
"""

import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIXTURE_TORRENT = os.path.join(REPO_ROOT, 'examples', 'fixtures', 'timelapse-fixture.torrent')
DEFAULT_PORT = 8099


class FarmTestHandler(SimpleHTTPRequestHandler):
    # Pin the two types this test page depends on so the result does not vary
    # with the host's Windows MIME registry (a missing video/mp4 breaks playback).
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.mp4': 'video/mp4',
        '.torrent': 'application/x-bittorrent',
        '.js': 'application/javascript',
        '.html': 'text/html; charset=utf-8',
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=REPO_ROOT, **kwargs)

    def _route_path(self):
        return urlsplit(self.path).path

    def _send_forbidden(self):
        # send_error() emits headers only when self.command == 'HEAD', which is
        # exactly what PearPlayer's nodeFilter probe sends; both verbs must 403.
        self.send_error(403, 'Forbidden (T-A7 negative-case fixture)')

    def _serve_torrent(self, head_only):
        try:
            with open(FIXTURE_TORRENT, 'rb') as f:
                data = f.read()
        except OSError as err:
            self.send_error(404, 'fixture missing: %s' % err)
            return
        self.send_response(200)
        self.send_header('Content-Type', 'application/x-bittorrent')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if not head_only:
            self.wfile.write(data)

    def do_GET(self):
        path = self._route_path()
        if path == '/forbidden.mp4':
            return self._send_forbidden()
        if path == '/torrent':
            return self._serve_torrent(head_only=False)
        return super().do_GET()

    def do_HEAD(self):
        path = self._route_path()
        if path == '/forbidden.mp4':
            return self._send_forbidden()
        if path == '/torrent':
            return self._serve_torrent(head_only=True)
        return super().do_HEAD()

    def log_message(self, fmt, *args):
        # Single-line access log; doubles as evidence for the verification seat.
        sys.stderr.write('[serve_farm_test] %s - %s\n' % (self.address_string(), fmt % args))


def main():
    port = int(os.environ.get('PEAR_TEST_PORT') or DEFAULT_PORT)
    host = os.environ.get('PEAR_TEST_HOST') or '127.0.0.1'
    httpd = ThreadingHTTPServer((host, port), FarmTestHandler)
    print('[serve_farm_test] serving %s on http://%s:%d' % (REPO_ROOT, host, port), flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == '__main__':
    main()
