// Ideaspace — unpacking a share link (#share=…), with limits, in ONE place (#9). Used by the app (extras.js,
// loaded as a plain script) and by the file reader (io/legacy.js imports it). No DOM, no imports, no exports:
// it puts IdeaspaceShare on globalThis, so the same file works both ways and the two paths can't drift apart.
// A crafted link must not freeze the app: the code's length is capped before anything is decoded, unpacking stops
// at 5 MB, and the result must look like a share (v 1, a sensible root id, not too many cards or lines).
(function (g) {
  'use strict';
  const LIMITS = { code: 200000, bytes: 5 * 1024 * 1024, cards: 5000, conns: 10000 };
  const ID = /^[\w-]{1,64}$/;
  const bad = why => Object.assign(new Error('share link: ' + why), { shareError: true });
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
  /** Inflate deflate-raw bytes, stopping (and cancelling the stream) once more than `max` bytes come out. */
  async function inflateCapped(bytes, max) {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts = []; let total = 0;
    for (;;) {
      let r; try { r = await reader.read(); } catch { throw bad('damaged'); }
      if (r.done) break;
      total += r.value.byteLength;
      if (total > max) { try { await reader.cancel(); } catch {} throw bad('too large when unpacked'); }
      parts.push(r.value);
    }
    const out = new Uint8Array(total); let at = 0; for (const p of parts) { out.set(p, at); at += p.byteLength; }
    return new TextDecoder().decode(out);
  }
  /** The code after '#share=' -> the object packed inside it, checked. Throws (err.shareError) when it can't be used. */
  async function unpackShare(code, limits) {
    const L = Object.assign({}, LIMITS, limits || {});
    if (typeof code !== 'string' || !code) throw bad('empty');
    if (code.length > L.code) throw bad('too long');
    if (!/^[A-Za-z0-9_-]+$/.test(code)) throw bad('not a share code');
    let bytes; try { bytes = unb64u(code); } catch { throw bad('not a share code'); }
    const text = await inflateCapped(bytes, L.bytes);
    let d; try { d = JSON.parse(text); } catch { throw bad('damaged'); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw bad('damaged');
    if (d.v !== 1) throw bad('unknown version');
    if (!ID.test(String(d.root || ''))) throw bad('no board');
    if (!Array.isArray(d.cards) || d.cards.length > L.cards) throw bad('too many cards');
    if (d.conns != null && (!Array.isArray(d.conns) || d.conns.length > L.conns)) throw bad('too many lines');
    return d;
  }
  g.IdeaspaceShare = { unpackShare, inflateCapped, LIMITS };
})(globalThis);
