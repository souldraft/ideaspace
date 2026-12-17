/* Motion helper (#56, decision 004). Loaded first, as a classic script; everything else may call these.
   Performance rules for every animation in Ideaspace:
   - animate transform and opacity only; a shadow change is an opacity change on a ::after layer holding the bigger
     shadow; never animate width, height, top or left unless a tracker row says so (and its decision note records it);
   - add will-change only while an animation runs, and remove it after;
   - if more than 40 elements would animate at once, skip the animation;
   - the board's zoom stays one transform on #canvas.
   Reduced motion (WCAG 2.3.3 counts movement, not opacity or colour): with body[data-motion="reduce"] nothing slides,
   scales or glides (it jumps), nothing loops, and fades last --dur-2 or less. The setting (Settings → Motion) is
   "Match my device" (default), "Reduced" or "Full", stored in localStorage 'ideaspace.motion'.
   ?slowmo in the address multiplies every duration by 5, to check animations slowly. */
(function () {
  const KEY = 'ideaspace.motion', MAX_AT_ONCE = 40;
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false, addEventListener() {} };
  const pref = () => { try { const v = localStorage.getItem(KEY); return v === 'reduce' || v === 'full' ? v : 'device'; } catch { return 'device'; } };
  function applyMotion() {
    const p = pref(), reduce = p === 'reduce' || (p === 'device' && mq.matches);
    if (document.body) document.body.dataset.motion = reduce ? 'reduce' : 'full';
  }
  function setMotionPref(v) { try { if (v === 'device') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch {} applyMotion(); }
  const motionOK = () => !(document.body && document.body.dataset.motion === 'reduce');

  if (/[?&]slowmo\b/.test(location.search)) document.documentElement.style.setProperty('--motion-scale', '5');
  applyMotion();
  if (!document.body) document.addEventListener('DOMContentLoaded', applyMotion);
  (mq.addEventListener ? mq.addEventListener('change', applyMotion) : mq.addListener && mq.addListener(applyMotion));

  /** dur('3') or dur(3) → milliseconds of --dur-3, already multiplied by --motion-scale. */
  function dur(name) {
    const probe = document.createElement('div');
    probe.style.cssText = `position:absolute;visibility:hidden;transition:opacity var(--dur-${String(name).replace(/^--?dur-/, '')}) linear`;
    (document.body || document.documentElement).append(probe);
    const v = getComputedStyle(probe).transitionDuration; probe.remove();
    const n = parseFloat(v); return /ms$/.test(v) ? n : n * 1000;
  }
  const ease = name => getComputedStyle(document.documentElement).getPropertyValue('--ease-' + name).trim() || 'ease-out';
  const FROM = { fade: 'none', scale: 'scale(.96)', up: 'translateY(8px)', down: 'translateY(-8px)' };
  const run = (el, frames, ms, easing) => {
    el.style.willChange = 'transform, opacity';
    const a = el.animate(frames, { duration: ms, easing, fill: 'none' });
    const done = () => { el.style.willChange = ''; };
    a.finished.then(done, done); return a;
  };
  /** Entrance: fade, plus scale or rise unless motion is reduced. origin: a CSS transform-origin. Returns the Animation. */
  function enter(el, opts = {}) {
    if (!el || !el.animate) return null;
    const moving = motionOK(), t = moving ? (FROM[opts.from || 'scale'] || 'none') : 'none';
    if (opts.origin) el.style.transformOrigin = opts.origin;
    const ms = opts.ms != null ? opts.ms : moving ? dur(opts.dur || 3) : Math.min(dur(2), dur(opts.dur || 3));
    return run(el, [{ opacity: 0, transform: t }, { opacity: 1, transform: 'none' }], ms, opts.ease || (moving ? ease(opts.from === 'scale' || !opts.from ? 'spring' : 'out') : 'linear'));
  }
  /** Exit: the reverse, about two thirds of the time, --ease-in. Resolves when done; removes nothing itself. */
  function exit(el, opts = {}) {
    if (!el || !el.animate) return Promise.resolve();
    const moving = motionOK(), t = moving ? (FROM[opts.from || 'scale'] || 'none') : 'none';
    const ms = opts.ms != null ? opts.ms : Math.min(moving ? dur(opts.dur || 2) : dur(2), dur(2));
    const a = run(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: t }], ms, ease('in'));
    a.onfinish = null; return a.finished.then(() => { el.style.opacity = '0'; }, () => {});
  }
  /** FLIP: change() moves elements by changing the layout; they glide from where they were. Skipped when motion is
   *  reduced or more than 40 would move. */
  function flip(elements, change, opts = {}) {
    const els = [...elements].filter(Boolean);
    if (!motionOK() || els.length > MAX_AT_ONCE) { change(); return []; }
    const first = new Map(els.map(e => [e, e.getBoundingClientRect()]));
    change();
    const ms = opts.ms != null ? opts.ms : dur(opts.dur || 4), out = [];
    for (const e of els) {
      if (!e.isConnected) continue;
      const a = first.get(e), b = e.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      out.push(run(e, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], ms, ease('in-out')));
    }
    return out;
  }
  /** Runs update() inside a view transition when the browser has one and motion is on; otherwise straight away.
   *  Not used for tool changes: during a view transition Chrome sends every click to the page root, so a quick click
   *  is lost (#67, decision 004). */
  function viewChange(update) {
    if (document.startViewTransition && motionOK()) { try { return document.startViewTransition(update); } catch {} }
    update(); return null;
  }
  /** #81: change the whole page with a circle that spreads from a point (the button clicked), --dur-5 --ease-in-out,
   *  through a view transition: the new look is drawn inside a growing circle over the old one. Reduced motion:
   *  a plain crossfade in --dur-1 (80 ms). Without view transitions: just the change. Returns a promise that resolves once
   *  update() has run (so callers can redraw what depends on it). */
  function revealChange(update, from) {
    const de = document.documentElement;
    if (!document.startViewTransition || document.hidden) { update(); return Promise.resolve(); }
    const calm = !motionOK(), r = from && from.getBoundingClientRect && from.getBoundingClientRect();
    const x = r && r.width ? r.left + r.width / 2 : innerWidth / 2, y = r && r.height ? r.top + r.height / 2 : innerHeight / 2;
    de.classList.add(calm ? 'vt-fade' : 'vt-reveal');
    let t; try { t = document.startViewTransition(update); } catch { de.classList.remove('vt-fade', 'vt-reveal'); update(); return Promise.resolve(); }
    if (!calm) t.ready.then(() => {
      const R = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
      de.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: dur(5), easing: ease('in-out'), pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
    t.finished.catch(() => {}).then(() => de.classList.remove('vt-fade', 'vt-reveal'));
    return t.updateCallbackDone.catch(() => {});
  }
  /** #69: a menu, popover or panel grows from what opened it: scale from .96 with its transform-origin at the
   *  trigger (a rect: the button, or a 1px box at the pointer), --dur-3 --ease-out. Reduced: a short fade. */
  function growFrom(el, from) {
    if (!el || !el.animate) return null;
    const r = el.getBoundingClientRect(); let ox = '50%', oy = '0px';
    if (from) {
      const ax = (from.left + from.right) / 2, ay = (from.top + from.bottom) / 2;
      ox = Math.round(Math.max(0, Math.min(r.width, ax - r.left))) + 'px';
      oy = ay <= r.top ? '0px' : ay >= r.bottom ? Math.round(r.height) + 'px' : Math.round(ay - r.top) + 'px';
    }
    return enter(el, { from: 'scale', dur: 3, ease: ease('out'), origin: `${ox} ${oy}` });
  }
  /** #69: the reverse, --dur-2 --ease-in; returns the Animation so a reopen can cancel it. */
  function shrinkOut(el) {
    if (!el || !el.animate) return null;
    return run(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: motionOK() ? 'scale(.96)' : 'none' }], dur(2), ease('in'));
  }
  /** #67/#105: the new screen's CONTENT fades in from dx px to the side (8 = from the right), --dur-3. Callers pass the
      content, never the opaque screen itself, so nothing underneath shows through. Input is never blocked.
      Reduced motion: no movement, a short fade (--dur-1) at most. */
  function screenIn(el, dx = 8) {
    if (!el || !el.animate) return null;
    if (!motionOK()) return null;
    return run(el, [{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], dur(3), ease('out'));
  }
  /** A tween any user input cancels at once. onFrame(p) gets 0…1 (eased); onDone(finished) runs once. Reduced: jumps. */
  function glide({ ms, ease: e = 'in-out', onFrame, onDone } = {}) {
    let raf = 0, over = false; const t0 = performance.now(), total = ms != null ? ms : dur(5);
    const curve = e === 'in-out' ? (x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) : e === 'out' ? (x => 1 - Math.pow(1 - x, 3)) : (x => x);
    const stop = finished => { if (over) return; over = true; cancelAnimationFrame(raf); ['wheel', 'pointerdown', 'keydown', 'touchstart'].forEach(k => removeEventListener(k, cancel, true)); onDone && onDone(finished); };
    const cancel = () => stop(false);
    if (!motionOK() || total <= 0) { onFrame && onFrame(1); stop(true); return { cancel() {} }; }
    ['wheel', 'pointerdown', 'keydown', 'touchstart'].forEach(k => addEventListener(k, cancel, { capture: true, passive: true }));
    const step = now => { if (over) return; const x = Math.min(1, (now - t0) / total); onFrame && onFrame(curve(x)); if (x < 1) raf = requestAnimationFrame(step); else stop(true); };
    raf = requestAnimationFrame(step);
    return { cancel };
  }
  /** #117: a document opens by growing from its tile (and shrinks back to it when you go back): a container
   *  transform. The real screen (content) is in place and clickable at once; a pointer-events:none box (.tgrow) with
   *  the tile's look moves between the tile's rectangle and the work area (--dur-4, --ease-in-out) while the content
   *  fades in over the last 60%. Only transform and opacity animate. Reduced motion: a 120 ms fade, no transform. */
  function tileGrow(tile, area, content, mode) {
    if (!content || !content.animate || !tile || !area || !tile.width || !area.width) return null;
    if (!motionOK()) return content.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'linear' });
    const box = document.createElement('div'); box.className = 'tgrow'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = `left:${area.left}px;top:${area.top}px;width:${area.width}px;height:${area.height}px`;
    document.body.append(box);
    const small = `translate(${tile.left - area.left}px, ${tile.top - area.top}px) scale(${tile.width / area.width}, ${tile.height / area.height})`;
    const ms = dur(4), easing = ease('in-out'), fade = [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }];
    box.style.willChange = 'transform, opacity';
    let last;
    if (mode !== 'close') { // grow to the work area, then fade the box away as the document appears (last 60%)
      box.animate([{ transform: small }, { transform: 'none' }], { duration: ms * 0.4, easing, fill: 'forwards' });
      last = box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: ms, easing: 'linear', fill: 'forwards' });
    } else { // shrink into the tile while the list appears (last 60%), then go
      last = box.animate([{ transform: 'none', opacity: 1 }, { transform: small, opacity: 1, offset: 0.85 }, { transform: small, opacity: 0 }], { duration: ms, easing, fill: 'forwards' });
    }
    content.animate(fade, { duration: ms, easing: 'linear' });
    const done = () => box.remove(); last.finished.then(done, done); return last;
  }
  Object.assign(window, { motionOK, dur, enter, exit, flip, viewChange, revealChange, screenIn, growFrom, shrinkOut, glide, tileGrow, setMotionPref, motionPref: pref, applyMotion });
})();
