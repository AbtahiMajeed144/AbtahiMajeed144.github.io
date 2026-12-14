/* Small, dependency-free behaviours shared by every page. */
(function () {
  'use strict';
  var root = document.documentElement;

  /* ---- Theme toggle (initial theme is set inline in <head> to avoid a flash) ---- */
  var themeBtn = document.querySelector('.theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      window.dispatchEvent(new CustomEvent('themechange', { detail: next }));
    });
  }

  /* ---- Mobile navigation ---- */
  var navBtn = document.querySelector('.nav-toggle');
  var navLinks = document.getElementById('nav-links');
  if (navBtn && navLinks) {
    navBtn.addEventListener('click', function () {
      var open = navLinks.classList.toggle('open');
      navBtn.setAttribute('aria-expanded', String(open));
    });
  }

  /* ---- Email: assembled here so the address is not sitting in the HTML for scrapers ---- */
  document.querySelectorAll('[data-email-user]').forEach(function (el) {
    var addr = el.getAttribute('data-email-user') + '@' + el.getAttribute('data-email-domain');
    if (el.tagName === 'A') el.setAttribute('href', 'mailto:' + addr);
    if (el.hasAttribute('data-email-show')) el.textContent = addr;
  });

  /* ---- Abstract / BibTeX panels ---- */
  document.querySelectorAll('[data-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var panel = document.getElementById(btn.getAttribute('data-toggle'));
      if (!panel) return;
      var willOpen = panel.hasAttribute('hidden');
      // close sibling panels of the same publication so only one is open at a time
      var pub = btn.closest('.pub');
      if (pub) {
        pub.querySelectorAll('[data-toggle]').forEach(function (b) {
          var p = document.getElementById(b.getAttribute('data-toggle'));
          if (p && p !== panel) { p.setAttribute('hidden', ''); b.setAttribute('aria-expanded', 'false'); }
        });
      }
      if (willOpen) panel.removeAttribute('hidden'); else panel.setAttribute('hidden', '');
      btn.setAttribute('aria-expanded', String(willOpen));
    });
  });

  /* ---- Copy BibTeX ---- */
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var src = document.getElementById(btn.getAttribute('data-copy'));
      if (!src || !navigator.clipboard) return;
      navigator.clipboard.writeText(src.textContent.trim()).then(function () {
        var old = btn.textContent;
        btn.textContent = 'Copied';
        setTimeout(function () { btn.textContent = old; }, 1400);
      });
    });
  });

  /* ---- Older news ---- */
  var newsBtn = document.querySelector('.news-toggle');
  if (newsBtn) {
    newsBtn.addEventListener('click', function () {
      var older = document.getElementById(newsBtn.getAttribute('aria-controls'));
      var open = older.classList.toggle('open');
      newsBtn.setAttribute('aria-expanded', String(open));
      newsBtn.querySelector('.label').textContent = open ? 'Fewer' : 'Older news';
    });
  }

  /* ---- Publication topic filter ---- */
  var filterBtns = document.querySelectorAll('.filter-btn');
  if (filterBtns.length) {
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tag = btn.getAttribute('data-filter');
        filterBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        document.querySelectorAll('.pub[data-tags]').forEach(function (pub) {
          var show = tag === 'all' || pub.getAttribute('data-tags').split(' ').indexOf(tag) !== -1;
          pub.classList.toggle('is-hidden', !show);
        });
        // hide year labels whose group became empty
        document.querySelectorAll('.year-group').forEach(function (g) {
          var any = g.querySelector('.pub:not(.is-hidden)');
          g.style.display = any ? '' : 'none';
        });
      });
    });
  }
})();
