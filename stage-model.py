"""Stage the SHA-256 pinned English Vosk model from the browser project's GitHub Pages."""
from pathlib import Path
from urllib.request import urlopen
from hashlib import sha256
import sys
url = 'https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-en-us-0.15.tar.gz'
digest = 'f0b24bb92a48ca575b6a96500d6b543f0f079c573dfe85bbe16001fc0404e1d8'
with (open(sys.argv[1], 'rb') if len(sys.argv)>1 else urlopen(url, timeout=120)) as src:
    data = src.read(50_000_000)
if sha256(data).hexdigest() != digest:
    raise SystemExit('Model checksum mismatch; refusing to publish.')
dest = Path('dist/models/english-0.15.tar.gz')
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_bytes(data)
print('Verified and staged English model:',dest)
