/**
 * Lets a playtester (a person or an agent) see and click the running game from the command line. The browser stays open between calls.
 * node scripts/playtest.mjs PORT start URL [1440x900] , shot FILE.jpg , click X Y , move X Y , wheel DX DY , key Escape , wait MS , text , eval "js"
 * node scripts/playtest.mjs PORT stop
 * PORT is the browser's debugging port, one per tester. Serve the game with `npx vite` and restart it after code changes.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const [port, ...rest] = process.argv.slice(2), base = path.join(os.tmpdir(), `matcha-playtest-${port}`);
const files = { pid: `${base}.pid`, size: `${base}.size` };
const commands = [[]];
for (const a of rest) a === ',' ? commands.push([]) : commands.at(-1).push(a);
const [first] = commands;
if (first[0] === 'stop') {
  try { process.kill(Number(fs.readFileSync(files.pid, 'utf8'))); } catch { /* already closed */ }
  process.exit(0);
}
const up = async () => { try { return (await fetch(`http://127.0.0.1:${port}/json/version`)).ok; } catch { return false; } };
if (first[0] === 'start') {
  fs.writeFileSync(files.size, first[2] ?? '1440x900');
  if (!(await up())) {
    const mac = process.platform === 'darwin', gpu = mac ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'];
    const chrome = process.env.CHROME ?? (mac ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : chromium.executablePath());
    const child = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${base}`, ...gpu, '--ignore-gpu-blocklist', '--no-first-run', '--mute-audio', 'about:blank'], { detached: true, stdio: 'ignore' });
    child.unref();
    fs.writeFileSync(files.pid, String(child.pid));
    for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 250));
  }
}
const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`), page = browser.contexts()[0].pages()[0];
const [width, height] = fs.readFileSync(files.size, 'utf8').split('x').map(Number);
await page.setViewportSize({ width, height });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
for (const [name, ...a] of commands) {
  switch (name) {
    case 'start': await page.goto(a[0]); await page.waitForSelector('html[data-ready]', { timeout: 60_000 }); break;
    case 'shot': await page.screenshot({ path: a[0], type: 'jpeg', quality: 80, timeout: 60_000 }); break;
    case 'click': await page.mouse.move(+a[0], +a[1]); await page.waitForTimeout(60); await page.mouse.click(+a[0], +a[1]); break;
    case 'move': await page.mouse.move(+a[0], +a[1]); break;
    case 'wheel': await page.mouse.wheel(+a[0], +a[1]); break;
    case 'key': await page.keyboard.press(a[0]); break;
    case 'wait': await page.waitForTimeout(+a[0]); break;
    case 'text': console.log(await page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '))); break;
    case 'eval': console.log(JSON.stringify(await page.evaluate(a[0]))); break;
    default: errors.push(`Unknown command: ${name}`);
  }
}
if (errors.length) console.log('ERRORS', errors);
process.exit(0);
