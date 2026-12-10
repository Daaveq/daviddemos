#!/usr/bin/env python3
"""Static origin for daviddemos.com: Python's file server plus cache headers.

    static-origin.py PORT DIRECTORY

Pages are sent with "Cache-Control: no-cache", so a browser always checks for a
newer version before reusing its copy (it still gets a quick 304 when nothing
changed). Without it browsers guess, and can show a stale homepage for days after
a release. Scripts, styles and assets are version-stamped by the publish script.
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        if path.endswith("/") or path.endswith(".html"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main():
    port, directory = int(sys.argv[1]), sys.argv[2]
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=directory))
    print(f"Serving {directory} on 127.0.0.1:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
