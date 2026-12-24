"""Assemble the standalone app and pin the exact inline script in its browser policy."""
from pathlib import Path
import base64
import hashlib
import json
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'src'
STANDALONE = ROOT / 'focusflow_v5_20.html'


def render(demo=False):
    modules = json.loads((SOURCE / 'order.json').read_text(encoding='utf-8'))
    script = '\n'.join((SOURCE / (name + '.js')).read_text(encoding='utf-8') for name in modules)
    if demo:
        # Resolve the static capability file under the portfolio's own base path.
        script = script.replace("fetch('/api/foundation'", "fetch('../api/foundation'")
        script = "if (window.self !== window.top) { document.documentElement.hidden = true; throw Error('Open the demo in its own tab.'); }\n" + script
        script += '\n' + (ROOT / 'deployment/demo.js').read_text(encoding='utf-8')
    subprocess.run(['node', '--check', '-'], input=script.encode(), check=True)
    html = (SOURCE / 'frame.html').read_text(encoding='utf-8')
    if demo:
        html = html.replace('<head>', '<head><meta name="referrer" content="no-referrer">', 1)
        # Avoid a browser's default /favicon.ico request under the data-only image policy.
        icon = base64.b64encode((ROOT / 'portfolio/mark.svg').read_bytes()).decode('ascii')
        html = html.replace('<title>', f'<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,{icon}">\n<title>', 1)
    for marker in ('@@FOCUSFLOW_SCRIPT@@', '@@PREMIUM_CSS@@', '@@FOCUSFLOW_POLICY@@'):
        if html.count(marker) != 1:
            raise ValueError('Frame requires exactly one ' + marker)
    html = html.replace('@@FOCUSFLOW_SCRIPT@@', script).replace(
        '@@PREMIUM_CSS@@', (SOURCE / 'premium.css').read_text(encoding='utf-8'))
    inline, = re.findall(r'<script>([\s\S]*?)</script>', html)
    digest = base64.b64encode(hashlib.sha256(inline.encode()).digest()).decode()
    policy = ("default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; "
              f"script-src 'sha256-{digest}'; script-src-attr 'none'; "
              "style-src 'unsafe-inline'; font-src data:; img-src data: blob:; "
              "connect-src 'self'; frame-src https://open.spotify.com https://embed.music.apple.com")
    return html.replace('@@FOCUSFLOW_POLICY@@', policy).encode()


if __name__ == '__main__':
    raw = render()
    if '--check' in sys.argv:
        if STANDALONE.read_bytes() != raw:
            raise SystemExit('Generated HTML is out of date')
        print('Build reproducibility: pass')
    else:
        if STANDALONE.is_symlink():
            raise SystemExit('Refusing to write through a symlink')
        STANDALONE.write_bytes(raw)
        print(STANDALONE)
