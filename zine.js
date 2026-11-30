/* Page-turner + zoom for the Everybody zine.
   Native scroll-snap does the turning (and swiping on phones); this adds
   the prev/next buttons, arrow keys, the page counter, and a zoom dialog
   that shows the current page large and turns in step with the reader.
   Without JS the pages still scroll/swipe and the PDF link still works;
   the other controls stay hidden. */
(function () {
  var root = document.querySelector('[data-zine]');
  if (!root) return;
  var track = root.querySelector('[data-ztrack]');
  if (!track) return;
  var pages = Array.prototype.slice.call(track.querySelectorAll('.zpage'));
  if (!pages.length) return;

  var $ = function (sel) { return root.querySelector(sel); };
  var prev = $('[data-zprev]'), next = $('[data-znext]'), count = $('[data-zcount]');
  var zoomBtn = $('[data-zzoom]'), dialog = $('[data-zdialog]'), zimg = $('[data-zimg]');
  var zprev = $('[data-zzprev]'), znext = $('[data-zznext]'), zcount = $('[data-zzcount]'), zclose = $('[data-zclose]');
  var canZoom = !!(dialog && dialog.showModal && zimg);
  var current = 0, seen = {};

  var status = document.createElement('span');
  status.className = 'sr-only';
  status.setAttribute('aria-live', 'polite');
  root.appendChild(status);

  function label(i) {
    if (i === 0) return 'Cover';
    if (i === pages.length - 1) return 'Back cover';
    return 'Page ' + (i + 1);
  }

  function go(i) {
    current = Math.max(0, Math.min(pages.length - 1, i));
    track.scrollTo({ left: pages[current].offsetLeft, behavior: 'smooth' });
    render();   // update now; the scroll listener re-syncs when it settles
  }

  function render() {
    var text = label(current), first = current === 0, last = current === pages.length - 1;
    if (count) count.textContent = text;
    if (zcount) zcount.textContent = text;
    if (prev) prev.disabled = first;
    if (next) next.disabled = last;
    if (zprev) zprev.disabled = first;
    if (znext) znext.disabled = last;
    status.textContent = text + ' of ' + pages.length;
    if (canZoom && dialog.open) {
      var img = pages[current].querySelector('img');
      zimg.src = img.currentSrc || img.src;
      zimg.alt = img.alt;
    }
    if (current > 0 && !seen[text] && window.jmTrack) {
      seen[text] = true;
      window.jmTrack('zine_page_viewed', { project: 'everybody', page: text });
    }
  }

  function sync() {
    var x = track.scrollLeft, best = Infinity, nearest = 0;
    pages.forEach(function (el, i) {
      var d = Math.abs(el.offsetLeft - x);
      if (d < best) { best = d; nearest = i; }
    });
    if (nearest !== current) { current = nearest; }
    render();
  }

  if (prev) prev.addEventListener('click', function () { go(current - 1); });
  if (next) next.addEventListener('click', function () { go(current + 1); });
  if (zprev) zprev.addEventListener('click', function () { go(current - 1); });
  if (znext) znext.addEventListener('click', function () { go(current + 1); });

  // arrow keys turn pages, on the reader or inside the zoom dialog
  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
  });

  if (canZoom && zoomBtn) {
    zoomBtn.addEventListener('click', function () {
      dialog.showModal();
      render();
      if (window.jmTrack) window.jmTrack('zine_zoomed', { project: 'everybody', page: label(current) });
    });
    if (zclose) zclose.addEventListener('click', function () { dialog.close(); });
    // click on the dark backdrop (the dialog box itself, not its contents) closes
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', function () { if (zoomBtn) zoomBtn.focus(); });
  } else if (zoomBtn) {
    zoomBtn.hidden = true;
  }

  var t;
  track.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(sync, 80); });
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(sync, 120); });

  root.classList.add('is-ready');
  sync();
})();
