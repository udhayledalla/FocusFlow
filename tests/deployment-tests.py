"""Synthetic packaging checks. Does not publish or open a browser profile."""
from pathlib import Path
import tempfile, subprocess, hashlib, json, shutil
root = Path(__file__).resolve().parents[1]
source = root / 'focusflow_v5_19.html'
raw = source.read_bytes()
tests = []
with tempfile.TemporaryDirectory(prefix='focusflow-static-test-') as temp:
    target = Path(temp) / 'new-static-directory'
    first = subprocess.run(['python3', str(root/'scripts/prepare-static.py'), str(target)], capture_output=True, text=True)
    assert first.returncode == 0, first.stderr
    assert [p.name for p in target.iterdir()] == ['index.html']
    assert (target/'index.html').read_bytes() == raw
    tests.append({'name': 'Static preparation contains only the exact standalone HTML, no source/secrets/backups', 'pass': True})
    second = subprocess.run(['python3', str(root/'scripts/prepare-static.py'), str(target)], capture_output=True, text=True)
    assert second.returncode != 0 and 'nothing was overwritten' in second.stderr
    assert (target/'index.html').read_bytes() == raw and source.read_bytes() == raw
    tests.append({'name': 'Existing publishing directory is refused and source/output bytes remain unchanged', 'pass': True})
with tempfile.TemporaryDirectory(prefix='focusflow-beta-build-') as temp:
    target = Path(temp)/'beta'
    result = subprocess.run(['python3',str(root/'scripts/prepare-static.py'),str(target),'--beta'],capture_output=True,text=True)
    assert result.returncode == 0, result.stderr
    assert {p.relative_to(target).as_posix() for p in target.rglob('*') if p.is_file()} == {'index.html','_headers','404.html','api/foundation','welcome.html'}
    assert (target/'index.html').read_bytes() == raw
    assert json.loads((target/'api/foundation').read_text()) == {'version':1,'mode':'local','accounts':False,'sync':False,'subscriptions':False}
    assert (target/'_headers').read_bytes() == (root/'deployment/static-headers.txt').read_bytes()
    tests.append({'name':'Beta build includes only five reviewed static files with truthful local-only capabilities','pass':True})
    before = {p.relative_to(target).as_posix():p.read_bytes() for p in target.rglob('*') if p.is_file()}
    result = subprocess.run(['python3',str(root/'scripts/prepare-static.py'),str(target),'--beta'],capture_output=True,text=True)
    assert result.returncode != 0 and 'nothing was overwritten' in result.stderr
    assert {p.relative_to(target).as_posix():p.read_bytes() for p in target.rglob('*') if p.is_file()} == before
    tests.append({'name':'Existing beta build refuses overwrite and preserves every artifact byte','pass':True})
    clone=Path(temp)/'verify-copy';(clone/'scripts').mkdir(parents=True)
    (clone/'scripts/verify-production.py').write_bytes((root/'scripts/verify-production.py').read_bytes())
    (clone/'focusflow_v5_19.html').write_bytes(raw)
    (clone/'netlify.toml').write_bytes((root/'netlify.toml').read_bytes())
    shutil.copytree(root/'deployment',clone/'deployment')
    shutil.copytree(target,clone/'production')
    command=['python3',str(clone/'scripts/verify-production.py')]
    assert subprocess.run(command,capture_output=True).returncode == 0
    (clone/'production/.env').write_text('SYNTHETIC_NOT_A_SECRET=example')
    assert subprocess.run(command,capture_output=True).returncode != 0
    (clone/'production/.env').unlink()
    (clone/'production/index.html').write_text('tampered synthetic artifact')
    assert subprocess.run(command,capture_output=True).returncode != 0
    tests.append({'name':'Read-only production gate accepts exact output and rejects added secret-shaped file or altered app','pass':True})
    (clone/'production/index.html').write_bytes(raw)
    weak = (clone/'deployment/static-headers.txt').read_text().replace('no-referrer','unsafe-url')
    (clone/'deployment/static-headers.txt').write_text(weak)
    (clone/'production/_headers').write_text(weak)
    assert subprocess.run(command,capture_output=True).returncode != 0
    tests.append({'name':'Portability check rejects weakened headers even if publishing copy matches source rules','pass':True})
    shutil.copy2(root/'deployment/static-headers.txt',clone/'deployment/static-headers.txt')
    shutil.copy2(root/'deployment/static-headers.txt',clone/'production/_headers')
    config = clone/'netlify.toml'
    config.write_text(config.read_text()+'\n[[redirects]]\nfrom = "/*"\nto = "/index.html"\nstatus = 200\n')
    assert subprocess.run(command,capture_output=True).returncode != 0
    tests.append({'name':'Static release rejects catch-all success rewrites and unauthorized Netlify config','pass':True})
with tempfile.TemporaryDirectory(prefix='focusflow-reproducibility-') as temp:
    build_outputs = []
    for name in ['first', 'second']:
        build = Path(temp)/name
        build.mkdir()
        shutil.copy2(root/'build.py', build/'build.py')
        shutil.copytree(root/'src', build/'src')
        subprocess.run(['python3',str(build/'build.py')], check=True, capture_output=True)
        build_outputs.append((build/source.name).read_bytes())
    assert build_outputs == [raw, raw]
    tests.append({'name':'Two independent source builds reproduce the shipped standalone byte for byte','pass':True})
report = {'artifactSha256': hashlib.sha256(raw).hexdigest(), 'passed': len(tests), 'failed': 0, 'tests': tests,
          'scope': 'Temporary synthetic files only. No hosting/TLS deployment or real browser data accessed.'}
out = root/'test-results'; out.mkdir(exist_ok=True)
(out/'deployment-results.json').write_text(json.dumps(report, indent=2)+'\n')
print(json.dumps({'passed': len(tests), 'failed': 0}))
