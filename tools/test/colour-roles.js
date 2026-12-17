// #99: colour roles and shadow levels. Reads app/css/app.css and app/css/skin.css (no browser) and checks:
//  (1) raw hex colours outside token definitions (--name: …) and the palettes users pick from: fewer than 20;
//  (2) box-shadow values outside token definitions with a blurred layer (an elevation shadow) that is not a token: 0
//      (rings and edges without blur are outlines, not elevation, and are allowed);
//  (3) the role tokens exist in light and dark.
// Usage: node test/colour-roles.js
const fs = require('fs'), path = require('path');
const css = ['app.css', 'skin.css'].map(f => [f, fs.readFileSync(path.join(__dirname, '../../app/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')]);
const PAL = /data-color|data-c=|data-tint|swatch|\.sw\b|tcsw|\.ncol|tint|palette|\[stroke|\[fill|\.dkth|\.bgsw|data-pat|\.ink-|pen|hl-|\.mk-|cardc|\.cc-|sticky|\.c-(yellow|blue|green|pink|orange|purple|red|grey)|logo|\.heat|ytplay|dksw/i;
const results = []; const check = (ok, name, info) => results.push([ok, name, info]);
let hex = [], shadows = new Set();
const layers = v => { const out = []; let d = 0, cur = ''; for (const ch of v) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
const blurred = l => { if (/^var\(|^none$/.test(l)) return false; const t = l.replace(/(rgba?|hsla?|color-mix|var|calc)\((?:[^()]|\([^()]*\))*\)/g, '').replace('inset', '').trim().split(/\s+/).filter(x => /^-?[\d.]+(px)?$/.test(x)); return t.length >= 3 && parseFloat(t[2]) > 0; };
for (const [f, s] of css) {
  for (const m of s.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':'); if (i < 0) continue; const k = d.slice(0, i).trim(), v = d.slice(i + 1);
      if (k.startsWith('--')) continue;
      if (!PAL.test(sel)) for (const h of v.match(/#[0-9a-fA-F]{3,8}\b/g) || []) hex.push(`${f} ${sel.slice(0, 50)} ${k} ${h}`);
      if (/^box-shadow$/.test(k) && layers(v.replace('!important', '')).some(blurred)) shadows.add(`${f} ${sel.slice(0, 50)}: ${v.trim().slice(0, 80)}`);
    }
  }
}
check(hex.length < 20, `Raw hex colours outside tokens and user palettes: ${hex.length} (under 20)`, hex.join(' | '));
check(shadows.size === 0, `Blurred box-shadows that are not --elev-0…3 or another token: ${shadows.size} (0)`, [...shadows].join(' | '));
const skin = css[1][1], root = (skin.match(/:root\{([\s\S]*?)\n\}/) || [])[1] || '', dark = (skin.match(/body\.dark\{([\s\S]*?)\n\}/) || [])[1] || '';
const roles = ['--c-bg', '--c-surface', '--c-text', '--c-muted', '--c-label', '--c-accent', '--c-accent-text-on', '--c-danger', '--c-sel-bg', '--c-sel-ring', '--c-guide'];
const miss = roles.filter(r => !root.includes(r + ':')), missD = roles.filter(r => r !== '--c-accent-text-on' && !dark.includes(r + ':'));
check(!miss.length && !missD.length, 'Colour role tokens are defined for light and again for dark', JSON.stringify({ miss, missD }));
check(/--c-label:#7F6030/i.test(root) && /--c-accent:#B93A0E/i.test(root) && /--c-accent-text-on:#14110F/i.test(root), 'Light label #7F6030, accent #B93A0E, dark ink on the accent');
for (const [ok, n, w] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (!ok && w ? '  →  ' + w.slice(0, 600) : ''));
const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
