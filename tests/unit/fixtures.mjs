// v1 states (today's format) used by the migration tests. Built in code so they stay small and readable.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const SVG = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E';

export const empty = () => ({ cards: {}, conns: {}, spaces: [{ id: 'home', name: 'Space 1' }], v: 2, lastSave: 'unsorted' });

export const small = () => ({
  v: 2, lastSave: 'b1',
  spaces: [{ id: 'home', name: 'Space 1' }, { id: 'sp2', name: 'Work', color: '#ff0000' }],
  cards: {
    n1: { id: 'n1', type: 'note', board: 'home', x: 70, y: 60, w: 300, z: 1, created: 1700000000000, color: 'yellow', text: 'Welcome #idea\nline 2', title: 'Heading', sub: 'Sub', tcolor: '#2563c9', font: 'serif', tsize: 20, align: 'center', op: 0.8 },
    l1: { id: 'l1', type: 'link', board: 'home', x: 400, y: 60, w: 300, z: 2, created: 1700000000001, url: 'https://example.com/', title: 'Example', desc: 'A site', img: 'https://example.com/a.png', heading: 'Ref', pv: 1, text: 'my note' },
    t1: { id: 't1', type: 'todo', board: 'home', x: 70, y: 300, w: 280, z: 3, created: 1700000000002, title: 'List', items: [{ id: 'i1', t: 'Milk', d: true }, { id: 'i2', t: 'Eggs', d: false }, { id: 'i3', t: 'odd' }] },
    b1: { id: 'b1', type: 'board', board: 'home', x: 700, y: 60, w: 180, z: 4, created: 1700000000003, title: 'Ideas', icon: '💡', color: '#efd8b6' },
    u1: { id: 'u1', type: 'note', board: 'unsorted', x: 10, y: 10, w: 280, z: 1, created: 1700000000004, color: 'white', text: 'clipped' },
    s1: { id: 's1', type: 'shape', board: 'b1', kind: 'diamond', x: 0, y: 0, w: 200, h: 130, z: 1, created: 1, sketch: true, stroke: '#1e1e1e', fill: 'none', fs: 16, text: 'Decide' },
    x1: { id: 'x1', type: 'shape', board: 'b1', kind: 'text', x: 0, y: 200, w: 240, z: 2, created: 1, stroke: '#1e1e1e', fs: 24, bold: true, text: 'Big title' },
    f1: { id: 'f1', type: 'frame', board: 'b1', x: 0, y: 0, w: 960, h: 540, z: 0, created: 1, order: 1, title: 'Slide 1' },
    g1: { id: 'g1', type: 'frame', kind: 'group', board: 'b1', x: 0, y: 600, w: 400, h: 300, z: 0, created: 1, title: 'Group', color: '#d0e4ff', locked: true },
    d1: { id: 'd1', type: 'draw', board: 'b1', x: 5, y: 5, w: 100, z: 5, created: 1, pts: [[0, 0], [10, 5]], vw: 10, vh: 5, color: '#e03131', size: 3 },
    tr: { id: 'tr', type: 'note', board: 'home', x: 1, y: 1, w: 200, z: 1, created: 1, text: 'gone', trashed: 1700000009999 },
  },
  conns: {
    k1: { id: 'k1', from: 'n1', to: 'l1', head: 'end', color: '#5d5953', label: 'see', bend: { dx: 10, dy: -5 } },
    k2: { id: 'k2', from: 's1', to: 'x1', head: 'none', color: '#e03131', dash: true, futureField: 'kept' },
  },
  myTemplates: [{ title: 'Mine', cards: [{ type: 'note', text: 'x' }] }],
  boardBg: { home: { color: 'sand', pat: 'dots' }, b1: { pat: 'grid' }, gone123: { pat: 'lines' } },
});

export function nested(depth = 5) {
  const S = empty(); let parent = 'home';
  for (let i = 1; i <= depth; i++) {
    S.cards['b' + i] = { id: 'b' + i, type: 'board', board: parent, x: 10, y: 10, w: 180, z: 1, created: i, title: 'Level ' + i, icon: '📁', color: '#c9a678' };
    S.cards['n' + i] = { id: 'n' + i, type: 'note', board: 'b' + i, x: 50, y: 50, w: 280, z: 1, created: i, color: 'white', text: 'Inside level ' + i };
    parent = 'b' + i;
  }
  return S;
}

export function withImages() {
  const S = empty();
  S.cards.i1 = { id: 'i1', type: 'image', board: 'home', x: 0, y: 0, w: 280, z: 1, created: 1, src: PNG, text: 'caption', heading: 'Pic' };
  S.cards.i2 = { id: 'i2', type: 'image', board: 'home', x: 300, y: 0, w: 280, z: 2, created: 2, src: PNG };          // same picture again
  S.cards.i3 = { id: 'i3', type: 'image', board: 'home', x: 600, y: 0, w: 280, z: 3, created: 3, src: SVG };          // not base64
  S.cards.l1 = { id: 'l1', type: 'link', board: 'home', x: 0, y: 300, w: 300, z: 4, created: 4, url: 'https://e.com/', img: PNG };
  S.cards.i4 = { id: 'i4', type: 'image', board: 'home', x: 900, y: 0, w: 280, z: 5, created: 5, src: 'https://example.com/pic.jpg' };
  return S;
}

export function large(n = 5000) {
  const S = empty();
  for (let i = 0; i < n; i++) S.cards['c' + i] = { id: 'c' + i, type: 'note', board: 'home', x: (i % 50) * 260, y: Math.floor(i / 50) * 160, w: 220, z: i, created: 1700000000000 + i, color: 'white', text: 'Idea ' + i + ' #tag' + (i % 7) };
  for (let i = 1; i < n; i++) S.conns['k' + i] = { id: 'k' + i, from: 'c' + (i - 1), to: 'c' + i, head: 'end', color: '#5d5953' };
  return S;
}

export const PNG_DATA = PNG;
