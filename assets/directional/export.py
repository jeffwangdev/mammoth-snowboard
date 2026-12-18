"""Package existing illustrated sprites. Run from the repository root."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import subprocess

root = Path('assets/directional')
alpine = Path('assets/alpine')
manifest = json.loads((root/'manifest.json').read_text())
files = [alpine/(name+'.png') for group in manifest['groups'].values() for name in group]
for path in files:
    info = subprocess.check_output([
        'convert', str(path), '-alpha', 'extract', '-threshold', '4%',
        '-format', '%w %h %@', 'info:'
    ], text=True)
    w, h, rect = info.split()
    size, x, y = rect.split('+')
    a, b = map(int, size.split('x'))
    assert w == h == '256', path
    if path.stem == 'tower':
        assert 70 <= a <= 76 and b >= 240, path
    else:
        assert min(a,b)>80, path
    assert min(int(x), int(y), 256-int(x)-a, 256-int(y)-b) >= 4, path
for name, background, gap in [('atlas','none',0), ('contact','#d9eefb',4)]:
    subprocess.run(['montage', *map(str,files), '-tile', '4x', '-geometry',
                    f'+{gap}+{gap}', '-background',background,str(root/(name+'.png'))],check=True)
with ZipFile('Alpine-0162.zip','w',ZIP_DEFLATED) as package:
    for path in [*files,root/'manifest.json',root/'contact.png',root/'atlas.png',
                 root/'README.md',root/'preview.html',Path('directional.js')]:
        package.write(path)
