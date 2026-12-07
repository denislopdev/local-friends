/* Local Friends — radio engine (stations via our mixy.ca proxy) */
(function () {
  'use strict';

  var LF = window.LF;
  var STALL_MS = 10000;
  var MAX_SKIPS = 6;

  var audio = new Audio();
  audio.preload = 'none';
  var hls = null;
  var hlsLoading = null;
  var listeners = [];
  var stallTimer = null;
  var fadeTimer = null;
  var lastTracked = {};

  var s = {
    queue: [],
    index: -1,
    station: null,
    status: 'idle', // idle | loading | playing | paused
    skips: 0,
    unlocked: false,
    volume: readNum('lf_vol', 0.8),
    favs: readJSON('lf_favs', [])
  };

  var last = readJSON('lf_last', null);
  if (last && last.stream_url) s.station = last;

  function readNum(key, d) {
    try { var v = parseFloat(localStorage.getItem(key)); return isFinite(v) ? v : d; } catch (e) { return d; }
  }
  function readJSON(key, d) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? d : v; } catch (e) { return d; }
  }
  function write(key, v) {
    try { localStorage.setItem(key, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) {}
  }

  function emit(type, detail) {
    listeners.forEach(function (fn) { fn(type, detail, s); });
  }

  /* ------------------------------------------------------------- API */

  var memo = {};
  function api(params) {
    var qs = Object.keys(params).filter(function (k) { return params[k] != null && params[k] !== ''; })
      .map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
    if (memo[qs]) return memo[qs];
    var p = fetch('api/radio.php?' + qs, { headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('radio ' + r.status);
        return r.json();
      })
      .then(function (data) {
        if (!data || typeof data !== 'object' || data.error) throw new Error('radio payload');
        return data;
      });
    memo[qs] = p;
    p.catch(function () { delete memo[qs]; });
    return p;
  }

  function slim(st) {
    return {
      id: st.id, name: st.name, stream_url: st.stream_url, image: st.image || null,
      homepage_url: st.homepage_url || null, province_id: st.province_id, province_name: st.province_name,
      province_code: st.province_code, bitrate: st.bitrate, codec: st.codec, hls: !!st.hls, genre: st.genre || null,
      city: st.city || null, place: st.place || null
    };
  }

  /* ---------------------------------------------------------- engine */

  function detach() {
    clearTimeout(stallTimer);
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    audio.removeAttribute('src');
    try { audio.load(); } catch (e) {}
  }

  function loadHls() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (hlsLoading) return hlsLoading;
    hlsLoading = new Promise(function (resolve, reject) {
      var sc = document.createElement('script');
      sc.src = 'assets/vendor/hls.light.min.js';
      sc.onload = function () { window.Hls ? resolve(window.Hls) : reject(new Error('hls')); };
      sc.onerror = function () { hlsLoading = null; reject(new Error('hls')); };
      document.head.appendChild(sc);
    });
    return hlsLoading;
  }

  function armStall() {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(function () { dead('stall'); }, STALL_MS);
  }

  function fadeTo(target, ms, done) {
    clearInterval(fadeTimer);
    var from = audio.volume;
    var t0 = performance.now();
    if (!ms) { audio.volume = target; if (done) done(); return; }
    fadeTimer = setInterval(function () {
      var k = Math.min(1, (performance.now() - t0) / ms);
      audio.volume = Math.max(0, Math.min(1, from + (target - from) * k));
      if (k >= 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 30);
  }

  function start(st) {
    var token = {};
    s.token = token;
    s.station = st;
    s.status = 'loading';
    write('lf_last', slim(st));
    emit('station', st);
    emit('status', 'loading');
    detach();
    audio.volume = 0;
    armStall();

    var url = st.stream_url;
    var go = function () {
      var p = audio.play();
      if (p && p.catch) p.catch(function (err) {
        if (s.token !== token) return;
        if (err && err.name === 'NotAllowedError') {
          clearTimeout(stallTimer);
          s.status = 'paused';
          emit('status', 'paused');
        } else {
          dead('play');
        }
      });
    };

    var nativeHls = audio.canPlayType('application/vnd.apple.mpegurl') !== '';
    if (st.hls && !nativeHls) {
      loadHls().then(function (Hls) {
        if (s.token !== token) return;
        if (!Hls.isSupported()) return dead('hls');
        hls = new Hls({ enableWorker: true, lowLatencyMode: false });
        hls.on(Hls.Events.ERROR, function (_, data) {
          if (data && data.fatal && s.token === token) dead('hls');
        });
        hls.loadSource(url);
        hls.attachMedia(audio);
        go();
      }).catch(function () { if (s.token === token) dead('hls'); });
    } else {
      audio.src = url;
      go();
    }
  }

  function dead(reason) {
    if (!s.station || s.status === 'idle' || s.status === 'paused') return;
    var failed = s.station;
    detach();
    s.skips++;
    if (s.skips >= MAX_SKIPS || s.queue.length < 2) {
      s.status = 'paused';
      s.skips = 0;
      emit('status', 'paused');
      emit('notice', { key: 'allOffline' });
      return;
    }
    emit('notice', { key: 'offlineSkip', vars: { name: failed.name } });
    step(1, true);
  }

  function step(dir, auto) {
    if (!s.queue.length) return;
    if (!auto) s.skips = 0;
    s.index = (s.index + dir + s.queue.length) % s.queue.length;
    start(s.queue[s.index]);
  }

  audio.addEventListener('playing', function () {
    clearTimeout(stallTimer);
    s.skips = 0;
    s.unlocked = true;
    s.status = 'playing';
    fadeTo(s.volume, 700);
    emit('status', 'playing');
    var st = s.station;
    var now = Date.now();
    if (st && (!lastTracked[st.id] || now - lastTracked[st.id] > 60000)) {
      lastTracked[st.id] = now;
      if (LF.track) LF.track('radio_play', { province: st.province_code || '' });
    }
  });
  audio.addEventListener('waiting', function () { if (s.status === 'playing') armStall(); });
  audio.addEventListener('stalled', function () { if (s.status === 'playing' || s.status === 'loading') armStall(); });
  audio.addEventListener('error', function () { if (s.status === 'loading' || s.status === 'playing') dead('error'); });
  audio.addEventListener('ended', function () { if (s.status === 'playing') dead('ended'); });
  audio.addEventListener('pause', function () {
    if (s.status === 'playing' && !s.switching) {
      s.status = 'paused';
      clearTimeout(stallTimer);
      emit('status', 'paused');
    }
  });

  /* ---------------------------------------------------------- public */

  function play(st, queue) {
    if (queue && queue.length) {
      s.queue = queue.slice();
      s.index = Math.max(0, s.queue.findIndex(function (q) { return q.id === st.id; }));
    } else if (!s.queue.some(function (q) { return q.id === st.id; })) {
      s.queue = [st];
      s.index = 0;
    }
    s.skips = 0;
    if (s.status === 'playing' && s.station) {
      s.switching = true;
      fadeTo(0, 220, function () { s.switching = false; start(st); });
    } else {
      start(st);
    }
  }

  function pause() {
    clearTimeout(stallTimer);
    if (s.status === 'idle') return;
    s.status = 'paused';
    var token = {};
    s.token = token;
    fadeTo(0, reducedMs(250), function () {
      if (s.token !== token) return;
      audio.pause();
      detach();
    });
    emit('status', 'paused');
  }

  function reducedMs(ms) {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms;
  }

  function resume() {
    if (s.station) {
      if (!s.queue.length) { s.queue = [s.station]; s.index = 0; }
      start(s.station);
      return Promise.resolve();
    }
    return api({ r: 'top50' }).then(function (d) {
      if (d.stations && d.stations.length) play(d.stations[0], d.stations);
    });
  }

  function toggle() {
    if (s.status === 'playing' || s.status === 'loading') pause();
    else return resume();
  }

  function setVolume(v) {
    s.volume = Math.max(0, Math.min(1, v));
    write('lf_vol', String(s.volume));
    if (s.status === 'playing') { clearInterval(fadeTimer); audio.volume = s.volume; }
    emit('volume', s.volume);
  }

  function isFav(id) {
    return s.favs.some(function (f) { return f.id === id; });
  }

  function toggleFav(st) {
    if (!st) return;
    if (isFav(st.id)) s.favs = s.favs.filter(function (f) { return f.id !== st.id; });
    else s.favs = [slim(st)].concat(s.favs).slice(0, 100);
    write('lf_favs', s.favs);
    emit('favs', s.favs);
  }

  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', function () { resume(); });
      navigator.mediaSession.setActionHandler('pause', function () { pause(); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { step(1); });
      navigator.mediaSession.setActionHandler('previoustrack', function () { step(-1); });
    } catch (e) {}
    listeners.push(function (type, st) {
      if (type !== 'station' || !window.MediaMetadata) return;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: st.name,
        artist: (st.province_name || '') + ' · mixy.ca',
        album: 'Local Friends',
        artwork: st.image ? [{ src: st.image, sizes: '256x256' }] : []
      });
    });
  }

  LF.radio = {
    api: api,
    play: play,
    pause: pause,
    resume: resume,
    toggle: toggle,
    next: function () { step(1); },
    prev: function () { step(-1); },
    setVolume: setVolume,
    toggleFav: toggleFav,
    isFav: isFav,
    on: function (fn) { listeners.push(fn); },
    get state() { return s; }
  };
})();
