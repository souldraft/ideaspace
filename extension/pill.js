// The small “+ Ideaspace” pill above text you select (more than three words). It only looks at your selection to know
// where to stand; nothing is read or sent until you click it.
globalThis.ideaspacePill = globalThis.ideaspacePill || (() => {
  let host = null, timer, off = true, seen = '';
  const check = async () => { try { const { pill = true, pillOff = [] } = await chrome.storage.sync.get(['pill', 'pillOff']), h = location.hostname; off = !pill || pillOff.some(x => h === x || h.endsWith('.' + x)); } catch { off = true; } if (off) hide(); };
  const hide = () => { if (host) host.remove(); host = null; };
  const words = s => (s.trim().match(/\S+/g) || []).length;
  function show() {
    const s = getSelection(), text = s ? String(s).trim() : '';
    if (off || !s.rangeCount || words(text) <= 3 || (globalThis.ideaspacePanel && globalThis.ideaspacePanel.isOpen())) return hide();
    const a = document.activeElement; if (a && (a.isContentEditable || /^(INPUT|TEXTAREA)$/.test(a.tagName))) return hide(); // writing, not reading
    if (host && text === seen) return; seen = text;
    const rects = s.getRangeAt(s.rangeCount - 1).getClientRects(), r = rects[rects.length - 1]; if (!r || r.bottom < 0 || r.top > innerHeight) return hide();
    hide(); host = document.createElement('ideaspace-clipper-pill');
    const css = { all: 'initial', position: 'fixed', left: Math.max(8, Math.min(innerWidth - 116, r.right - 54)) + 'px', top: (r.top >= 44 ? r.top - 36 : r.bottom + 8) + 'px', 'z-index': '2147483647', margin: '0', padding: '0', border: '0', background: 'none', overflow: 'visible', display: 'block' };
    for (const [k, v] of Object.entries(css)) host.style.setProperty(k, v, 'important');
    const root = host.attachShadow({ mode: 'closed' }), sheet = new CSSStyleSheet(), b = document.createElement('button');
    sheet.replaceSync('button{height:28px;padding:0 12px;border:1px solid #E3D8C6;border-radius:999px;background:#F6EFE4;color:#14110F;font:600 13px/26px "Ideaspace Inter",Inter,system-ui,"Segoe UI",sans-serif;white-space:nowrap;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.18)}button:hover{background:#fff}button:focus-visible{outline:2px solid #B93A0E;outline-offset:2px}@media (prefers-color-scheme:dark){button{background:#2A231C;color:#F3ECDF;border-color:#4A3F34}button:hover{background:#382F26}}');
    root.adoptedStyleSheets = [sheet]; b.type = 'button'; b.textContent = '+ Ideaspace'; b.title = 'Clip this quote to Ideaspace';
    b.addEventListener('pointerdown', e => e.preventDefault()); // keep the selection
    b.addEventListener('click', () => { const page = globalThis.ideaspaceRead(); hide(); try { chrome.runtime.sendMessage({ to: 'background', do: 'quote', page }).catch(() => {}); } catch { off = true; } });
    root.append(b); document.documentElement.append(host);
    try { host.popover = 'manual'; host.showPopover(); } catch { /* older browser */ }
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(show, 180); };
  const gone = () => { clearTimeout(timer); hide(); };
  addEventListener('pointerup', e => { if (e.target !== host) later(); }, true);
  addEventListener('keyup', e => { if (e.shiftKey || /^(Shift|a)$/i.test(e.key)) later(); }, true);
  addEventListener('pointerdown', e => { if (e.target !== host) { seen = ''; gone(); } }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') gone(); }, true);
  addEventListener('scroll', gone, { capture: true, passive: true });
  document.addEventListener('selectionchange', () => { const s = getSelection(); if (!s || s.isCollapsed) { seen = ''; hide(); } });
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'sync' && (c.pill || c.pillOff)) check(); });
  check();
  return { hide };
})();
