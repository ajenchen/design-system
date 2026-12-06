"""Static server for the self_clocked pages (scripts/tests/self_clocked.sh) that answers HTTP range requests.

capture.cjs puts a playing <video> on virtual time by holding it at playbackRate 0 and seeking it every frame. Chromium
can seek a file only when the server answers range requests: from `python3 -m http.server` (no ranges: a Range request
gets the whole file with 200, no Accept-Ranges) the video has no seekable range, every seek lands on 0, and the locked
video shows its first frame for the whole take (2026-12-04: the fixed take's "video: it never played", locally and in
CI run 47347545674, while the control take, which never seeks, played).

usage: python3 -I serve.py <port> <dir>        (binds 127.0.0.1; logs requests to stderr)
"""
import functools
import http.server
import io
import os
import re
import sys


class RangeHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

    def send_head(self):
        m = re.fullmatch(r'bytes=(\d*)-(\d*)', self.headers.get('Range', '').strip())
        path = self.translate_path(self.path)
        if not m or m.group(1) + m.group(2) == '' or os.path.isdir(path):
            return super().send_head()
        try:
            f = open(path, 'rb')
        except OSError:
            self.send_error(404, 'File not found')
            return None
        with f:
            size = os.fstat(f.fileno()).st_size
            a, b = m.groups()
            if a == '':  # the last b bytes
                start, end = max(0, size - int(b)), size - 1
            else:
                start, end = int(a), min(size - 1, int(b)) if b else size - 1
            if start >= size or start > end:
                self.send_response(416)
                self.send_header('Content-Range', f'bytes */{size}')
                self.send_header('Content-Length', '0')
                self.end_headers()
                return None
            f.seek(start)
            body = f.read(end - start + 1)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        return io.BytesIO(body)


def main():
    port, root = int(sys.argv[1]), os.path.abspath(sys.argv[2])
    server = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(RangeHandler, directory=root))
    server.serve_forever()


if __name__ == '__main__':
    main()
