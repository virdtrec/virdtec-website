/*
 * ViRdtec – Admin › Statistik pengunjung
 * Mengambil ringkasan dari /api/stats (Cloudflare Pages Function + D1) memakai
 * token GitHub yang sama dengan login admin.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var NO_TRACK = 'virdtec_no_track';
  var TRACK_PREF = 'virdtec_track_pref';
  var days = 1; // default: Hari ini
  var loaded = false;
  var nf = new Intl.NumberFormat('id-ID');
  var nfc = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });
  var regionNames = null;
  try { regionNames = new Intl.DisplayNames(['id'], { type: 'region' }); } catch (e) { /* browser lama */ }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function num(v) { return Number(v) || 0; }
  function fmtDay(day, opts) {
    var d = new Date(day + 'T00:00:00+07:00');
    return d.toLocaleDateString('id-ID', Object.assign({ timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }, opts || {}));
  }
  function country(code) {
    if (!code) return '';
    try { return (regionNames && regionNames.of(code)) || code; } catch (e) { return code; }
  }
  function placeName(city, cc) {
    var c = country(cc);
    if (city && c) return city + ', ' + c;
    return city || c || 'Tidak diketahui';
  }

  // ------------------------------------------------------------ tabs
  function showTab(name) {
    document.querySelectorAll('.tab').forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('main[id^="tab-"]').forEach(function (m) { m.hidden = m.id !== 'tab-' + name; });
    // galeri punya bar simpan sendiri; sembunyikan saat tab lain dibuka
    var sb = $('savebar');
    if (sb) sb.style.display = name === 'gallery' ? '' : 'none';
    if (name === 'stats' && !loaded) load();
    document.dispatchEvent(new CustomEvent('admin:tab', { detail: name }));
  }
  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { showTab(t.getAttribute('data-tab')); });
  });

  // ------------------------------------------------------------ own-visit toggle
  function prefs() {
    try {
      // Saat admin pertama kali membuka statistik, kunjungan dari perangkat ini tidak dihitung
      if (localStorage.getItem(TRACK_PREF) === null) {
        localStorage.setItem(TRACK_PREF, 'set');
        localStorage.setItem(NO_TRACK, '1');
      }
      return { ok: true, noTrack: !!localStorage.getItem(NO_TRACK) };
    } catch (e) { return { ok: false }; }
  }
  function renderSelf() {
    var p = prefs();
    // Same choice for the WhatsApp links /wa-yt, /wa-ig, ... (counted on the server)
    try { var on = !!(p.ok && p.noTrack); document.cookie = 'virdtec_no_track=' + (on ? '1' : '') + '; Path=/; Max-Age=' + (on ? 63072000 : 0) + '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch (e) { /* abaikan */ }
    var box = $('st-self');
    box.hidden = !p.ok;
    if (!p.ok) return;
    $('st-self-text').textContent = p.noTrack
      ? 'Kunjungan dari perangkat ini tidak ikut dihitung.'
      : 'Kunjungan dari perangkat ini ikut dihitung.';
    $('st-self-btn').textContent = p.noTrack ? 'Hitung juga' : 'Jangan hitung';
  }
  $('st-self-btn').addEventListener('click', function () {
    try {
      if (localStorage.getItem(NO_TRACK)) localStorage.removeItem(NO_TRACK);
      else localStorage.setItem(NO_TRACK, '1');
    } catch (e) { /* abaikan */ }
    renderSelf();
  });

  // ------------------------------------------------------------ range
  document.querySelectorAll('#st-range .chip').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#st-range .chip').forEach(function (x) {
        x.classList.toggle('is-active', x === b);
        x.setAttribute('aria-pressed', String(x === b));
      });
      var v = b.getAttribute('data-days');
      days = v === 'all' ? 'all' : Number(v);
      load();
    });
  });
  $('st-refresh').addEventListener('click', load);

  // ------------------------------------------------------------ load
  function setState(state, msg) {
    $('st-loading').hidden = state !== 'loading';
    $('st-setup').hidden = state !== 'setup';
    $('st-error').hidden = state !== 'error';
    $('st-body').hidden = state !== 'ok';
    if (state === 'error') $('st-error-text').textContent = msg;
  }

  function load() {
    var token = window.virdtecAdmin && window.virdtecAdmin.token();
    if (!token) return;
    loaded = true;
    renderSelf();
    setState('loading');
    fetch('../api/stats?days=' + days, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' })
      .then(function (res) {
        var type = res.headers.get('content-type') || '';
        if (type.indexOf('application/json') < 0) return { status: 'missing' };
        return res.json().then(function (data) { return { status: res.status, data: data }; });
      })
      .then(function (r) {
        if (r.status === 'missing' || (r.data && r.data.error === 'no_db')) return setState('setup');
        if (r.status === 401) return setState('error', 'Akses ditolak. Statistik hanya bisa dibuka dengan token milik akun GitHub admin.');
        if (r.status !== 200) return setState('error', 'Gagal memuat statistik (' + r.status + '). Coba lagi beberapa saat lagi.');
        return loadGalleryNames().then(function () {
          render(r.data);
          setState('ok');
        });
      })
      .catch(function () { setState('error', 'Koneksi gagal. Periksa internet Anda lalu coba lagi.'); });
  }

  // ------------------------------------------------------------ render
  function fillDays(data) {
    var map = {};
    (data.daily || []).forEach(function (d) { map[d.day] = d; });
    var out = [];
    var t = new Date(data.start + 'T12:00:00Z').getTime();
    for (var i = 0; i < data.days; i++) {
      var day = new Date(t + i * 86400e3).toISOString().slice(0, 10);
      var d = map[day] || {};
      out.push({ day: day, visitors: num(d.visitors), views: num(d.views), wa: num(d.wa) });
    }
    return out;
  }

  function fillDaysLabeled(data) {
    return fillDays(data).map(function (d) {
      d.label = fmtDay(d.day); d.tip = fmtDay(d.day, { weekday: 'long', year: 'numeric' }); d.row = fmtDay(d.day, { weekday: 'short' });
      return d;
    });
  }
  function fillHours(data) {
    var map = {};
    (data.hourly || []).forEach(function (h) { map[num(h.hour)] = h; });
    var nowHour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false })) % 24;
    var out = [];
    for (var h = 0; h < 24; h++) {
      var d = map[h] || {};
      var hh = (h < 10 ? '0' : '') + h + '.00';
      out.push({ label: hh, tip: 'Hari ini, ' + hh + '–' + (h < 9 ? '0' : '') + (h + 1) + '.00 WIB', row: hh,
                 future: h > nowHour, visitors: num(d.visitors), views: num(d.views), wa: num(d.wa) });
    }
    return out;
  }

  function dayDiff(a, b) {
    return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400e3);
  }
  function fillMonths(data) {
    var map = {};
    (data.monthly || []).forEach(function (m) { map[m.month] = m; });
    var out = [], y = Number(data.start.slice(0, 4)), mo = Number(data.start.slice(5, 7));
    var endKey = data.today.slice(0, 7);
    for (var guard = 0; guard < 24; guard++) {
      var key = y + '-' + (mo < 10 ? '0' : '') + mo;
      var d = map[key] || {};
      var date = key + '-15';
      out.push({ label: fmtDay(date, { day: undefined, month: 'short', year: '2-digit' }),
                 tip: fmtDay(date, { day: undefined, month: 'long', year: 'numeric' }),
                 row: fmtDay(date, { day: undefined, month: 'long', year: 'numeric' }),
                 visitors: num(d.visitors), views: num(d.views), wa: num(d.wa) });
      if (key >= endKey) break;
      mo++; if (mo > 12) { mo = 1; y++; }
    }
    return out;
  }

  // Several hours can share the top count: show them all instead of silently picking the first
  function busiest(series) {
    var top = Math.max.apply(null, series.map(function (d) { return d.visitors; }));
    if (!top) return ['Jam tersibuk', '–', 'belum ada pengunjung'];
    var hours = series.filter(function (d) { return d.visitors === top; }).map(function (d) { return d.label; });
    var unit = nf.format(top) + ' pengunjung';
    if (hours.length === 1) return ['Jam tersibuk', hours[0], unit];
    if (hours.length <= 3) return ['Jam tersibuk', hours.join(' · '), 'sama ramai, masing-masing ' + unit, 'is-small'];
    return ['Jam tersibuk', hours.length + ' jam', 'sama ramai (' + hours.join(', ') + '), masing-masing ' + unit, 'is-small'];
  }

  function render(data) {
    var hourly = data.days === 1 && !data.all;
    var monthly = !!data.all;
    var series = hourly ? fillHours(data) : monthly ? fillMonths(data) : fillDaysLabeled(data);
    $('st-chart-title').textContent = hourly ? 'Pengunjung per jam (hari ini)' : monthly ? 'Pengunjung per bulan' : 'Pengunjung per hari';
    $('st-table-first').textContent = hourly ? 'Jam' : monthly ? 'Bulan' : 'Tanggal';
    $('st-recent-title').textContent = hourly ? 'Semua kunjungan hari ini' : 'Kunjungan terbaru';
    var t = data.totals || {};
    var visitors = num(t.visitors), views = num(t.views), wa = num(t.wa);
    var todayRow = (data.daily || []).filter(function (d) { return d.day === data.today; })[0] || {};
    var today = hourly ? { visitors: visitors, views: views } : { visitors: num(todayRow.visitors), views: num(todayRow.views) };

    // Rata-rata dihitung sejak statistik mulai mencatat, bukan dari awal rentang yang masih kosong
    var firstDay = data.first_day && data.first_day > data.start ? data.first_day : data.start;
    var activeDays = Math.max(1, dayDiff(firstDay, data.today) + 1);
    var avgText = 'rata-rata ' + nf.format(Math.round(visitors / activeDays * 10) / 10) + ' per hari' +
      (firstDay > data.start ? ' (sejak ' + fmtDay(firstDay) + ')' : '');

    $('st-range-text').textContent = hourly ? fmtDay(data.today, { weekday: 'long', year: 'numeric', month: 'long' })
      : monthly ? 'Sejak awal statistik: ' + fmtDay(data.start, { year: 'numeric' }) + ' – ' + fmtDay(data.today, { year: 'numeric' })
      : fmtDay(data.start, { year: 'numeric' }) + ' – ' + fmtDay(data.today, { year: 'numeric' });

    var kpis = $('st-kpis');
    kpis.textContent = '';
    [
      ['Pengunjung', visitors, hourly ? 'orang berbeda hari ini' : avgText],
      ['Halaman dilihat', views, visitors ? nf.format(Math.round(views / visitors * 10) / 10) + ' halaman per pengunjung' : '–'],
      ['Klik WhatsApp', wa, visitors ? nf.format(Math.round(wa / visitors * 1000) / 10) + '% dari pengunjung' : '–'],
      hourly ? busiest(series) : ['Hari ini', today.visitors, nf.format(today.views) + ' halaman dilihat']
    ].forEach(function (k) {
      var tile = el('div', 'kpi');
      tile.appendChild(el('span', 'kpi-label', k[0]));
      tile.appendChild(el('strong', 'kpi-value' + (k[3] ? ' ' + k[3] : ''), typeof k[1] === 'string' ? k[1] : k[1] >= 10000 ? nfc.format(k[1]) : nf.format(k[1])));
      tile.appendChild(el('span', 'kpi-sub', k[2]));
      kpis.appendChild(tile);
    });

    renderChart(series);
    renderTable(hourly ? series.filter(function (d) { return !d.future; }) : series);

    var top = data.top || {};
    renderList('st-sources', top.sources, 'pengunjung');
    renderList('st-locations', (top.locations || []).map(function (r) {
      var parts = String(r.k || '').split('|');
      return { k: placeName(parts[0], parts[1]), n: r.n };
    }), 'pengunjung');
    renderList('st-devices', top.devices, 'pengunjung');
    renderList('st-browsers', top.browsers, 'pengunjung');
    renderList('st-os', top.os, 'pengunjung');
    renderList('st-pages', (top.pages || []).map(function (r) {
      return { k: r.k === '/' || r.k === '/index.html' ? 'Beranda (/)' : r.k, n: r.n };
    }), 'kali');
    renderList('st-wa', top.waSources, 'klik');
    renderList('st-gallery', mergeRows((top.galleryViews || []).map(function (r) {
      return { k: galleryLabel(String(r.k || '').replace(/^\/galeri → /, '')), n: r.n };
    })), 'kali dibuka');
    renderList('st-links', (top.linkClicks || []).map(function (r) {
      return { k: String(r.k || '').replace(/^\/link → /, ''), n: r.n };
    }), 'klik');
    renderRecent(data.recent || [], hourly);
  }

  // ---------------------------------------------------------------- gallery names
  // Hits carry "Judul · Video #<id>". Show the item's current title, numbered (#2) when several
  // gallery items share it — the same numbers as the badges in the Galeri tab.
  var GAL = {};
  function loadGalleryNames() {
    return fetch('../data/gallery.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var items = (d && d.items) || [], total = {}, seen = {};
        items.forEach(function (it) { var t = (it.title || '').trim().toLowerCase(); if (t) total[t] = (total[t] || 0) + 1; });
        items.forEach(function (it) {
          var t = (it.title || '').trim().toLowerCase();
          var no = t && total[t] > 1 ? ' #' + (seen[t] = (seen[t] || 0) + 1) : '';
          var video = it.type === 'video' || it.type === 'youtube';
          GAL[it.id] = (it.title || 'Tanpa judul') + no + (video ? ' · Video' : '');
        });
      })
      .catch(function () { /* tanpa nama: tampilkan judul yang tercatat */ });
  }
  function galleryLabel(label) {
    var m = String(label || '').match(/^(.*) #([\w-]+)$/);
    if (!m) return String(label || '');
    return GAL[m[2]] || m[1];
  }
  function mergeRows(rows) {
    var map = {}, out = [];
    rows.forEach(function (r) {
      if (map[r.k]) map[r.k].n = num(map[r.k].n) + num(r.n);
      else { map[r.k] = { k: r.k, n: num(r.n) }; out.push(map[r.k]); }
    });
    return out.sort(function (a, b) { return b.n - a.n; });
  }

  function niceMax(v) {
    if (v <= 2) return 2;
    if (v <= 10) return Math.ceil(v / 2) * 2;   // even, so the middle line is a whole number
    var p = Math.pow(10, Math.floor(Math.log10(v)));
    var steps = [1, 2, 4, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * p >= v) return steps[i] * p;
    return 10 * p;
  }

  function renderChart(series) {
    var box = $('st-chart');
    box.textContent = '';
    var max = niceMax(Math.max.apply(null, series.map(function (d) { return d.visitors; })));

    var grid = el('div', 'cc-grid');
    [1, 0.5, 0].forEach(function (f) {
      var line = el('div', 'cc-line');
      line.style.bottom = (f * 100) + '%';
      line.appendChild(el('span', 'cc-tick', nf.format(Math.round(max * f))));
      grid.appendChild(line);
    });
    box.appendChild(grid);

    var cols = el('div', 'cc-cols');
    series.forEach(function (d) {
      var col = el('div', 'cc-col' + (d.future ? ' is-future' : ''));
      var bar = el('div', 'cc-bar');
      bar.style.height = (d.visitors / max * 100) + '%';
      col.appendChild(bar);
      cols.appendChild(col);
    });
    box.appendChild(cols);

    var xl = el('div', 'cc-x');
    var idx = series.length === 24 ? [0, 6, 12, 18, 23]
      : series.length > 2 ? [0, Math.floor((series.length - 1) / 2), series.length - 1] : series.map(function (_, i) { return i; });
    idx.forEach(function (i) {
      var s = el('span', null, series[i].label);
      s.style.left = ((i + 0.5) / series.length * 100) + '%';
      xl.appendChild(s);
    });
    box.appendChild(xl);

    var tip = el('div', 'cc-tip');
    tip.hidden = true;
    box.appendChild(tip);

    var active = -1;
    function highlight(i) {
      if (i === active) return;
      if (active >= 0 && cols.children[active]) cols.children[active].classList.remove('is-hover');
      active = i;
      if (i < 0) { tip.hidden = true; return; }
      cols.children[i].classList.add('is-hover');
      var d = series[i];
      tip.textContent = '';
      tip.appendChild(el('div', 'cc-tip-day', d.tip));
      [[d.visitors, 'pengunjung'], [d.views, 'halaman dilihat'], [d.wa, 'klik WhatsApp']].forEach(function (r) {
        var row = el('div', 'cc-tip-row');
        row.appendChild(el('strong', null, nf.format(r[0])));
        row.appendChild(document.createTextNode(' ' + r[1]));
        tip.appendChild(row);
      });
      tip.hidden = false;
      var colRect = cols.children[i].getBoundingClientRect();
      var boxRect = box.getBoundingClientRect();
      var x = colRect.left - boxRect.left + colRect.width / 2;
      var w = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(boxRect.width - w, x - w / 2)) + 'px';
    }
    function indexAt(clientX) {
      var r = cols.getBoundingClientRect();
      var i = Math.floor((clientX - r.left) / r.width * series.length);
      return Math.max(0, Math.min(series.length - 1, i));
    }
    cols.addEventListener('pointermove', function (e) { highlight(indexAt(e.clientX)); });
    cols.addEventListener('pointerdown', function (e) { highlight(indexAt(e.clientX)); });
    box.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') highlight(-1); });
    box.onkeydown = function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var start = active < 0 ? series.length - 1 : active + (e.key === 'ArrowRight' ? 1 : -1);
        highlight(Math.max(0, Math.min(series.length - 1, start)));
      } else if (e.key === 'Escape') highlight(-1);
    };
    box.onblur = function () { highlight(-1); };
  }

  function renderTable(series) {
    var tb = $('st-table-body');
    tb.textContent = '';
    series.slice().reverse().forEach(function (d) {
      var tr = el('tr');
      tr.appendChild(el('td', null, d.row));
      [d.visitors, d.views, d.wa].forEach(function (v) { tr.appendChild(el('td', 'n', nf.format(v))); });
      tb.appendChild(tr);
    });
  }

  function renderList(id, rows, unit) {
    var box = $(id);
    box.textContent = '';
    rows = (rows || []).filter(function (r) { return num(r.n) > 0; });
    if (!rows.length) { box.appendChild(el('p', 'muted small', 'Belum ada data.')); return; }
    var max = Math.max.apply(null, rows.map(function (r) { return num(r.n); }));
    rows.forEach(function (r) {
      var row = el('div', 'hb-row');
      row.title = (r.k || 'Tidak diketahui') + ': ' + nf.format(num(r.n)) + ' ' + unit;
      var head = el('div', 'hb-head');
      head.appendChild(el('span', 'hb-label', r.k || 'Tidak diketahui'));
      head.appendChild(el('span', 'hb-value', nf.format(num(r.n))));
      row.appendChild(head);
      var bar = el('div', 'hb-bar');
      bar.style.width = Math.max(2, num(r.n) / max * 100) + '%';
      row.appendChild(bar);
      box.appendChild(row);
    });
  }

  // Several events from one person (same daily visitor id, close together) form one visit
  var VISIT_GAP = 30 * 60e3, MAX_VISITS = 25;
  function groupVisits(rows, all) {
    var visits = [], open = {};
    rows.forEach(function (r) { // rows arrive newest first
      var key = (r.visitor || '') + '|' + [r.device, r.os, r.browser, r.city].join('|');
      var v = r.visitor && open[key];
      if (v && v.first - r.ts <= VISIT_GAP) { v.events.push(r); v.first = r.ts; return; }
      v = { last: r.ts, first: r.ts, events: [r], head: r };
      visits.push(v);
      if (r.visitor) open[key] = v;
    });
    visits.forEach(function (v) { v.events.reverse(); }); // oldest first inside a visit
    return all ? visits : visits.slice(0, MAX_VISITS);
  }
  function afterArrow(path) {
    var i = String(path || '').indexOf('→');
    return i >= 0 ? String(path).slice(i + 1).trim() : '';
  }
  function pageName(path) {
    var p = String(path || '/');
    if (p === '/' || p === '/index.html') return 'Beranda';
    if (/^\/link/.test(p)) return 'Halaman Link Bio';
    if (/^\/privasi/.test(p)) return 'Kebijakan privasi';
    return p;
  }
  function eventLabel(r) {
    if (r.type === 'wa') return /^\/wa-/.test(String(r.path || '')) ? 'Klik WhatsApp (link di profil ' + (r.source || '') + ')' : 'Klik WhatsApp';
    if (r.type === 'link') return 'Klik link bio: ' + (afterArrow(r.path) || '-');
    if (r.type === 'gallery') return 'Buka galeri: ' + (galleryLabel(afterArrow(r.path)) || '-');
    return 'Melihat ' + pageName(r.path);
  }
  function fmtTime(ts, withDay) {
    return new Date(ts).toLocaleString('id-ID', withDay
      ? { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
      : { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' });
  }

  function renderRecent(rows, all) {
    var ul = $('st-recent');
    ul.textContent = '';
    if (!rows.length) { ul.appendChild(el('li', 'muted small', all ? 'Belum ada kunjungan hari ini.' : 'Belum ada kunjungan tercatat.')); return; }
    var visits = groupVisits(rows, all);
    if (all) $('st-recent-title').textContent = 'Semua kunjungan hari ini (' + nf.format(visits.length) + ')';
    visits.forEach(function (v) {
      var li = el('li', 'rc');
      var hasWa = v.events.some(function (e) { return e.type === 'wa'; });
      var when = fmtTime(v.first, true) + (v.last - v.first >= 60e3 ? '–' + fmtTime(v.last, false) : '') + ' WIB';
      var top = el('div', 'rc-top');
      top.appendChild(el('span', 'rc-time', when));
      top.appendChild(el('span', 'rc-badge' + (hasWa ? ' is-wa' : ''),
        hasWa ? 'Klik WhatsApp' : v.events.length > 1 ? v.events.length + ' aktivitas' : eventLabel(v.head).split(':')[0]));
      li.appendChild(top);
      var h = v.head;
      li.appendChild(el('div', 'rc-main', placeName(h.city, h.country)));
      li.appendChild(el('div', 'rc-sub', [h.device, h.os, h.browser].filter(Boolean).join(' · ') + ' · dari ' + (v.events[0].source || 'Langsung')));
      if (v.events.length > 1) {
        var ol = el('ol', 'rc-steps');
        v.events.forEach(function (e, i) {
          // A WhatsApp button on the link page records "link bio" and "WhatsApp" for one tap: show it once
          var prev = v.events[i - 1];
          if (e.type === 'wa' && prev && prev.type === 'link' && e.ts - prev.ts < 5e3) return;
          var item = el('li', e.type === 'wa' || (e.type === 'link' && /whatsapp/i.test(e.path)) ? 'is-wa' : '', eventLabel(e));
          ol.appendChild(item);
        });
        li.appendChild(ol);
      }
      ul.appendChild(li);
    });
  }

  window.virdtecStats = { show: showTab };
})();
