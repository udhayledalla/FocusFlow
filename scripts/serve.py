"""Serve just the public files with the declared headers, including real 404s."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse

root = Path(__file__).resolve().parents[1] / 'dist'
mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
        '.woff2': 'font/woff2', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8',
        '': 'application/json; charset=utf-8'}
paths = ('index.html', 'style.css', 'tour.js', 'mark.svg', 'images/valley.webp',
         'images/tasks.png', 'images/habits.png', 'images/assistant.png',
         'images/tasks-detail.png', 'images/habits-detail.png', 'images/pomodoro-detail.png',
         'images/dashboard.png', 'images/calendar.png', 'images/pomodoro.png', 'images/study.png',
         'manrope.woff2', 'licenses.txt', 'api/foundation', 'app/index.html', 'app/welcome.html', '404.html')
files = {'/' + name: root/name for name in paths}
files.update({'/': root/'index.html', '/app/': root/'app/index.html', '/app': root/'app/index.html'})
rules = {}
for line in (root/'_headers').read_text().splitlines():
    if line.startswith('/'):
        headers = rules[line.strip()] = {}
    elif line.strip():
        key, value = line.strip().split(': ', 1)
        headers[key] = value


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urlsplit(self.path).path
        file = files.get(url, root/'404.html')
        if file.is_symlink() or not file.resolve().is_relative_to(root):
            self.send_error(404)
            return
        data = file.read_bytes()
        self.send_response(200 if url in files else 404)
        fields = {'Content-Type': mime[file.suffix], **rules['/*'], **rules.get(url, {})}
        for name, value in fields.items():
            self.send_header(name, value)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    do_HEAD = do_GET

    def do_POST(self):
        self.send_error(405)

    def log_message(self, *args):
        pass  # Avoid logging request paths and query strings.


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8765)
    args = parser.parse_args()
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        print(f'http://{args.host}:{server.server_port}/', flush=True)
        server.serve_forever()
