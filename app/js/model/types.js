// Ideaspace v2 content model: record types and limits. No DOM — also used by Node (tests, CLI, MCP server).
// See docs/architecture.md §2.

export const SCHEMA_VERSION = 2;   // IndexedDB schema
export const FORMAT_VERSION = 3;   // .ideaspace.json file format (3: + maps, outlines, pages, decks, links; reads 2)
export const FORMAT = 'ideaspace';
export const UNSORTED = 'unsorted';

export const NODE_TYPES = ['note', 'link', 'todo', 'image', 'board', 'text', 'shape', 'frame', 'draw', 'model'];
export const SHAPE_KINDS = ['rect', 'diamond', 'ellipse'];
export const FRAME_ROLES = ['slide', 'group'];
export const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

// Content fields allowed per node type (anything else on a v1 card is kept in node.ext, so nothing is lost)
export const CONTENT_FIELDS = {
  note: ['heading', 'sub', 'text'],
  link: ['url', 'pageTitle', 'desc', 'image', 'heading', 'sub', 'note', 'previewTried'],
  todo: ['title', 'items'],
  image: ['image', 'heading', 'sub', 'caption'],
  board: [],
  text: ['text'],
  shape: ['kind', 'text'],
  frame: ['title', 'role', 'transition', 'notes'],
  draw: ['points', 'vw', 'vh'],
  model: ['image', 'title'],
};
export const STYLE_FIELDS = ['color', 'textColor', 'font', 'textSize', 'fontSize', 'align', 'opacity', 'z', 'stroke', 'fill', 'strokeWidth', 'sketch', 'bold', 'dash'];
export const EDGE_STYLE_FIELDS = ['color', 'head', 'dash', 'straight', 'elbow', 'width'];

// An image stored in the assets store is referenced as "asset:<hash>" in node content
export const ASSET_PREFIX = 'asset:';
export const isAssetRef = v => typeof v === 'string' && v.startsWith(ASSET_PREFIX);

// #146: far above what anyone makes by hand. They only stop a damaged or harmful file; your own work must never meet them.
// js/safety.js (boards) uses the same numbers: change them together.
export const LIMITS = { text: 2000000, short: 50000, items: 20000, points: 500000, url: 20000, coord: 1e7, nodes: 200000 };
