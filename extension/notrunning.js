// Shown when "Windows app" is chosen but Ideaspace.exe isn't running. Keeps the page details so nothing is lost.
const WEB_APP = 'https://souldraft.github.io/ideaspace/app/';
const DESKTOP_APP = 'http://127.0.0.1:47123/';
const q = location.search;
const P = new URLSearchParams(q);
document.getElementById('page').textContent = P.get('title') || P.get('url') || P.get('text') || 'Your note';
const msg = document.getElementById('msg');

async function running() {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 1500);
  try { await fetch(DESKTOP_APP + 'api/ping', { mode: 'no-cors', cache: 'no-store', signal: ac.signal }); return true; }
  catch (e) { return false; } finally { clearTimeout(t); }
}

document.getElementById('retry').onclick = async () => {
  msg.textContent = 'Checking…';
  if (await running()) location.replace(DESKTOP_APP + q);
  else msg.textContent = 'Still not running. Start Ideaspace.exe and wait a few seconds.';
};
document.getElementById('web').onclick = () => location.replace(WEB_APP + q);
document.getElementById('opts').onclick = e => { e.preventDefault(); chrome.runtime.openOptionsPage(); };

// If Ideaspace starts while this page is open, carry on by itself.
setInterval(async () => { if (await running()) location.replace(DESKTOP_APP + q); }, 3000);
