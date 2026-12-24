// #140: paste text to draft. What it recognises, and the promise that no word is lost, in every kind of draft.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import vm from 'node:vm';
import { validateOutline, validatePage, validateMap } from '../../app/js/model/tools.js';
const ctx = {}; vm.runInNewContext(readFileSync(new URL('../../app/js/draft.js', import.meta.url), 'utf8') + ';this.D = { parseDraft, draftOutline, draftPage, draftMap, draftCards, draftCount };', ctx); const D = ctx.D;
let n = 0; const id = () => 'i' + (++n), J = v => JSON.parse(JSON.stringify(v));
const show = (t, o) => { const d = D.parseDraft(t, o); return (d.title ? ['T ' + d.title] : []).concat(d.blocks.map(b => b.k + (b.k === 'h' ? b.level : '') + ' ' + '  '.repeat(b.depth || 0) + (b.num ? '# ' : '') + (b.k === 'todo' ? (b.done ? '[x] ' : '[ ] ') : '') + (b.rows ? b.rows.map(r => r.join('|')).join('/') : b.url || b.text || ''))); };
const is = (t, want, o) => assert.deepEqual(J(show(t, o)), want);

const MEETING = `Coast project meeting

Date: 12 March, with Ana and Tom

Decisions
- Keep the old path
- Move the sign
    - to the north gate
    - before May

NEXT STEPS

[ ] Ana calls the printer
[x] Tom sends the map
TODO: book the hall

Costs:
1. Paper 40
2. Paint 65

See https://example.com/coast for the plan.
https://example.com/plan
`;
test('meeting notes: title, headings of three kinds, nested points, to-dos, a numbered list, a link on its own line', () => is(MEETING, [
  'T Coast project meeting', 'p Date: 12 March, with Ana and Tom', 'h2 Decisions', 'li Keep the old path', 'li Move the sign', 'li   to the north gate', 'li   before May', 'h2 NEXT STEPS',
  'todo [ ] Ana calls the printer', 'todo [x] Tom sends the map', 'todo [ ] TODO: book the hall', 'h3 Costs:', 'li # Paper 40', 'li # Paint 65', 'p See https://example.com/coast for the plan.', 'link https://example.com/plan']));
test('Markdown: headings, code kept exactly, quote, table, rule', () => is('# Guide\n\n## Set up\n\nRun **this** first:\n\n```js\nconst a = 1;\n\n  if (a) go();\n```\n\n> Slow is\n> smooth\n\n| Name | Size |\n|---|---|\n| A | 1 |\n| B |  |\n\n---\n\nTitle two\n=========\nend.', [
  'h1 Guide', 'h2 Set up', 'p Run **this** first:', 'code js\nconst a = 1;\n\n  if (a) go();', 'quote Slow is\nsmooth', 'table Name|Size/A|1/B|', 'hr ', 'h1 Title two', 'p end.']));
test('an email: greeting and sign-off are not headings; wrapped lines become one paragraph', () => is('Hi Ana,\n\nThanks for the long walk yesterday, it helped me see the whole of the\nbeach and where the new steps could go without harming the plants.\n\nBest\nTom', [
  'p Hi Ana,', 'p Thanks for the long walk yesterday, it helped me see the whole of the beach and where the new steps could go without harming the plants.', 'p Best\nTom']));
test('numbers: 2.1 headings; a list that starts at 5 keeps its numbers; letters too; dates are no list', () => {
  is('1. Aim\n\nWe want a safe path for everybody.\n\n1.1 Scope\n\nOnly the north side is part of this.\n\n5. five\n6. six\n\na) first\nb) second', ['T 1. Aim', 'p We want a safe path for everybody.', 'h3 1.1 Scope', 'p Only the north side is part of this.', 'li 5. five', 'li 6. six', 'li a) first', 'li b) second']); });
test('guessing off: only marked headings', () => is('Decisions\n\nWe keep the old path, it is safe.\n\n## Real\n\nText.', ['p Decisions', 'p We keep the old path, it is safe.', 'h2 Real', 'p Text.'], { guess: false }));
test('columns copied from a spreadsheet become a table', () => is('Item\tCost\nPaper\t40\nPaint\t65', ['table Item|Cost/Paper|40/Paint|65']));
test('nothing, spaces, one word, odd characters', () => { is('', []); is('  \n\t\n', []); is('Hello', ['p Hello']); is('<img src=x onerror=alert(1)>', ['p <img src=x onerror=alert(1)>']); is('- ', ['p -']); });

/* no word is lost: every word that went in is in the draft, as often as before */
const words = s => { const m = new Map(); for (const w of s.match(/[\p{L}\p{N}]+/gu) || []) m.set(w, (m.get(w) || 0) + 1); return m; };
const texts = (d, k) => k === 'outline' ? D.draftOutline(d, id).items.map(i => i.text) : k === 'page' ? D.draftPage(d, id).blocks.flatMap(b => b.type === 'link' ? [b.url] : b.rows ? b.rows.flat() : b.items ? b.items.map(i => i.t ?? i) : [b.text || ''])
  : k === 'map' ? Object.values(D.draftMap(d, 'Root0', id).nodes).slice(1).map(x => x.note || x.text) : D.draftCards(d).flatMap(c => [c.title && c.title !== 'To do' ? c.title : '', c.text || '', c.url || '', ...(c.items || []).map(i => i.t)]);
