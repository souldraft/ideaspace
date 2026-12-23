/* Ideaspace website (#118): reveals, pinned scenes where scroll timelines are missing, clips, Less motion.
   Nothing listens to scroll: one IntersectionObserver per job, and one requestAnimationFrame loop that runs
   only while a pinned scene is on screen, reading that scene's rectangle once a frame and writing --p. */
(function () {
  var d = document, root = d.documentElement, KEY = 'ideaspace.motion';
  var mq = function (q) { return window.matchMedia ? matchMedia(q) : { matches: false, addEventListener: function () {} }; };
  var reduceMq = mq('(prefers-reduced-motion: reduce)'), smallMq = mq('(max-width: 719px)');
  var pinMq = mq('(min-width:720px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  var still = function () { return root.classList.contains('still'); };
  var IO = 'IntersectionObserver' in window;

  /* ---- Less motion switch (footer), saved like the app's Motion setting ---- */
  var less = d.getElementById('lessMotion');
  function pref() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function apply() {
    var v = pref(), s = v === 'reduce' || (v !== 'full' && reduceMq.matches);
    root.classList.toggle('still', s);
    if (less) less.checked = s;
    if (s) clips.forEach(function (v) { v.pause(); });
    loop();
  }
  if (less) less.addEventListener('change', function () {
    try { if (less.checked) localStorage.setItem(KEY, 'reduce'); else if (reduceMq.matches) localStorage.setItem(KEY, 'full'); else localStorage.removeItem(KEY); } catch (e) {}
    apply();
  });
  if (reduceMq.addEventListener) reduceMq.addEventListener('change', apply);

  /* ---- reveal: fade in and rise once ---- */
  var reveals = [].slice.call(d.querySelectorAll('.reveal'));
  if (IO) {
    var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveals.forEach(function (el) { ro.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add('in'); });

  /* ---- clips: muted, inline, loop; play when half on screen, pause when not; never scrubbed ---- */
  var clips = [].slice.call(d.querySelectorAll('video.clip'));
  function load(v) {
    if (v.dataset.loaded) return; v.dataset.loaded = '1';
    var w = smallMq.matches ? 720 : 1280, base = v.dataset.clip + '-' + w;
    v.poster = base + '-poster.webp';
    [['mp4', 'video/mp4'], ['webm', 'video/webm']].forEach(function (t) { var s = d.createElement('source'); s.src = base + '.' + t[0]; s.type = t[1]; v.appendChild(s); }); // MP4 first: some graphics chips can't decode the WebM and showed only the still picture
    v.load();
  }
  function play(v) { load(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  clips.forEach(function (v) {
    v.muted = true;
    if (!smallMq.matches) v.poster = v.dataset.clip + '-1280-poster.webp';
    var btn = v.parentNode.querySelector('.playbtn[data-for]');
    if (btn) btn.addEventListener('click', function () { if (v.paused) { play(v); v.controls = true; btn.hidden = true; } });
  });
  if (IO) {
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target, on = e.intersectionRatio >= 0.5;
        if (on && !still() && v.offsetParent !== null) play(v);
        else if (!on && !v.paused) v.pause();
      });
    }, { threshold: [0, 0.5, 1] });
    clips.forEach(function (v) { vo.observe(v); });
  }

  /* ---- pinned scenes without scroll timelines (Safari, older browsers): write --p ---- */
  var native = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
  var scenes = [].slice.call(d.querySelectorAll('.scene.pin')), live = [], raf = 0;
  function frame() {
    raf = 0; if (!live.length || still() || !pinMq.matches) return;
    var vh = innerHeight;
    live.forEach(function (s) {
      var r = s.getBoundingClientRect(), span = r.height - vh;
      var p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      s.firstElementChild.style.setProperty('--p', p.toFixed(4));
    });
    raf = requestAnimationFrame(frame);
  }
  function loop() { if (!native && live.length && !raf && !still() && pinMq.matches) raf = requestAnimationFrame(frame); }
  if (!native && IO) {
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var i = live.indexOf(e.target); if (e.isIntersecting && i < 0) live.push(e.target); else if (!e.isIntersecting && i >= 0) live.splice(i, 1); });
      loop();
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    scenes.forEach(function (s) { so.observe(s); });
    if (pinMq.addEventListener) pinMq.addEventListener('change', loop);
  }
  apply();
})();
