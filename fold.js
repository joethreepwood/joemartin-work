/* Folded sections.
   Every project section starts as a short slice of its own world: its
   background (and any chrome, like the browser bar or Paint title bar)
   with just a title and a one-word summary on top. Sections open in turn
   as you scroll down to them, or straight away when clicked. Once open
   they stay open.

   The <head> sets html.js-fold before first paint so nothing flashes
   open; if this script never runs, a timer there removes the class and
   the page shows every section open, exactly as before.

   Each section carries data-title, data-kind and data-world in index.html;
   the slice styles live in the "Folded sections" block in style.css. */
(function () {
  var root = document.documentElement;
  if (!root.classList.contains('js-fold')) return;
  window.__fold = true;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sections = Array.prototype.slice.call(document.querySelectorAll('section.sec[data-title]'));

  function track(sec, how) {
    if (window.jmTrack) window.jmTrack('section_opened', { project: sec.id, how: how });
  }

  function open(sec, how, opts) {
    if (sec.classList.contains('is-open')) return;
    var world = sec.querySelector('.sec__world');
    var before = sec.getBoundingClientRect();
    var instant = reduced || (opts && opts.instant) || before.top < 0;

    if (instant) {
      sec.classList.add('is-open', 'is-instant');
      world.style.maxHeight = '';
      // a section opening above the viewport would shove the page down;
      // keep what the reader is looking at still (Safari lacks scroll anchoring)
      if (before.top < 0 && !(window.CSS && CSS.supports && CSS.supports('overflow-anchor', 'auto'))) {
        window.scrollBy(0, sec.getBoundingClientRect().height - before.height);
      }
      requestAnimationFrame(function () { sec.classList.remove('is-instant'); });
    } else {
      world.style.maxHeight = world.getBoundingClientRect().height + 'px';
      sec.classList.add('is-open', 'is-opening');         // stays clipped until it's done growing
      world.getBoundingClientRect();                     // commit the start height
      world.style.maxHeight = world.scrollHeight + 'px';
      var done = function (e) {
        if (e && e.target !== world) return;
        if (e && e.propertyName && e.propertyName !== 'max-height') return;
        world.style.maxHeight = '';
        sec.classList.remove('is-opening');
        world.removeEventListener('transitionend', done);
      };
      world.addEventListener('transitionend', done);
      setTimeout(done, 900);                             // in case transitionend never fires
    }

    var btn = sec.querySelector('.sec__open');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    if (io) io.unobserve(sec);
    // let the carousel / zine reader re-measure now they're visible
    window.dispatchEvent(new Event('resize'));
    track(sec, how);
  }

  // build the slice header for each section
  sections.forEach(function (sec) {
    var world = sec.querySelector(':scope > :not(.label)');
    if (!world) return;
    world.classList.add('sec__world');
    if (!world.id) world.id = sec.id + '-body';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sec__open';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', world.id);

    var t = document.createElement('span');
    t.className = 'sec__t';
    var ransom = sec.querySelector('.zine__title');
    if (ransom) {                                         // the zine keeps its cut-out letters
      t.classList.add('zine__title');
      t.innerHTML = ransom.innerHTML;
      t.setAttribute('aria-hidden', 'true');
      var sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = sec.dataset.title;
      btn.appendChild(sr);
    } else {
      t.textContent = sec.dataset.title;
    }
    var k = document.createElement('span');
    k.className = 'sec__k';
    k.textContent = sec.dataset.kind;
    var plus = document.createElement('span');
    plus.className = 'sec__plus';
    plus.setAttribute('aria-hidden', 'true');
    plus.textContent = '+';

    btn.appendChild(t);
    btn.appendChild(k);
    btn.appendChild(plus);
    btn.addEventListener('click', function () {
      open(sec, 'click');
      // hand focus to the opened section so keyboard users land in it
      sec.setAttribute('tabindex', '-1');
      sec.focus({ preventScroll: true });
    });
    sec.insertBefore(btn, sec.firstChild);
  });

  // a link straight to a section (or a later hash change) opens it
  function openFromHash() {
    var id = location.hash.slice(1);
    var sec = id && document.getElementById(id);
    if (!sec || !sec.matches('section.sec[data-title]')) return;
    // open everything above it first, so nothing above can grow and shove it away
    for (var i = 0; i <= sections.indexOf(sec); i++) {
      open(sections[i], sections[i] === sec ? 'link' : 'skipped', { instant: true });
    }
    var land = function () { sec.scrollIntoView({ block: 'start' }); };
    requestAnimationFrame(land);
    setTimeout(land, 350);
  }

  // open in turn as each slice rises into the top two-thirds of the screen
  var io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) open(en.target, 'scroll');
      });
    }, { rootMargin: '0px 0px -33% 0px', threshold: 0 });
    sections.forEach(function (sec) { io.observe(sec); });
  } else {
    sections.forEach(function (sec) { open(sec, 'fallback', { instant: true }); });
  }

  openFromHash();
  window.addEventListener('hashchange', openFromHash);
  window.addEventListener('beforeprint', function () {
    sections.forEach(function (sec) { open(sec, 'print', { instant: true }); });
  });
})();
