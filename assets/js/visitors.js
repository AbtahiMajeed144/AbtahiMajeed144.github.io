/* ==========================================================================
   Visitor map and visit analytics.
   Paste your own IDs into CONFIG. Anything left empty is not loaded.
   Nothing is tracked on localhost / file:// so your own previews do not count.
   ========================================================================== */
(function () {
  'use strict';

  var CONFIG = {
    /* MapMyVisitors: the map at the bottom of the home page.
       mapmyvisitors.com -> create your widget -> in the code it gives you,
       copy the long value after "d=" (stop at the next "&"). */
    mapmyvisitors: 'I8pySeCYd3wUjsx3lu2rrhWJl4hFwlhOSb1YDLqzUXo',
    mapType: 'tt',             // 'tt' = map + visitor count (your widget's choice), 'm' = count + start date, 'n' = map only

    /* Statcounter: a per-visit log (IP address, ISP or organisation, city,
       referring page, pages viewed, time on page, returning or new).
       statcounter.com -> add project -> "Default guide" install code:
       copy the numbers in  sc_project=...  and  sc_security="..."  */
    statcounterProject: '13381651',
    statcounterSecurity: '6c90f2d7',

    /* Google Analytics 4: aggregate reports (cities, devices, browsers,
       traffic sources, engagement time, real-time view).
       Measurement ID, looks like G-XXXXXXXXXX. */
    ga4: '',

    /* Microsoft Clarity: click/scroll heatmaps and session recordings.
       Project ID from clarity.microsoft.com. Leave empty if you do not want recordings. */
    clarity: '',

    /* true: load nothing for visitors whose browser sends Do Not Track or Global Privacy Control. */
    respectDoNotTrack: false
  };

  var isLocal = location.protocol === 'file:' ||
    /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var optedOut = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  var track = !isLocal && !(CONFIG.respectDoNotTrack && optedOut);
  var used = [];

  function loadScript(src, parent, id) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    if (id) s.id = id;
    (parent || document.head).appendChild(s);
    return s;
  }

  /* Third-party scripts start only after the page has finished loading, so a slow
     service (MapMyVisitors can take 20+ seconds) never holds up the page itself. */
  function afterLoad(fn) {
    if (document.readyState === 'complete') setTimeout(fn, 300);
    else window.addEventListener('load', function () { setTimeout(fn, 300); });
  }

  /* ---- Visitor map (only on pages that have #visitor-map) ---- */
  var box = document.getElementById('visitor-map');
  if (box) {
    var section = box.closest('section') || box;
    if (CONFIG.mapmyvisitors && track) {
      section.hidden = false;
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      var p = {
        d: CONFIG.mapmyvisitors,
        w: 'a',                                   // fill the card width
        t: CONFIG.mapType || 'n',
        co: dark ? '161a1d' : 'f3f1ea',           // ocean = card background
        cl: dark ? '2b6f5f' : '0c7a64',           // land = site accent (muted in dark mode)
        ct: dark ? 'c6cbd0' : '3b424c'            // text
      };
      var q = Object.keys(p).map(function (k) { return k + '=' + encodeURIComponent(p[k]); }).join('&');
      var note = document.createElement('p');
      note.className = 'map-placeholder';
      note.textContent = 'Loading the visitor map…';
      box.appendChild(note);
      afterLoad(function () {
        // the widget finds this exact id and draws the map right after the tag
        var tag = document.createElement('script');
        tag.id = 'mapmyvisitors';
        tag.type = 'text/javascript';
        tag.async = true;
        tag.src = 'https://mapmyvisitors.com/map.js?' + q;
        box.appendChild(tag);
        var waited = 0, timer = setInterval(function () {
          waited += 500;
          if (box.querySelector('#mapmyvisitors-widget')) { note.remove(); clearInterval(timer); }
          else if (waited === 12000) note.textContent = 'The map service is slow to respond right now. The map will appear here when it does.';
          else if (waited >= 180000) clearInterval(timer);
        }, 500);
      });
      used.push('MapMyVisitors');
    } else if (isLocal) {
      section.hidden = false;
      box.innerHTML = '<p class="map-placeholder">' + (CONFIG.mapmyvisitors
        ? 'Visitor map is set up. It loads on the live site, not on this local preview.'
        : 'Visitor map: paste your MapMyVisitors ID into assets/js/visitors.js.') + '</p>';
    }
  }

  if (track) afterLoad(function () {
    /* ---- Statcounter (invisible counter) ---- */
    if (CONFIG.statcounterProject && CONFIG.statcounterSecurity) {
      window.sc_project = Number(CONFIG.statcounterProject);
      window.sc_invisible = 1;
      window.sc_security = CONFIG.statcounterSecurity;
      loadScript('https://www.statcounter.com/counter/counter.js');
      used.push('Statcounter');
    }

    /* ---- Google Analytics 4 ---- */
    if (CONFIG.ga4) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', CONFIG.ga4);
      loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CONFIG.ga4));
      used.push('Google Analytics');
    }

    /* ---- Microsoft Clarity ---- */
    if (CONFIG.clarity) {
      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      loadScript('https://www.clarity.ms/tag/' + encodeURIComponent(CONFIG.clarity));
      used.push('Microsoft Clarity');
    }
  });

})();
