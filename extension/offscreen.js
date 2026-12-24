// The extension's hidden page. It holds Ideaspace itself in a frame, so the board list and saving use your real boards,
// with Ideaspace's own code. It opens when the panel opens and closes itself a little later.
let frame = null, base = '', count = 0, idle;
const waiting = new Map();
const keep = () => { clearTimeout(idle); idle = setTimeout(() => { if (waiting.size) keep(); else window.close(); }, 90000); };
function open(url) {
  if (frame && base === url) return;
  if (frame) frame.remove();
  for (const w of waiting.values()) w({ error: 'moved' }); waiting.clear();
  base = url; frame = document.createElement('iframe'); frame.src = url + '?save=1'; document.body.append(frame);
}
addEventListener('message', e => {
  if (!frame || e.source !== frame.contentWindow || e.origin !== new URL(base).origin || !e.data || e.data.clip !== 'answer') return;
  let m; try { m = JSON.parse(e.data.json); } catch { return; }
  const w = waiting.get(m.n); if (w) w(m);
});
/** Ask Ideaspace. The question is repeated until Ideaspace says it heard it (it may still be loading). */
function ask(op, args) {
  return new Promise(res => {
    const n = ++count, to = new URL(base).origin; let heard = false;
    const send = () => { if (!heard) try { frame.contentWindow.postMessage({ clip: 'ask', n, op, args }, to); } catch { /* not loaded yet */ } };
    const end = r => { clearInterval(again); clearTimeout(silent); clearTimeout(slow); waiting.delete(n); res(r); };
    const again = setInterval(send, 250), silent = setTimeout(() => { if (!heard) { end({ error: 'no-answer' }); frame.remove(); frame = null; } }, 15000), slow = setTimeout(() => end({ error: 'slow' }), 45000);
    waiting.set(n, m => { if (m.here) { heard = true; return; } end(m); });
    send();
  });
}
chrome.runtime.onMessage.addListener((m, from, reply) => {
  if (!m || m.to !== 'offscreen' || from.id !== chrome.runtime.id || from.tab) return;
  keep(); open(m.base); ask(m.op, m.args).then(reply);
  return true;
});
keep();
