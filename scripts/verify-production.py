"""Read-only validation of the exact static release candidate and its host rules."""
from pathlib import Path
import base64
import hashlib
import json
import re
import tomllib

root = Path(__file__).resolve().parents[1]
public = root / 'production'
app = (root / 'focusflow_v5_19.html').read_bytes()
capabilities = {'version': 1, 'mode': 'local', 'accounts': False, 'sync': False, 'subscriptions': False}
expected = {
    'index.html': app,
    'welcome.html': (root / 'deployment/welcome.html').read_bytes(),
    '_headers': (root / 'deployment/static-headers.txt').read_bytes(),
    '404.html': (root / 'deployment/404.html').read_bytes(),
    'api/foundation': (json.dumps(capabilities, separators=(',', ':')) + '\n').encode(),
}
assert public.is_dir() and not public.is_symlink(), 'Production must be a real directory'
entries = {p.relative_to(public).as_posix(): p for p in public.rglob('*')}
assert set(entries) == set(expected) | {'api'}, 'Unexpected or missing public paths'
assert not any(p.is_symlink() for p in entries.values()), 'Production symlinks are not permitted'
assert entries['api'].is_dir()
for name, raw in expected.items():
    assert entries[name].is_file() and entries[name].read_bytes() == raw, 'Stale or modified public artifact: ' + name

rules = {}
for line in expected['_headers'].decode().splitlines():
    if not line.strip():
        continue
    if line.startswith('/'):
        route = line.strip()
        assert route not in rules, 'Duplicate header route'
        rules[route] = {}
    else:
        name, value = line.strip().split(': ', 1)
        name = name.lower()
        assert name not in rules[route], 'Duplicate response header'
        rules[route][name] = value
assert rules == {
    '/*': {
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'x-frame-options': 'DENY',
        'permissions-policy': 'camera=(), microphone=(), geolocation=()',
        'cache-control': 'no-store',
        'content-security-policy': "base-uri 'none'; object-src 'none'; frame-ancestors 'none'",
    },
    '/api/foundation': {'content-type': 'application/json; charset=utf-8'},
}, 'Public response-header rules differ from the release requirements'

scripts = re.findall(br'<script>([\s\S]*?)</script>', app, flags=re.I)
assert len(scripts) == 1 and len(re.findall(br'<script\b', app, flags=re.I)) == 1
script_hash = base64.b64encode(hashlib.sha256(scripts[0]).digest()).decode()
policies = re.findall(br'<meta http-equiv="Content-Security-Policy" content="([^"]+)">', app)
assert len(policies) == 1, 'Expected one standalone CSP'
policy = policies[0].decode()
directives = dict(directive.split(' ', 1) for directive in policy.split('; '))
assert len(directives) == len(policy.split('; ')), 'Duplicate standalone CSP directive'
assert directives == {
    'default-src': "'none'", 'base-uri': "'none'", 'object-src': "'none'",
    'form-action': "'none'", 'script-src': f"'sha256-{script_hash}'",
    'script-src-attr': "'none'", 'style-src': "'unsafe-inline'", 'font-src': 'data:',
    'img-src': 'data: blob:', 'connect-src': "'self'",
    'frame-src': 'https://open.spotify.com https://embed.music.apple.com',
}, 'Standalone CSP does not match the release requirements or its script bytes'
assert not re.search(br'<(?:script|base|iframe|form)\b', expected['404.html'], flags=re.I), '404 must remain a static page'

config = tomllib.loads((root / 'netlify.toml').read_text())
assert config == {'build': {
    'publish': 'dist',
    'command': 'python3 scripts/build-site.py',
    'environment': {'NODE_VERSION': '24', 'PYTHON_VERSION': '3.12', 'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD': '1'},
}}, 'Unexpected Netlify build settings, functions, plugins or routing rules'

report = {
    'files': sorted(expected),
    'exactSourceMatch': True,
    'fileSha256': {name: hashlib.sha256(raw).hexdigest() for name, raw in expected.items()},
    'appSha256': hashlib.sha256(app).hexdigest(),
    'scriptCspHash': 'sha256-' + script_hash,
    'rewriteRules': 0,
    'published': False,
}
print(json.dumps(report))