const listNo = t => t.replace(/^\s*\d{1,3}[.)]\s+/gm, '').replace(/^(\s*(?:[-*•]\s+)?)\[[xX]\]/gm, '$1'); // the numbers of a list are drawn by the tool
function whole(t, why) {
  for (const guess of [true, false]) { const d = J(D.parseDraft(t, { guess })), into = words(listNo(t));
    for (const k of ['outline', 'page', 'map', 'board']) { const out = words(d.title + '\n' + texts(J(d), k).join('\n')); for (const [w, c] of into) assert.ok((out.get(w) || 0) >= c, `${why || ''} ${k}, guess ${guess}: “${w}” ${c} → ${out.get(w) || 0}\n${t}`); } }
}
test('no word is lost: the examples', () => { whole(MEETING); whole('a\n' + 'x '.repeat(3000)); whole('- ' + 'long word '.repeat(700)); whole('# T\n\n' + '- p\n'.repeat(1200).replace(/p/g, 'pp') .slice(0, 3000)); });
test('no word is lost: 4,000 made-up texts', () => {
  let r = 7; const rnd = k => (r = (r * 1103515245 + 12345) % 2147483648) % k, pick = a => a[rnd(a.length)];
  const line = () => { const w = Array.from({ length: 1 + rnd(pick([4, 14])) }, () => pick(['Path', 'gate', 'North', 'paint', 'OLD', 'May', 'x', 'über', '図', '12', '3.5', 'end.', 'why?', 'so,', 'Costs:', '**bold**', '[web](https://e.org/a)', 'https://e.org/b', 'a|b', '|', '`c`', '__u__', '—'])).join(' ');
    return pick(['', '', '', '# ', '## ', '#### ', '- ', '  - ', '    * ', '\t- ', '1. ', '2) ', '7. ', '  1. ', 'a) ', '[ ] ', '- [x] ', '☑ ', 'TODO: ', '> ', '| ', '    ', '— ', '2.1 ']) + w + pick(['', '', '', ':', '\ttab', ' | z', ' ']); };
  for (let i = 0; i < 4000; i++) { const t = Array.from({ length: 1 + rnd(14) }, () => pick([line, line, line, line, () => '', () => '', () => '---', () => '===', () => '```'])()).join('\n'); whole(t, 'text ' + i); }
});
test('the documents are valid: the stores keep every line of them, and the limits say what is left', () => {
  const d = J(D.parseDraft(MEETING)), o = J(D.draftOutline(d, id)), p = J(D.draftPage(d, id)), m = J(D.draftMap(d, 'Root', id));
  const vo = validateOutline({ id: 'o1', title: 'x', items: o.items }), vp = validatePage({ id: 'p1', title: 'x', blocks: p.blocks }), vm_ = validateMap({ id: 'm1', title: 'x', ...m });
  assert.deepEqual(vo.items.map(i => [i.text, i.depth, i.kind, !!i.num]), o.items.map(i => [i.text, i.depth, i.kind, !!i.num])); assert.deepEqual(vp.blocks.map(b => [b.type, b.text, b.items, b.url]), p.blocks.map(b => [b.type, b.text, b.items, b.url]));
  assert.equal(Object.keys(vm_.nodes).length, Object.keys(m.nodes).length); assert.equal(vm_.edges.length, m.edges.length);
  const big = D.draftMap(D.parseDraft('- one thing\n'.repeat(1500)), 'R', id); assert.equal(Object.keys(big.nodes).length, 1000); assert.equal(big.left, 501);
});
test('a map idea is short; the whole paragraph is in its note', () => { const long = 'The path along the water is wide. '.repeat(10).trim(), m = D.draftMap(D.parseDraft('Intro\n\n' + long), 'R', id), x = Object.values(m.nodes)[1]; assert.ok(x.text.length <= 92 && x.text.endsWith('…')); assert.equal(x.note, long); });
test('50,000 lines are read in under two seconds', () => { const t = (MEETING + '\n').repeat(2200), a = Date.now(); const d = D.parseDraft(t); assert.ok(d.blocks.length > 30000); assert.ok(Date.now() - a < 2000, (Date.now() - a) + ' ms'); });
test('long and odd texts stay quick: one endless paragraph, one endless line, only spaces, brackets, stars, capitals', () => {
  for (const [k, t] of Object.entries({ para: 'word word word word word word word word word word word word word\n'.repeat(20000), short: 'Ab\n'.repeat(40000), line: 'word '.repeat(100000), spaces: ' '.repeat(300000) + 'x', brackets: '['.repeat(200000), stars: '**'.repeat(100000), under: '__a'.repeat(100000), caps: 'A'.repeat(200000), hashes: '# a' + ' #'.repeat(100000), tabs: 'a' + '\t'.repeat(100000), quote: '> a\n'.repeat(30000), pipes: '| a '.repeat(50000), wrapped: '- a\n' + '    more\n'.repeat(30000) })) {
    const a = Date.now(), d = D.parseDraft(t); D.draftOutline(d, id); D.draftPage(d, id); D.draftMap(d, 'R', id); D.draftCards(d); D.draftCount(d); const ms = Date.now() - a; assert.ok(ms < 2500, k + ': ' + ms + ' ms'); }
});
