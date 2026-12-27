"""Build only this example; no downloads, subprocesses or directory-wide archive."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json
ROOT = Path(__file__).resolve().parent
FILES = ['index.html', 'app.mjs', 'game.mjs', 'game.test.mjs', 'server.mjs', 'README.md', 'PROMPT.md', 'LICENSE.txt', 'build-zip.py', 'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/THREE-LICENSE.txt', 'vendor/SOURCE.json']
target = ROOT / 'downloads' / 'signal-relay.zip'
target.parent.mkdir(exist_ok=True)
with ZipFile(target, 'w', ZIP_DEFLATED) as archive:
    for name in FILES:
        if name == 'index.html':
            html = (ROOT / name).read_text(encoding='utf-8')
            html = html.replace('<a href="downloads/signal-relay.zip" download>Скачать исходники ZIP</a>', '<a href="README.md">Запустить свою копию</a>')
            archive.writestr('signal-relay/' + name, html.encode('utf-8'))
        else:
            archive.write(ROOT / name, 'signal-relay/' + name)
with ZipFile(target) as archive:
    assert archive.testzip() is None
    assert len(archive.namelist()) == len(FILES)
print(json.dumps({'files': len(FILES), 'bytes': target.stat().st_size, 'sha256': hashlib.sha256(target.read_bytes()).hexdigest()}))
