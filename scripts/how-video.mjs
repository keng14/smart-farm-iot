// Records the "how it works" animation into MP4s for social media: 9:16 (1080x1920) and 16:9 (1920x1080), 30 fps.
//   node scripts/how-video.mjs [out-dir]
// Needs Playwright with Chromium (npx playwright install chromium) and ffmpeg on the PATH.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname, out = process.argv[2] || root;
const FPS = 30, LENGTH = 24.5; // keep in step with demo/video.js
const { outputFiles } = await build({
  entryPoints: [join(root, 'demo/video.js')], bundle: true, write: false, format: 'iife', jsx: 'automatic', loader: { '.js': 'jsx' },
  define: { 'process.env.NODE_ENV': '"production"' },
});
const page = (layout) => `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><style>${readFileSync(join(root, 'demo/video.css'), 'utf8')}</style></head><body>
<div class="stage ${layout}">
  <div class="brand"><i></i>ฟาร์มอัจฉริยะ · Smart Farm</div>
  <div id="scene"></div>
  <div class="cap" id="cap"><div id="num">1</div><div id="th"></div><div id="en"></div><div id="dots"><i></i><i></i><i></i><i></i></div></div>
  <div class="overlay" id="intro"><h1>ระบบรดน้ำอัจฉริยะ<br>ทำงานอย่างไร</h1><p>How a smart farm waters itself</p></div>
  <div class="overlay" id="outro" style="opacity:0"><h1>ดูข้อมูลฟาร์มได้ทุกที่<br>ทั้งมือถือและคอม</h1><p>Check your farm from anywhere</p><div class="url">keng14.github.io/smart-farm-iot</div></div>
</div><script>${outputFiles[0].text}</script></body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'how-video-'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, layout, width, height] of [['how-it-works-9x16.mp4', 'tall', 1080, 1920], ['how-it-works-16x9.mp4', 'wide', 1920, 1080]]) {
  const html = join(dir, `${layout}.html`);
  writeFileSync(html, page(layout));
  const p = await browser.newPage({ viewport: { width, height } });
  p.on('pageerror', (e) => { throw e; });
  await p.goto(`file://${html}`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', join(out, name)], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < LENGTH * FPS; i++) {
    await p.evaluate((t) => window.frame(t), i / FPS);
    if (!ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 92 }))) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log(name, `${Math.round((i / (LENGTH * FPS)) * 100)}%`);
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on('close', (c) => (c ? j(new Error(`ffmpeg exit ${c}`)) : r())));
  console.log('wrote', join(out, name));
  await p.close();
}
await browser.close();
