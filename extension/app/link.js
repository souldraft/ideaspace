// Runs in Ideaspace's own page, but only does something inside this extension's hidden page (offscreen.html).
// It passes requests from the extension to boards.js (which can use Ideaspace's functions) and the answers back.
// In a normal Ideaspace tab, or inside any other website or extension, it stops at the first line.
(() => {
  const ME = chrome.runtime.getURL('').slice(0, -1);
  if (window === window.top || window.parent !== window.top || !location.ancestorOrigins || location.ancestorOrigins[0] !== ME) return;
  addEventListener('message', e => { if (e.source === window.parent && e.origin === ME && e.data && e.data.clip === 'ask') document.dispatchEvent(new CustomEvent('ideaspace-clip-ask', { detail: JSON.stringify(e.data) })); });
  document.addEventListener('ideaspace-clip-answer', e => window.parent.postMessage({ clip: 'answer', json: String(e.detail) }, ME));
})();
