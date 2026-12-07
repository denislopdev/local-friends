/* Local Friends — UI controller */
(function () {
  'use strict';

  var LF = window.LF;
  var t = LF.i18n.t;
  var $ = function (id) { return document.getElementById(id); };
  var body = document.body;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touch = window.matchMedia('(hover: none)').matches;

  var GAMES = [
    { slug: 'color-memory', key: 'g_color', url: 'https://icewall.ca/Color-Memory-Game/',
      glyph: '<rect x="3" y="3" width="8" height="8" rx="2" fill="#e5352b"/><rect x="13" y="3" width="8" height="8" rx="2" fill="#2b6cf0"/><rect x="3" y="13" width="8" height="8" rx="2" fill="#f2b705"/><rect x="13" y="13" width="8" height="8" rx="2" fill="#1fa67a"/>' },
    { slug: 'patches', key: 'g_patches', url: 'https://icewall.ca/patches-puzzle-game/',
      glyph: '<rect x="3" y="3" width="11" height="7" rx="1.6" fill="#ff8a65"/><rect x="16" y="3" width="5" height="12" rx="1.6" fill="#7e57c2"/><rect x="3" y="12" width="5" height="9" rx="1.6" fill="#26a69a"/><rect x="10" y="12" width="4" height="4" rx="1.2" fill="#ffca28"/><rect x="10" y="18" width="11" height="3" rx="1.2" fill="#42a5f5"/>' },
    { slug: 'snake', key: 'g_snake', url: 'https://icewall.ca/Modern-Snake-Game/',
      glyph: '<path d="M4 17h6a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h9" fill="none" stroke="#1fa67a" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="17" r="2" fill="#e5352b"/>' },
    { slug: 'chess', key: 'g_chess', url: 'https://icewall.ca/Chess-vs-Computer/',
      glyph: '<path d="M8 20h9l-1-3H9zM9.5 17l.6-4.6L8 10.5c0-3.3 2.4-6 5.6-6l1.4 2.2 2 1.2-.9 2.1-2.4-.5-1.6 2.3.9 5.2" fill="#142338"/>' }
  ];

  var data = { places: [], byKey: {}, provinces: [], events: [], uevents: [], eventsLoaded: false, genres: null, cities: [], notePlaces: [], noteFeed: [] };
  var ui = {
    panel: null, panelOpts: {}, place: null, places: null, explore: null, returnFocus: null,
    radioMode: { mode: 'top', province: '', genre: '' },
    eventsRange: 'month', statsPeriod: 'today', stats: null,
    layers: { radio: true, events: true, notes: true },
    notesFilter: null, notesTimer: null, notesMapTimer: null,
    chatTimer: null, chatSince: 0, chatJoined: false
  };

  /* ------------------------------------------------------------ utils */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ls(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { return null; }
  }

  function sid() {
    var v = null;
    try { v = sessionStorage.getItem('lf_sid'); } catch (e) {}
    if (!v) {
      var a = new Uint8Array(16);
      (window.crypto || window.msCrypto).getRandomValues(a);
      v = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      try { sessionStorage.setItem('lf_sid', v); } catch (e) {}
    }
    return v;
  }

  function track(type, extra) {
    var p = new URLSearchParams();
    p.set('type', type);
    p.set('sid', sid());
    if (extra) Object.keys(extra).forEach(function (k) { p.set(k, extra[k]); });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon('api/track.php', p)) return;
    } catch (e) {}
    fetch('api/track.php', { method: 'POST', body: p, keepalive: true }).catch(function () {});
  }
  LF.track = track;

  function getJSON(url) {
    return fetch(url, { headers: { Accept: 'application/json' } }).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.json();
    });
  }

  var toastTimer;
  function toast(msg, ms) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, ms || 3600);
  }

  function isPhone() { return window.innerWidth < 700; }

  function initLayers() {
    try {
      var raw = JSON.parse(ls('lf_layers') || '{}');
      ['radio', 'events', 'notes'].forEach(function (k) {
        if (typeof raw[k] === 'boolean') ui.layers[k] = raw[k];
      });
    } catch (e) {}
    document.querySelectorAll('#layers [data-layer]').forEach(function (btn) {
      var name = btn.getAttribute('data-layer');
      btn.setAttribute('aria-pressed', ui.layers[name] !== false);
      btn.addEventListener('click', function () {
        ui.layers[name] = !(ui.layers[name] !== false);
        btn.setAttribute('aria-pressed', ui.layers[name]);
        ls('lf_layers', JSON.stringify(ui.layers));
        applyLayers();
      });
    });
    applyLayers();
  }

  function applyLayers() {
    ['radio', 'events', 'notes'].forEach(function (name) {
      var on = ui.layers[name] !== false;
      if (LF.map && LF.map.setLayerVisible) LF.map.setLayerVisible(name, on);
      var btn = document.querySelector('#layers [data-layer="' + name + '"]');
      if (btn) btn.setAttribute('aria-pressed', on);
    });
  }

  function mapInset() {
    if (isPhone()) return { top: 70, bottom: window.innerHeight * 0.55 };
    return { right: ui.panel ? 500 : 90, left: 40, top: 60, bottom: 70 };
  }

  function initial(name) {
    var m = String(name || '').replace(/[^A-Za-zÀ-ÿ0-9]/g, '');
    return esc((m[0] || '•').toUpperCase());
  }

  function art(st, cls) {
    return '<span class="' + cls + '" data-initial="' + initial(st.name) + '">' +
      (st.image ? '<img src="' + esc(st.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') + '</span>';
  }

  function bindImgFallback(root) {
    root.addEventListener('error', function (ev) {
      if (ev.target.tagName === 'IMG') ev.target.remove();
    }, true);
  }

  function fmtDate(iso, opts) {
    var d = new Date(iso + 'T12:00:00');
    return d.toLocaleDateString(LF.i18n.lang === 'fr' ? 'fr-CA' : 'en-CA', opts);
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function addDays(iso, n) {
    var d = new Date(iso + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  /* ---------------------------------------------------- station lists */

  function stationRows(list, opts) {
    opts = opts || {};
    var cur = LF.radio.state.station;
    var playing = LF.radio.state.status === 'playing' || LF.radio.state.status === 'loading';
    return '<ul class="st-list">' + list.map(function (st, i) {
      var on = cur && cur.id === st.id;
      var fav = LF.radio.isFav(st.id);
      var meta = [];
      if (opts.showPlace) meta.push(esc(st.city || st.province_name || ''));
      if (st.genre) meta.push(esc(st.genre));
      if (st.bitrate) meta.push(st.bitrate + ' kbps');
      return '<li class="st' + (on ? ' is-current' + (playing ? ' is-playing' : '') : '') + '">' +
        '<button type="button" class="st-play" data-i="' + i + '">' + art(st, 'st-art') +
        '<span class="st-text"><span class="st-name">' + esc(st.name) + '</span>' +
        (meta.length ? '<span class="st-meta">' + meta.join(' · ') + '</span>' : '') + '</span>' +
        '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></button>' +
        '<button type="button" class="st-fav" data-fav="' + i + '" aria-pressed="' + fav + '" aria-label="' + esc(fav ? t('unsave') : t('save')) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/></svg></button></li>';
    }).join('') + '</ul>';
  }

  function bindRows(root, list, queue) {
    root.querySelectorAll('.st-play').forEach(function (b) {
      b.addEventListener('click', function () {
        var st = list[+b.getAttribute('data-i')];
        LF.radio.play(st, queue || list);
      });
    });
    root.querySelectorAll('.st-fav').forEach(function (b) {
      b.addEventListener('click', function () {
        LF.radio.toggleFav(list[+b.getAttribute('data-fav')]);
      });
    });
  }

  function refreshRows() {
    var cur = LF.radio.state.station;
    var playing = LF.radio.state.status === 'playing' || LF.radio.state.status === 'loading';
    document.querySelectorAll('.st-list').forEach(function (ul) {
      var list = ul._list;
      if (!list) return;
      ul.querySelectorAll('.st').forEach(function (li, i) {
        var st = list[i];
        if (!st) return;
        var on = cur && cur.id === st.id;
        li.classList.toggle('is-current', !!on);
        li.classList.toggle('is-playing', !!on && playing);
        var fb = li.querySelector('.st-fav');
        var fav = LF.radio.isFav(st.id);
        fb.setAttribute('aria-pressed', fav);
        fb.setAttribute('aria-label', fav ? t('unsave') : t('save'));
      });
    });
  }

  function mountList(host, list, opts) {
    host.innerHTML = stationRows(list, opts);
    var ul = host.querySelector('.st-list');
    ul._list = list;
    bindRows(host, list, opts && opts.queue);
  }

  /* ---------------------------------------------------- places (map) */

  function loadPlaces() {
    return getJSON('api/radio.php?r=places').then(function (d) {
      if (!d || !Array.isArray(d.places)) throw new Error('places');
      data.provinces = d.provinces || [];
      data.places = d.places.map(function (p) {
        p.key = p.p + '|' + p.city;
        p.stations.forEach(function (s) { s.place = p.key; s.province_code = s.province_code || p.p; });
        data.byKey[p.key] = p;
        return p;
      });
      LF.map.setBeacons(data.places);
      var st = LF.radio.state.station;
      if (st && st.place && LF.radio.state.status === 'playing') LF.map.setLive(st.place);
      body.classList.add('has-places');
    });
  }

  function placesFailed() {
    var h = $('hint');
    h.innerHTML = '<span>' + esc(t('radioError')) + '</span> <button type="button" class="link-btn" id="hintRetry">' + esc(t('retry')) + '</button>';
    h.classList.add('is-on', 'is-error');
    $('hintRetry').addEventListener('click', function () {
      h.classList.remove('is-on', 'is-error');
      loadPlaces().then(showHint).catch(placesFailed);
    });
  }

  function showHint() {
    if (ls('lf_hinted')) return;
    var h = $('hint');
    h.classList.remove('is-error');
    h.textContent = t(touch ? 'hintTouch' : 'hint');
    h.classList.add('is-on');
  }

  function hideHint() {
    if ($('hint').classList.contains('is-error')) return;
    $('hint').classList.remove('is-on');
    ls('lf_hinted', '1');
  }

  /* ---------------------------------------------------- place / province popover */

  function foldNorm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function hayHas(q, parts) {
    if (!q) return false;
    for (var i = 0; i < parts.length; i++) {
      if (foldNorm(parts[i]).indexOf(q) !== -1) return true;
    }
    return false;
  }

  function searchStations(q) {
    var out = [];
    var seen = {};
    (data.places || []).forEach(function (p) {
      (p.stations || []).forEach(function (s) {
        if (seen[s.id]) return;
        if (!hayHas(q, [s.name, s.city, s.genre, p.city, p.province, p.p, s.province_name])) return;
        seen[s.id] = true;
        out.push(Object.assign({}, s, {
          city: s.city || p.city,
          province_name: s.province_name || p.province || p.p
        }));
      });
    });
    out.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    return out.slice(0, 80);
  }

  function searchEvents(q) {
    var today = todayISO();
    return (data.events || []).concat(data.uevents || []).filter(function (e) {
      if (!(e.end >= today && isFinite(e.lat))) return false;
      return hayHas(q, [e.name, e.city, e.place, e.body, e.host, e.province]);
    }).slice(0, 80);
  }

  function searchNotes(notes, q) {
    return (notes || []).filter(function (n) {
      return hayHas(q, [n.body, n.name, n.city, n.province || n.p]);
    }).slice(0, 80);
  }

  function openSearch(query) {
    var raw = String(query || '').trim();
    var q = foldNorm(raw);
    if (q.length < 2) {
      toast(t('searchShort'));
      return;
    }
    Promise.all([
      data.places.length ? Promise.resolve() : loadPlaces().catch(function () {}),
      data.eventsLoaded ? Promise.resolve() : loadEvents()
    ]).then(function () {
      openExplore({
        mode: 'search',
        query: raw,
        q: q,
        title: t('searchTitle'),
        code: 'CA',
        places: data.places || [],
        open: '',
        focusKey: null
      });
    });
  }

  function bindSearch() {
    var form = $('searchForm');
    var input = $('searchInput');
    if (!form || !input) return;
    var timer = null;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      openSearch(input.value);
    });
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var v = input.value.trim();
      if (foldNorm(v).length < 2) return;
      if (!ui.explore || ui.explore.mode !== 'search') return;
      timer = setTimeout(function () { openSearch(v); }, 280);
    });
  }

  function aboutHtml() {
    return '<p>' + esc(t('aboutLead')) + '</p>' +
      '<p><strong>' + esc(t('aboutMap')) + '</strong></p>' +
      '<ul class="about-list">' +
        '<li><span class="layer-swatch is-radio" aria-hidden="true"></span><span>' + esc(t('aboutRadio')) + '</span></li>' +
        '<li><span class="layer-swatch is-events" aria-hidden="true"></span><span>' + esc(t('aboutEvents')) + '</span></li>' +
        '<li><span class="layer-swatch is-notes" aria-hidden="true"></span><span>' + esc(t('aboutNotes')) + '</span></li>' +
      '</ul>' +
      '<p><strong>' + esc(t('aboutMenus')) + '</strong> ' + esc(t('aboutMenusBody')) + '</p>' +
      '<p>' + esc(t('aboutSearch')) + '</p>' +
      '<p class="about-credit"><a href="https://buymeacoffee.com/denislopdev" target="_blank" rel="noopener">' +
        esc(t('aboutCreator')) + '</a></p>';
  }

  function paintAbout() {
    var bodyEl = $('aboutBody');
    if (bodyEl) bodyEl.innerHTML = aboutHtml();
  }

  function openAbout() {
    var el = $('about');
    var btn = $('aboutBtn');
    if (!el) return;
    paintAbout();
    el.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(function () {
      var close = $('aboutClose');
      if (close && ui.keyboard) close.focus({ preventScroll: true });
    });
  }

  function closeAbout() {
    var el = $('about');
    var btn = $('aboutBtn');
    if (!el || el.hidden) return;
    el.hidden = true;
    if (btn) {
      btn.setAttribute('aria-expanded', 'false');
      if (ui.keyboard) btn.focus({ preventScroll: true });
    }
  }

  function bindAbout() {
    var btn = $('aboutBtn');
    var el = $('about');
    if (!btn || !el) return;
    btn.addEventListener('click', function () {
      if (el.hidden) openAbout();
      else closeAbout();
    });
    $('aboutClose').addEventListener('click', closeAbout);
    el.addEventListener('click', function (e) {
      if (e.target === el) closeAbout();
    });
  }

  function citiesForProvince(code) {
    return (data.cities || []).filter(function (c) { return c.p === code; });
  }

  function radioSectionsForPlaces(places) {
    var sections = [];
    places.forEach(function (p) {
      var local = p.stations.filter(function (s) { return s.city; });
      if (local.length) sections.push({ h: t('inCity', { city: p.city }), list: local });
    });
    var rest = [];
    places.forEach(function (p) { rest = rest.concat(p.stations.filter(function (s) { return !s.city; })); });
    if (rest.length) {
      var lead = places[0];
      sections.push({ h: t('moreFrom', { province: lead.province || lead.p }), note: t('moreFromNote'), list: rest });
    }
    return sections;
  }

  function eventsForExplore(ex) {
    var today = todayISO();
    var list = (data.events || []).concat(data.uevents || []).filter(function (e) {
      return e.end >= today && isFinite(e.lat);
    });
    if (ex.mode === 'place') {
      var names = {};
      ex.places.forEach(function (p) { names[foldNorm(p.city)] = true; });
      return list.filter(function (e) {
        if (e.province && e.province === ex.code) return names[foldNorm(e.city)] || !e.city;
        return names[foldNorm(e.city)];
      });
    }
    var cityNames = {};
    citiesForProvince(ex.code).forEach(function (c) { cityNames[foldNorm(c.name)] = true; });
    return list.filter(function (e) {
      if (e.province) return e.province === ex.code;
      if (ex.code !== 'QC') return false;
      return !e.city || cityNames[foldNorm(e.city)];
    });
  }

  function eventShareUrl(e) {
    var id = e.id != null ? String(e.id) : '';
    var u = new URL(location.origin + '/');
    if (id) u.searchParams.set('e', id);
    if (e.city) u.searchParams.set('city', e.city);
    if (e.province) u.searchParams.set('p', e.province);
    return u.toString();
  }

  function eventShareText(e) {
    var when = e.end && e.end !== e.start
      ? e.start + ' – ' + e.end
      : e.start;
    var where = [e.city, e.province].filter(Boolean).join(', ');
    return t('eventShareText', { name: e.name || '', when: when, where: where });
  }

  function eventItemHtml(e, i) {
    var today = todayISO();
    var started = e.start < today;
    var d = started ? today : e.start;
    var span = e.end !== e.start
      ? fmtDate(e.start, { month: 'short', day: 'numeric' }) + ' – ' + fmtDate(e.end, { month: 'short', day: 'numeric' })
      : fmtDate(e.start, { weekday: 'short', month: 'short', day: 'numeric' });
    var where = [e.place, e.city].filter(Boolean).join(', ');
    var body = (e.body || '').trim();
    var local = e.source === 'local';
    if (local && !body) body = t('eventInviteBody');
    return '<li class="evi' + (body ? ' has-body' : '') + '" data-eid="' + esc(String(e.id || i)) + '">' +
      '<div class="evi-main">' +
        '<span class="evi-date" aria-hidden="true"><b>' + fmtDate(d, { day: 'numeric' }) + '</b>' + esc(fmtDate(d, { month: 'short' }).replace('.', '')) + '</span>' +
        '<span class="evi-text"><span class="evi-name">' + esc(e.name) + '</span>' +
        '<span class="evi-meta">' + esc(span) + (where ? ' · ' + esc(where) : '') +
        (local && e.host ? ' · ' + esc(e.host) : '') + '</span>' +
        (body ? '<p class="evi-body">' + esc(body) + '</p>' : '') +
        (local ? '<p class="evi-invite">' + esc(t('eventInviteCta')) + '</p>' : '') +
      '</span></div>' +
      '<div class="evi-actions">' +
        '<button type="button" class="icon-btn" data-ev="' + i + '" aria-label="' + esc(t('showOnMap')) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg></button>' +
        '<button type="button" class="btn-share" data-share="' + i + '">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5"/></svg>' +
          '<span>' + esc(t('share')) + '</span></button>' +
        (e.url ? '<a class="icon-btn" href="' + esc(e.url) + '" target="_blank" rel="noopener nofollow" aria-label="' + esc(t('website')) + ' — ' + esc(e.name) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a>' : '') +
      '</div></li>';
  }

  function eventRowsHtml(list) {
    if (!list.length) return '<div class="state"><p>' + esc(t('noEvents')) + '</p></div>';
    return '<ul class="ev-list">' + list.slice(0, 80).map(eventItemHtml).join('') + '</ul>';
  }

  function bindEventActions(host, list) {
    host.querySelectorAll('[data-ev]').forEach(function (b) {
      b.addEventListener('click', function () {
        var e = list[+b.getAttribute('data-ev')];
        if (e) LF.map.focusPoint(e.lon, e.lat, 7, mapInset());
      });
    });
    host.querySelectorAll('[data-share]').forEach(function (b) {
      b.addEventListener('click', function () {
        var e = list[+b.getAttribute('data-share')];
        if (e) shareEvent(e);
      });
    });
  }

  function shareEvent(e) {
    var url = eventShareUrl(e);
    var text = eventShareText(e);
    if (navigator.share) {
      navigator.share({ title: e.name || 'Local Friends', text: text, url: url }).catch(function () {
        copyEventShare(url, text);
      });
      return;
    }
    copyEventShare(url, text);
  }

  function copyEventShare(url, text) {
    var payload = text + '\n' + url;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(payload).then(function () {
        toast(t('linkCopied'));
      }).catch(function () {
        fallbackCopy(payload);
      });
      return;
    }
    fallbackCopy(payload);
  }

  function fallbackCopy(payload) {
    try {
      var ta = document.createElement('textarea');
      ta.value = payload;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast(t('linkCopied'));
    } catch (err) {
      toast(urlOnly(payload));
    }
  }

  function urlOnly(payload) {
    var lines = String(payload).split('\n');
    return lines[lines.length - 1] || payload;
  }

  function findEventByShareId(eid) {
    var id = String(eid || '');
    if (!id) return null;
    var all = (data.uevents || []).concat(data.events || []);
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (String(e.id) === id || String(e.uid) === id || ('u' + String(e.uid)) === id) return e;
    }
    return null;
  }

  function openEventFromShare(e) {
    if (!e) return;
    if (isFinite(e.lon) && isFinite(e.lat)) {
      LF.map.focusPoint(e.lon, e.lat, 7, mapInset());
    }
    var place = null;
    if (e.city && e.province) {
      place = data.places.filter(function (p) {
        return p.p === e.province && foldNorm(p.city) === foldNorm(e.city);
      })[0];
    }
    if (place) {
      openExplore({
        mode: 'place',
        places: [place],
        title: place.city,
        code: place.p,
        focusKey: place.key,
        open: 'events',
        focusLonLat: [e.lon, e.lat]
      });
      return;
    }
    if (e.province) {
      var places = data.places.filter(function (p) { return p.p === e.province; });
      if (places.length) {
        var prov = data.provinces.filter(function (p) { return p.code === e.province; })[0];
        openExplore({
          mode: 'province',
          places: places,
          title: prov ? prov.name : e.province,
          code: e.province,
          focusKey: places[0].key,
          open: 'events',
          focusLonLat: [e.lon, e.lat]
        });
        return;
      }
    }
    openPanel('events', {});
  }

  function consumeEventDeepLink() {
    var params;
    try { params = new URLSearchParams(location.search); } catch (err) { return; }
    var eid = params.get('e');
    if (!eid) return;
    try {
      var u = new URL(location.href);
      u.searchParams.delete('e');
      var q = u.searchParams.toString();
      history.replaceState({}, '', u.pathname + (q ? '?' + q : '') + u.hash);
    } catch (err2) {}
    var ev = findEventByShareId(eid);
    if (ev) openEventFromShare(ev);
  }

  function noteForest(notes) {
    var byId = {};
    var roots = [];
    (notes || []).forEach(function (n) {
      var node = Object.assign({}, n, { children: [] });
      byId[n.id] = node;
    });
    Object.keys(byId).forEach(function (id) {
      var node = byId[id];
      var pid = Number(node.parent_id || 0);
      if (pid && byId[pid]) byId[pid].children.push(node);
      else roots.push(node);
    });
    function sortRec(list) {
      list.sort(function (a, b) {
        return String(b.created_at).localeCompare(String(a.created_at)) || (b.id - a.id);
      });
      list.forEach(function (n) { sortRec(n.children); });
    }
    sortRec(roots);
    return roots;
  }

  function noteCardHtml(n, depth) {
    depth = depth || 0;
    var kids = (n.children || []).map(function (c) { return noteCardHtml(c, depth + 1); }).join('');
    return '<article class="note-card' + (depth ? ' is-reply' : '') + '" data-id="' + n.id + '" style="--depth:' + Math.min(depth, 8) + '">' +
      '<header>' +
        '<div class="note-card-who">' +
          '<strong>' + esc(n.name) + '</strong>' +
          (depth ? '' : '<span>' + esc(n.city) + ', ' + esc(n.province) + '</span>') +
          '<time>' + esc(relativeTime(n.created_at)) + '</time>' +
        '</div>' +
        '<button type="button" class="note-report" data-report="' + n.id + '">' + esc(t('report')) + '</button>' +
      '</header>' +
      '<p>' + esc(n.body) + '</p>' +
      '<button type="button" class="note-reply" data-reply="' + n.id + '" data-city="' + esc(n.city) + '" data-p="' + esc(n.province) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h12M12 6l6 6-6 6"/></svg>' +
        '<span>' + esc(t('replyPrompt')) + '</span></button>' +
      '<div class="note-reply-slot" data-slot="' + n.id + '" hidden></div>' +
      (kids ? '<div class="note-replies">' + kids + '</div>' : '') +
    '</article>';
  }

  function noteCardsHtml(notes, emptyKey) {
    var roots = noteForest(notes);
    if (!roots.length) {
      return '<div class="state"><p>' + esc(t(emptyKey || (ui.explore && ui.explore.mode === 'place' ? 'noCityNotes' : 'noProvNotes'))) + '</p></div>';
    }
    return roots.map(function (n) { return noteCardHtml(n, 0); }).join('');
  }

  function bindNoteCardActions(root, onPosted) {
    if (!root) return;
    root.querySelectorAll('[data-report]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = Number(b.getAttribute('data-report'));
        fetch('api/notes.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ action: 'report', id: id })
        }).then(function () { toast(t('reported')); b.disabled = true; }).catch(function () {});
      });
    });
    root.querySelectorAll('[data-reply]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = Number(b.getAttribute('data-reply'));
        var city = b.getAttribute('data-city') || '';
        var p = b.getAttribute('data-p') || '';
        var slot = root.querySelector('[data-slot="' + id + '"]');
        if (!slot) return;
        if (!slot.hidden && slot.querySelector('form')) {
          slot.hidden = true;
          slot.innerHTML = '';
          return;
        }
        var nick = ls('lf_nick') || '';
        slot.hidden = false;
        slot.innerHTML =
          '<form class="note-form is-compact is-reply" novalidate>' +
            '<input type="text" name="hp" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
            '<input type="hidden" name="parent_id" value="' + id + '">' +
            '<input type="hidden" name="city" value="' + esc(city) + '|' + esc(p) + '">' +
            '<label class="field"><span>' + esc(t('yourName')) + '</span>' +
              '<input type="text" name="name" maxlength="24" required value="' + esc(nick) + '" placeholder="' + esc(t('namePh')) + '"></label>' +
            '<label class="field"><span>' + esc(t('yourReply')) + '</span>' +
              '<textarea name="body" maxlength="280" rows="2" required placeholder="' + esc(t('replyPh')) + '"></textarea></label>' +
            '<div class="note-actions">' +
              '<button type="submit" class="btn-soft is-solid">' + esc(t('postReply')) + '</button>' +
              '<button type="button" class="link-btn" data-cancel-reply>' + esc(t('cancel')) + '</button>' +
            '</div></form>';
        var form = slot.querySelector('form');
        var cancel = slot.querySelector('[data-cancel-reply]');
        if (cancel) cancel.addEventListener('click', function () { slot.hidden = true; slot.innerHTML = ''; });
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          submitNoteReply(form, onPosted);
        });
        form.querySelector('textarea').focus();
      });
    });
  }

  function submitNoteReply(form, onPosted) {
    var fd = new FormData(form);
    if ((fd.get('hp') || '') !== '') return;
    var name = String(fd.get('name') || '').trim();
    var body = String(fd.get('body') || '').trim();
    var parentId = Number(fd.get('parent_id') || 0);
    var cityVal = String(fd.get('city') || '');
    var parts = cityVal.split('|');
    if (!parentId || parts.length < 2) { toast(t('noteFail')); return; }
    var btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    fetch('api/notes.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        action: 'create',
        name: name,
        body: body,
        city: parts[0],
        p: parts[1],
        parent_id: parentId,
        lang: LF.i18n.lang,
        hp: ''
      })
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok || !res.d.ok) {
          var err = (res.d && res.d.error) || '';
          toast(err === 'rate' ? t('noteRate') : err === 'links' ? t('noteNoLinks') : t('noteFail'));
          return;
        }
        ls('lf_nick', name);
        track('note_post');
        toast(t('replyPosted'));
        loadNoteMap().catch(function () {});
        if (typeof onPosted === 'function') onPosted(res.d.note);
      })
      .catch(function () { btn.disabled = false; toast(t('noteFail')); });
  }

  function citySelectOptions(code, selected) {
    return citiesForProvince(code).map(function (c) {
      var val = c.name + '|' + c.p;
      var sel = selected && selected === val ? ' selected' : '';
      return '<option value="' + esc(val) + '"' + sel + '>' + esc(c.name) + ', ' + esc(c.p) + '</option>';
    }).join('');
  }

  function exploreNoteForm(ex) {
    var nick = ls('lf_nick') || '';
    var preferred = ex.mode === 'place' && ex.places[0]
      ? (ex.places[0].city + '|' + ex.code)
      : '';
    return '<form class="note-form is-compact" id="popNoteForm" novalidate>' +
      '<input type="text" name="hp" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<label class="field"><span>' + esc(t('yourName')) + '</span>' +
        '<input type="text" name="name" maxlength="24" required value="' + esc(nick) + '" placeholder="' + esc(t('namePh')) + '"></label>' +
      '<label class="field"><span>' + esc(t('yourCity')) + '</span>' +
        '<select name="city" required><option value="">' + esc(t('pickCity')) + '</option>' + citySelectOptions(ex.code, preferred) + '</select></label>' +
      '<label class="field"><span>' + esc(t('yourNote')) + '</span>' +
        '<textarea name="body" maxlength="280" rows="2" required placeholder="' + esc(t('notePh')) + '"></textarea></label>' +
      '<div class="note-actions"><button type="submit" class="btn-soft is-solid">' + esc(t('postNote')) + '</button>' +
        '<span class="note-count" id="popNoteCount">0 / 280</span></div></form>';
  }

  function exploreEventForm(ex) {
    var nick = ls('lf_nick') || '';
    var preferred = ex.mode === 'place' && ex.places[0]
      ? (ex.places[0].city + '|' + ex.code)
      : '';
    var today = todayISO();
    return '<form class="note-form is-compact" id="popEventForm" novalidate>' +
      '<input type="text" name="hp" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<label class="field"><span>' + esc(t('yourName')) + '</span>' +
        '<input type="text" name="name" maxlength="24" required value="' + esc(nick) + '" placeholder="' + esc(t('namePh')) + '"></label>' +
      '<label class="field"><span>' + esc(t('eventTitle')) + '</span>' +
        '<input type="text" name="title" maxlength="100" required placeholder="' + esc(t('eventTitlePh')) + '"></label>' +
      '<label class="field"><span>' + esc(t('yourCity')) + '</span>' +
        '<select name="city" required><option value="">' + esc(t('pickCity')) + '</option>' + citySelectOptions(ex.code, preferred) + '</select></label>' +
      '<div class="field-row">' +
        '<label class="field"><span>' + esc(t('eventStart')) + '</span><input type="date" name="start" required min="' + today + '" value="' + today + '"></label>' +
        '<label class="field"><span>' + esc(t('eventEnd')) + '</span><input type="date" name="end" min="' + today + '" value="' + today + '"></label>' +
      '</div>' +
      '<label class="field"><span>' + esc(t('eventDetails')) + '</span>' +
        '<textarea name="body" maxlength="280" rows="2" placeholder="' + esc(t('eventDetailsPh')) + '"></textarea></label>' +
      '<label class="field"><span>' + esc(t('eventUrl')) + '</span>' +
        '<input type="url" name="url" maxlength="200" placeholder="https://"></label>' +
      '<div class="note-actions"><button type="submit" class="btn-soft is-solid">' + esc(t('postEvent')) + '</button></div></form>';
  }

  /* arg: one place, or a group of nearby places merged into one beacon (biggest first) */
  function openPlace(arg) {
    var places = (Array.isArray(arg) ? arg : [arg]).filter(Boolean);
    if (!places.length) return;
    var lead = places[0];
    openExplore({
      mode: 'place',
      places: places,
      title: lead.city,
      code: lead.p,
      focusKey: lead.key,
      open: ''
    });
  }

  function openProvince(code) {
    var places = data.places.filter(function (p) { return p.p === code; });
    if (!places.length) return;
    var prov = data.provinces.filter(function (p) { return p.code === code; })[0];
    var main = places.filter(function (p) { return p.main; })[0] || places[0];
    openExplore({
      mode: 'province',
      places: places,
      title: prov ? prov.name : (main.province || code),
      code: code,
      focusKey: main.key,
      open: ''
    });
  }

  function openExplore(ex) {
    hideHint();
    closeSheet(true);
    ui.explore = ex;
    ui.place = ex.mode === 'search' ? null : (ex.places && ex.places[0]) || null;
    ui.places = ex.places || null;
    if (ex.focusKey) LF.map.setSelected(ex.focusKey);
    else LF.map.setSelected(null);
    var pop = $('pop');
    $('popTitle').textContent = ex.title;
    if (ex.notesOnly) {
      $('popSub').textContent = ex.code + ' · ' + t('cityNotes');
      $('popBody').innerHTML = '<div class="note-city" id="accNotes">' + loading() + '</div>';
      paintExploreNotes();
    } else {
      if (ex.mode === 'search') {
        $('popSub').textContent = t('searchSub', { q: ex.query || '' });
      } else {
        var stationN = ex.places.reduce(function (s, p) { return s + (p.n || (p.stations ? p.stations.length : 0)); }, 0);
        $('popSub').textContent = ex.code + ' · ' + LF.i18n.count(stationN, 'station1', 'stations');
      }
      $('popBody').innerHTML = '<div class="acc-stack" id="accStack">' +
        '<details class="acc" data-acc="radio"' + (ex.open === 'radio' ? ' open' : '') + '>' +
          '<summary><span class="acc-swatch is-radio" aria-hidden="true"></span><span class="acc-label">' + esc(t('navRadio')) + '</span><span class="acc-count" data-count="radio"></span></summary>' +
          '<div class="acc-body" id="accRadio"></div></details>' +
        '<details class="acc" data-acc="events"' + (ex.open === 'events' ? ' open' : '') + '>' +
          '<summary><span class="acc-swatch is-events" aria-hidden="true"></span><span class="acc-label">' + esc(t('navEvents')) + '</span><span class="acc-count" data-count="events"></span></summary>' +
          '<div class="acc-body" id="accEvents">' + loading() + '</div></details>' +
        '<details class="acc" data-acc="notes"' + (ex.open === 'notes' ? ' open' : '') + '>' +
          '<summary><span class="acc-swatch is-notes" aria-hidden="true"></span><span class="acc-label">' + esc(t('navNotes')) + '</span><span class="acc-count" data-count="notes"></span></summary>' +
          '<div class="acc-body" id="accNotes">' + loading() + '</div></details>' +
        '</div>';
      paintExploreRadio();
      paintExploreEvents();
      paintExploreNotes();
      if (ex.mode === 'search') maybeOpenSearchAcc(ex);
    }
    $('popBody').scrollTop = 0;
    pop.hidden = false;
    placePop();
    requestAnimationFrame(function () {
      pop.classList.add('is-open');
      placePop();
    });
    if (ex.focusLonLat) LF.map.focusPoint(ex.focusLonLat[0], ex.focusLonLat[1], 4.5, mapInset());
    if (ui.keyboard) {
      var first = pop.querySelector(ex.notesOnly ? '.note-reply, .x' : 'summary');
      if (first) first.focus({ preventScroll: true });
    }
  }

  function setAccCount(kind, n) {
    var el = document.querySelector('#accStack [data-count="' + kind + '"]');
    if (el) el.textContent = String(n);
  }

  function maybeOpenSearchAcc(ex) {
    requestAnimationFrame(function () {
      if (!ui.explore || ui.explore !== ex) return;
      var stack = $('accStack');
      if (!stack || stack.querySelector('details[open]')) return;
      var best = null;
      var bestN = -1;
      stack.querySelectorAll('details.acc').forEach(function (d) {
        var n = parseInt((d.querySelector('[data-count]') || {}).textContent || '0', 10) || 0;
        if (n > bestN) { bestN = n; best = d; }
      });
      if (best && bestN > 0) best.open = true;
      else {
        var first = stack.querySelector('details.acc');
        if (first) first.open = true;
      }
    });
  }

  function paintExploreRadio() {
    var host = $('accRadio');
    var ex = ui.explore;
    if (!host || !ex) return;
    if (ex.mode === 'search') {
      var list = searchStations(ex.q);
      setAccCount('radio', list.length);
      if (!list.length) {
        host.innerHTML = '<div class="state"><p>' + esc(t('searchEmpty')) + '</p></div>';
        return;
      }
      host.innerHTML = '<div data-l="0"></div>';
      mountList(host.querySelector('[data-l="0"]'), list, { queue: list, showPlace: true });
      return;
    }
    var sections = radioSectionsForPlaces(ex.places);
    var total = 0;
    sections.forEach(function (s) { total += s.list.length; });
    setAccCount('radio', total);
    if (!sections.length) {
      host.innerHTML = '<div class="state"><p>' + esc(t('noStations')) + '</p></div>';
      return;
    }
    host.innerHTML = sections.map(function (s, i) {
      return '<h3 class="list-h">' + esc(s.h) + '</h3>' + (s.note ? '<p class="list-note">' + esc(s.note) + '</p>' : '') + '<div data-l="' + i + '"></div>';
    }).join('');
    var queue = [];
    sections.forEach(function (s) { queue = queue.concat(s.list); });
    sections.forEach(function (s, i) {
      mountList(host.querySelector('[data-l="' + i + '"]'), s.list, { queue: queue, showPlace: ex.mode === 'province' });
    });
  }

  function paintExploreEvents() {
    var host = $('accEvents');
    var ex = ui.explore;
    if (!host || !ex) return;
    Promise.all([
      data.eventsLoaded ? Promise.resolve() : loadEvents(),
      loadCitiesCatalog(),
      getJSON('api/uevents.php?action=feed&limit=200').then(function (d) {
        data.uevents = d.events || [];
      }).catch(function () { data.uevents = data.uevents || []; })
    ]).then(function () {
      if (!ui.explore || ui.explore !== ex) return;
      var list = ex.mode === 'search' ? searchEvents(ex.q) : eventsForExplore(ex);
      setAccCount('events', list.length);
      if (ex.mode === 'search') {
        host.innerHTML = '<div id="popEventList">' +
          (list.length ? eventRowsHtml(list) : '<div class="state"><p>' + esc(t('searchEmpty')) + '</p></div>') +
          '</div>';
        bindEventActions(host, list);
        maybeOpenSearchAcc(ex);
        return;
      }
      host.innerHTML =
        '<button type="button" class="acc-add" id="popAddEvent">' + esc(t('addEvent')) + '</button>' +
        '<div id="popEventFormWrap" hidden>' + exploreEventForm(ex) + '</div>' +
        '<div id="popEventList">' + eventRowsHtml(list) + '</div>' +
        (ex.code === 'QC' ? '<p class="list-note">' + esc(t('eventsSource')) + '</p>' : '');
      var addBtn = host.querySelector('#popAddEvent');
      var wrap = host.querySelector('#popEventFormWrap');
      addBtn.addEventListener('click', function () {
        var on = wrap.hidden;
        wrap.hidden = !on;
        addBtn.setAttribute('aria-expanded', on);
        if (on) {
          var form = wrap.querySelector('#popEventForm');
          form.addEventListener('submit', function (ev) {
            ev.preventDefault();
            submitExploreEvent(form, ex);
          }, { once: true });
        }
      });
      bindEventActions(host, list);
      refreshMapEvents();
    }).catch(function () {
      if (!ui.explore || ui.explore !== ex) return;
      host.innerHTML = '<div class="state"><p>' + esc(t('eventsError')) + '</p></div>';
    });
  }

  function paintExploreNotes() {
    var host = $('accNotes');
    var ex = ui.explore;
    if (!host || !ex) return;
    if (ex.mode === 'search') {
      Promise.all([
        loadCitiesCatalog(),
        getJSON('api/notes.php?action=feed&limit=120')
      ]).then(function (res) {
        if (!ui.explore || ui.explore !== ex) return;
        var notes = searchNotes((res[1] && res[1].notes) || [], ex.q);
        setAccCount('notes', notes.length);
        host.innerHTML = '<div class="note-list" id="popNoteList">' +
          (notes.length ? noteCardsHtml(notes) : '<div class="state"><p>' + esc(t('searchEmpty')) + '</p></div>') +
          '</div>';
        bindNoteCardActions(host.querySelector('#popNoteList'), function () { paintExploreNotes(); });
        maybeOpenSearchAcc(ex);
      }).catch(function () {
        if (!ui.explore || ui.explore !== ex) return;
        host.innerHTML = '<div class="state"><p>' + esc(t('notesError')) + '</p></div>';
      });
      return;
    }
    var cityName = ex.notesOnly || ex.mode === 'place' || ex.mode === 'notes-city'
      ? (ex.places[0] && ex.places[0].city)
      : null;
    var url = cityName
      ? 'api/notes.php?action=city&city=' + encodeURIComponent(cityName) + '&p=' + encodeURIComponent(ex.code) + '&limit=80'
      : 'api/notes.php?action=province&p=' + encodeURIComponent(ex.code) + '&limit=80';
    Promise.all([loadCitiesCatalog(), getJSON(url)]).then(function (res) {
      if (!ui.explore || ui.explore !== ex) return;
      var notes = (res[1] && res[1].notes) || [];
      setAccCount('notes', notes.length);
      if (ex.notesOnly) {
        $('popSub').textContent = ex.code + ' · ' + LF.i18n.count(notes.length, 'note1', 'notesCount');
        host.innerHTML =
          '<p class="note-city-lead">' + esc(t('notesInCity', { city: cityName || ex.title })) + '</p>' +
          '<div class="note-list" id="popNoteList">' + noteCardsHtml(notes, 'noCityNotes') + '</div>';
      } else {
        host.innerHTML =
          '<button type="button" class="acc-add" id="popAddNote">' + esc(t('addNote')) + '</button>' +
          '<div id="popNoteFormWrap" hidden>' + exploreNoteForm(ex) + '</div>' +
          '<div class="note-list" id="popNoteList">' + noteCardsHtml(notes) + '</div>';
        var addBtn = host.querySelector('#popAddNote');
        var wrap = host.querySelector('#popNoteFormWrap');
        addBtn.addEventListener('click', function () {
          var on = wrap.hidden;
          wrap.hidden = !on;
          addBtn.setAttribute('aria-expanded', on);
          if (on) {
            var form = wrap.querySelector('#popNoteForm');
            var ta = form.querySelector('textarea');
            var count = form.querySelector('#popNoteCount');
            var bump = function () { count.textContent = ta.value.length + ' / 280'; };
            ta.addEventListener('input', bump);
            bump();
            form.addEventListener('submit', function (ev) {
              ev.preventDefault();
              submitExploreNote(form, ex);
            }, { once: true });
          }
        });
      }
      bindNoteCardActions(host.querySelector('#popNoteList'), function () { paintExploreNotes(); });
    }).catch(function () {
      if (!ui.explore || ui.explore !== ex) return;
      host.innerHTML = '<div class="state"><p>' + esc(t('notesError')) + '</p></div>';
    });
  }

  function submitExploreNote(form, ex) {
    var fd = new FormData(form);
    if ((fd.get('hp') || '') !== '') return;
    var name = String(fd.get('name') || '').trim();
    var body = String(fd.get('body') || '').trim();
    var cityVal = String(fd.get('city') || '');
    var parts = cityVal.split('|');
    if (parts.length < 2) { toast(t('pickCity')); return; }
    var btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    fetch('api/notes.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        action: 'create', name: name, body: body, city: parts[0], p: parts[1], lang: LF.i18n.lang, hp: ''
      })
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok || !res.d.ok) {
          var err = (res.d && res.d.error) || '';
          toast(err === 'rate' ? t('noteRate') : err === 'links' ? t('noteNoLinks') : t('noteFail'));
          return;
        }
        ls('lf_nick', name);
        track('note_post');
        toast(t('notePosted'));
        loadNoteMap().catch(function () {});
        paintExploreNotes();
        var panel = document.querySelector('#accStack details[data-acc="notes"]');
        if (panel) panel.open = true;
      })
      .catch(function () { btn.disabled = false; toast(t('noteFail')); });
  }

  function submitExploreEvent(form, ex) {
    var fd = new FormData(form);
    if ((fd.get('hp') || '') !== '') return;
    var name = String(fd.get('name') || '').trim();
    var title = String(fd.get('title') || '').trim();
    var body = String(fd.get('body') || '').trim();
    var url = String(fd.get('url') || '').trim();
    var start = String(fd.get('start') || '').trim();
    var end = String(fd.get('end') || '').trim() || start;
    var cityVal = String(fd.get('city') || '');
    var parts = cityVal.split('|');
    if (parts.length < 2) { toast(t('pickCity')); return; }
    var btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    fetch('api/uevents.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        name: name, title: title, body: body, url: url, start: start, end: end,
        city: parts[0], p: parts[1], lang: LF.i18n.lang, hp: ''
      })
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok || !res.d.ok) {
          var err = (res.d && res.d.error) || '';
          toast(err === 'rate' ? t('noteRate') : err === 'date' ? t('eventDateFail') : t('eventFail'));
          return;
        }
        ls('lf_nick', name);
        toast(t('eventPosted'));
        if (res.d.event) data.uevents = (data.uevents || []).concat([res.d.event]);
        paintExploreEvents();
        var panel = document.querySelector('#accStack details[data-acc="events"]');
        if (panel) panel.open = true;
      })
      .catch(function () { btn.disabled = false; toast(t('eventFail')); });
  }

  function refreshMapEvents() {
    var today = todayISO();
    var all = (data.events || []).concat(data.uevents || []).filter(function (e) {
      return e.end >= today && isFinite(e.lat);
    });
    if (all.length && LF.map && LF.map.setEvents) {
      LF.map.setEvents(all);
      var btn = document.querySelector('.rail-btn[data-panel="events"]');
      if (btn) btn.hidden = false;
      body.classList.add('has-events');
    }
  }

  function placePop() {
    var pop = $('pop');
    if (pop.hidden) return;
    if (isPhone()) { pop.style.left = ''; pop.style.top = ''; return; }
    if (!ui.place || (ui.explore && ui.explore.mode === 'search')) {
      var pw = pop.offsetWidth || 360;
      pop.style.left = Math.max(16, Math.min(window.innerWidth - pw - 96, (window.innerWidth - pw) / 2)) + 'px';
      pop.style.top = '88px';
      pop.classList.remove('is-left');
      return;
    }
    var s = LF.map.screenOf(ui.place.key);
    if (!s) return;
    var W = window.innerWidth, H = window.innerHeight;
    var w = pop.offsetWidth, h = pop.offsetHeight;
    var gap = s.r + 16;
    var left = s.x + gap;
    if (left + w > W - 96) left = s.x - gap - w;
    left = Math.max(16, Math.min(W - w - 96, left));
    var top = Math.max(72, Math.min(H - h - 76, s.y - 64));
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    pop.classList.toggle('is-left', left < s.x);
  }

  function closePlace() {
    var pop = $('pop');
    if (pop.hidden) return;
    pop.classList.remove('is-open');
    ui.place = null;
    ui.places = null;
    ui.explore = null;
    LF.map.setSelected(null);
    setTimeout(function () { if (!ui.place) pop.hidden = true; }, reduced ? 0 : 200);
  }

  /* ------------------------------------------------------------ sheet */

  var PANELS = {
    radio: { title: 'radioTitle', sub: 'radioSub', render: renderRadio },
    events: { title: 'eventsTitle', sub: 'eventsSub', render: renderEvents },
    notes: { title: 'notesTitle', sub: 'notesSub', render: renderNotes },
    chat: { title: 'chatTitle', sub: 'chatSub', render: renderChat },
    video: { title: 'videoTitle', sub: null, render: renderVideo },
    games: { title: 'gamesTitle', sub: 'gamesSub', render: renderGames },
    stats: { title: 'statsTitle', sub: null, render: renderStats }
  };

  function openPanel(name, opts, trigger) {
    if (ui.panel === name && !opts) return closeSheet();
    closePlace();
    var p = PANELS[name];
    ui.panel = name;
    ui.panelOpts = opts || {};
    if (trigger) ui.returnFocus = trigger;
    var sheet = $('sheet');
    sheet.setAttribute('data-panel', name);
    $('sheetTitle').textContent = t(p.title);
    $('sheetSub').textContent = p.sub ? t(p.sub) : '';
    $('sheetSub').hidden = !p.sub;
    $('sheetBody').scrollTop = 0;
    p.render($('sheetBody'));
    sheet.hidden = false;
    requestAnimationFrame(function () { sheet.classList.add('is-open'); });
    document.querySelectorAll('[data-panel]').forEach(function (b) {
      if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', b.getAttribute('data-panel') === name);
    });
    body.classList.add('has-sheet');
    body.classList.toggle('show-events', name === 'events');
    if (ui.keyboard) $('sheetClose').focus({ preventScroll: true });
  }

  function closeSheet(silent) {
    var sheet = $('sheet');
    if (!ui.panel) return;
    if (ui.panel === 'notes') stopNotesPoll();
    if (ui.panel === 'chat') stopChatPoll();
    ui.panel = null;
    sheet.classList.remove('is-open');
    body.classList.remove('has-sheet', 'show-events');
    document.querySelectorAll('[data-panel]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    setTimeout(function () { if (!ui.panel) sheet.hidden = true; }, reduced ? 0 : 260);
    if (!silent && ui.returnFocus) { ui.returnFocus.focus({ preventScroll: true }); ui.returnFocus = null; }
  }

  function rerender() {
    if (ui.panel) {
      $('sheetTitle').textContent = t(PANELS[ui.panel].title);
      $('sheetSub').textContent = PANELS[ui.panel].sub ? t(PANELS[ui.panel].sub) : '';
      PANELS[ui.panel].render($('sheetBody'));
    }
    if (ui.explore) openExplore(ui.explore);
  }

  function loading() {
    return '<div class="skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';
  }

  function failure(host, key, retry) {
    host.innerHTML = '<div class="state"><p>' + esc(t(key)) + '</p><button type="button" class="btn-soft" data-retry>' + esc(t('retry')) + '</button></div>';
    host.querySelector('[data-retry]').addEventListener('click', retry);
  }

  /* ------------------------------------------------------------ radio */

  function renderRadio(host) {
    var m = ui.radioMode;
    if (ui.panelOpts.province) { m.mode = 'browse'; m.province = ui.panelOpts.province; m.genre = ''; ui.panelOpts = {}; }
    var provs = data.provinces.filter(function (p) { return p.station_count > 0; });
    host.innerHTML =
      '<div class="filters">' +
        '<div class="seg" role="group">' +
          '<button type="button" data-mode="top" aria-pressed="' + (m.mode === 'top') + '">' + esc(t('top')) + '</button>' +
          '<button type="button" data-mode="saved" aria-pressed="' + (m.mode === 'saved') + '">' + esc(t('saved')) + '</button>' +
        '</div>' +
        '<label class="sel"><span class="sr">' + esc(t('province')) + '</span><select data-f="province"><option value="">' + esc(t('allProvinces')) + '</option>' +
          provs.map(function (p) { return '<option value="' + esc(p.code) + '"' + (m.province === p.code ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="sel"><span class="sr">' + esc(t('genre')) + '</span><select data-f="genre"><option value="">' + esc(t('allGenres')) + '</option>' +
          (data.genres || []).map(function (g) { return '<option value="' + g.id + '"' + (String(m.genre) === String(g.id) ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') +
        '</select></label>' +
      '</div>' +
      '<div class="list-host" id="radioList">' + loading() + '</div>' +
      '<p class="sheet-foot"><a href="https://radio.mixy.ca/" target="_blank" rel="noopener">' + esc(t('listenMixy')) + ' ↗</a>' +
      '<a href="https://mixy.ca/" target="_blank" rel="noopener">' + esc(t('mixyMusic')) + ' ↗</a></p>';

    host.querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        m.mode = b.getAttribute('data-mode');
        m.province = '';
        m.genre = '';
        renderRadio(host);
      });
    });
    host.querySelectorAll('select').forEach(function (s) {
      s.addEventListener('change', function () {
        m[s.getAttribute('data-f')] = s.value;
        m.mode = m.province || m.genre ? 'browse' : 'top';
        renderRadio(host);
      });
    });

    if (!data.genres) {
      LF.radio.api({ r: 'genres' }).then(function (d) {
        data.genres = (d.genres || []).slice(0, 40);
        var sel = host.querySelector('select[data-f="genre"]');
        if (sel && ui.panel === 'radio') {
          data.genres.forEach(function (g) {
            var o = document.createElement('option');
            o.value = g.id;
            o.textContent = g.name;
            sel.appendChild(o);
          });
        }
      }).catch(function () {});
    }

    var list = $('radioList');
    var show = function (stations, emptyKey) {
      if (ui.panel !== 'radio') return;
      if (!stations.length) { list.innerHTML = '<div class="state"><p>' + esc(t(emptyKey)) + '</p></div>'; return; }
      mountList(list, stations, { showPlace: true });
    };
    var fail = function () { if (ui.panel === 'radio') failure(list, 'radioError', function () { renderRadio(host); }); };

    if (m.mode === 'saved') return show(LF.radio.state.favs.slice(), 'noSaved');
    if (m.mode === 'top') {
      return LF.radio.api({ r: 'top50' }).then(function (d) { show(withPlaces(d.stations || []), 'noStations'); }).catch(fail);
    }
    if (m.genre) {
      var prov = data.provinces.filter(function (p) { return p.code === m.province; })[0];
      var gname = ((data.genres || []).filter(function (g) { return String(g.id) === String(m.genre); })[0] || {}).name;
      return LF.radio.api({ r: 'stations', genre_id: m.genre, province_id: prov ? prov.id : '' })
        .then(function (d) {
          show(withPlaces(d.stations || []).map(function (s) { s.genre = gname || null; return s; }), 'noStations');
        }).catch(fail);
    }
    var all = [];
    data.places.forEach(function (p) { if (p.p === m.province) all = all.concat(p.stations); });
    if (!data.places.length) return fail();
    show(all, 'noStations');
  }

  /* Attach the map place (city) to stations that came from other endpoints. */
  function withPlaces(list) {
    var idx = {};
    data.places.forEach(function (p) { p.stations.forEach(function (s) { idx[s.id] = s; }); });
    return list.map(function (s) {
      var m = idx[s.id];
      return m ? Object.assign({}, s, { city: m.city, place: m.place }) : s;
    });
  }

  /* ----------------------------------------------------------- events */

  function loadEvents() {
    return Promise.all([
      getJSON('api/events.php').then(function (d) {
        var today = todayISO();
        data.events = (d.events || []).filter(function (e) { return e.end >= today && isFinite(e.lat); });
      }).catch(function () { data.events = data.events || []; }),
      getJSON('api/uevents.php?action=feed&limit=200').then(function (d) {
        data.uevents = d.events || [];
      }).catch(function () { data.uevents = data.uevents || []; })
    ]).then(function () {
      data.eventsLoaded = true;
      refreshMapEvents();
    }).catch(function () {});
  }

  function renderEvents(host) {
    var range = ui.eventsRange;
    var place = ui.panelOpts.cluster || null;
    var today = todayISO();
    var limit = range === 'week' ? addDays(today, 7) : range === 'month' ? addDays(today, 30) : '9999';
    var pool = place ? place.items : (data.events || []).concat(data.uevents || []);
    var list = pool.filter(function (e) { return e.start <= limit && e.end >= today; });
    var chips = [['week', 'thisWeek'], ['month', 'thisMonth'], ['all', 'all']];
    var html = '<div class="filters">' +
      '<div class="seg" role="group">' + chips.map(function (c) {
        return '<button type="button" data-range="' + c[0] + '" aria-pressed="' + (range === c[0]) + '">' + esc(t(c[1])) + '</button>';
      }).join('') + '</div>' +
      (place ? '<button type="button" class="chip-x" data-clear>' + esc(place.title || 'Québec') + ' <span aria-hidden="true">×</span><span class="sr">' + esc(t('clearPlace')) + '</span></button>' : '') +
      '</div>';
    if (!list.length) {
      html += '<div class="state"><p>' + esc(t('noEvents')) + '</p></div>';
    } else {
      html += '<ul class="ev-list">' + list.slice(0, 200).map(eventItemHtml).join('') + '</ul>';
    }
    html += '<p class="sheet-foot"><span>' + esc(t('eventsSource')) + '</span></p>';
    host.innerHTML = html;
    host.querySelectorAll('[data-range]').forEach(function (b) {
      b.addEventListener('click', function () { ui.eventsRange = b.getAttribute('data-range'); renderEvents(host); });
    });
    var clr = host.querySelector('[data-clear]');
    if (clr) clr.addEventListener('click', function () { ui.panelOpts = {}; renderEvents(host); });
    bindEventActions(host, list);
  }

  /* ------------------------------------------------------------ video */

  function renderVideo(host) {
    host.innerHTML =
      '<div class="video">' +
        '<p class="video-lead">' + esc(t('videoLine1')) + '</p>' +
        '<p class="video-note">' + esc(t('videoLine2')) + '</p>' +
        '<a class="btn-primary" id="videoGo" href="https://45sec.chat/" target="_blank" rel="noopener">' +
          '<span>' + esc(t('openVideo')) + '</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9"/></svg></a>' +
        '<p class="video-small">' + esc(t('videoRadioNote')) + '</p>' +
      '</div>';
    $('videoGo').addEventListener('click', function () { track('video_open'); });
  }

  /* ------------------------------------------------------------ games */

  function renderGames(host) {
    host.innerHTML = '<ul class="games">' + GAMES.map(function (g, i) {
      return '<li><button type="button" class="game" data-g="' + i + '">' +
        '<svg class="game-glyph" viewBox="0 0 24 24" aria-hidden="true">' + g.glyph + '</svg>' +
        '<span class="game-name">' + esc(t(g.key)) + '</span>' +
        '<span class="game-desc">' + esc(t(g.key + '_d')) + '</span></button></li>';
    }).join('') + '</ul>' +
    '<p class="sheet-foot"><a href="https://icewall.ca/" target="_blank" rel="noopener">icewall.ca ↗</a></p>';
    host.querySelectorAll('[data-g]').forEach(function (b) {
      b.addEventListener('click', function () { openGame(GAMES[+b.getAttribute('data-g')], b); });
    });
  }

  var stageReturn = null;
  function openGame(g, trigger) {
    stageReturn = trigger || null;
    var host = $('stageHost');
    host.innerHTML = '';
    var f = document.createElement('iframe');
    f.src = g.url;
    f.title = t(g.key);
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock');
    f.setAttribute('allow', 'fullscreen; autoplay');
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    host.appendChild(f);
    $('stageTitle').textContent = t(g.key);
    $('stageLink').href = g.url;
    var st = $('stage');
    st.hidden = false;
    requestAnimationFrame(function () { st.classList.add('is-open'); });
    body.classList.add('has-stage');
    $('stageClose').focus({ preventScroll: true });
    track('game_open', { game: g.slug });
  }

  function closeGame() {
    var st = $('stage');
    if (st.hidden) return;
    var f = $('stageHost').querySelector('iframe');
    if (f) { f.src = 'about:blank'; f.remove(); }
    $('stageHost').innerHTML = '';
    st.classList.remove('is-open');
    st.hidden = true;
    body.classList.remove('has-stage');
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    if (stageReturn) { stageReturn.focus({ preventScroll: true }); stageReturn = null; }
  }

  /* ------------------------------------------------------------ stats */

  function loadStats() {
    return getJSON('api/stats.php').then(function (d) {
      if (!d || !d.ok) throw new Error('stats');
      ui.stats = d;
      $('onlineText').textContent = LF.i18n.t('online', { n: LF.i18n.fmt(d.online) });
      $('statsBtn').classList.add('has-online');
      return d;
    });
  }

  /* ------------------------------------------------------------ notes */

  function noteCityKey(city, p) {
    return String(city || '').trim().toLowerCase() + '|' + String(p || '').toUpperCase();
  }

  function relativeTime(iso) {
    var ts = Date.parse(String(iso).replace(' ', 'T') + 'Z');
    if (!isFinite(ts)) return '';
    var sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (sec < 60) return t('justNow');
    if (sec < 3600) return t('minsAgo', { n: Math.floor(sec / 60) });
    if (sec < 86400) return t('hoursAgo', { n: Math.floor(sec / 3600) });
    return t('daysAgo', { n: Math.floor(sec / 86400) });
  }

  function loadCitiesCatalog() {
    if (data.cities.length) return Promise.resolve(data.cities);
    return getJSON('assets/data/cities.json').then(function (d) {
      data.cities = (d.cities || []).slice().sort(function (a, b) {
        return String(a.name).localeCompare(String(b.name));
      });
      return data.cities;
    });
  }

  function loadNoteMap() {
    return getJSON('api/notes.php?action=map').then(function (d) {
      data.notePlaces = d.places || [];
      LF.map.setNotes(data.notePlaces.map(function (p) {
        return {
          key: p.key,
          city: p.city,
          province: p.province,
          lat: p.lat,
          lon: p.lon,
          count: p.count
        };
      }));
      return data.notePlaces;
    });
  }

  function loadNoteFeed() {
    var url = 'api/notes.php?action=feed&limit=80';
    if (ui.notesFilter) {
      url = 'api/notes.php?action=city&city=' + encodeURIComponent(ui.notesFilter.city) +
        '&p=' + encodeURIComponent(ui.notesFilter.p) + '&limit=80';
    }
    return getJSON(url).then(function (d) {
      data.noteFeed = d.notes || [];
      return data.noteFeed;
    });
  }

  function stopNotesPoll() {
    clearInterval(ui.notesTimer);
    ui.notesTimer = null;
  }

  function startNotesPoll() {
    stopNotesPoll();
    ui.notesTimer = setInterval(function () {
      if (ui.panel !== 'notes' || document.visibilityState !== 'visible') return;
      loadNoteFeed().then(function () {
        if (ui.panel === 'notes') paintNotesList($('sheetBody'));
      }).catch(function () {});
    }, 28000);
  }

  function renderNotes(host) {
    if (ui.panelOpts.city) {
      ui.notesFilter = { city: ui.panelOpts.city, p: ui.panelOpts.p };
      ui.panelOpts = {};
    }
    host.innerHTML = loading();
    Promise.all([loadCitiesCatalog(), loadNoteFeed(), loadNoteMap()]).then(function () {
      if (ui.panel !== 'notes') return;
      paintNotes(host);
      startNotesPoll();
    }).catch(function () {
      if (ui.panel !== 'notes') return;
      failure(host, 'notesError', function () { renderNotes(host); });
    });
  }

  function paintNotes(host) {
    var filter = ui.notesFilter;
    var options = data.cities.map(function (c) {
      var sel = filter && filter.city === c.name && filter.p === c.p ? ' selected' : '';
      return '<option value="' + esc(c.name) + '|' + esc(c.p) + '"' + sel + '>' + esc(c.name) + ', ' + esc(c.p) + '</option>';
    }).join('');
    var nick = ls('lf_nick') || '';
    host.innerHTML =
      '<form class="note-form" id="noteForm" novalidate>' +
        '<input type="text" name="hp" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<label class="field"><span>' + esc(t('yourName')) + '</span>' +
          '<input type="text" name="name" maxlength="24" required value="' + esc(nick) + '" placeholder="' + esc(t('namePh')) + '"></label>' +
        '<label class="field"><span>' + esc(t('yourCity')) + '</span>' +
          '<select name="city" required><option value="">' + esc(t('pickCity')) + '</option>' + options + '</select></label>' +
        '<label class="field"><span>' + esc(t('yourNote')) + '</span>' +
          '<textarea name="body" maxlength="280" rows="3" required placeholder="' + esc(t('notePh')) + '"></textarea></label>' +
        '<div class="note-actions"><button type="submit" class="btn-soft is-solid">' + esc(t('postNote')) + '</button>' +
          '<span class="note-count" id="noteCount">0 / 280</span></div>' +
      '</form>' +
      (filter
        ? '<div class="note-filter"><span>' + esc(t('inCity', { city: filter.city })) + '</span>' +
          '<button type="button" class="link-btn" id="noteClearFilter">' + esc(t('showAllNotes')) + '</button></div>'
        : '') +
      '<h3 class="list-h">' + esc(filter ? t('cityNotes') : t('latestNotes')) + '</h3>' +
      '<div class="note-list" id="noteList"></div>';
    paintNotesList(host);
    var form = host.querySelector('#noteForm');
    var ta = form.querySelector('textarea');
    var count = host.querySelector('#noteCount');
    var bump = function () { count.textContent = ta.value.length + ' / 280'; };
    ta.addEventListener('input', bump);
    bump();
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      submitNote(form, host);
    });
    var clr = host.querySelector('#noteClearFilter');
    if (clr) clr.addEventListener('click', function () {
      ui.notesFilter = null;
      renderNotes(host);
    });
  }

  function paintNotesList(host) {
    var list = host.querySelector('#noteList');
    if (!list) return;
    var notes = data.noteFeed || [];
    list.innerHTML = noteCardsHtml(notes, ui.notesFilter ? 'noCityNotes' : 'noNotes');
    bindNoteCardActions(list, function () {
      loadNoteFeed().then(function () {
        if (ui.panel === 'notes') paintNotesList(host);
      });
    });
  }

  function submitNote(form, host) {
    var fd = new FormData(form);
    if ((fd.get('hp') || '') !== '') return;
    var name = String(fd.get('name') || '').trim();
    var body = String(fd.get('body') || '').trim();
    var cityVal = String(fd.get('city') || '');
    var parts = cityVal.split('|');
    if (parts.length < 2) { toast(t('pickCity')); return; }
    var btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    fetch('api/notes.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        action: 'create',
        name: name,
        body: body,
        city: parts[0],
        p: parts[1],
        lang: LF.i18n.lang,
        hp: ''
      })
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok || !res.d.ok) {
          var err = (res.d && res.d.error) || '';
          toast(err === 'rate' ? t('noteRate') : err === 'links' ? t('noteNoLinks') : t('noteFail'));
          return;
        }
        ls('lf_nick', name);
        track('note_post');
        toast(t('notePosted'));
        form.querySelector('textarea').value = '';
        ui.notesFilter = { city: parts[0], p: parts[1] };
        Promise.all([loadNoteFeed(), loadNoteMap()]).then(function () {
          if (ui.panel === 'notes') paintNotes(host);
        });
      })
      .catch(function () {
        btn.disabled = false;
        toast(t('noteFail'));
      });
  }

  /* ------------------------------------------------------------- chat */

  function stopChatPoll() {
    clearInterval(ui.chatTimer);
    ui.chatTimer = null;
  }

  function startChatPoll() {
    stopChatPoll();
    ui.chatTimer = setInterval(function () {
      if (ui.panel !== 'chat' || document.visibilityState !== 'visible') return;
      pollChat($('sheetBody'));
    }, 2500);
  }

  function renderChat(host) {
    host.innerHTML = loading();
    var nick = ls('lf_nick') || '';
    getJSON('api/chat.php?action=feed&limit=80').then(function (d) {
      if (ui.panel !== 'chat') return;
      ui.chatSince = 0;
      (d.messages || []).forEach(function (m) {
        if (m.id > ui.chatSince) ui.chatSince = m.id;
      });
      paintChat(host, d, nick);
      startChatPoll();
      if (nick.length >= 2) chatJoin(nick).catch(function () {});
    }).catch(function () {
      if (ui.panel !== 'chat') return;
      failure(host, 'chatError', function () { renderChat(host); });
    });
  }

  function paintChat(host, d, nick) {
    var online = d.online || 0;
    var msgs = d.messages || [];
    host.innerHTML =
      '<div class="chat">' +
        '<div class="chat-meta"><span class="live-dot" aria-hidden="true"></span>' +
          '<span id="chatOnline">' + esc(LF.i18n.count(online, 'chatOnline1', 'chatOnline')) + '</span></div>' +
        '<div class="chat-log" id="chatLog">' +
          (msgs.length ? msgs.map(chatBubble).join('') : '<div class="state"><p>' + esc(t('chatEmpty')) + '</p></div>') +
        '</div>' +
        '<form class="chat-form" id="chatForm" novalidate>' +
          '<input type="text" name="hp" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
          '<label class="field chat-nick"><span>' + esc(t('chatName')) + '</span>' +
            '<input type="text" name="name" id="chatNick" maxlength="24" required value="' + esc(nick) + '" placeholder="' + esc(t('namePh')) + '"></label>' +
          '<div class="chat-compose">' +
            '<input type="text" name="body" id="chatBody" maxlength="280" required placeholder="' + esc(t('chatPh')) + '" autocomplete="off">' +
            '<button type="submit" class="btn-soft is-solid">' + esc(t('chatSend')) + '</button>' +
          '</div>' +
        '</form>' +
      '</div>';
    var log = host.querySelector('#chatLog');
    log.scrollTop = log.scrollHeight;
    var form = host.querySelector('#chatForm');
    var nickInput = host.querySelector('#chatNick');
    nickInput.addEventListener('change', function () {
      var n = nickInput.value.trim();
      if (n.length >= 2) {
        ls('lf_nick', n);
        chatJoin(n).catch(function () {});
      }
    });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      submitChat(form, host);
    });
  }

  function chatBubble(m) {
    return '<div class="chat-msg" data-id="' + m.id + '">' +
      '<strong>' + esc(m.name) + '</strong>' +
      '<span>' + esc(relativeTime(m.created_at)) + '</span>' +
      '<p>' + esc(m.body) + '</p></div>';
  }

  function chatJoin(name) {
    return fetch('api/chat.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action: 'join', name: name, sid: sid(), hp: '' })
    }).then(function (r) { return r.json(); }).then(function (d) {
      ui.chatJoined = true;
      var el = document.getElementById('chatOnline');
      if (el && d && d.ok) el.textContent = LF.i18n.count(d.online || 0, 'chatOnline1', 'chatOnline');
      return d;
    });
  }

  function pollChat(host) {
    if (!host) return;
    getJSON('api/chat.php?action=feed&since=' + ui.chatSince + '&limit=80').then(function (d) {
      if (ui.panel !== 'chat') return;
      var log = host.querySelector('#chatLog');
      var online = host.querySelector('#chatOnline');
      if (online) online.textContent = LF.i18n.count(d.online || 0, 'chatOnline1', 'chatOnline');
      var msgs = d.messages || [];
      if (!msgs.length || !log) return;
      var empty = log.querySelector('.state');
      if (empty) log.innerHTML = '';
      var atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
      msgs.forEach(function (m) {
        if (log.querySelector('[data-id="' + m.id + '"]')) return;
        log.insertAdjacentHTML('beforeend', chatBubble(m));
        if (m.id > ui.chatSince) ui.chatSince = m.id;
      });
      if (atBottom) log.scrollTop = log.scrollHeight;
    }).catch(function () {});
  }

  function submitChat(form, host) {
    var fd = new FormData(form);
    if ((fd.get('hp') || '') !== '') return;
    var name = String(fd.get('name') || '').trim();
    var body = String(fd.get('body') || '').trim();
    if (name.length < 2) { toast(t('chatFail')); return; }
    var btn = form.querySelector('[type="submit"]');
    var input = form.querySelector('#chatBody');
    btn.disabled = true;
    fetch('api/chat.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        action: 'create', name: name, body: body, sid: sid(), lang: LF.i18n.lang, hp: ''
      })
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok || !res.d.ok) {
          var err = (res.d && res.d.error) || '';
          toast(err === 'rate' ? t('chatRate') : err === 'links' ? t('noteNoLinks') : t('chatFail'));
          return;
        }
        ls('lf_nick', name);
        input.value = '';
        var log = host.querySelector('#chatLog');
        var m = res.d.message;
        if (log && m) {
          var empty = log.querySelector('.state');
          if (empty) log.innerHTML = '';
          if (!log.querySelector('[data-id="' + m.id + '"]')) log.insertAdjacentHTML('beforeend', chatBubble(m));
          if (m.id > ui.chatSince) ui.chatSince = m.id;
          log.scrollTop = log.scrollHeight;
        }
        var online = host.querySelector('#chatOnline');
        if (online) online.textContent = LF.i18n.count(res.d.online || 0, 'chatOnline1', 'chatOnline');
      })
      .catch(function () { btn.disabled = false; toast(t('chatFail')); });
  }

  function openNoteCity(place) {
    var code = place.province || place.p;
    var cityPlaces = data.places.filter(function (p) {
      return p.p === code && foldNorm(p.city) === foldNorm(place.city);
    });
    var stub = {
      city: place.city,
      p: code,
      province: code,
      stations: [],
      n: 0,
      key: code + '|' + place.city,
      lat: place.lat,
      lon: place.lon
    };
    openExplore({
      mode: 'notes-city',
      notesOnly: true,
      places: cityPlaces.length ? cityPlaces : [stub],
      title: place.city,
      code: code,
      focusKey: cityPlaces[0] ? cityPlaces[0].key : null,
      focusLonLat: place.lat != null ? [place.lon, place.lat] : null,
      open: 'notes'
    });
  }

  function renderStats(host) {
    host.innerHTML = loading();
    loadStats().then(function (d) {
      if (ui.panel !== 'stats') return;
      paintStats(host, d);
    }).catch(function () {
      if (ui.panel !== 'stats') return;
      failure(host, 'statsError', function () { renderStats(host); });
      host.querySelector('.state').insertAdjacentHTML('beforeend', creditLine());
    });
  }

  function creditLine() {
    return '<p class="stats-credit"><a href="https://buymeacoffee.com/denislopdev" target="_blank" rel="noopener">' + esc(t('credit')) + ' ☕</a></p>';
  }

  function paintStats(host, d) {
    var fmt = LF.i18n.fmt;
    var per = ui.statsPeriod;
    var p = (d.periods && d.periods[per]) || {};
    var tabs = [['today', 'today'], ['d7', 'd7'], ['d30', 'd30'], ['all', 'allTime']];
    var card = function (label, value, sub) {
      return '<div class="card"><div class="card-label">' + esc(label) + '</div><div class="card-value">' + fmt(value) + '</div>' +
        (sub ? '<div class="card-sub">' + esc(sub) + '</div>' : '') + '</div>';
    };
    var bars = function (rows) {
      var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
      return '<ul class="bars">' + rows.map(function (r) {
        return '<li><div class="bar-meta"><span>' + esc(r[0]) + '</span><span class="num">' + fmt(r[1]) + '</span></div>' +
          '<div class="bar-track" aria-hidden="true"><span style="width:' + Math.max(2, Math.round(100 * r[1] / max)) + '%"></span></div></li>';
      }).join('') + '</ul>';
    };
    var games = Object.keys(d.games || {}).map(function (slug) {
      var g = GAMES.filter(function (x) { return x.slug === slug; })[0];
      return [g ? t(g.key) : slug, d.games[slug]];
    });
    var regionNames = null;
    try { regionNames = new Intl.DisplayNames([LF.i18n.lang === 'fr' ? 'fr-CA' : 'en-CA'], { type: 'region' }); } catch (e) {}
    var countries = (d.countries || []).map(function (c) { return [regionNames ? regionNames.of(c.code) : c.code, c.count]; });

    host.innerHTML =
      '<div class="stats-live"><span class="live-dot" aria-hidden="true"></span><strong>' + fmt(d.online) + '</strong><span>' + esc(t('onlineNow')) + '</span></div>' +
      '<div class="seg seg-wide" role="group">' + tabs.map(function (tb) {
        return '<button type="button" data-per="' + tb[0] + '" aria-pressed="' + (per === tb[0]) + '">' + esc(t(tb[1])) + '</button>';
      }).join('') + '</div>' +
      '<div class="cards">' +
        card(t('visits'), p.visits, t('visitsSub')) +
        card(t('visitors'), p.visitors) +
        card(t('radioPlays'), p.radio_plays, LF.i18n.count(p.radio_listeners || 0, 'listener1', 'listeners')) +
        card(t('gamesPlayed'), p.games) +
        card(t('videoOpens'), p.video) +
        card(t('notesPosted'), p.notes || 0) +
      '</div>' +
      (games.length ? '<h3 class="list-h">' + esc(t('gamesBreakdown')) + '</h3>' + bars(games) : '') +
      (countries.length ? '<h3 class="list-h">' + esc(t('countries')) + '</h3>' + bars(countries) : '') +
      '<p class="stats-note">' + esc(t('statsSub')) + '</p>' + creditLine();
    host.querySelectorAll('[data-per]').forEach(function (b) {
      b.addEventListener('click', function () { ui.statsPeriod = b.getAttribute('data-per'); paintStats(host, d); });
    });
  }

  /* ----------------------------------------------------------- player */

  function paintPlayer() {
    var s = LF.radio.state;
    var st = s.station;
    var el = $('player');
    el.setAttribute('data-state', st ? s.status : 'idle');
    $('plName').textContent = st ? st.name : t('idleTitle');
    var sub = '';
    if (!st) sub = t('idleSub');
    else if (s.status === 'loading') sub = t('connecting');
    else sub = [st.city || st.province_name, st.genre].filter(Boolean).join(' · ');
    $('plSub').textContent = sub;
    var img = $('plImg');
    img.innerHTML = st && st.image ? '<img src="' + esc(st.image) + '" alt="" referrerpolicy="no-referrer">' : '';
    img.setAttribute('data-initial', st ? initial(st.name) : '');
    var playing = s.status === 'playing' || s.status === 'loading';
    $('plPlay').setAttribute('aria-label', t(playing ? 'pause' : 'play'));
    var fav = st && LF.radio.isFav(st.id);
    $('plFav').setAttribute('aria-pressed', !!fav);
    $('plFav').setAttribute('aria-label', t(fav ? 'unsave' : 'save'));
    $('plFav').disabled = !st;
    $('plNext').disabled = s.queue.length < 2;
    $('plPrev').disabled = s.queue.length < 2;
    $('plVol').value = s.volume;
    LF.map.setLive(st && s.status === 'playing' ? st.place || null : null);
  }

  function bindPlayer() {
    var el = $('player');
    bindImgFallback(el);
    $('plPlay').addEventListener('click', function () {
      var p = LF.radio.toggle();
      if (p && p.catch) p.catch(function () { toast(t('radioError')); });
    });
    $('plNext').addEventListener('click', function () { LF.radio.next(); });
    $('plPrev').addEventListener('click', function () { LF.radio.prev(); });
    $('plFav').addEventListener('click', function () { LF.radio.toggleFav(LF.radio.state.station); });
    $('plVol').addEventListener('input', function (e) { LF.radio.setVolume(parseFloat(e.target.value)); });
    var toggleOpen = function () {
      var open = !el.classList.contains('is-open');
      el.classList.toggle('is-open', open);
      $('plArt').setAttribute('aria-expanded', open);
    };
    $('plArt').addEventListener('click', toggleOpen);
    $('plText').addEventListener('click', function () {
      if (touch) return toggleOpen();
      var st = LF.radio.state.station;
      if (st && st.place && data.byKey[st.place]) openPlace(data.byKey[st.place]);
      else openPanel('radio', null, $('plText'));
    });
    document.addEventListener('pointerdown', function (e) {
      if (el.classList.contains('is-open') && !el.contains(e.target)) {
        el.classList.remove('is-open');
        $('plArt').setAttribute('aria-expanded', 'false');
      }
    });

    LF.radio.on(function (type, detail) {
      if (type === 'notice') return toast(t(detail.key, detail.vars));
      paintPlayer();
      refreshRows();
    });
    paintPlayer();
  }

  /* ------------------------------------------------------------ cover */

  function enter(fast) {
    if (!body.classList.contains('is-cover')) return;
    ls('lf_seen', '1');
    body.classList.remove('is-cover');
    body.classList.add('is-entering');
    $('cover').setAttribute('aria-hidden', 'true');
    if (LF.map.svg) LF.map.home(fast ? 0 : 1700);
    setTimeout(function () {
      body.classList.remove('is-entering');
      $('cover').hidden = true;
      if (body.classList.contains('has-places')) showHint();
    }, fast || reduced ? 50 : 1900);
  }

  /* ------------------------------------------------------------- boot */

  function boot() {
    LF.i18n.apply();
    var langBtn = $('langBtn');
    var paintLang = function () { langBtn.setAttribute('data-lang', LF.i18n.lang); };
    paintLang();
    langBtn.addEventListener('click', function () { LF.i18n.toggle(); });
    LF.i18n.onChange(function () {
      paintLang();
      paintPlayer();
      rerender();
      if (!$('about').hidden) paintAbout();
      if (ui.stats) $('onlineText').textContent = t('online', { n: LF.i18n.fmt(ui.stats.online) });
      if ($('hint').classList.contains('is-on') && !$('hint').classList.contains('is-error')) $('hint').textContent = t(touch ? 'hintTouch' : 'hint');
    });

    var seen = ls('lf_seen');
    if (seen) {
      body.classList.remove('is-cover');
      $('cover').hidden = true;
    } else {
      $('enterBtn').addEventListener('click', function () { enter(false); });
      document.addEventListener('keydown', function onKey(e) {
        if (e.key !== 'Enter' || !body.classList.contains('is-cover')) return;
        if (e.target.closest && e.target.closest('a, button, input, select')) return;
        e.preventDefault();
        enter(false);
      });
    }

    initLayers();

    var tip = $('tip');
    LF.map.init($('map'), {
      onPlace: openPlace,
      onNote: openNoteCity,
      onProvince: openProvince,
      onEvents: function (cluster) { openPanel('events', { cluster: cluster }); },
      onBackground: function () { closePlace(); },
      onView: placePop,
      onTip: function (ev, b) {
        if (!ev || !b || touch) { tip.classList.remove('is-on'); return; }
        if (b.cluster) {
          tip.innerHTML = '<b>' + esc(b.cluster.title || 'Québec') + '</b><span>' + esc(LF.i18n.count(b.cluster.items.length, 'event1', 'events')) + '</span>';
        } else if (b.kind === 'notes') {
          tip.innerHTML = '<b>' + esc(b.city) + '</b><span>' + esc(LF.i18n.count(b.count, 'note1', 'notesCount')) + '</span>';
        } else {
          tip.innerHTML = '<b>' + esc(b.city) + (b.more ? ' <em>' + esc(t('nearby', { n: b.more })) + '</em>' : '') + '</b>' +
            '<span>' + esc(LF.i18n.count(b.count, 'station1', 'stations')) + '</span>';
        }
        tip.style.transform = 'translate(' + (ev.clientX + 14) + 'px,' + (ev.clientY - 12) + 'px)';
        tip.classList.add('is-on');
      },
      onPointer: function (ll) {
        var c = $('coords');
        if (!ll) { c.textContent = ''; return; }
        var lat = ll[1], lon = ll[0];
        c.textContent = Math.abs(lat).toFixed(2) + '° ' + (lat >= 0 ? 'N' : 'S') + '  ' + Math.abs(lon).toFixed(2) + '° ' + (lon >= 0 ? 'E' : 'W');
      }
    }).then(function () {
      body.classList.add('map-ready');
      applyLayers();
      if (body.classList.contains('is-cover')) LF.map.intro();
      loadNoteMap().catch(function () {});
      clearInterval(ui.notesMapTimer);
      ui.notesMapTimer = setInterval(function () {
        if (document.visibilityState !== 'visible') return;
        loadNoteMap().catch(function () {});
      }, 60000);
      return Promise.all([
        loadPlaces(),
        loadEvents()
      ]).then(function () {
        if (!body.classList.contains('is-cover')) showHint();
        consumeEventDeepLink();
      }).catch(placesFailed);
    }).catch(function () {
      body.classList.add('map-failed');
    });

    document.querySelectorAll('[data-panel]').forEach(function (b) {
      b.addEventListener('click', function () { openPanel(b.getAttribute('data-panel'), null, b); });
    });
    $('sheetClose').addEventListener('click', function () { closeSheet(); });
    $('popClose').addEventListener('click', closePlace);
    $('stageClose').addEventListener('click', closeGame);
    $('stage').addEventListener('click', function (e) { if (e.target === $('stage')) closeGame(); });
    $('stageFull').addEventListener('click', function () {
      var f = $('stageHost').querySelector('iframe');
      if (f && f.requestFullscreen) f.requestFullscreen().catch(function () {});
    });
    $('zoomIn').addEventListener('click', function () { LF.map.zoomBy(1.6); });
    $('zoomOut').addEventListener('click', function () { LF.map.zoomBy(1 / 1.6); });
    $('zoomHome').addEventListener('click', function () { LF.map.home(); });
    bindImgFallback($('sheetBody'));
    bindImgFallback($('popBody'));

    document.addEventListener('pointerdown', function () { ui.keyboard = false; }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') ui.keyboard = true;
      if (e.key !== 'Escape') return;
      if (!$('about').hidden) return closeAbout();
      if (!$('stage').hidden) return closeGame();
      if (!$('pop').hidden) return closePlace();
      if (ui.panel) return closeSheet();
      if (body.classList.contains('is-cover')) enter(false);
    });
    window.addEventListener('resize', function () { requestAnimationFrame(placePop); });

    bindPlayer();
    bindSearch();
    bindAbout();

    var visited = null;
    try { visited = sessionStorage.getItem('lf_v'); } catch (e) {}
    if (!visited) {
      track('visit');
      try { sessionStorage.setItem('lf_v', '1'); } catch (e) {}
    } else {
      track('ping');
    }
    setTimeout(function () { loadStats().catch(function () {}); }, 1500);
    setInterval(function () {
      if (document.visibilityState !== 'visible') return;
      track('ping');
      setTimeout(function () { loadStats().catch(function () {}); }, 1200);
    }, 60000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') track('ping');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
