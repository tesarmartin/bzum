// Zabalí demo do jediného HTML souboru: npm run demo
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const oneFile: Plugin = {
  name: 'one-file', enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    if (html?.type !== 'asset') return;
    let out = String(html.source);
    let js = '';
    for (const [name, f] of Object.entries(bundle)) {
      if (f.type === 'chunk') { js += f.code; out = out.replace(/<script type="module"[^>]*><\/script>\s*/, ''); delete bundle[name]; }
      else if (name.endsWith('.css')) { const css = String(f.source); out = out.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`); delete bundle[name]; }
    }
    out = out.replace('</title>', '</title>\n<meta name="claude:search" content="Demo české kvízové párty hry Bzum! Na jedné stránce běží televizní obrazovka s moderátorem, dva simulované mobily a dva počítačoví soupeři. Deset kol, například rychlé prsty, souboj bzučáků, horká brambora, sázky, sabotáže a finálový sprint. Přes 26 tisíc otázek. Televizní studio a postavy ve 3D, laděné v petrolejové, červené a žluté. Czech party quiz game with buzzers.">');
    html.source = out.replace('</body>', () => `<script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body>`);
  },
};
export default defineConfig({
  plugins: [react(), oneFile],
  base: './',
  define: { 'import.meta.env.VITE_DEMO_ONLY': 'true' },
  build: { target: 'es2019', cssTarget: 'chrome76', outDir: 'dist-demo', assetsInlineLimit: 1e6, cssCodeSplit: false, rolldownOptions: { output: { codeSplitting: false } } },
});
