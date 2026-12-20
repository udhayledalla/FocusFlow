"""Create a new static publishing directory containing only the tested application.

Never edits source, previous publishing folders, browser data or server settings.
"""
from pathlib import Path
import argparse
import hashlib
import json

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('destination', type=Path, help='A new directory; an existing path is refused')
parser.add_argument('--beta', action='store_true', help='Include reviewed static-host headers, local-only capability JSON and a helpful 404')
args = parser.parse_args()
source = root / 'focusflow_v5_19.html'
raw = source.read_bytes()
digest = hashlib.sha256(raw).hexdigest()
extras = {}
if args.beta:
    extras = {'welcome.html': (root/'deployment/welcome.html').read_bytes(), '_headers': (root/'deployment/static-headers.txt').read_bytes(),
              '404.html': (root/'deployment/404.html').read_bytes(),
              'api/foundation': (json.dumps({'version': 1, 'mode': 'local', 'accounts': False, 'sync': False, 'subscriptions': False}, separators=(',', ':'))+'\n').encode()}
manifest = root / 'SHA256SUMS.txt'
if manifest.exists():
    expected = dict((name, sha) for sha, name in
                    (line.split('  ', 1) for line in manifest.read_text().splitlines()))
    if expected.get(source.name) != digest:
        parser.error('Application differs from the release manifest. Verify or rebuild a development copy first.')
try:
    args.destination.mkdir(parents=True, exist_ok=False)
except FileExistsError:
    parser.error('Destination already exists. Choose a new directory; nothing was overwritten.')
with (args.destination / 'index.html').open('xb') as stream:
    stream.write(raw)
for name, content in extras.items():
    target = args.destination/name
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open('xb') as stream:
        stream.write(content)
print('Prepared '+str(1+len(extras))+' allowlisted static files in ' + str(args.destination.resolve()))
print('SHA-256: ' + digest)
print('No site was published. Serve this directory, never the complete source or a configured backend directory.')
