"""Build from named sources only. Never publish, remove files or follow output links."""
import argparse
import base64
import re
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from build import render, STANDALONE

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true', help='Compare outputs without updating them')
check = parser.parse_args().check


def sync_file(file, data):
    if file.is_symlink():
        raise SystemExit(f'Refusing link: {file}')
    if file.is_file() and file.read_bytes() == data:
        return
    if check:
        raise SystemExit(f'Missing or stale: {file}')
    file.parent.mkdir(exist_ok=True, parents=True)
    file.write_bytes(data)


def sync_tree(folder, files):
    allowed = set(files) | {str(p) for name in files for p in Path(name).parents}
    if folder.is_symlink():
        raise SystemExit(f'Refusing link: {folder}')
    for target in folder.rglob('*'):
        if target.is_symlink() or target.relative_to(folder).as_posix() not in allowed:
            raise SystemExit(f'Unexpected path in build directory: {target}')
    for name, data in files.items():
        sync_file(folder / name, data)


if not __debug__:
    raise SystemExit('Use regular Python so release checks are enabled.')
if not check:
    (root/'test-results').mkdir(exist_ok=True)
sync_file(STANDALONE, render())
# Keep the original five-file build available to existing tests and private workflows.
with tempfile.TemporaryDirectory() as temp:
    candidate = Path(temp) / 'production'
    subprocess.run([sys.executable, root/'scripts/prepare-static.py', candidate, '--beta'], check=True)
    legacy = {p.relative_to(candidate).as_posix(): p.read_bytes()
              for p in candidate.rglob('*') if p.is_file()}
    sync_tree(root/'production', legacy)
subprocess.run([sys.executable, root/'scripts/verify-production.py'], check=True)

portfolio = root / 'portfolio'
assets = ('index.html', 'style.css', 'tour.js', 'mark.svg', 'images/valley.webp',
          'images/tasks.png', 'images/habits.png', 'images/assistant.png',
          'images/tasks-detail.png', 'images/habits-detail.png', 'images/pomodoro-detail.png',
          'images/dashboard.png', 'images/calendar.png', 'images/pomodoro.png', 'images/study.png')
files = {name: (portfolio/name).read_bytes() for name in assets}
font, = re.findall(rb'data:font/woff2;base64,([a-zA-Z0-9+/=]+)', (root/'src/frame.html').read_bytes())
files.update({
    'manrope.woff2': base64.b64decode(font, validate=True),
    'licenses.txt': (root/'LICENSES.txt').read_bytes(),
    '_headers': legacy['_headers'],
    'api/foundation': legacy['api/foundation'],
    'app/index.html': render(demo=True),
    'app/welcome.html': legacy['welcome.html'],
    '404.html': legacy['404.html'].replace(b'href="/"', b'href="/app/"'),
})
sync_tree(root/'dist', files)
print(f'{"Verified" if check else "Built"} {len(files)} files in dist/. No publication performed.')
