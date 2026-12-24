// Renders video/scene.html to docs/media/demo-<lang>.mp4 and .webp.
// Needs ffmpeg and Playwright with Chromium.
//   npm run video            all languages
//   npm run video -- es      one language
//   npm run video -- es --stills 3,9,27   PNG stills for checking the layout
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize, sep } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const FPS = 30;
const args = process.argv.slice(2);
const stillsAt = args.includes('--stills') ? args.splice(args.indexOf('--stills'), 2)[1].split(',').map(Number) : null;
const langs = args.length ? args : ['en', 'es', 'pt'];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };

const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(req.url.split('?')[0])));
  try {
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('outside repo');
    const body = await readFile(path);
    res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
await mkdir(join(root, 'docs/media'), { recursive: true });
const browser = await chromium.launch();

for (const lang of langs) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => { console.error(e); process.exit(1); });
  await page.goto(`http://127.0.0.1:${server.address().port}/video/scene.html?lang=${lang}`);
  await page.waitForFunction(() => window.render);
  const shot = async (t) => { await page.evaluate((s) => window.render(s), t); return page.screenshot(); };

  if (stillsAt) {
    for (const t of stillsAt) await writeFile(join(process.env.STILLS_DIR ?? join(root, 'docs/media'), `still-${lang}-${t}.png`), await shot(t));
  } else {
    const base = join(root, 'docs/media', `demo-${lang}`);
    const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-filter_complex', '[0:v]split[a][b];[b]fps=15,scale=960:-1:flags=lanczos[w]',
      '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${base}.mp4`,
      '-map', '[w]', '-c:v', 'libwebp_anim', '-quality', '72', '-compression_level', '5', '-loop', '0', `${base}.webp`],
    { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, fail) => ffmpeg.on('close', (code) => (code ? fail(new Error(`ffmpeg ${code}`)) : ok())));
    const total = Math.round((await page.evaluate(() => window.DURATION)) * FPS);
    for (let f = 0; f < total; f++) {
      if (!ffmpeg.stdin.write(await shot(f / FPS))) await new Promise((r) => ffmpeg.stdin.once('drain', r));
    }
    ffmpeg.stdin.end();
    await done;
    console.log(`${lang}: ${total} frames -> docs/media/demo-${lang}.mp4 and .webp`);
  }
  await page.close();
}
await browser.close();
server.close();
