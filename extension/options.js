const $ = id => document.getElementById(id), radios = [...document.querySelectorAll('input[name=t]')], custom = $('custom'), ok = $('ok');
const EVERY = { origins: ['http://*/*', 'https://*/*'] };
let timer;
function flash(msg) { ok.textContent = msg; ok.scrollIntoView({ block: 'nearest' }); clearTimeout(timer); timer = setTimeout(() => { ok.textContent = ''; }, 4000); }
const apply = () => chrome.runtime.sendMessage({ to: 'background', do: 'register' }).catch(() => {}); // the pill and your own address start working at once

async function store() {
  const target = (radios.find(r => r.checked) || {}).value || 'web', url = custom.value.trim();
  if (target === 'new' && !(await chrome.permissions.request({ origins: ['https://getideaspace.com/*'] }).catch(() => false))) return flash('Chrome needs your OK for getideaspace.com. Choose it again to be asked.');
  if (target === 'custom') {
    let at; try { at = new URL(url); } catch { at = null; }
    if (!at || !/^https?:$/.test(at.protocol)) return flash('Type the address of your Ideaspace (https://…)');
    // Chrome asks you once whether the extension may use that address (asked first: it must follow your click directly)
    if (!(await chrome.permissions.request({ origins: [at.origin + '/*'] }).catch(() => false))) return flash('Chrome needs your OK for that address. Choose it again to be asked.');
  }
  await chrome.storage.sync.set({ target, custom: url }); await apply(); flash('Saved ✓');
}
async function storePill(e) {
  if (e.target === $('pillEverywhere') && e.target.checked && !(await chrome.permissions.request(EVERY).catch(() => false))) { e.target.checked = false; return flash('The pill stays on pages where you have opened the panel.'); }
  const sites = [...new Set($('pillOff').value.split(/[\s,]+/).map(x => x.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^\*?\.|[/:?#].*$/g, '').replace(/^www\./, '')).filter(x => /^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(x)))].slice(0, 200);
  $('pillOff').value = sites.join('\n');
  await chrome.storage.sync.set({ pill: $('pill').checked, pillEverywhere: $('pillEverywhere').checked, pillOff: sites });
  if (e.target === $('pillEverywhere') && !e.target.checked) await chrome.permissions.remove(EVERY).catch(() => {}); // give the permission back
  $('pillEverywhere').disabled = !$('pill').checked; await apply(); flash('Saved ✓');
}
(async () => {
  const s = await chrome.storage.sync.get({ target: 'web', custom: '', pill: true, pillEverywhere: false, pillOff: [] });
  radios.forEach(r => { r.checked = r.value === s.target; }); custom.value = s.custom;
  $('pill').checked = s.pill; $('pillEverywhere').checked = s.pillEverywhere && await chrome.permissions.contains(EVERY); $('pillEverywhere').disabled = !s.pill; $('pillOff').value = s.pillOff.join('\n');
})();
radios.forEach(r => r.addEventListener('change', store));
custom.addEventListener('change', () => { radios.find(r => r.value === 'custom').checked = true; store(); });
['pill', 'pillEverywhere', 'pillOff'].forEach(id => $(id).addEventListener('change', storePill));

/* The shortcut belongs to the browser: an extension can show it, but only you can change it, on the browser's own page. */
async function showKey() {
  const key = ((await chrome.commands.getAll()).find(c => c.name === '_execute_action') || {}).shortcut || '';
  $('keyNow').textContent = key || 'No shortcut yet';
  $('keyHelp').textContent = key ? 'Saves the page you are on. To change it, press the button and click the pencil next to Ideaspace.' : 'Another extension may use Alt+Shift+S. Press the button and click the pencil next to Ideaspace to choose one.';
  if (key) { const k = document.createElement('kbd'); k.textContent = key; $('keyList').replaceChildren(k); } else $('keyList').textContent = 'the shortcut you choose above';
}
$('keyChange').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }).catch(() => flash('Type chrome://extensions/shortcuts in the address bar.')));
document.addEventListener('visibilitychange', () => { if (!document.hidden) showKey(); }); // back from the browser's page
addEventListener('focus', showKey); showKey();
$('marks').addEventListener('click', () => chrome.runtime.sendMessage({ to: 'background', do: 'bookmarks' }).catch(() => {}));
