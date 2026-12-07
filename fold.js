/* Folded sections.
   Every project section starts as a short slice of its own world: its
   background (and any chrome, like the browser bar or Paint title bar)
   with a title, a one-word summary and a chevron on top. Clicking the
   slice opens it; the "Open all" button above the first section opens
   the lot. Links to a section (#vigil) open it too, and printing opens
   everything. Once open, a section stays open.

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
  if (!sections.length) return;
  var allBtn = null;

  function chevron() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M3.5 6l4.5 4.5L12.5 6');
    svg.appendChild(path);
    return svg;
  }

  function track(name, props) {
    if (window.jmTrack) window.jmTrack(name, props);
  }

  function allOpen() {
    return sections.every(function (sec) { return sec.classList.contains('is-open'); });
  }

  function open(sec, how, opts) {
    if (sec.classList.contains('is-open')) return;
    opts = opts || {};
    var world = sec.querySelector('.sec__world');
    var before = sec.getBoundingClientRect();
    var instant = reduced || opts.instant || before.top < 0;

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
    // let the carousel / zine reader re-measure now they're visible
    window.dispatchEvent(new Event('resize'));
    if (!opts.quiet) track('section_opened', { project: sec.id, how: how });
    if (allBtn && allOpen()) allBtn.parentNode.classList.add('is-done');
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
    var chev = document.createElement('span');
    chev.className = 'sec__chev';
    chev.appendChild(chevron());

    var tk = document.createElement('span');               // title + kind wrap together; the chevron stays right
    tk.className = 'sec__tk';
    tk.appendChild(t);
    tk.appendChild(k);
    btn.appendChild(tk);
    btn.appendChild(chev);
    btn.addEventListener('click', function () {
      open(sec, 'click');
      // hand focus to the opened section so keyboard users land in it
      sec.setAttribute('tabindex', '-1');
      sec.focus({ preventScroll: true });
    });
    sec.insertBefore(btn, sec.firstChild);
  });

  // "Open all", above the first section, lined up with the chevrons below it
  var bar = document.createElement('div');
  bar.className = 'fold-all';
  allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = 'fold-all__btn';
  allBtn.appendChild(document.createTextNode('Open all'));
  allBtn.appendChild(chevron());
  allBtn.addEventListener('click', function () {
    var shut = sections.filter(function (sec) { return !sec.classList.contains('is-open'); });
    track('sections_opened_all', { count: shut.length });
    // a quick cascade down the page; the ones on screen ripple open in order
    shut.forEach(function (sec, i) {
      if (reduced) open(sec, 'all', { quiet: true });
      else setTimeout(function () { open(sec, 'all', { quiet: true }); }, i * 55);
    });
    // the button goes once everything's open; hand focus to the first project
    var first = sections[0];
    first.setAttribute('tabindex', '-1');
    first.focus({ preventScroll: true });
  });
  bar.appendChild(allBtn);
  sections[0].parentNode.insertBefore(bar, sections[0]);

  // a link straight to a section (or a later hash change) opens it
  function openFromHash() {
    var id = location.hash.slice(1);
    var sec = id && document.getElementById(id);
    if (!sec || !sec.matches('section.sec[data-title]')) return;
    open(sec, 'link', { instant: true });
    var land = function () { sec.scrollIntoView({ block: 'start' }); };
    requestAnimationFrame(land);
    setTimeout(land, 350);
  }

  openFromHash();
  window.addEventListener('hashchange', openFromHash);
  window.addEventListener('beforeprint', function () {
    sections.forEach(function (sec) { open(sec, 'print', { instant: true, quiet: true }); });
  });
})();
