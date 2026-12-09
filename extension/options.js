const radios = [...document.querySelectorAll('input[name=t]')], custom = document.getElementById('custom'), ok = document.getElementById('ok');
let timer;
function flash(msg) { ok.textContent = msg; clearTimeout(timer); timer = setTimeout(() => { ok.textContent = ''; }, 2500); }
function store() {
  const target = (radios.find(r => r.checked) || {}).value || 'web';
  const url = custom.value.trim();
  if (target === 'custom' && !/^https?:\/\/\S+$/i.test(url)) return flash('Type the address of your Ideaspace (https://…)');
  chrome.storage.sync.set({ target, custom: url }, () => flash('Saved ✓'));
}
chrome.storage.sync.get(['target', 'custom'], ({ target = 'web', custom: c = '' }) => {
  radios.forEach(r => { r.checked = r.value === target; });
  custom.value = c;
});
radios.forEach(r => r.addEventListener('change', store));
custom.addEventListener('change', () => { radios.find(r => r.value === 'custom').checked = true; store(); });
