// #179: when the browser of the Windows app's window crashes, Ideaspace.exe opens the window again, once in ten minutes; a window that is
// closed or loaded again on purpose is left alone; Ideaspace.log says what happened. Runs the program from desktop/ (or an .exe) on a port
// of its own, with folders of its own and an Edge or Chrome window placed beside the screen; the Ideaspace in use is never touched.
// Usage: node test/window-crash.js [any] [path to Ideaspace.exe]     needs Windows and Python
const fs = require('fs'), path = require('path'), os = require('os'), { spawn, execFileSync } = require('child_process'), puppeteer = require('puppeteer-core');
if (process.platform !== 'win32') { console.log('1/1 passed (Windows only: skipped)'); process.exit(0); }
const EXE = process.argv[3] && path.resolve(process.argv[3]), PORT = 47990, U = `http://127.0.0.1:${PORT}/`, sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [], check = async (name, fn) => { try { const r = await fn(); results.push([r === true, name, JSON.stringify(r)]); } catch (e) { results.push([false, name, e.message]); } };
const until = async (f, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await f()) return true; } catch {} await sleep(300); } return false; };
(async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'iswin-')), data = path.join(home, 'roaming/Ideaspace'); fs.mkdirSync(data, { recursive: true });
  const env = { ...process.env, APPDATA: path.join(home, 'roaming'), LOCALAPPDATA: path.join(home, 'local'), IDEASPACE_TEST_PORT: String(PORT) };
  const INST = path.join(home, 'local/Programs/Ideaspace/Ideaspace.exe'); if (EXE) { fs.mkdirSync(path.dirname(INST), { recursive: true }); fs.copyFileSync(EXE, INST); fs.writeFileSync(path.join(data, 'update.json'), '{"auto": false}'); } // from elsewhere it would ask whether to install
  const start = (...a) => EXE ? spawn(INST, a, { env, stdio: 'ignore' }) : spawn(process.env.PYTHON || 'python', [path.join(__dirname, '../../desktop/Ideaspace.py'), ...a], { env, stdio: 'ignore' });
  const ping = async () => { try { return (await fetch(U + 'api/ping')).ok; } catch { return false; } }, quit = () => fetch(U + 'api/quit', { method: 'POST', headers: { 'X-SaveMe': '1' } }).catch(() => {});
  const log = () => { try { return fs.readFileSync(path.join(data, 'Ideaspace.log'), 'utf8'); } catch { return ''; } }, count = re => (log().match(re) || []).length;
  const parts = () => execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('${path.basename(home)}') -and $_.Name -match 'msedge|chrome' } | ForEach-Object { $t='browser'; if ($_.CommandLine -match '--type=(\\S+)') { $t=$matches[1] }; "$($_.ProcessId) $t" }`], { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean).map(x => x.split(' '));
  const kill = (...pids) => { for (const p of pids) try { execFileSync('taskkill', ['/F', '/PID', p], { stdio: 'ignore' }); } catch {} };
  /** The page in Ideaspace's own window, as soon as it works. */
  const page = async () => { let b, p; const ok = await until(async () => { if (b) b.disconnect(); b = await puppeteer.connect({ browserURL: `http://127.0.0.1:${PORT + 1}`, defaultViewport: null }); p = (await b.pages()).find(x => x.url().startsWith(U)); return p && await Promise.race([p.evaluate(() => typeof started !== 'undefined' && started && store.desktop), sleep(2000)]); }, 45000); if (!ok) throw new Error('no window with Ideaspace in it'); return p; };
  try {
    start(); await until(ping); let p = await page(); await sleep(1500);
    await check('A note typed, then every part of the browser is stopped while the browser itself goes on: the window opens again, with the note', async () => {
      await p.evaluate(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); makeCard('note', firstSpace(), { id: 'nWin', text: 'typed before the crash' }); save(); }); await sleep(1500);
      const l = parts(), main = l.find(x => x[1] === 'browser')[0]; kill(...l.filter(x => x[1] !== 'browser').map(x => x[0])); const said = await until(() => count(/opening the window again/g) === 1, 25000); p = await page(); const now = parts().find(x => x[1] === 'browser')[0], t = await p.evaluate(() => S.cards.nWin && S.cards.nWin.text);
      return said && now !== main && t === 'typed before the crash' && /page is dead/.test(log()) || { said, main, now, t, log: log() }; });
    await check('A second crash within ten minutes: it doesn’t open by itself again and again', async () => { await sleep(7000); kill(parts().find(x => x[1] === 'browser')[0]); await sleep(14000); return !parts().some(x => x[1] === 'browser') && /not opened by itself this time/.test(log()) && await ping() || { parts: parts(), log: log() }; });
    await check('Loading the page again five times, and a click on the icon while a window is open: nothing is opened by itself', async () => { start(); p = await page(); const before = count(/again/g); for (let i = 0; i < 5; i++) { await p.reload(); await sleep(400); } await sleep(13000); return count(/again/g) === before || log(); });
    await quit(); await until(async () => !await ping()); kill(...parts().map(x => x[0])); await sleep(1500);

    start(); await until(ping); p = await page();
    await check('Closed on purpose, ten times: it stays closed, and the program goes on', async () => { const bad = [];
      for (let i = 0; i < 10; i++) { if (i) { start(); p = await page(); } const b = p.browser(); await sleep(300); if (i % 2) { await p.close({ runBeforeUnload: true }).catch(() => {}); await sleep(500); } await b.close().catch(() => {}); if (i % 3 === 2) await fetch(U + 'api/ping'); await until(() => !parts().some(x => x[1] === 'browser'), 9000); }
      await sleep(12000); const s = log().split('start:').pop(); return !parts().some(x => x[1] === 'browser') && !/crashed|again/.test(s) && await ping() || { s, parts: parts() }; });
    await check('A window that another start opened: when its whole browser is stopped, it opens again', async () => { start(); p = await page(); await sleep(11000); kill(parts().find(x => x[1] === 'browser')[0]); const said = await until(() => /crashed \(code 1\); opening/.test(log()), 25000); p = await page(); return said && !!p || log(); });
    await check('Ideaspace.log: starts and ends, a run that was stopped from outside is noted at the next start, and nothing from the boards', async () => {
      await quit(); await until(async () => !await ping()); kill(...parts().map(x => x[0])); const child = start('--background'); await until(ping); await sleep(800); execFileSync('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' }); await until(async () => !await ping()); start('--background'); await until(ping); await sleep(500); const t = log();
      return (t.match(/end: asked to quit/g) || []).length === 2 && (t.match(/ended without saying why/g) || []).length === 1 && !/typed before/.test(t) || t; });
    await check('A line from another website, or without saying where from, is refused', async () => { const http = require('http'), ask = h => new Promise(r => { const q = http.request({ host: '127.0.0.1', port: PORT, path: '/api/window', headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', 'Sec-WebSocket-Version': '13', ...h } }); q.on('upgrade', (x, s) => { s.destroy(); r(101); }); q.on('response', x => { x.resume(); r(x.statusCode); }); q.on('error', () => r(0)); q.end(); }); const a = [await ask({ Origin: 'https://evil.example' }), await ask({}), await ask({ Origin: U.slice(0, -1) })]; return a[0] === 403 && a[1] !== 101 && a[2] === 101 || a; });
  } finally { await quit(); await until(async () => !await ping(), 8000); kill(...parts().map(x => x[0])); await sleep(1500); try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 8, retryDelay: 400 }); } catch {} }
  let bad = 0; for (const [ok, n, x] of results) { if (!ok) bad++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  ' + String(x).slice(0, 900))); } console.log(`${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
