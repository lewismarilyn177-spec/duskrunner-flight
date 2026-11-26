// shoot.mjs — capture real in-game renders with headless Chromium (swiftshader).
// Each shot loads the game with ?shot=<scene>: the real loop runs from a staged
// in-flight state, so the frames are the game's own output, never composited.
// Usage: node shoot.mjs <baseURL> <outDir>
import { chromium } from '/tmp/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';

const [base = 'http://localhost:9701', out = 'screenshots'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
         '--window-size=1280,800'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

const SHOTS = [
  ['01-runway-lineup.png', 'lineup'],
  ['02-climbout-ring.png', 'ring'],
  ['03-cockpit-instruments.png', 'cockpit'],
  ['04-cargo-amber-ring.png', 'cargo'],
];

for (const [file, scene] of SHOTS) {
  await page.goto(`${base}/?shot=${scene}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
  await page.waitForTimeout(250);
  const probe = await page.evaluate(() => window.__skyhavenProbe?.() ?? null);
  console.log(file, scene, JSON.stringify(probe));
  await page.screenshot({ path: `${out}/${file}` });
}

// Play-test: menu -> pick cargo mission -> real keyboard flight, no staging.
await page.goto(`${base}/index.html`, { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#mission-btns button[data-mission="cargo"]');
const blurb = await page.textContent('#mission-blurb');
await page.click('#start-btn');
await page.keyboard.down('ShiftLeft');
await page.keyboard.down('KeyS');
await page.waitForTimeout(2600);
await page.keyboard.up('KeyS');
await page.waitForTimeout(1200);
await page.keyboard.press('KeyC');
await page.waitForTimeout(600);
const play = await page.evaluate(() => window.__skyhavenProbe?.() ?? null);
await page.keyboard.up('ShiftLeft');
console.log('playtest', JSON.stringify(play), 'blurb:', blurb.slice(0, 40));

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
