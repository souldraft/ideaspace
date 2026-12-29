// Reads the page you are on: address, title, picture, description, author, date and the text you selected.
// Runs in the page only after you ask to save (or, for the selection pill, when you click the pill).
globalThis.ideaspaceRead = globalThis.ideaspaceRead || function () {
  const d = document, one = s => { try { return d.querySelector(s); } catch { return null; } };
  const meta = (...names) => { for (const n of names) { const e = one(`meta[property="${n}"]`) || one(`meta[name="${n}"]`) || one(`meta[itemprop="${n}"]`); const v = e && (e.getAttribute('content') || '').trim(); if (v) return v; } return ''; };
  const web = u => { if (!u) return ''; try { const x = new URL(u, d.baseURI); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
  const line = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  // what the page says about itself for search engines (JSON-LD): often the only place with the author and date
  let ld = {};
  for (const s of [...d.querySelectorAll('script[type="application/ld+json"]')].slice(0, 10)) {
    try { const j = JSON.parse(s.textContent), all = [].concat(j, j['@graph'] || []).flat(), a = all.find(x => x && (x.author || x.datePublished)); if (a) { ld = a; break; } } catch { /* broken data on the page */ }
  }
  const person = a => { a = Array.isArray(a) ? a : [a]; return a.map(x => typeof x === 'string' ? x : x && x.name).filter(x => typeof x === 'string' && x && !/^https?:/i.test(x)).slice(0, 3).join(', '); };
  const named = [meta('author'), meta('article:author'), meta('parsely-author'), meta('sailthru.author'), meta('citation_author'), person(ld.author)].find(x => x && !/^https?:/i.test(x)) || '';
  const time = d.querySelectorAll('article').length === 1 ? one('article time[datetime]') : null; // a page with many articles has many dates
  const day = [meta('article:published_time'), meta('datePublished'), meta('date'), meta('citation_publication_date'), typeof ld.datePublished === 'string' ? ld.datePublished : '', time ? time.getAttribute('datetime') : ''].map(v => { const t = Date.parse(v); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : ''; }).find(Boolean) || '';
  let img = web(meta('og:image', 'og:image:url', 'twitter:image', 'twitter:image:src') || '');
  if (!img) { // the largest picture you can see on the page
    let best = 0;
    for (const i of [...d.images].slice(0, 300)) { const area = i.naturalWidth * i.naturalHeight, r = i.getBoundingClientRect(); if (i.naturalWidth >= 200 && i.naturalHeight >= 120 && r.width >= 120 && r.height >= 80 && area > best && web(i.currentSrc || i.src)) { best = area; img = web(i.currentSrc || i.src); } }
  }
  let desc = meta('og:description', 'description', 'twitter:description');
  if (!desc) { const p = [...d.querySelectorAll('article p, main p, p')].slice(0, 40).find(x => (x.textContent || '').trim().length > 60); desc = p ? p.textContent : ''; }
  const icon = one('link[rel~="icon"]');
  // YouTube changes the video without loading a new page, so what the page says about itself can be the previous video
  const yt = /(^|\.)youtube\.com$/.test(location.hostname) && /^[\w-]{11}$/.test(new URLSearchParams(location.search).get('v') || '') ? new URLSearchParams(location.search).get('v') : '';
  const old = yt && !(meta('og:url') || (one('link[rel="canonical"]') || {}).href || '').includes(yt), who = yt && one('ytd-watch-metadata ytd-channel-name a, #owner ytd-channel-name a');
  if (yt) img = `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`;
  if (old) desc = '';
  return {
    pdf: d.contentType === 'application/pdf', open: !!(globalThis.ideaspacePanel && globalThis.ideaspacePanel.isOpen()),
    url: location.href, title: line(d.title || meta('og:title'), 300).replace(/^\(\d+\+?\) /, ''), quote: String(getSelection() || '').trim().slice(0, 200001) /* background.js keeps 200,000 and says so when it is more */, img: img.slice(0, 1500), desc: line(desc, 400),
    site: line(meta('og:site_name', 'application-name') || location.hostname.replace(/^www\./, ''), 80), author: line(who ? who.textContent : old ? '' : named, 200), published: old ? '' : day, icon: icon ? web(icon.getAttribute('href')).slice(0, 1000) : ''
  };
};
