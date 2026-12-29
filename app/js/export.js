// Ideaspace — export as picture or document. Loaded as a classic script, in order, by index.html (all files share one global scope).
/* --- Export: the board as PDF / PNG / SVG, or as a document (Word, Markdown, text, web page) --- */
function safeName(t) { return (t || 'Ideaspace board').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Ideaspace board'; }
function downloadBlob(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function openExport() {
  let from = document.activeElement && document.activeElement.closest && document.activeElement.closest('button') || $('#exportBtn'); // #80: what opened Export says “Exported ✓”
  if (from && from.closest('#moreMenu')) from = $('#moreBtn'); // from the ··· menu: on the ··· button, which stays in view
  if (cur === 'unsorted' && !children('unsorted').length) return toast('Nothing to export here yet');
  if (!children(cur).length) return toast('This board is empty — add something first.');
  const subs = h('input', { type: 'checkbox', checked: localStorage.getItem('ideaspace.exportSubs') === '1' });
  subs.addEventListener('change', () => { try { localStorage.setItem('ideaspace.exportSubs', subs.checked ? '1' : '0'); } catch {} });
  const hasSubs = children(cur).some(c => c.type === 'board');
  const hasFrames = framesOf(cur).length > 0;
  let close;
  const row = (icon, title, sub, fn, disabled) => h('button', { class: 'xrow', disabled: !!disabled, onclick: async () => { close(); try { await fn(); doneFlash(from, 'Exported ✓'); } catch (e) { console.error(e); toast('Sorry, that export didn’t work: ' + (e.message || e)); } } },
    h('span', { class: 'xi' }, icon), h('span', {}, h('b', {}, title), sub ? h('small', {}, sub) : null));
  const name = safeName(boardTitle(cur));
  close = modal('Export “' + boardTitle(cur) + '”', h('div', { class: 'xmenu' },
    h('div', { class: 'tsec' }, 'THE BOARD AS IT LOOKS'),
    row('📄', 'PDF — whole board', 'Everything on one page', () => { const b = contentBounds(); if (b) printSlides([b]); }),
    row('🎞️', 'PDF — slides', hasFrames ? `One page per frame (${framesOf(cur).length} slide${framesOf(cur).length === 1 ? "" : "s"})` : 'Add Frames (F) to make slides', () => printSlides(slidesFor()), !hasFrames),
    row('🖼️', 'PNG picture', 'Good for sharing in chats', () => exportPicture('png', 1)),
    row('✨', 'PNG picture — high quality', '3× sharper, for printing and zooming', () => exportPicture('png', 3)),
    row('📐', 'SVG', 'Stays sharp at any size · opens in any browser', () => exportPicture('svg', 1)),
    h('div', { class: 'tsec' }, 'AS A DOCUMENT (TOP TO BOTTOM)'),
    hasSubs ? h('label', { class: 'agree plain', style: 'margin:0 0 6px' }, subs, h('span', {}, 'Include the boards inside this board')) : null,
    row('📝', 'Word document (.docx)', 'Headings, coloured notes, pictures, links, checklists, mind maps as outlines', async () => downloadBlob(await toDocx(docBlocks(cur, subs.checked)), name + '.docx')),
    row('🌐', 'Web page (.html)', 'A tidy page with contents, pictures and the board — open anywhere', async () => downloadBlob(new Blob([await toHtmlDoc(docBlocks(cur, subs.checked), boardTitle(cur))], { type: 'text/html' }), name + '.html')),
    row('Ⓜ️', 'Markdown (.md)', 'For Notion, Obsidian, GitHub and notes apps', () => downloadBlob(new Blob([toMarkdown(docBlocks(cur, subs.checked))], { type: 'text/markdown' }), name + '.md')),
    row('🔤', 'Plain text (.txt)', 'Just the words', () => downloadBlob(new Blob([toText(docBlocks(cur, subs.checked))], { type: 'text/plain' }), name + '.txt'))));
}

/* The board as a picture: the cards are drawn into an SVG, which also becomes the PNG. */
async function inlineImage(src) {
  if (!src || /^data:/.test(src)) return src;
  try {
    const blob = /^https?:/i.test(src) ? await pictureBlob(src) : await (await fetch(src)).blob(); if (!/^image\//.test(blob.type)) return null;
    return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(blob); });
  } catch { return null; }
}
/* #157: a picture can't open files, so Ideaspace's fonts are put inside it. Kept after the first time; if one can't be read,
   the picture is made with the computer's own fonts, as before. */
const EXPORT_FONTS = new Map();
async function fontData(file) {
  if (EXPORT_FONTS.has(file)) return EXPORT_FONTS.get(file);
  try {
    const r = await fetch('vendor/fonts/' + file); if (!r.ok) return null;
    const blob = new Blob([await r.arrayBuffer()], { type: 'font/woff2' });
    const d = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
    EXPORT_FONTS.set(file, d); return d;
  } catch { return null; }
}
async function fontsInside(css) {
  const re = /url\((["']?)[^"')]*\/fonts\/([\w.-]+\.woff2)\1\)/g, files = [...new Set([...css.matchAll(re)].map(m => m[2]))];
  const got = Object.fromEntries(await Promise.all(files.map(async f => [f, await fontData(f)])));
  return css.replace(re, (all, q, f) => got[f] ? `url("${got[f]}")` : all);
}
async function boardSvg() {
  const b = contentBounds(); if (!b) throw new Error('the board is empty');
  const W = Math.ceil(b.w), H = Math.ceil(b.h);
  const cl = snapshotCanvas();
  cl.style.transform = `translate(${-b.x}px,${-b.y}px)`; cl.style.transformOrigin = '0 0';
  cl.querySelectorAll('.lk-top img').forEach(im => im.remove()); // site icons: most sites don't allow copying them
  await Promise.all([...cl.querySelectorAll('img')].map(async im => { const d = await inlineImage(im.getAttribute('src')); if (d) im.setAttribute('src', d); else im.remove(); }));
  cl.querySelectorAll('a').forEach(a => a.removeAttribute('href'));
  // the app's styles: from its stylesheet (css/app.css) and any <style> on the page
  const css = await fontsInside([...document.styleSheets].map(sh => { try { return [...sh.cssRules].map(r => r.cssText).join('\n'); } catch { return ''; } }).join('\n').replace(/]]>/g, ''));
  const cs = getComputedStyle($('#wrap')), bs = getComputedStyle(document.body);
  // #122: a background someone picked is in the picture too, with its texture lined up as on the board and readable ink
  const bg = canvasBgOf(cur); let attrs = '', paint = '';
  if (bg.set) {
    const t = getComputedStyle(canvas()), move = bg.pat === 'plain' ? '' : t.backgroundPosition.split(',').map(p => { const [x, y] = p.trim().split(/\s+/).map(parseFloat); return `${(x || 0) - b.x}px ${(y || 0) - b.y}px`; }).join(',');
    attrs = ` data-export="1" data-tone="${bg.ink}" data-ink="${bg.ink}"`; cl.style.backgroundImage = 'none';
    paint = `--cbg:${bg.colour};background-color:${bg.colour};` + (bg.pat === 'plain' ? '' : `background-image:${t.backgroundImage.replace(/"/g, "'")};background-size:${t.backgroundSize};background-position:${move};`);
  }
  const html = new XMLSerializer().serializeToString(cl);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml"${attrs} style="position:relative;width:${W}px;height:${H}px;overflow:hidden;${paint || `background:${cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#f4f2ee' : cs.backgroundColor};`}font-family:${bs.fontFamily.replace(/"/g, "'")};font-size:${bs.fontSize};line-height:${(parseFloat(bs.lineHeight) / parseFloat(bs.fontSize)) || 'normal'};color:${bs.color}"><style><![CDATA[${css}]]></style>${html}</div></foreignObject></svg>`;
  return { svg, W, H };
}
async function exportPicture(fmt, scale) {
  toast('Making the picture…');
  const name = safeName(boardTitle(cur));
  if (fmt === 'svg') return downloadBlob(new Blob([(await boardSvg()).svg], { type: 'image/svg+xml' }), name + '.svg');
  const { canvas: c, k } = await renderBoard(scale);
  const blob = await new Promise(res => c.toBlob(res, 'image/png'));
  if (!blob) throw new Error('the picture is too big for this browser');
  downloadBlob(blob, name + (scale > 1 ? ' (high quality)' : '') + '.png');
  if (k < scale) toast('The board is very large, so the picture was made a little smaller.');
}

/* The board as a document: cards in reading order (slides first, then top-to-bottom, left-to-right). */
function docBlocks(boardId, withSubs, depth = 0, seen = new Set(), only = null) { // only: a Set of card ids (#37 Copy for AI), or the whole board
  const out = []; if (seen.has(boardId)) return out; seen.add(boardId);
  const H = n => Math.min(depth + n, 4);
  const has = c => c.type === 'note' ? !!((c.text || '').trim() || (c.title || '').trim() || (c.sub || '').trim()) : c.type === 'shape' ? !!(c.text || '').trim() : c.type === 'link' ? !!c.url : c.type === 'todo' ? !!(c.title || (c.items || []).some(i => (i.t || '').trim())) : c.type === 'image' ? !!c.src : c.type === 'board';
  const kids = children(boardId).filter(c => c.type !== 'draw' && c.type !== 'frame' && has(c) && (!only || only.has(c.id)));
  const ids = new Set(kids.map(c => c.id));
  const pos = c => ({ x: c.x || 0, y: c.y || 0, w: c.w || 200, h: c.h || 100 });
  const order = list => list.slice().sort((a, b) => Math.round(pos(a).y / 60) - Math.round(pos(b).y / 60) || pos(a).x - pos(b).x);
  // connections become an outline: a mind map reads as a tree
  const nb = {}, indeg = {}, outs = {}; kids.forEach(c => { nb[c.id] = []; indeg[c.id] = 0; outs[c.id] = 0; });
  Object.values(S.conns).forEach(k => { if (!ids.has(k.from) || !ids.has(k.to)) return; nb[k.from].push({ id: k.to, via: k.label || '' }); nb[k.to].push({ id: k.from, via: k.label || '' }); outs[k.from]++; if (k.head !== 'none') indeg[k.to]++; });
  const comp = {}; kids.forEach(c => { if (comp[c.id]) return; const stack = [c.id], m = []; comp[c.id] = m; while (stack.length) { const x = stack.pop(); m.push(x); nb[x].forEach(n => { if (!comp[n.id]) { comp[n.id] = m; stack.push(n.id); } }); } });
  const rootOf = id => comp[id].slice().sort((a, b) => indeg[a] - indeg[b] || outs[b] - outs[a] || nb[b].length - nb[a].length || (order([S.cards[a], S.cards[b]])[0].id === a ? -1 : 1))[0];
  const done = new Set(), later = [];
  const block = (c, lvl, via) => {
    const b = { card: c.type, lvl, via, color: c.color, id: c.id };
    if (c.type === 'note' || c.type === 'shape') {
      const lines = (c.text || '').trim().split('\n'), titled = c.type === 'note' && lines.length > 1 && lines[0].trim().length <= 70 && /^[\p{Lu}\p{N}\p{Extended_Pictographic}•\-*#>]/u.test(lines.slice(1).join('\n').trim());
      b.head = lines[0].trim(); b.rest = lines.slice(1).join('\n').trim(); b.titled = titled;
      if (c.type === 'note' && (c.title || '').trim()) { b.head = c.title.trim(); b.rest = (c.text || '').trim(); b.titled = true; }
    } else if (c.type === 'link') { b.head = c.title || hostOf(c.url) || c.url; b.url = c.url; b.desc = (c.desc || '').trim(); b.rest = (c.text || '').trim(); b.img = picSrc(c.img); }
    else if (c.type === 'todo') { b.head = c.title || 'To-do list'; b.items = (c.items || []).filter(i => (i.t || '').trim()); b.titled = true; }
    else if (c.type === 'image') { b.head = (c.text || '').trim(); b.img = picSrc(c.src); }
    else if (c.type === 'board') { const n = children(c.id).filter(x => x.type !== 'draw').length; b.head = (c.icon ? c.icon + ' ' : '📁 ') + (c.title || 'Untitled board'); b.n = n; if (withSubs && n) later.push(c); }
    if ((c.type === 'link' || c.type === 'image') && (c.heading || '').trim()) b.kicker = c.heading.trim();
    if (['note', 'link', 'image'].includes(c.type) && (c.sub || '').trim()) { b.rest = [c.sub.trim(), b.rest].filter(Boolean).join('\n'); if (c.type === 'note') b.titled = true; }
    return b;
  };
  const emit = (id, lvl, via) => {
    if (done.has(id)) return; done.add(id);
    out.push(block(S.cards[id], lvl, via));
    order(nb[id].filter(n => !done.has(n.id)).map(n => S.cards[n.id])).forEach(c => emit(c.id, lvl + 1, nb[id].find(n => n.id === c.id).via));
  };
  const place = list => order(list).forEach(c => { if (!done.has(c.id)) emit(comp[c.id].length > 1 ? rootOf(c.id) : c.id, 0, ''); });
  const frames = framesOf(boardId);
  const inFrame = (c, f) => { const p = pos(c), cx = p.x + p.w / 2, cy = p.y + p.h / 2; return cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h; };
  frames.forEach((f, i) => {
    const members = kids.filter(c => !done.has(c.id) && inFrame(c, f)); if (!members.length) return;
    out.push({ h: H(2), text: `Slide ${i + 1}${f.title ? ': ' + f.title : ''}` }); place(members);
  });
  const rest = kids.filter(c => !done.has(c.id));
  if (frames.length && rest.length && out.some(b => b.h)) out.push({ h: H(2), text: 'More on this board' });
  place(rest);
  later.forEach(c => { const inner = docBlocks(c.id, true, depth + 1, seen); if (inner.length) out.push({ h: H(2), text: (c.icon ? c.icon + ' ' : '') + (c.title || 'Untitled board'), board: true }, ...inner); });
  if (depth === 0) out.unshift({ h: 1, text: boardTitle(boardId) });
  return out;
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function toMarkdown(blocks, plain) { // plain: no \ before * _ [ ], easier to read (#37)
  const L = [], md = t => plain ? String(t) : String(t).replace(/([\\`*_<>[\]])/g, '\\$1');
  blocks.forEach(b => {
    if (b.h) return L.push('', '#'.repeat(b.h) + ' ' + md(b.text), '');
    let head = b.card === 'link' ? (safeUrl(b.url) ? `[${md(b.head)}](${safeUrl(b.url)})` : md(b.head)) : b.card === 'image' ? (/^https?:/.test(b.img) ? `![${md(b.head)}](${b.img})` : `*(picture${b.head ? ': ' + md(b.head) : ''})*`) : md(b.head);
    if (b.card === 'board') head = `${md(b.head)} — ${b.n ? plural(b.n, 'card') : 'empty'}`;
    if (b.kicker && b.lvl) head = `**${md(b.kicker)}** — ` + head;
    if (b.via) head = `*${md(b.via)}:* ` + head;
    const extra = [];
    if (b.desc) extra.push('*' + md(b.desc.replace(/\n/g, ' ')) + '*  ');
    if (b.rest) extra.push(...md(b.rest).split('\n').map(l => l + '  '));
    if (b.items) extra.push(...b.items.map(i => `- [${i.d ? 'x' : ' '}] ${md(i.t)}`));
    if (b.lvl === 0 && b.kicker) L.push('', '#### ' + md(b.kicker));
    if (b.lvl === 0) { const bold = b.titled || b.card === 'link'; L.push('', bold ? `**${head}**` : head + (extra.length ? '  ' : '')); if (extra.length) L.push(...(bold ? [''] : []), ...extra); L.push(''); }
    else { const ind = '  '.repeat(b.lvl - 1); L.push(`${ind}- ${head}`, ...extra.map(l => `${ind}  ${l}`)); }
  });
  return L.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
function toText(blocks) {
  const L = [];
  blocks.forEach(b => {
    if (b.h) return L.push('', b.h === 1 ? b.text.toUpperCase() : b.text, (b.h === 1 ? '=' : '-').repeat(Math.min(60, [...b.text].length)), '');
    let head = b.card === 'image' ? '[picture' + (b.head ? ': ' + b.head : '') + ']' : b.card === 'board' ? `${b.head} — ${b.n ? plural(b.n, 'card') : 'empty'}` : b.head;
    if (b.kicker) head = b.kicker + ' — ' + head;
    if (b.via) head = b.via + ': ' + head;
    const extra = [];
    if (b.url) extra.push(b.url);
    if (b.desc) extra.push(b.desc);
    if (b.rest) extra.push(...b.rest.split('\n'));
    if (b.items) extra.push(...b.items.map(i => (i.d ? '[x] ' : '[ ] ') + i.t));
    if (b.lvl === 0) L.push(head, ...extra, '');
    else { const ind = '    '.repeat(b.lvl - 1); L.push(ind + '• ' + head, ...extra.map(l => ind + '  ' + l)); }
  });
  return L.join('\n').replace(/\n{3,}/g, '\n\n').trim().replace(/\n/g, '\r\n') + '\r\n';
}
const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

/* pictures for documents: the board itself, and each image turned into PNG/JPEG bytes */
async function renderBoard(scale) {
  const { svg, W, H } = await boardSvg();
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
  const k = Math.max(0.1, Math.min(scale, 16000 / W, 16000 / H, Math.sqrt(120e6 / (W * H))));
  const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  const g = c.getContext('2d'); g.scale(k, k); g.drawImage(img, 0, 0, W, H);
  return { canvas: c, W, H, k };
}
async function picture(src, maxW = 1400) { // → { url, bytes, ext, w, h } or null
  try {
    const d = await inlineImage(src); if (!d) return null;
    const img = new Image(); img.src = d; await img.decode();
    const k = Math.min(1, maxW / img.naturalWidth), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const jpg = /^data:image\/jpe?g/.test(d), url = c.toDataURL(jpg ? 'image/jpeg' : 'image/png', 0.9);
    return { url, bytes: Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0)), ext: jpg ? 'jpeg' : 'png', w: c.width, h: c.height };
  } catch { return null; }
}
async function boardPicture(maxW = 1600) {
  try { const r = await renderBoard(Math.min(2, maxW / (contentBounds()?.w || maxW))); const url = r.canvas.toDataURL('image/png');
    return { url, bytes: Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0)), ext: 'png', w: r.canvas.width, h: r.canvas.height }; } catch { return null; }
}
function noteHex(col) { const v = NOTE_COLORS[col]; return v && v !== '#ffffff' ? v : null; }

async function toHtmlDoc(blocks, title) {
  toast('Making the web page…');
  const overview = await boardPicture(1800);
  const cards = blocks.filter(b => b.card).length, toc = blocks.filter(b => b.h === 2 || b.h === 3);
  const lines = t => esc(t).replace(/\n/g, '<br>');
  const body = blocks.map(b => {
    if (b.h === 1) return '';
    if (b.h) return `<h${b.h} id="s${blocks.indexOf(b)}">${esc(b.text)}</h${b.h}>`;
    const via = b.via ? `<span class="via">${esc(b.via)}</span>` : '';
    let inner = '';
    if (b.card === 'note' || b.card === 'shape') inner = b.titled ? `<b class="ttl">${esc(b.head)}</b>${b.rest ? `<p>${lines(b.rest)}</p>` : ''}` : `<p>${lines(b.head)}${b.rest ? '<br>' + lines(b.rest) : ''}</p>`;
    else if (b.card === 'link') inner = `${b.img && b.lvl === 0 ? `<a class="lkimg" href="${esc(safeUrl(b.url) || '#')}"><img src="${esc(b.img)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></a>` : ''}<div class="host">${esc(hostOf(b.url))}</div><a class="ttl" href="${esc(safeUrl(b.url) || '#')}">${esc(b.head)}</a>${b.desc ? `<p class="desc">${lines(b.desc)}</p>` : ''}${b.rest ? `<p>${lines(b.rest)}</p>` : ''}`;
    else if (b.card === 'todo') { const n = b.items.filter(i => i.d).length; inner = `<b class="ttl">${esc(b.head)}</b><span class="prog">${n}/${b.items.length}</span><ul class="checks">${b.items.map(i => `<li class="${i.d ? 'done' : ''}"><span class="box">${i.d ? '✓' : ''}</span>${esc(i.t)}</li>`).join('')}</ul>`; }
    else if (b.card === 'image') inner = `${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy">` : `<p>${PIC_MISSING}</p>`}${b.head ? `<div class="cap">${esc(b.head)}</div>` : ''}`;
    if (b.kicker) inner = `<b class="ttl">${esc(b.kicker)}</b>` + inner;
    else if (b.card === 'board') inner = `<b class="ttl">${esc(b.head)}</b><span class="prog">${b.n ? plural(b.n, 'card') : 'empty'}</span>`;
    const bg = b.card === 'note' && noteHex(b.color) ? ` style="background:${noteHex(b.color)}"` : '';
    return `<div class="item lvl${Math.min(b.lvl, 6)}${b.lvl ? ' branch' : ''}" style="--l:${b.lvl}">${via}<div class="card ${b.card}"${bg}>${inner}</div></div>`;
  }).join('\n');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>
*{box-sizing:border-box}body{margin:0;font:16px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#24221f;background:#f4f2ee}
header{background:#fff;border-bottom:1px solid #e6e1da;padding:40px 24px 28px}header .in,main{max-width:1060px;margin:0 auto}
header .brand{font-size:13px;color:#d9480f;font-weight:700;letter-spacing:.06em;text-transform:uppercase}h1{font-size:40px;line-height:1.15;margin:8px 0 6px}
.meta{color:#8a8580;font-size:14px}main{display:grid;grid-template-columns:220px 1fr;gap:40px;padding:32px 24px 80px}
nav{position:sticky;top:24px;align-self:start;font-size:14px}nav b{display:block;color:#8a8580;font-size:12px;letter-spacing:.06em;margin-bottom:8px}nav a{display:block;color:#5d5953;text-decoration:none;padding:4px 10px;border-left:2px solid #e6e1da}nav a:hover{color:#d9480f;border-color:#d9480f}nav a.h3{padding-left:22px;font-size:13px}
.doc{min-width:0}details.ov{background:#fff;border:1px solid #e6e1da;border-radius:14px;padding:12px 16px;margin-bottom:28px}details.ov summary{cursor:pointer;font-weight:600;color:#5d5953}details.ov img{width:100%;margin-top:12px;border-radius:8px;border:1px solid #eee}
h2{font-size:26px;margin:40px 0 14px;padding-bottom:6px;border-bottom:2px solid #e6e1da}h3{font-size:20px;margin:30px 0 12px}h4{font-size:17px;margin:24px 0 10px}
.item{margin:0 0 14px calc(var(--l) * 34px);position:relative}.item.branch{margin-bottom:8px}.item.branch::before{content:'';position:absolute;left:-22px;top:-10px;width:16px;height:32px;border-left:2px solid #cfc8bf;border-bottom:2px solid #cfc8bf;border-bottom-left-radius:10px}
.card{background:#fff;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,.08),0 4px 14px rgba(0,0,0,.04);padding:14px 18px;overflow:hidden}.branch .card{padding:8px 14px}
.card p{margin:4px 0 0}.ttl{display:block;font-weight:700;font-size:17px;color:inherit}.via{display:inline-block;font-size:12px;color:#8a8580;background:#ebe7e1;border-radius:6px;padding:0 8px;margin-bottom:4px}
.link .lkimg{display:block;margin:-14px -18px 12px}.link .lkimg img{width:100%;max-height:220px;object-fit:cover;object-position:top;display:block}.link{max-width:560px}.link a.ttl{color:#d9480f;text-decoration:none}.link a.ttl:hover{text-decoration:underline}.host{font-size:13px;color:#8a8580}.desc{color:#5d5953}
.prog{float:right;font-size:13px;color:#8a8580;margin-top:-24px}.checks{list-style:none;padding:0;margin:8px 0 0}.checks li{display:flex;gap:10px;align-items:center;padding:3px 0}.checks .box{width:18px;height:18px;border:2px solid #b9b2a9;border-radius:5px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;color:#fff;flex:none}.checks li.done{color:#8a8580;text-decoration:line-through}.checks li.done .box{background:#f15a24;border-color:#f15a24}
.image{padding:0;width:fit-content;max-width:min(100%,460px)}.image img{display:block;max-width:100%;max-height:420px}.image .cap{padding:8px 16px;color:#5d5953;font-size:14px}.board{background:#fbfaf8;border:1px dashed #d8d2c9;box-shadow:none}
footer{text-align:center;color:#a39e97;font-size:13px;padding:0 0 40px}
@media (max-width:820px){main{grid-template-columns:1fr}nav{display:none}h1{font-size:30px}}
@media print{body{background:#fff}nav,details.ov summary{display:none}main{display:block}.card{box-shadow:none;border:1px solid #ddd;break-inside:avoid}}
</style></head><body>
<header><div class="in"><div class="brand">Ideaspace</div><h1>${esc(title)}</h1><div class="meta">${plural(cards, 'card')} · exported ${esc(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }))}</div></div></header>
<main><nav>${toc.length ? '<b>CONTENTS</b>' + toc.map(b => `<a class="h${b.h}" href="#s${blocks.indexOf(b)}">${esc(b.text)}</a>`).join('') : ''}</nav>
<div class="doc">${overview ? `<details class="ov" open><summary>The board</summary><img src="${overview.url}" alt="The whole board"></details>` : ''}
${body}</div></main><footer>Made with Ideaspace</footer></body></html>`;
}

/* A real .docx (Word, Google Docs, LibreOffice, Pages) — written by hand: a small zip of XML files and pictures. */
async function toDocx(blocks) {
  toast('Making the Word document…');
  const x = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const rels = [], media = {}; let pic = 0;
  const run = (t, o = {}) => `<w:r><w:rPr>${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}${o.s ? '<w:strike/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}${o.sz ? `<w:sz w:val="${o.sz}"/>` : ''}${o.u ? '<w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
  const para = (runs, o = {}) => `<w:p><w:pPr>${o.style ? `<w:pStyle w:val="${o.style}"/>` : ''}${o.keep ? '<w:keepNext/>' : ''}${o.box ? `<w:pBdr><w:top w:val="single" w:sz="4" w:space="6" w:color="${o.box}"/><w:left w:val="single" w:sz="4" w:space="8" w:color="${o.box}"/><w:bottom w:val="single" w:sz="4" w:space="6" w:color="${o.box}"/><w:right w:val="single" w:sz="4" w:space="8" w:color="${o.box}"/></w:pBdr>` : ''}${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}<w:spacing w:before="${o.before || 0}" w:after="${o.after == null ? 120 : o.after}"/>${o.ind != null ? `<w:ind w:left="${o.ind}"${o.hang ? ` w:hanging="${o.hang}"` : ''}${o.box ? ` w:right="180"` : ''}/>` : ''}${o.center ? '<w:jc w:val="center"/>' : ''}</w:pPr>${runs}</w:p>`;
  const link = (text, url) => { const id = 'rId' + (rels.length + 10); rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${x(url)}" TargetMode="External"/>`); return `<w:hyperlink r:id="${id}">${run(text, { color: 'D9480F', u: true, b: true })}</w:hyperlink>`; };
  const image = (p, maxPx) => {
    pic++; const id = 'rId' + (rels.length + 10), name = `image${pic}.${p.ext}`; media['word/media/' + name] = p.bytes;
    rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${name}"/>`);
    const k = Math.min(1, maxPx / p.w), cx = Math.round(p.w * k * 9525), cy = Math.round(p.h * k * 9525);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${pic}" name="Picture ${pic}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${pic}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };
  const pics = await Promise.all(blocks.map(b => b.img && (b.card === 'image' || b.lvl === 0) ? picture(b.img, 1200) : null));
  const overview = await boardPicture(1600);
  const out = [];
  blocks.forEach((b, i) => {
    if (b.h === 1) {
      out.push(para(run(b.text), { style: 'Title' }), para(run(`${plural(blocks.filter(z => z.card).length, 'card')} · exported from Ideaspace on ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}`, { color: '8A8580', sz: 20 }), { after: 240 }));
      if (overview) out.push(para(image(overview, 640), { center: true, after: 320 }));
      return;
    }
    if (b.h) return out.push(para(run(b.text), { style: 'Heading' + b.h }));
    const L = b.lvl, ind = L ? 300 + (L - 1) * 420 : 0, sub = L ? ind + 260 : 0;
    const fill = b.card === 'note' && L === 0 ? (noteHex(b.color) || 'F7F5F2').replace('#', '').toUpperCase() : null;
    const boxed = fill ? { fill, box: fill === 'F7F5F2' ? 'E6E1DA' : fill, ind: 180 } : {};
    const viaRun = b.via ? run(b.via + ':  ', { i: true, color: '8A8580' }) : '';
    const bullet = L ? run('•  ', { color: 'B0A89E' }) : '';
    const headOpt = L ? { ind: sub, hang: 260, after: 60 } : { ...boxed, after: b.rest || b.items || b.desc ? 40 : 200, keep: true };
    const restOpt = L ? { ind: sub, after: 60 } : { ...boxed, after: 40 };
    const restLines = (t, o = {}) => t.split('\n').map((l, j, a) => para(run(l, o), { ...restOpt, after: j === a.length - 1 && !L ? 200 : restOpt.after })).join('');
    if (b.card === 'note' || b.card === 'shape') { out.push(para(bullet + viaRun + run(b.head, { b: b.titled }), headOpt)); if (b.rest) out.push(restLines(b.rest)); }
    else if (b.card === 'link') {
      if (b.kicker) out.push(para(bullet + run(b.kicker, { b: true, sz: 24 }), { ...headOpt, after: 40, keep: true }));
      if (pics[i]) out.push(para(image(pics[i], L ? 260 : 420), { ind: L ? sub : 0, after: 80, keep: true }));
      out.push(para(bullet + viaRun + (safeUrl(b.url) ? link(b.head, b.url) : run(b.head, { b: true })), { ...headOpt, after: 0, keep: true }));
      out.push(para(run(hostOf(b.url) || b.url, { color: '8A8580', sz: 18 }), { ind: L ? sub : 0, after: b.desc || b.rest ? 40 : 200 }));
      if (b.desc) out.push(para(run(b.desc, { i: true, color: '5D5953' }), { ind: L ? sub : 0, after: b.rest ? 40 : 200 }));
      if (b.rest) out.push(b.rest.split('\n').map(l => para(run(l), { ind: L ? sub : 0, after: 60 })).join('') + (L ? '' : para('', { after: 80 })));
    }
    else if (b.card === 'todo') {
      const n = b.items.filter(z => z.d).length;
      out.push(para(bullet + viaRun + run(b.head, { b: true }) + run(`   ${n}/${b.items.length} done`, { color: '8A8580', sz: 18 }), { ind: L ? sub : 0, hang: L ? 260 : 0, after: 60, keep: true }));
      b.items.forEach((it, j) => out.push(para(run(it.d ? '☑  ' : '☐  ', { color: it.d ? 'F15A24' : '8A8580' }) + run(it.t, { s: it.d, color: it.d ? '8A8580' : null }), { ind: (L ? sub : 0) + 300, after: j === b.items.length - 1 ? 200 : 40 })));
    }
    else if (b.card === 'image') {
      if (b.kicker) out.push(para(bullet + run(b.kicker, { b: true, sz: 24 }), { ...headOpt, after: 40, keep: true }));
      out.push(pics[i] ? para(image(pics[i], L ? 300 : 560), { ind: L ? sub : 0, after: b.head ? 40 : 200, keep: !!b.head }) : para(bullet + run('[picture]', { i: true, color: '8A8580' }), headOpt));
      if (b.head) out.push(para(run(b.head, { i: true, color: '5D5953', sz: 20 }), { ind: L ? sub : 0, after: 200 }));
    }
    else if (b.card === 'board') out.push(para(bullet + viaRun + run(b.head, { b: true }) + run('   ' + (b.n ? plural(b.n, 'card') : 'empty'), { color: '8A8580', sz: 18 }), headOpt));
  });
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
  const heading = (n, sz, col) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/>${n === 2 ? '<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="E6E1DA"/></w:pBdr>' : ''}<w:spacing w:before="${n === 2 ? 400 : 280}" w:after="140"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:rFonts w:ascii="Segoe UI Semibold" w:hAnsi="Segoe UI Semibold"/><w:b/><w:color w:val="${col}"/><w:sz w:val="${sz}"/></w:rPr></w:style>`;
  const files = {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/_rels/document.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${rels.join('')}</Relationships>`,
    'word/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Segoe UI" w:hAnsi="Segoe UI" w:eastAsia="Segoe UI" w:cs="Segoe UI"/><w:color w:val="24221F"/><w:sz w:val="21"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="60"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Segoe UI Semibold" w:hAnsi="Segoe UI Semibold"/><w:b/><w:sz w:val="52"/></w:rPr></w:style>${heading(2, 32, '24221F')}${heading(3, 26, '3D3A36')}${heading(4, 23, '5D5953')}</w:styles>`,
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${out.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    ...media,
  };
  return zipStore(files, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

function zipStore(files, type) { // a zip without compression — enough for small documents, no library needed
  const enc = new TextEncoder(), crcT = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = d => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = crcT[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const parts = [], central = []; let off = 0;
  const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  for (const [name, text] of Object.entries(files)) {
    const nm = enc.encode(name), data = typeof text === 'string' ? enc.encode(text) : text, c = crc(data);
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nm.length), ...u16(0)];
    parts.push(new Uint8Array(head), nm, data);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nm);
    off += head.length + nm.length + data.length;
  }
  const cSize = central.reduce((s, p) => s + p.length, 0), n = Object.keys(files).length;
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(n), ...u16(n), ...u32(cSize), ...u32(off), ...u16(0)]);
  return new Blob([...parts, ...central, end], { type });
}
