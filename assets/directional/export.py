# Run from repository root with Python Playwright and system Chromium.
from playwright.sync_api import sync_playwright
from pathlib import Path
import base64
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium')
 t=b.new_page()
 t.route('http://sprite.test/**', lambda route: route.fulfill(path=route.request.url.partition('?')[0].split('sprite.test/')[1]))
 t.goto('http://sprite.test/assets/directional/preview.html')
 t.add_script_tag(path='assets/directional/torso.js')
 data=t.evaluate('exportTorso()')
 Path('assets/directional/torso.png').write_bytes(base64.b64decode(data.split(',')[1]))
 t.reload()
 assert t.evaluate('riderReady')
 for name,code in [('atlas',''),('contact','g.fillStyle="#dbedfa";g.fillRect(0,0,c.width,c.height)')]:
  data=t.evaluate("""()=>{const c=document.createElement('canvas');c.width=960;c.height=1152;const g=c.getContext('2d');"""+code+"""
  for(let i=0;i<5;i++)for(let j=0;j<6;j++){
   g.save();g.translate(96+192*i,132+192*j);g.scale(1.44,1.44);drawRider(g,0,0,(i-2)/2,j/10);g.restore()
  }return c.toDataURL()}""")
  Path('assets/directional/'+name+'.png').write_bytes(base64.b64decode(data.split(',')[1]))

# Keep the downloadable preview usable without a server.
from zipfile import ZipFile, ZIP_DEFLATED
root = Path('assets/directional')
source = Path('directional.js').read_text()
encoded = base64.b64encode((root/'torso.png').read_bytes()).decode()
source = source.replace("new URL('assets/directional/torso.png',document.currentScript.src || document.baseURI)", repr('data:image/png;base64,' + encoded))
html = (root/'preview.html').read_text()
start = html.index('<script src=')
html = html[:start] + '<script>' + source + html[html.index('</script>', start):]
with ZipFile('Adam-V015.zip','w',ZIP_DEFLATED) as package:
    for path in sorted(root.iterdir()):
        if path.suffix in ['.png','.json','.md']:
            package.write(path,path.name)
    package.writestr('preview.html',html)
    package.write('directional.js')
