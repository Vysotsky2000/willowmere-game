"""TRUE WebGL/PixiJS preview smoke; requires `npm install` and `npm run dev`.
Does not mock the GPU. Will FAIL rather than claim success without WebGL.
Start Vite and open /pixi-preview.html in Chromium or a physical Android browser.
"""
import os
from playwright.sync_api import sync_playwright
URL=os.environ.get('MQ_PREVIEW_URL','http://127.0.0.1:5173/pixi-preview.html')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,
      args=['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader'])
    try:
        page=browser.new_page(viewport={'width':393,'height':852},device_scale_factor=1)
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.goto(URL,wait_until='domcontentloaded',timeout=20000)
        page.wait_for_function("document.querySelector('#status')?.textContent?.includes('sprites ·') || document.querySelector('#status')?.textContent?.startsWith('Preview unavailable')",timeout=30000)
        status=page.locator('#status').inner_text()
        assert 'sprites ·' in status and 'Preview unavailable' not in status,(status,errors)
        gl=page.evaluate("""() => {const canvas=document.querySelector('#stage canvas');
          const gl=canvas?.getContext('webgl2')||canvas?.getContext('webgl');
          return {canvas:!!canvas,webgl:!!gl,width:canvas?.width,height:canvas?.height};} """)
        # Note: Pixi owns the canvas and WebGL context; attempting to get a
        # context of a different kind might return null. The visible Pixi status
        # and live canvas are the stricter rendering checks.
        assert gl['canvas'] and gl['webgl'] and gl['width']>=390,(gl,status)
        assert not errors,(status,errors)
        page.locator('#stage canvas').screenshot(path=os.environ.get('MQ_GPU_SCREENSHOT','tests/gpu-preview-portrait.png'))
        print('PASS real PixiJS Chromium preview',status,gl)
    finally: browser.close()
