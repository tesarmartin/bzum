"""Vyfotí portréty postav do src/assets/postavy. Vedle musí běžet: npx vite --port 5199. Vyžaduje Playwright pro Python."""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path(__file__).resolve().parents[2] / 'src/assets/postavy'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    g = b.new_page(); g.goto('http://localhost:5199/scripts/portrety/index.html'); g.wait_for_function("document.title==='ready'", timeout=60000)
    for k in range(12):
        for f in ('ok', 'radost', 'smutek'):
            (out / f'{k}-{f}.webp').write_bytes(base64.b64decode(g.evaluate(f"portrait({k},'{f}')").split(',')[1]))
    b.close()
