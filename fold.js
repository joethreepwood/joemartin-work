/* Folded sections.
   Every project section starts as a short slice of its own world: its
   background (and any chrome, like the browser bar or Paint title bar)
   with a title, a short description and a chevron on top.

   - Clicking a slice opens it, and puts its #id in the address bar so the
     link can be shared. The chevron stays in the open card's top right,
     flipped, and closes it again, as does a click anywhere in the open
     card's top strip (the height the slice was) that isn't on a control.
   - The button above the first slice opens the lot; once everything is
     open it reads "Close all". When that button scrolls out of view, a
     copy of it appears in the sticky top bar.
   - Links to a section (#vigil) open it, and printing opens everything.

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
  var topbar = document.querySelector('.topbar');
  var allBtns = [];                                      // the inline button and its top-bar copy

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
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function track(name, props) {
    if (window.jmTrack) window.jmTrack(name, props);
  }
  function isOpen(sec) { return sec.classList.contains('is-open'); }
  function allOpen() { return sections.every(isOpen); }
  function barHeight() { return topbar ? topbar.getBoundingClientRect().height : 0; }
  function sliceHeight(sec) {                            // --slice is in rem
    var rem = parseFloat(getComputedStyle(root).fontSize) || 16;
    return (parseFloat(getComputedStyle(sec).getPropertyValue('--slice')) || 5.4) * rem;
  }

  // the address bar follows what was last opened by hand
  function setHash(id) {
    if (!history.replaceState) return;
    var url = location.pathname + location.search + (id ? '#' + id : '');
    history.replaceState(history.state, '', url);
  }

  function open(sec, how, opts) {
    if (isOpen(sec)) return;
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

    sec.querySelector('.sec__open').setAttribute('aria-expanded', 'true');
    // let the carousel / zine reader re-measure now they're visible
    window.dispatchEvent(new Event('resize'));
    if (!opts.quiet) track('section_opened', { project: sec.id, how: how });
    syncAll();
  }

  // fold an open card back down to its slice
  function close(sec, opts) {
    if (!isOpen(sec)) return;
    opts = opts || {};
    var world = sec.querySelector('.sec__world');
    var rect = sec.getBoundingClientRect();
    var instant = reduced || opts.instant || rect.bottom < 0;
    world.style.maxHeight = world.getBoundingClientRect().height + 'px';   // fold from where it is
    if (instant) sec.classList.add('is-instant');
    world.getBoundingClientRect();
    sec.classList.remove('is-open', 'is-opening');
    world.style.maxHeight = '';
    if (instant) requestAnimationFrame(function () { sec.classList.remove('is-instant'); });
    sec.querySelector('.sec__open').setAttribute('aria-expanded', 'false');
    if (location.hash === '#' + sec.id) setHash('');
    syncAll();
  }

  // both copies of the all-button read "Close all" whenever everything is open
  function syncAll() {
    var all = allOpen();
    allBtns.forEach(function (b) {
      b.classList.toggle('is-all-open', all);
      b.querySelector('.fold-all__label').textContent = all ? 'Close all' : 'Open all';
      b.setAttribute('aria-expanded', all ? 'true' : 'false');
    });
    if (bar) bar.classList.toggle('is-all-open', all);
  }

  // build the slice header for each section
  sections.forEach(function (sec) {
    var world = sec.querySelector(':scope > :not(.label)');
    if (!world) return;
    world.classList.add('sec__world');
    if (!world.id) world.id = sec.id + '-body';

    var btn = el('button', 'sec__open');
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', world.id);
    btn.style.setProperty('--r', getComputedStyle(world).borderRadius);   // the faded picture follows the card's corners

    var t = el('span', 'sec__t', sec.dataset.title);
    var tk = el('span', 'sec__tk');                      // title + description stack; the chevron stays right
    tk.appendChild(t);
    tk.appendChild(el('span', 'sec__k', sec.dataset.kind));
    var chev = el('span', 'sec__chev');
    chev.appendChild(chevron());
    btn.appendChild(tk);
    btn.appendChild(chev);
    function shut() {
      var top = sec.getBoundingClientRect().top + window.pageYOffset;
      close(sec);
      sec.classList.remove('is-head');
      track('section_closed', { project: sec.id });
      if (top < window.pageYOffset + barHeight()) {       // its top is off screen: follow it up
        window.scrollTo({ top: Math.max(0, top - barHeight() - 24), behavior: reduced ? 'auto' : 'smooth' });
      }
    }
    // the same button closes it again: once open it shrinks to just the chevron, flipped
    btn.addEventListener('click', function () {
      if (!isOpen(sec)) {
        open(sec, 'click');
        setHash(sec.id);
        return;
      }
      shut();
    });
    sec.insertBefore(btn, sec.firstChild);

    // ...and so does a click anywhere in the open card's top strip, the same
    // height the slice was (or down to the chevron, if that sits lower),
    // unless it lands on a link or control there
    var CONTROLS = 'a,button,input,select,textarea,label,iframe,video,audio,summary,[tabindex]';
    function inHead(e) {
      if (!isOpen(sec) || sec.classList.contains('is-opening')) return false;
      var top = world.getBoundingClientRect().top;
      var band = Math.max(sliceHeight(sec), btn.getBoundingClientRect().bottom - top + 8);
      return e.clientY - top <= band && !e.target.closest(CONTROLS);
    }
    world.addEventListener('click', function (e) {
      var sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed) return;                // they were selecting text
      if (inHead(e)) shut();
    });
    world.addEventListener('mousemove', function (e) { sec.classList.toggle('is-head', inHead(e)); });
    world.addEventListener('mouseleave', function () { sec.classList.remove('is-head'); });

  });

  function makeAllBtn(cls) {
    var b = el('button', cls);
    b.type = 'button';
    b.setAttribute('aria-controls', sections.map(function (sec) { return sec.querySelector('.sec__world').id; }).join(' '));
    b.appendChild(el('span', 'fold-all__label', 'Open all'));
    b.appendChild(chevron());
    b.addEventListener('click', toggleAll);
    allBtns.push(b);
    return b;
  }

  function toggleAll() {
    if (allOpen()) {
      track('sections_closed_all', { count: sections.length });
      setHash('');
      // from the top bar, deep in the page: fold everything at once and
      // land on the slice of whatever was being read
      var bh = barHeight();
      var reading = root.classList.contains('fold-past') &&
        sections.filter(function (sec) { return sec.getBoundingClientRect().bottom > bh + 40; })[0];
      if (reading) {
        sections.forEach(function (sec) { close(sec, { instant: true }); });
        window.scrollTo({ top: reading.getBoundingClientRect().top + window.pageYOffset - bh - 24, behavior: 'auto' });
      } else {
        sections.forEach(function (sec) { close(sec); });
      }
      return;
    }
    var shut = sections.filter(function (sec) { return !isOpen(sec); });
    track('sections_opened_all', { count: shut.length });
    // a quick cascade down the page; the ones on screen ripple open in order
    shut.forEach(function (sec, i) {
      if (reduced) open(sec, 'all', { quiet: true });
      else setTimeout(function () { open(sec, 'all', { quiet: true }); }, i * 55);
    });
  }

  // the inline button, above the first slice and flush with the chevrons
  var bar = el('div', 'fold-all');
  bar.appendChild(makeAllBtn('fold-all__btn'));
  sections[0].parentNode.insertBefore(bar, sections[0]);

  // its copy in the top bar, shown once the inline one has scrolled away
  var nav = document.querySelector('.topbar__nav');
  if (nav) {
    nav.insertBefore(makeAllBtn('topbar__fold'), nav.firstChild);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        var en = entries[0];
        root.classList.toggle('fold-past', !en.isIntersecting && en.boundingClientRect.top < barHeight());
      }, { rootMargin: '-' + Math.round(barHeight()) + 'px 0px 0px 0px' }).observe(bar);
    }
  }
  syncAll();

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
