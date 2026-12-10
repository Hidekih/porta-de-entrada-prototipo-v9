/* Porta de Entrada da Cultura · protótipo V8 e V9
   - light/dark switch (saved in this browser)
   - fits the layout to the window: below the width a layout was drawn for, it is scaled down
   - banner carousel (V8: arrows, dots, pause, every 7 s; V9: campaign thumbnails, pause, moves on when the progress fill ends;
     both start paused if the system asks for reduced motion)
   - buttons and links with no destination in the prototype show a short message */
(function () {
  'use strict';
  var KEY = 'pde-prototipo-tema';
  var root = document.documentElement;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------- theme
  function isDark() { return root.getAttribute('data-theme') === 'dark'; }
  function syncTheme() {
    var dark = isDark();
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', dark ? 'true' : 'false');
      b.setAttribute('aria-label', dark ? 'Usar tema claro' : 'Usar tema escuro');
    });
  }
  function toggleTheme() {
    var next = isDark() ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(KEY, next); } catch (e) { /* private mode: not saved */ }
    syncTheme();
  }

  // ---------------------------------------------------------------- fit the visible layout to the window
  function fit() {
    var vw = root.clientWidth;
    document.querySelectorAll('.bpv').forEach(function (el) {
      el.style.zoom = '';
      el.style.width = '';
      if (getComputedStyle(el).display === 'none') return;
      var dw = Number(el.getAttribute('data-dw'));
      if (vw < dw) {
        el.style.width = dw + 'px';
        el.style.zoom = String(vw / dw);
      }
    });
  }

  // ---------------------------------------------------------------- message
  var toastEl, toastTimer;
  function toast(text) {
    toastEl = toastEl || document.querySelector('.proto-toast');
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3800);
  }

  // ---------------------------------------------------------------- carousel
  function visible(el) { return el.getClientRects().length > 0; }

  function Carousel(sec) {
    // V8: one [data-slide] per banner. V9: each campaign has several pieces ([data-s]: text, photo, progress fill),
    // the "done" fills ([data-done]) of the campaigns already shown, and the end of the progress fill moves on.
    var multi = sec.querySelector('[data-s]') !== null;
    var slides = Array.prototype.slice.call(sec.querySelectorAll('[data-slide]'));
    var pieces = Array.prototype.slice.call(sec.querySelectorAll('[data-s]'));
    var done = Array.prototype.slice.call(sec.querySelectorAll('[data-done]'));
    var dots = Array.prototype.slice.call(sec.querySelectorAll('[data-car-go]'));
    var count = sec.querySelector('[data-car-count]');
    var nums = Array.prototype.slice.call(sec.querySelectorAll('[data-car-num]'));
    var caption = sec.querySelector('[data-car-caption]');
    var toggles = Array.prototype.slice.call(sec.querySelectorAll('[data-car="toggle"]'));
    var n = multi ? Number(sec.getAttribute('data-n')) : slides.length;
    var i = 0, playing = !reduced, timer = null;
    function pad(x) { return String(x).padStart(2, '0'); }

    function render() {
      if (multi) {
        pieces.forEach(function (el) { el.hidden = Number(el.getAttribute('data-s')) !== i; });
        done.forEach(function (el) { el.hidden = !(Number(el.getAttribute('data-done')) < i); });
        nums.forEach(function (el) { el.textContent = pad(i + 1); });
      } else {
        slides.forEach(function (s, k) { s.hidden = k !== i; });
      }
      dots.forEach(function (d) {
        var k = Number(d.getAttribute('data-car-go'));
        d.setAttribute('aria-current', k === i ? 'true' : 'false');
        if (multi) { d.style.opacity = k === i ? '1' : '0.62'; return; }
        var bar = d.querySelector('span');
        if (bar) {
          bar.style.width = k === i ? '26px' : '10px';
          bar.style.background = k === i ? '#ffffff' : 'rgba(255,255,255,0.55)';
        }
      });
      if (count) count.textContent = pad(i + 1) + ' / ' + pad(n);
      if (caption) {
        caption.setAttribute('aria-live', playing ? 'off' : 'polite');
        caption.textContent = 'Banner ' + (slides[i].getAttribute('aria-label') || (i + 1));
      }
      sec.toggleAttribute('data-paused', !playing);
      toggles.forEach(function (t) {
        t.setAttribute('aria-label', multi
          ? (playing ? 'Pausar troca automática' : 'Retomar troca automática')
          : (playing ? 'Pausar a troca automática dos banners' : 'Continuar a troca automática dos banners'));
      });
    }
    function restart() {
      if (multi) return;   // V9 moves on when the progress fill ends (animationend below)
      clearInterval(timer);
      timer = setInterval(function () {
        if (playing && !document.hidden && visible(sec)) go(i + 1);
      }, 7000);
    }
    function go(k) { i = (k + n) % n; render(); }

    sec.addEventListener('click', function (e) {
      var b = e.target.closest('[data-car], [data-car-go]');
      if (!b) return;
      var act = b.getAttribute('data-car');
      if (act === 'toggle') playing = !playing;
      else if (act === 'prev') go(i - 1);
      else if (act === 'next') go(i + 1);
      else go(Number(b.getAttribute('data-car-go')));
      render();
      restart();
    });
    if (multi) {
      sec.addEventListener('animationend', function (e) {
        if (playing && e.target.classList.contains('g-pg')) go(i + 1);
      });
    }
    render();
    restart();
    // the next photos load in the background so a change never shows an empty frame
    window.addEventListener('load', function () {
      if (!visible(sec)) return;
      (multi ? pieces : slides).forEach(function (s) { s.querySelectorAll('img').forEach(function (im) { im.loading = 'eager'; }); });
    });
  }
  // ---------------------------------------------------------------- clicks
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-theme-toggle]')) { toggleTheme(); return; }
    var b = e.target.closest('[data-toast]');
    if (b) { toast(b.getAttribute('data-toast')); return; }
    var a = e.target.closest('a[href^="#"]');
    if (a) {
      var id = a.getAttribute('href').slice(1);
      if (!id || !document.getElementById(id)) {
        e.preventDefault();
        toast('Este link ainda não tem destino definido no protótipo.');
      }
    }
  });

  syncTheme();
  fit();
  window.addEventListener('resize', fit);
  document.querySelectorAll('[data-carousel]').forEach(Carousel);
})();
