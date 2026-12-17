// #118: copies the app's design tokens (the :root and body.dark blocks and the @font-face rules of
// app/css/skin.css) into brand/tokens.css, so the website and the app share one look.
// Run it again whenever skin.css tokens change: tools/test/site.js fails while the two differ.
// Usage: node tools/site-tokens.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const skin = fs.readFileSync(path.join(ROOT, 'app/css/skin.css'), 'utf8').replace(/\r/g, '');
function block(sel) { // the first top-level rule that starts with sel
  const i = skin.indexOf('\n' + sel + '{'); if (i < 0) throw new Error('no ' + sel + ' block in skin.css');
  let d = 0, j = skin.indexOf('{', i);
  for (let k = j; k < skin.length; k++) { if (skin[k] === '{') d++; else if (skin[k] === '}' && --d === 0) return skin.slice(i + 1, k + 1); }
  throw new Error('unclosed ' + sel);
}
const fonts = (skin.match(/^@font-face\{[^}]*\}$/gm) || []).map(f => f.replace(/url\("\.\.\/vendor\//g, 'url("../app/vendor/'));
const out = ['/* Made by tools/site-tokens.js from app/css/skin.css (#118). Do not edit by hand: run node tools/site-tokens.js. */',
  ...fonts, block(':root'), block('body.dark'), ''].join('\n');
fs.writeFileSync(path.join(ROOT, 'brand/tokens.css'), out);
console.log('brand/tokens.css written (' + out.length + ' bytes)');
