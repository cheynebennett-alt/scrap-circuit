"""Pack the offline game and vendor licences. No external dependency."""
from pathlib import Path
from base64 import b64encode
import html
root=Path(__file__).resolve().parent
read=lambda name:(root/name).read_text(encoding='utf-8')
page=read('shell.html').replace('/*STYLE*/',read('style.css'))
for name in ('cover.webp','barlow-condensed.woff','dm-mono.woff','oswald.woff'):
    page=page.replace('@'+name+'@',b64encode((root/'assets'/name).read_bytes()).decode())
credits='\n\n'.join(f.read_text(encoding='utf-8') for f in sorted((root/'assets').glob('*.txt')))
page=page.replace('<!--CREDITS-->',html.escape(credits))
scripts='\n'.join(read(n+'.js') for n in ('sim','actors','terrain','sound','draw','ui'))
# Preserve line boundaries and licences. Leave scripts with multiline
# templates intact, since their whitespace can affect game content.
if not any(line.count(chr(96))%2 for line in scripts.splitlines()):
    scripts='\n'.join(line.strip() for line in scripts.splitlines()
                      if line.strip() and not line.lstrip().startswith('//'))
assert '</script' not in scripts.lower()
page=page.replace('/*GAME*/',scripts)
targets=[root/'dist/index.html',root.parent/'android/app/src/main/assets/index.html' if (root.parent/'android').exists() else root.parent/'app/src/main/assets/index.html']
for p in targets:
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_bytes(page.encode())
print('Packed',len(page.encode()),'bytes')
