/* Local Friends — full-bleed Lambert conformal conic map of Canada (d3-geo + d3-zoom) */
(function () {
  'use strict';

  var LF = window.LF;
  var NS = 'http://www.w3.org/2000/svg';
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Main city per province/territory: where its radio beacon sits. */
  var CITIES = {
    BC: { city: 'Vancouver', at: [-123.12, 49.28], label: [-125.2, 54.6] },
    AB: { city: 'Calgary', at: [-114.07, 51.05], label: [-114.6, 55.6] },
    SK: { city: 'Saskatoon', at: [-106.67, 52.13], label: [-106.2, 57.6] },
    MB: { city: 'Winnipeg', at: [-97.14, 49.9], label: [-96.4, 54.2] },
    ON: { city: 'Toronto', at: [-79.38, 43.65], label: [-86.4, 50.6] },
    QC: { city: 'Montréal', at: [-73.57, 45.5], label: [-72.4, 52.6] },
    NB: { city: 'Moncton', at: [-64.78, 46.09], label: null },
    NS: { city: 'Halifax', at: [-63.57, 44.65], label: null },
    PE: { city: 'Charlottetown', at: [-63.13, 46.24], label: null },
    NL: { city: 'St. John’s', at: [-52.71, 47.56], label: [-61.6, 53.6] },
    YT: { city: 'Whitehorse', at: [-135.06, 60.72], label: [-136.2, 64.2] },
    NT: { city: 'Yellowknife', at: [-114.37, 62.45], label: [-121.5, 65.2] },
    NU: { city: 'Iqaluit', at: [-68.52, 63.75], label: [-96.5, 65.4] }
  };

  var state = {
    svg: null, z: null, overlay: null, zoom: null, t: d3.zoomIdentity,
    W: 0, H: 0, projection: null, path: null,
    world: null, canada: null, provinces: [], provByCode: {},
    beacons: [], notes: [], links: [], events: [], clusterStep: 0, clusters: [],
    layers: { radio: true, events: true, notes: true },
    live: null, hover: null, handlers: {}
  };

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function loadJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.json();
    });
  }

  /* d3-geo expects clockwise exterior rings; flip any polygon that came out inside-out (area > hemisphere). */
  function rewind(f) {
    var g = f.geometry;
    if (!g) return f;
    var polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    polys.forEach(function (rings) {
      rings.forEach(function (ring, i) {
        var a = d3.geoArea({ type: 'Polygon', coordinates: [ring] });
        if ((i === 0) === (a > 2 * Math.PI)) rings[i] = ring.slice().reverse();
      });
    });
    return f;
  }

  function init(container, handlers) {
    state.handlers = handlers || {};
    state.container = container;
    return Promise.all([loadJSON('assets/data/world.json?v=1'), loadJSON('assets/data/canada.json?v=1')])
      .then(function (res) {
        var world = res[0];
        var canada = res[1];
        var countries = topojson.feature(world, world.objects.countries).features
          .filter(function (f) { return f.id !== '124' && f.id !== '010'; })
          .map(rewind);
        state.world = {
          land: { type: 'FeatureCollection', features: countries },
          borders: topojson.mesh(world, world.objects.countries, function (a, b) {
            return a !== b && a.id !== '124' && b.id !== '124';
          })
        };
        state.provinces = topojson.feature(canada, canada.objects.provinces).features.map(rewind);
        state.provinces.forEach(function (f) { state.provByCode[f.properties.code] = f; });
        state.canada = {
          all: { type: 'FeatureCollection', features: state.provinces },
          coast: topojson.mesh(canada, canada.objects.provinces, function (a, b) { return a === b; }),
          inner: topojson.mesh(canada, canada.objects.provinces, function (a, b) { return a !== b; }),
          lakes: topojson.feature(canada, canada.objects.lakes)
        };
        state.canada.lakes.features.forEach(rewind);
        build();
        layout();
        var resizeTimer;
        window.addEventListener('resize', function () {
          clearTimeout(resizeTimer);
          resizeTimer = setTimeout(layout, 120);
        });
      });
  }

  function build() {
    var svg = el('svg', { class: 'map-svg', role: 'img', 'aria-label': LF.i18n.t('mapLabel') });
    state.svg = svg;
    var defs = el('defs', null, svg);
    state.veil = el('radialGradient', { id: 'lf-veil', gradientUnits: 'userSpaceOnUse' }, defs);

    var z = el('g', { class: 'zoom-layer' }, svg);
    state.z = z;
    state.nodes = {
      ocean: el('rect', { class: 'ocean' }, z),
      grat: el('path', { class: 'graticule' }, z),
      land: el('path', { class: 'land' }, z),
      borders: el('path', { class: 'borders' }, z),
      veil: el('rect', { class: 'veil', fill: 'url(#lf-veil)' }, z),
      halo3: el('path', { class: 'halo halo-3' }, z),
      halo2: el('path', { class: 'halo halo-2' }, z),
      halo1: el('path', { class: 'halo halo-1' }, z),
      provs: el('g', { class: 'provinces' }, z),
      lakes: el('path', { class: 'lakes' }, z),
      inner: el('path', { class: 'prov-lines' }, z),
      coast: el('path', { class: 'coast' }, z)
    };
    state.provinces.forEach(function (f) {
      var p = el('path', { class: 'prov', 'data-code': f.properties.code }, state.nodes.provs);
      f._node = p;
      p.addEventListener('pointerenter', function () { setHover(f.properties.code); });
      p.addEventListener('pointerleave', function () { setHover(null); });
      p.addEventListener('click', function () { fire('onProvince', f.properties.code); });
    });

    state.overlay = {
      labels: el('g', { class: 'labels', 'aria-hidden': 'true' }, svg),
      links: el('g', { class: 'links', 'aria-hidden': 'true' }, svg),
      events: el('g', { class: 'event-marks' }, svg),
      notes: el('g', { class: 'note-marks' }, svg),
      beacons: el('g', { class: 'beacons' }, svg)
    };
    applyLayerVisibility();

    state.container.appendChild(svg);

    state.zoom = d3.zoom()
      .scaleExtent([0.7, 18])
      .on('start', function () { svg.classList.add('is-panning'); })
      .on('zoom', function (ev) {
        state.t = ev.transform;
        z.setAttribute('transform', ev.transform.toString());
        svg.classList.toggle('is-deep', ev.transform.k >= 3);
        position();
        fire('onView');
      })
      .on('end', function () {
        svg.classList.remove('is-panning');
        regroup();
        recluster();
        fire('onView');
      });
    d3.select(svg).call(state.zoom).on('dblclick.zoom', null);

    svg.addEventListener('pointermove', function (ev) {
      if (!state.handlers.onPointer) return;
      var r = svg.getBoundingClientRect();
      var p = state.t.invert([ev.clientX - r.left, ev.clientY - r.top]);
      var ll = state.projection.invert(p);
      if (ll && isFinite(ll[0])) state.handlers.onPointer(ll);
    });
    svg.addEventListener('pointerleave', function () {
      if (state.handlers.onPointer) state.handlers.onPointer(null);
    });
    svg.addEventListener('click', function (ev) {
      if (!ev.target.closest('.beacon, .ev, .note, .prov')) fire('onBackground');
    });
  }

  function applyLayerVisibility() {
    if (!state.svg || !state.overlay) return;
    state.overlay.beacons.style.display = state.layers.radio ? '' : 'none';
    state.overlay.links.style.display = state.layers.radio ? '' : 'none';
    state.overlay.events.style.display = state.layers.events ? '' : 'none';
    state.overlay.notes.style.display = state.layers.notes ? '' : 'none';
    state.svg.classList.toggle('is-hide-radio', !state.layers.radio);
    state.svg.classList.toggle('is-hide-events', !state.layers.events);
    state.svg.classList.toggle('is-hide-notes', !state.layers.notes);
  }

  function setLayerVisible(name, on) {
    if (!Object.prototype.hasOwnProperty.call(state.layers, name)) return;
    state.layers[name] = !!on;
    applyLayerVisibility();
  }

  function layout() {
    var W = state.container.clientWidth || window.innerWidth;
    var H = state.container.clientHeight || window.innerHeight;
    state.W = W;
    state.H = H;
    var phone = W < 700;
    var portrait = H > W * 1.15;
    var padX = phone ? W * 0.03 : W * 0.12;
    var padTop = phone ? H * 0.17 : H * 0.11;
    var padBottom = phone ? H * 0.24 : H * 0.13;

    var proj = d3.geoConicConformal().parallels([49, 77]).rotate([95, 0]).precision(0.35);
    proj.fitExtent([[padX, padTop], [W - padX, H - padBottom]], state.canada.all);
    if (portrait && !phone) proj.scale(proj.scale() * 1.08);
    var ext = [[-W * 1.6, -H * 1.6], [W * 2.6, H * 2.6]];
    proj.clipExtent(ext);
    state.projection = proj;
    state.path = d3.geoPath(proj);
    state.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    state.svg.setAttribute('width', W);
    state.svg.setAttribute('height', H);

    var n = state.nodes;
    var path = state.path;
    [n.ocean, n.veil].forEach(function (r) {
      r.setAttribute('x', ext[0][0]);
      r.setAttribute('y', ext[0][1]);
      r.setAttribute('width', ext[1][0] - ext[0][0]);
      r.setAttribute('height', ext[1][1] - ext[0][1]);
    });
    n.grat.setAttribute('d', path(d3.geoGraticule().step([10, 5]).extentMajor([[-180, 0], [180, 89.9]])()) || '');
    n.land.setAttribute('d', path(state.world.land) || '');
    n.borders.setAttribute('d', path(state.world.borders) || '');
    var coast = path(state.canada.coast) || '';
    n.halo1.setAttribute('d', coast);
    n.halo2.setAttribute('d', coast);
    n.halo3.setAttribute('d', coast);
    n.coast.setAttribute('d', coast);
    n.inner.setAttribute('d', path(state.canada.inner) || '');
    n.lakes.setAttribute('d', path(state.canada.lakes) || '');
    state.provinces.forEach(function (f) { f._node.setAttribute('d', path(f) || ''); });

    buildVeil();

    state.zoom
      .extent([[0, 0], [W, H]])
      .translateExtent([[ext[0][0] * 0.6, ext[0][1] * 0.6], [ext[1][0] * 0.6, ext[1][1] * 0.6]]);

    state.beacons.forEach(projectBeacon);
    state.notes.forEach(projectNote);
    state.groupK = null;
    if (state.beacons.length) regroup();
    state.clusterStep = 0;
    labels();
    links();
    recluster();
    position();
  }

  /* Darken the Arctic above Canada and, more softly, the Americas below.
     Parallels are concentric circles around the pole in this projection, so a radial gradient follows latitude exactly. */
  function buildVeil() {
    var p = state.projection;
    var pole = p([-95, 90]);
    var r = function (lat) {
      var q = p([-95, lat]);
      return Math.hypot(q[0] - pole[0], q[1] - pole[1]);
    };
    var R = r(0);
    var g = state.veil;
    g.setAttribute('cx', pole[0]);
    g.setAttribute('cy', pole[1]);
    g.setAttribute('r', R);
    while (g.firstChild) g.removeChild(g.firstChild);
    [
      [90, '#0b1631', 0.82],
      [80, '#0b1631', 0.7],
      [73, '#13224a', 0.42],
      [66, '#1a2b52', 0.12],
      [60, '#1a2b52', 0],
      [49, '#24344f', 0],
      [44, '#24344f', 0.1],
      [33, '#24344f', 0.22],
      [0, '#24344f', 0.32]
    ].forEach(function (s) {
      el('stop', { offset: Math.min(1, r(s[0]) / R).toFixed(4), 'stop-color': s[1], 'stop-opacity': s[2] }, g);
    });
  }

  function labels() {
    var g = state.overlay.labels;
    while (g.firstChild) g.removeChild(g.firstChild);
    state.labels = [];
    state.provinces.forEach(function (f) {
      var c = CITIES[f.properties.code];
      if (!c || !c.label) return;
      var xy = state.projection(c.label);
      var t = el('text', { class: 'prov-label' }, g);
      t.textContent = f.properties.name.replace('Newfoundland and Labrador', 'Newfoundland & Labrador');
      state.labels.push({ node: t, x: xy[0], y: xy[1] });
    });
  }

  /* ---------------------------------------------------------- beacons */

  /* places: [{ key, city, p, province, lat, lon, n, main }] — one beacon per city with stations */
  function setBeacons(places) {
    var g = state.overlay.beacons;
    while (g.firstChild) g.removeChild(g.firstChild);
    state.beacons = [];
    var order = places.slice().sort(function (a, b) { return b.n - a.n; });
    var west = d3.min(order, function (p) { return p.lon; });
    var east = d3.max(order, function (p) { return p.lon; });
    order.forEach(function (p) {
      var b = { key: p.key, code: p.p, city: p.city, province: p.province, count: p.n, main: p.main, at: [p.lon, p.lat], place: p };
      var node = el('g', { class: 'beacon' + (p.main ? ' is-main' : ''), tabindex: '0', role: 'button' }, g);
      b.circles = [
        el('circle', { class: 'b-hit' }, node),
        el('circle', { class: 'b-area' }, node),
        el('circle', { class: 'b-pulse' }, node),
        el('circle', { class: 'b-wave' }, node)
      ];
      b.core = el('circle', { class: 'b-core' }, node);
      node.style.setProperty('--delay', (Math.random() * 3).toFixed(2) + 's');
      node.style.setProperty('--sweep', ((p.lon - west) / Math.max(1, east - west)).toFixed(3));
      b.node = node;
      b.members = [b];
      size(b);
      var open = function () { fire('onPlace', b.members.map(function (m) { return m.place; })); };
      node.addEventListener('click', function (ev) { ev.stopPropagation(); open(); });
      node.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); }
      });
      var tipData = function () { return { city: b.city, count: total(b), more: b.members.length - 1 }; };
      node.addEventListener('pointerenter', function (ev) { setHover(b.code, b); tip(ev, tipData()); });
      node.addEventListener('pointermove', function (ev) { tip(ev, tipData()); });
      node.addEventListener('pointerleave', function () { setHover(null); tip(null); });
      node.addEventListener('focus', function () { setHover(b.code, b); });
      node.addEventListener('blur', function () { setHover(null); });
      projectBeacon(b);
      state.beacons.push(b);
    });
    state.groupK = null;
    regroup();
    links();
    position();
    setLive(state.live);
  }

  function total(b) {
    return b.members.reduce(function (s, m) { return s + m.count; }, 0);
  }

  function size(b) {
    var n = total(b);
    b.r = 3.6 + Math.sqrt(n) * 0.9;
    var r = b.r.toFixed(1);
    b.circles[0].setAttribute('r', Math.max(12, b.r + 4).toFixed(1));
    for (var i = 1; i < b.circles.length; i++) b.circles[i].setAttribute('r', r);
    b.core.setAttribute('r', n > 3 ? '2.6' : '2');
    b.node.classList.toggle('is-group', b.members.length > 1);
    labelBeacon(b);
  }

  /* Merge beacons that would overlap at the current zoom; the biggest city leads its group. */
  function regroup() {
    var k = state.t.k;
    if (state.groupK === k) return;
    state.groupK = k;
    var kept = [];
    var minGap = state.W < 700 ? 22 : 17;
    state.beacons.forEach(function (b) {
      b.members = [b];
      b.leader = null;
    });
    state.beacons.forEach(function (b) {
      var bx = b.x * k, by = b.y * k;
      var host = null;
      for (var i = 0; i < kept.length; i++) {
        var h = kept[i];
        var d = Math.hypot(h.x * k - bx, h.y * k - by);
        if (d < Math.max(minGap, (h.r + 3.6) * 0.95)) { host = h; break; }
      }
      if (host) { host.members.push(b); b.leader = host; } else kept.push(b);
    });
    state.beacons.forEach(function (b) {
      b.node.style.display = b.leader ? 'none' : '';
      if (!b.leader) size(b);
    });
    setLive(state.live);
    if (state.selected) setSelected(state.selected);
  }

  function labelBeacon(b) {
    var more = b.members.length - 1;
    b.node.setAttribute('aria-label', b.city + (more ? ' +' + more : '') + ', ' + b.province + ' — ' + LF.i18n.count(total(b), 'station1', 'stations'));
  }

  function projectBeacon(b) {
    var xy = state.projection(b.at);
    b.x = xy[0];
    b.y = xy[1];
  }

  /* ---------------------------------------------------------- notes */

  /* places: [{ key, city, province, lat, lon, count }] */
  function setNotes(places) {
    var g = state.overlay.notes;
    if (!g) return;
    while (g.firstChild) g.removeChild(g.firstChild);
    state.notes = [];
    (places || []).forEach(function (p) {
      var n = {
        key: p.key,
        city: p.city,
        province: p.province,
        count: p.count || 1,
        at: [p.lon, p.lat],
        place: p
      };
      var node = el('g', { class: 'note', tabindex: '0', role: 'button' }, g);
      n.hit = el('circle', { class: 'n-hit', r: 14 }, node);
      n.pin = el('rect', { class: 'n-pin', width: 9, height: 9, rx: 2 }, node);
      n.node = node;
      var open = function () { fire('onNote', p); };
      node.addEventListener('click', function (ev) { ev.stopPropagation(); open(); });
      node.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); }
      });
      node.addEventListener('pointerenter', function (ev) {
        tip(ev, { city: p.city, count: p.count, kind: 'notes' });
      });
      node.addEventListener('pointermove', function (ev) {
        tip(ev, { city: p.city, count: p.count, kind: 'notes' });
      });
      node.addEventListener('pointerleave', function () { tip(null); });
      projectNote(n);
      sizeNote(n);
      state.notes.push(n);
    });
    position();
  }

  function sizeNote(n) {
    var s = 7 + Math.min(6, Math.sqrt(n.count) * 1.4);
    n.pin.setAttribute('width', s.toFixed(1));
    n.pin.setAttribute('height', s.toFixed(1));
    n.pin.setAttribute('x', (-s / 2).toFixed(1));
    n.pin.setAttribute('y', (-s / 2).toFixed(1));
    n.node.setAttribute('aria-label', n.city + ', ' + n.province + ' — ' + LF.i18n.count(n.count, 'note1', 'notesCount'));
  }

  function projectNote(n) {
    if (!state.projection) return;
    var xy = state.projection(n.at);
    n.x = xy[0];
    n.y = xy[1];
  }

  /* Minimum spanning tree between beacons: the "Connecting Canada" constellation. */
  function links() {
    var g = state.overlay.links;
    while (g.firstChild) g.removeChild(g.firstChild);
    var B = state.beacons.filter(function (b) { return b.main; });
    state.links = [];
    if (B.length < 2) return;
    var inTree = [0];
    var rest = B.map(function (_, i) { return i; }).slice(1);
    while (rest.length) {
      var best = null;
      inTree.forEach(function (a) {
        rest.forEach(function (b) {
          var d = d3.geoDistance(B[a].at, B[b].at);
          if (!best || d < best.d) best = { a: a, b: b, d: d };
        });
      });
      inTree.push(best.b);
      rest.splice(rest.indexOf(best.b), 1);
      var node = el('path', { class: 'link', pathLength: '1' }, g);
      node.style.setProperty('--i', state.links.length);
      state.links.push({ a: B[best.a], b: B[best.b], node: node });
    }
  }

  /* key: place key ("AB|Calgary") of the station that is playing, or null */
  function setLive(key) {
    state.live = key;
    var code = key ? key.split('|')[0] : null;
    var target = visible(key);
    state.beacons.forEach(function (b) {
      var on = b === target;
      if (on && !b.node.classList.contains('is-live')) b.node.parentNode.appendChild(b.node);
      b.node.classList.toggle('is-live', on);
    });
    state.provinces.forEach(function (f) { f._node.classList.toggle('is-live', f.properties.code === code); });
  }

  /* The beacon on screen for a place: itself, or the group it is merged into. */
  function visible(key) {
    var b = state.beacons.filter(function (x) { return x.key === key; })[0];
    return b ? b.leader || b : null;
  }

  function setSelected(key) {
    state.selected = key;
    var target = visible(key);
    state.beacons.forEach(function (b) { b.node.classList.toggle('is-selected', b === target); });
  }

  function setHover(code, beacon) {
    state.hover = code;
    state.provinces.forEach(function (f) { f._node.classList.toggle('is-hover', f.properties.code === code); });
    state.beacons.forEach(function (b) { b.node.classList.toggle('is-hover', b === beacon); });
  }

  function screenOf(key) {
    var b = visible(key);
    if (!b) return null;
    return { x: state.t.applyX(b.x), y: state.t.applyY(b.y), r: b.r };
  }

  function tip(ev, b) {
    if (state.handlers.onTip) state.handlers.onTip(ev, b);
  }

  /* ----------------------------------------------------------- events */

  function setEvents(list) {
    state.events = list || [];
    state.clusterStep = 0;
    recluster();
  }

  function recluster() {
    if (!state.projection) return;
    var k = state.t.k;
    var step = k < 2.2 ? 0.7 : k < 5 ? 0.22 : k < 10 ? 0.07 : 0.02;
    if (step === state.clusterStep && state.clusters.length) return position();
    state.clusterStep = step;
    var groups = {};
    state.events.forEach(function (e) {
      var key = Math.round(e.lat / step) + ':' + Math.round(e.lon / step);
      var g = groups[key] || (groups[key] = { items: [], lat: 0, lon: 0 });
      g.items.push(e);
      g.lat += e.lat;
      g.lon += e.lon;
    });
    var host = state.overlay.events;
    while (host.firstChild) host.removeChild(host.firstChild);
    state.clusters = Object.keys(groups).map(function (key) {
      var g = groups[key];
      g.lat /= g.items.length;
      g.lon /= g.items.length;
      var cities = {};
      g.items.forEach(function (e) { if (e.city) cities[e.city] = (cities[e.city] || 0) + 1; });
      g.title = Object.keys(cities).sort(function (a, b) { return cities[b] - cities[a]; })[0] || '';
      var xy = state.projection([g.lon, g.lat]);
      g.x = xy[0];
      g.y = xy[1];
      var n = g.items.length;
      var node = el('g', { class: 'ev' + (n > 1 ? ' ev-many' : ''), tabindex: '0', role: 'button' }, host);
      if (n > 1) {
        var label = String(n);
        var w = 10 + label.length * 6.4;
        el('rect', { x: (-w / 2).toFixed(1), y: '-8', width: w.toFixed(1), height: '16', rx: '8' }, node);
        var tx = el('text', { y: '0.5' }, node);
        tx.textContent = label;
      } else {
        el('rect', { x: '-4', y: '-4', width: '8', height: '8', rx: '1.5', transform: 'rotate(45)' }, node);
      }
      node.setAttribute('aria-label', (g.title || 'Québec') + ' — ' + LF.i18n.count(n, 'event1', 'events'));
      node.addEventListener('click', function () { fire('onEvents', g); });
      node.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fire('onEvents', g); }
      });
      node.addEventListener('pointerenter', function (ev) { tip(ev, { cluster: g }); });
      node.addEventListener('pointermove', function (ev) { tip(ev, { cluster: g }); });
      node.addEventListener('pointerleave', function () { tip(null); });
      g.node = node;
      return g;
    });
    position();
  }

  /* --------------------------------------------------------- position */

  function position() {
    var t = state.t;
    state.beacons.forEach(function (b) {
      b.node.setAttribute('transform', 'translate(' + t.applyX(b.x).toFixed(1) + ',' + t.applyY(b.y).toFixed(1) + ')');
    });
    state.notes.forEach(function (n) {
      n.node.setAttribute('transform', 'translate(' + t.applyX(n.x).toFixed(1) + ',' + t.applyY(n.y).toFixed(1) + ')');
    });
    state.clusters.forEach(function (g) {
      g.node.setAttribute('transform', 'translate(' + t.applyX(g.x).toFixed(1) + ',' + t.applyY(g.y).toFixed(1) + ')');
    });
    var showLabels = t.k >= 0.85 && state.W >= 700;
    state.overlay.labels.style.opacity = showLabels ? '' : '0';
    var ls = Math.min(1.5, Math.max(1, Math.pow(t.k, 0.25)));
    (state.labels || []).forEach(function (l) {
      l.node.setAttribute('transform', 'translate(' + t.applyX(l.x).toFixed(1) + ',' + t.applyY(l.y).toFixed(1) + ') scale(' + ls.toFixed(2) + ')');
    });
    state.links.forEach(function (l) {
      var ax = t.applyX(l.a.x), ay = t.applyY(l.a.y), bx = t.applyX(l.b.x), by = t.applyY(l.b.y);
      var mx = (ax + bx) / 2, my = (ay + by) / 2;
      var dx = bx - ax, dy = by - ay;
      var bow = 0.16;
      var cx = mx - dy * bow, cy = my + dx * bow;
      l.node.setAttribute('d', 'M' + ax.toFixed(1) + ',' + ay.toFixed(1) + 'Q' + cx.toFixed(1) + ',' + cy.toFixed(1) + ' ' + bx.toFixed(1) + ',' + by.toFixed(1));
    });
  }

  /* ----------------------------------------------------------- camera */

  function go(transform, ms) {
    d3.select(state.svg).interrupt();
    if (reduced || !ms) {
      d3.select(state.svg).call(state.zoom.transform, transform);
      return;
    }
    d3.select(state.svg).transition().duration(ms).ease(d3.easeCubicInOut).call(state.zoom.transform, transform);
  }

  function frame(bounds, inset, maxK) {
    inset = inset || {};
    var left = inset.left || 0, right = inset.right || 0, top = inset.top || 0, bottom = inset.bottom || 0;
    var aw = Math.max(120, state.W - left - right);
    var ah = Math.max(120, state.H - top - bottom);
    var dx = Math.max(1, bounds[1][0] - bounds[0][0]);
    var dy = Math.max(1, bounds[1][1] - bounds[0][1]);
    var k = Math.max(1, Math.min(maxK || 4, 0.72 / Math.max(dx / aw, dy / ah)));
    var cx = (bounds[0][0] + bounds[1][0]) / 2;
    var cy = (bounds[0][1] + bounds[1][1]) / 2;
    return d3.zoomIdentity.translate(left + aw / 2, top + ah / 2).scale(k).translate(-cx, -cy);
  }

  function focusProvince(code, inset) {
    var f = state.provByCode[code];
    if (!f) return;
    var b = state.path.bounds(f);
    if (code === 'NU' || code === 'NT') {
      var c = state.projection(CITIES[code].at);
      var l = state.projection(CITIES[code].label);
      b = [[Math.min(c[0], l[0]) - 60, Math.min(c[1], l[1]) - 60], [Math.max(c[0], l[0]) + 60, Math.max(c[1], l[1]) + 60]];
    }
    go(frame(b, inset, 3.2), 1100);
  }

  function focusPoint(lon, lat, k, inset) {
    var xy = state.projection([lon, lat]);
    var b = [[xy[0] - 1, xy[1] - 1], [xy[0] + 1, xy[1] + 1]];
    var t = frame(b, inset, 1);
    var kk = Math.max(state.t.k, k || 5);
    inset = inset || {};
    var aw = state.W - (inset.left || 0) - (inset.right || 0);
    var ah = state.H - (inset.top || 0) - (inset.bottom || 0);
    t = d3.zoomIdentity.translate((inset.left || 0) + aw / 2, (inset.top || 0) + ah / 2).scale(kk).translate(-xy[0], -xy[1]);
    go(t, 1000);
  }

  function zoomBy(f) {
    d3.select(state.svg).transition().duration(reduced ? 0 : 380).call(state.zoom.scaleBy, f);
  }

  function home(ms) {
    go(d3.zoomIdentity, ms == null ? 900 : ms);
  }

  function intro() {
    var k = 0.8;
    var t = d3.zoomIdentity.translate(state.W / 2, state.H / 2).scale(k).translate(-state.W / 2, -state.H / 2 + state.H * 0.04);
    d3.select(state.svg).call(state.zoom.transform, t);
  }

  function fire(name, arg) {
    if (state.handlers[name]) state.handlers[name](arg);
  }

  LF.i18n.onChange(function () {
    if (!state.svg) return;
    state.svg.setAttribute('aria-label', LF.i18n.t('mapLabel'));
    state.beacons.forEach(labelBeacon);
    state.clusterStep = 0;
    recluster();
  });

  LF.map = {
    init: init,
    setBeacons: setBeacons,
    setNotes: setNotes,
    setEvents: setEvents,
    setLive: setLive,
    setSelected: setSelected,
    setLayerVisible: setLayerVisible,
    screenOf: screenOf,
    focusProvince: focusProvince,
    focusPoint: focusPoint,
    zoomBy: zoomBy,
    home: home,
    intro: intro,
    get svg() { return state.svg; },
    get size() { return { w: state.W, h: state.H }; }
  };
})();
