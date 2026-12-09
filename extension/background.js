// Ideaspace — Save to board (Chrome / Edge / Brave / Opera extension).
// It reads the page you're on only when you click the button, the shortcut or the right-click menu,
// then opens Ideaspace's own "Save to board" window. Your boards stay in Ideaspace; this extension stores
// nothing except your choice of where Ideaspace runs (website or Windows app).

const WEB_APP = 'https://souldraft.github.io/ideaspace/app/';
const DESKTOP_APP = 'http://127.0.0.1:47123/';

async function appBase() {
  const { target = 'web', custom = '' } = await chrome.storage.sync.get(['target', 'custom']);
  if (target === 'desktop') return DESKTOP_APP;
  if (target === 'custom' && /^https?:\/\/[^\s]+$/i.test(custom)) return custom.replace(/[?#].*$/, '');
  return WEB_APP;
}

// Is the Ideaspace Windows app running? A no-cors request needs no extra permission: it fails only if nothing answers.
async function desktopRunning() {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 1500);
  try { await fetch(DESKTOP_APP + 'api/ping', { mode: 'no-cors', cache: 'no-store', signal: ac.signal }); return true; }
  catch (e) { return false; } finally { clearTimeout(t); }
}

// Runs inside the page (same as the 📌 bookmark button): title, preview picture, description, selected text.
function readPage() {
  const d = document;
  const q = s => { const e = d.querySelector(s); return e ? (e.getAttribute('content') || '') : ''; };
  let img = q('meta[property="og:image"]') || q('meta[property="og:image:url"]') || q('meta[name="twitter:image"]') || q('meta[name="twitter:image:src"]');
  try { if (img) img = new URL(img, location.href).href; } catch (e) { img = ''; }
  let desc = q('meta[property="og:description"]') || q('meta[name="description"]') || q('meta[name="twitter:description"]');
  if (!desc) { const p = d.querySelector('article p, main p, p'); desc = p ? p.innerText : ''; }
  return { url: location.href, title: d.title || q('meta[property="og:title"]'), text: String(getSelection()), img, desc };
}

async function pageInfo(tab) {
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPage });
    if (r && r.result) return r.result;
  } catch (e) { /* Chrome's own pages and the Web Store can't be read */ }
  return { url: tab.url, title: tab.title };
}

async function openSave(p) {
  const web = /^https?:\/\//i.test(p.url || '');
  const q = new URLSearchParams({
    save: '1',
    url: web ? p.url : '',
    title: (p.title || '').slice(0, 300),
    text: (p.text || '').slice(0, 1500),
    img: /^https?:\/\//i.test(p.img || '') ? p.img.slice(0, 1500) : '',
    desc: (p.desc || '').replace(/\s+/g, ' ').trim().slice(0, 500)
  });
  if (p.kind) q.set('kind', p.kind);
  const width = 460, height = 720;
  let left, top;
  try { const w = await chrome.windows.getLastFocused(); left = Math.max(0, (w.left || 0) + (w.width || 1280) - width - 40); top = (w.top || 0) + 80; } catch (e) { /* use defaults */ }
  const base = await appBase();
  let url = base + '?' + q;
  // Windows app chosen but not running: show a page that explains it instead of Chrome's "can't be reached".
  if (base === DESKTOP_APP && !(await desktopRunning())) url = chrome.runtime.getURL('notrunning.html') + '?' + q;
  try { await chrome.windows.create({ url, type: 'popup', width, height, left, top, focused: true }); }
  catch (e) { await chrome.windows.create({ url, type: 'popup', width, height, focused: true }); } // e.g. position off-screen on another monitor
}

chrome.action.onClicked.addListener(async tab => openSave(await pageInfo(tab)));

chrome.runtime.onInstalled.addListener(details => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'page', title: 'Save page to Ideaspace', contexts: ['page'] });
    chrome.contextMenus.create({ id: 'selection', title: 'Save “%s” to Ideaspace', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'link', title: 'Save link to Ideaspace', contexts: ['link'] });
    chrome.contextMenus.create({ id: 'image', title: 'Save picture to Ideaspace', contexts: ['image'] });
  });
  if (details.reason === 'install') chrome.runtime.openOptionsPage();
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'link') return openSave({ url: info.linkUrl, title: '' });
  if (info.menuItemId === 'image' && /^https?:\/\//i.test(info.srcUrl || '')) return openSave({ url: info.srcUrl, title: tab && tab.title, kind: 'image' });
  const p = await pageInfo(tab);
  if (info.menuItemId === 'selection') p.text = info.selectionText || p.text;
  else if (info.menuItemId === 'page') p.text = '';
  openSave(p);
});
