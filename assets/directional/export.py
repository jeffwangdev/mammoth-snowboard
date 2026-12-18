# Run from repository root with Python Playwright and system Chromium.
from playwright.sync_api import sync_playwright
from pathlib import Path
import base64
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium')
 t=b.new_page()
 t.add_script_tag(path='directional.js')
 for name,code in [('atlas',''),('contact','g.fillStyle="#dbedfa";g.fillRect(0,0,c.width,c.height)')]:
  data=t.evaluate("""()=>{const c=document.createElement('canvas');c.width=960;c.height=1152;const g=c.getContext('2d');"""+code+"""
  for(let i=0;i<5;i++)for(let j=0;j<6;j++){
   g.save();g.translate(96+192*i,132+192*j);g.scale(1.44,1.44);drawRider(g,0,0,(i-2)/2,j/10);g.restore()
  }return c.toDataURL()}""")
  Path('assets/directional/'+name+'.png').write_bytes(base64.b64decode(data.split(',')[1]))
