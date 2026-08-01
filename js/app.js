/* ==========================================================================
   app.js — عرضُ المحتوى وتفاعلاتُه (جافاسكربت خالص، بلا مكتبات)
   يقرأ window.ANDALUS (من js/data.js) و window.MAPDATA (من js/map-data.js)
   ========================================================================== */
(function () {
  'use strict';

  var D = window.ANDALUS || {};
  var M = window.MAPDATA || {};
  var BOOK_URL = 'https://shamela.ws/book/1009';
  var BOOK_TITLE = 'دولة الإسلام في الأندلس';

  /* ================= أدوات عامّة ========================================= */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  /* تحويل الأرقام إلى أرقام عربيّة-هنديّة (كلّ ما يظهر للقارئ) */
  function ar(v) {
    return String(v == null ? '' : v).replace(/[0-9]/g, function (d) { return AR_DIGITS[+d]; });
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  /* نصّ للقارئ: مهرَّب + بأرقام عربيّة */
  function t(s) { return esc(ar(s)); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  /* تقدير عرض نصٍّ عربيّ داخل SVG (لتوسيط الملصقات بلا قياس فعليّ) */
  function textW(s, size) { return String(s || '').length * size * 0.47 + size * 0.4; }

  var reduceMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- الاستشهاد ---------------------------------------------------
     الشكل المعتمد: «المصدر: دولة الإسلام في الأندلس، {label} — {ch}»
     مع رابطٍ إلى صفحة الكتاب على المكتبة الشاملة (نافذة جديدة). */
  function citeParts(cite) {
    if (cite == null) return null;
    var p, ch = '', label = '';
    if (typeof cite === 'number' || typeof cite === 'string') { p = parseInt(cite, 10); }
    else { p = parseInt(cite.p, 10); ch = cite.ch || ''; label = cite.label || ''; }
    if (!isFinite(p)) return null;
    if (!label) label = 'الصفحة الإلكترونية ' + ar(p);
    return { p: p, ch: ch, label: label, url: BOOK_URL + '/' + p };
  }
  function citeText(cite) {
    var c = citeParts(cite);
    if (!c) return '';
    return 'المصدر: ' + BOOK_TITLE + '، ' + c.label + (c.ch ? ' — ' + c.ch : '');
  }
  function citeChip(cite, extraCls) {
    var c = citeParts(cite);
    if (!c) return '';
    var txt = citeText(cite);
    return '<a class="cite-chip' + (extraCls ? ' ' + extraCls : '') + '" href="' + esc(c.url) +
      '" target="_blank" rel="noopener noreferrer" title="' + t(txt) + '">' + t(txt) + '</a>';
  }

  /* ---------- العصور ------------------------------------------------------ */
  var ERAS = Array.isArray(D.eras) ? D.eras : [];
  var ERA_BY_ID = {};
  ERAS.forEach(function (e) { if (e && e.id) ERA_BY_ID[e.id] = e; });

  var FALLBACK_ERA_COLOR = {
    conquest: '#b0532e', emirate: '#0f766e', caliphate: '#c8a24b', fitna: '#8a4f7d',
    taifas: '#4f7db0', almoravids: '#2d6a4f', almohads: '#7f5539', granada: '#a4243b',
    moriscos: '#5c677d'
  };
  function eraColor(id) {
    var e = ERA_BY_ID[id];
    return (e && e.color) || FALLBACK_ERA_COLOR[id] || '#c8a24b';
  }
  function eraName(id) {
    var e = ERA_BY_ID[id];
    return (e && e.name) || id || '';
  }
  /* ربط العصر بأقرب حالة خريطة — جدولٌ صريحٌ أبسطُ وأمتنُ من الحساب */
  var ERA_TO_MAP = {
    conquest: '711', emirate: '732', caliphate: '1000', fitna: '1000',
    taifas: '1080', almoravids: '1150', almohads: '1212', granada: '1300',
    moriscos: '1492'
  };

  var ICONS = { battle: 'i-battle', political: 'i-political', founding: 'i-founding',
                fall: 'i-fall', culture: 'i-culture' };
  var TYPE_NAME = { battle: 'موقعة', political: 'حدثٌ سياسيّ', founding: 'تأسيس',
                    fall: 'سقوط', culture: 'حضارة وعمران' };
  function icon(type) { return ICONS[type] || 'i-star8'; }
  function iconSvg(type, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#' +
      icon(type) + '"/></svg>';
  }

  /* ================= الحالة المشتركة ===================================== */
  var state = { era: null, mapEra: null, openEvent: null, relNode: null };

  /* ================= ١) شارات العصور في الواجهة ========================== */
  function renderPills() {
    var host = $('#eraPills');
    if (!host) return;
    host.innerHTML = ERAS.map(function (e) {
      return '<button type="button" class="era-pill" data-era="' + esc(e.id) +
        '" style="--c:' + esc(e.color || eraColor(e.id)) + '" aria-pressed="false">' +
        '<span class="ep-name">' + t(e.name) + '</span>' +
        '<span class="ep-years">' + t(e.start) + '–' + t(e.end) + 'م</span></button>';
    }).join('');
    host.addEventListener('click', function (ev) {
      var b = ev.target.closest('.era-pill');
      if (!b) return;
      var id = b.getAttribute('data-era');
      selectEra(state.era === id ? null : id, { scrollToTimeline: true });
    });
  }

  /* ================= ٢) الخطّ الزمنيّ ==================================== */
  var TL_MIN = 700, TL_MAX = 1620, TL_PPY = 3.4;
  var TL_W = (TL_MAX - TL_MIN) * TL_PPY;
  var TL_LANES = 6, TL_LANE_TOP = 84, TL_LANE_H = 47, TL_AXIS_TOP = 372;
  function tlLeft(year) { return (TL_MAX - clamp(year, TL_MIN, TL_MAX)) * TL_PPY; }

  var EVENTS = (Array.isArray(D.events) ? D.events.slice() : [])
    .filter(function (e) { return e && isFinite(e.year); })
    .sort(function (a, b) { return a.year - b.year; });

  function renderTimeline() {
    var canvas = $('#tlCanvas');
    if (!canvas) return;
    canvas.style.width = TL_W + 'px';

    var html = [];

    /* أشرطة العصور */
    ERAS.forEach(function (e) {
      var s = clamp(e.start, TL_MIN, TL_MAX), en = clamp(e.end, TL_MIN, TL_MAX);
      var w = Math.max(30, (en - s) * TL_PPY);
      html.push('<button type="button" class="tl-era" data-era="' + esc(e.id) +
        '" style="--c:' + esc(e.color || eraColor(e.id)) + ';left:' + tlLeft(en).toFixed(1) +
        'px;width:' + w.toFixed(1) + 'px" aria-pressed="false" title="' + t(e.summary || e.name) + '">' +
        '<span class="te-name">' + t(e.name) + '</span>' +
        '<span class="te-years">' + t(e.start) + '–' + t(e.end) + 'م' +
        (e.range_h ? ' · ' + t(e.range_h) : '') + '</span></button>');
    });

    /* العلامات — توزيعٌ على مسارات لتفادي التراكب */
    var laneEnd = [];
    for (var i = 0; i < TL_LANES; i++) laneEnd.push(-1e9);
    EVENTS.forEach(function (ev, k) {
      var u = (ev.year - TL_MIN) * TL_PPY;      /* محورٌ تصاعديّ للمقارنة */
      var lane = 0;
      for (var j = 0; j < TL_LANES; j++) { if (u - laneEnd[j] >= 42) { lane = j; break; } lane = j; }
      laneEnd[lane] = u;
      var top = TL_LANE_TOP + lane * TL_LANE_H;
      var left = tlLeft(ev.year);
      var c = eraColor(ev.era);
      html.push('<span class="tl-stem" style="left:' + left.toFixed(1) + 'px;top:' + (top + 34) +
        'px;height:' + Math.max(0, TL_AXIS_TOP - top - 34) + 'px;color:' + esc(c) +
        '" data-era="' + esc(ev.era) + '" data-k="' + k + '"></span>');
      html.push('<button type="button" class="tl-event" data-k="' + k + '" data-era="' + esc(ev.era) +
        '" data-year="' + t(ev.year) + 'م" style="--c:' + esc(c) + ';left:' + (left - 17).toFixed(1) +
        'px;top:' + top + 'px" aria-label="' + t((ev.label ? ev.label + ' — ' : '') + (ev.title || '')) +
        '">' + iconSvg(ev.type) + '</button>');
    });

    /* المحور */
    var axis = ['<div class="tl-axis"><div class="tl-axis-line"></div>'];
    for (var y = TL_MIN; y <= TL_MAX; y += 20) {
      var major = (y % 100 === 0);
      axis.push('<div class="tl-tick' + (major ? ' major' : '') + '" style="left:' +
        tlLeft(y).toFixed(1) + 'px;height:' + (major ? 12 : 6) + 'px"></div>');
      if (major) {
        axis.push('<div class="tl-tick-label" style="left:' + tlLeft(y).toFixed(1) + 'px">' +
          t(y) + 'م</div>');
      }
    }
    axis.push('</div>');
    html.push(axis.join(''));

    canvas.innerHTML = html.join('');

    /* المفتاح */
    var lg = $('#tlLegend');
    if (lg) {
      lg.innerHTML = ERAS.map(function (e) {
        return '<span class="lg-item"><span class="lg-swatch" style="background:' +
          esc(e.color || eraColor(e.id)) + '"></span>' + t(e.name) + '</span>';
      }).join('');
    }

    /* التفاعل */
    canvas.addEventListener('click', function (ev) {
      var band = ev.target.closest('.tl-era');
      if (band) {
        var id = band.getAttribute('data-era');
        selectEra(state.era === id ? null : id, {});
        return;
      }
      var mk = ev.target.closest('.tl-event');
      if (mk) openEvent(parseInt(mk.getAttribute('data-k'), 10));
    });

    setupTimelineScroll();
    /* ابدأ من أقصى اليمين: سنة ٧٠٠م */
    var vp = $('#tlViewport');
    if (vp) vp.scrollLeft = vp.scrollWidth;
  }

  function setupTimelineScroll() {
    var vp = $('#tlViewport');
    if (!vp) return;
    var down = false, startX = 0, startScroll = 0, moved = 0;

    vp.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.tl-event') || e.target.closest('.tl-era')) return;
      down = true; moved = 0; startX = e.clientX; startScroll = vp.scrollLeft;
      vp.classList.add('is-dragging');
      if (vp.setPointerCapture) { try { vp.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    vp.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      vp.scrollLeft = startScroll - dx;
    });
    function up() { down = false; vp.classList.remove('is-dragging'); }
    vp.addEventListener('pointerup', up);
    vp.addEventListener('pointercancel', up);
    vp.addEventListener('pointerleave', up);

    /* عجلة الفأرة: تمرير أفقيّ ما دام في الشريط متّسع، وإلا نترك الصفحة تمرّر */
    vp.addEventListener('wheel', function (e) {
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!d) return;
      var max = vp.scrollWidth - vp.clientWidth;
      var next = clamp(vp.scrollLeft + d, 0, max);
      if (next !== vp.scrollLeft) { vp.scrollLeft = next; e.preventDefault(); }
    }, { passive: false });

    vp.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 600 : 180;
      if (e.key === 'ArrowRight') { vp.scrollLeft += step; e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { vp.scrollLeft -= step; e.preventDefault(); }
      else if (e.key === 'Home') { vp.scrollLeft = vp.scrollWidth; e.preventDefault(); }
      else if (e.key === 'End') { vp.scrollLeft = 0; e.preventDefault(); }
    });
  }

  /* ---------- القائمة العموديّة (الشاشات الضيّقة) ------------------------ */
  function renderTimelineList() {
    var host = $('#tlList');
    if (!host) return;
    var byEra = {};
    EVENTS.forEach(function (ev, k) { (byEra[ev.era] = byEra[ev.era] || []).push(k); });
    var order = ERAS.map(function (e) { return e.id; });
    Object.keys(byEra).forEach(function (id) { if (order.indexOf(id) < 0) order.push(id); });

    host.innerHTML = order.filter(function (id) { return byEra[id] && byEra[id].length; })
      .map(function (id) {
        var e = ERA_BY_ID[id] || { id: id, name: id };
        return '<section class="tl-list-era" data-era="' + esc(id) + '" style="--c:' + esc(eraColor(id)) + '">' +
          '<h3 class="tl-list-head">' + t(e.name) +
          '<span class="lh-years">' + t(e.start || '') + '–' + t(e.end || '') + 'م</span></h3>' +
          '<div class="tl-list-items">' + byEra[id].map(function (k) {
            var ev = EVENTS[k];
            return '<button type="button" class="tl-li" data-k="' + k + '">' +
              '<span class="tl-li-ic">' + iconSvg(ev.type) + '</span><span class="tl-li-txt">' +
              '<span class="tl-li-title">' + t(ev.title) + '</span>' +
              '<span class="tl-li-date">' + t(ev.label || (ev.year + 'م')) + '</span></span></button>';
          }).join('') + '</div></section>';
      }).join('');

    host.addEventListener('click', function (ev) {
      var b = ev.target.closest('.tl-li');
      if (b) openEvent(parseInt(b.getAttribute('data-k'), 10));
    });
  }

  /* ---------- بطاقة الحدث ------------------------------------------------- */
  function openEvent(k) {
    var ev = EVENTS[k];
    var host = $('#eventCardHost');
    if (!ev || !host) return;
    if (state.openEvent === k) { closeEvent(); return; }
    state.openEvent = k;
    var c = eraColor(ev.era);
    host.innerHTML =
      '<article class="event-card" role="region" aria-label="تفصيل الحدث" style="--c:' + esc(c) + '">' +
        '<div class="ec-top">' +
          '<span class="ec-ic">' + iconSvg(ev.type) + '</span>' +
          '<div class="ec-head">' +
            '<h3 class="ec-title">' + t(ev.title) + '</h3>' +
            '<div class="ec-meta">' +
              '<span class="ec-date">' + t(ev.label || (ev.year + 'م')) + '</span>' +
              '<span class="ec-era">' + t(eraName(ev.era)) + '</span>' +
              '<span>' + t(TYPE_NAME[ev.type] || '') + '</span>' +
              (ev.place && ev.place.name ? '<span>الموضع: ' + t(ev.place.name) + '</span>' : '') +
            '</div>' +
          '</div>' +
          '<button type="button" class="ec-close" aria-label="إغلاق البطاقة">✕</button>' +
        '</div>' +
        '<div class="ec-body">' + t(ev.desc || '') + '</div>' +
        '<div class="ec-foot">' + citeChip(ev.cite) +
          '<span class="ec-hint">اضغط Esc للإغلاق</span></div>' +
      '</article>';

    $$('.tl-event', document).forEach(function (b) {
      b.classList.toggle('is-open', b.getAttribute('data-k') === String(k));
    });
    $$('.tl-li', document).forEach(function (b) {
      b.classList.toggle('is-open', b.getAttribute('data-k') === String(k));
    });
    var btn = $('.ec-close', host);
    if (btn) btn.addEventListener('click', closeEvent);
    var card = $('.event-card', host);
    if (card && card.scrollIntoView) {
      card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  }
  function closeEvent() {
    var host = $('#eventCardHost');
    if (host) host.innerHTML = '';
    state.openEvent = null;
    $$('.tl-event.is-open, .tl-li.is-open').forEach(function (b) { b.classList.remove('is-open'); });
  }

  /* ================= ٣) الحكّام (مخطّط جانت) ============================= */
  var RL_MIN = 700, RL_MAX = 1500, RL_PPY = 1.45, RL_LABEL = 172;

  function renderRulers() {
    var host = $('#rlScroll');
    if (!host) return;
    var groups = Array.isArray(D.rulers) ? D.rulers : [];
    if (!groups.length) { host.innerHTML = ''; return; }

    /* المدى الزمنيّ من البيانات نفسها */
    var lo = Infinity, hi = -Infinity;
    groups.forEach(function (g) {
      (g.rows || []).forEach(function (r) {
        if (isFinite(r.start)) lo = Math.min(lo, r.start);
        if (isFinite(r.end)) hi = Math.max(hi, r.end);
      });
    });
    if (isFinite(lo)) RL_MIN = clamp(Math.floor(lo / 50) * 50, 600, 1400);
    if (isFinite(hi)) RL_MAX = clamp(Math.ceil(hi / 50) * 50, RL_MIN + 200, 1700);

    var span = RL_MAX - RL_MIN;
    var plotW = span * RL_PPY;
    function left(year) { return (RL_MAX - clamp(year, RL_MIN, RL_MAX)) * RL_PPY; }

    var out = ['<div class="rl-canvas" style="width:' + (plotW + RL_LABEL) +
      'px;--label-w:' + RL_LABEL + 'px;--grid-step:' + (100 * RL_PPY) + 'px">'];

    /* المحور */
    out.push('<div class="rl-axis-row"><div class="rl-axis-spacer"></div><div class="rl-axis">');
    for (var y = Math.ceil(RL_MIN / 50) * 50; y <= RL_MAX; y += 50) {
      var major = (y % 100 === 0);
      out.push('<div class="rl-tick" style="left:' + left(y).toFixed(1) + 'px;opacity:' +
        (major ? .35 : .15) + '"></div>');
      if (major) out.push('<div class="rl-tick-label" style="left:' + left(y).toFixed(1) + 'px">' +
        t(y) + 'م</div>');
    }
    out.push('</div></div>');

    /* المجموعات */
    groups.forEach(function (g, gi) {
      var c = g.color || eraColor(g.id) || '#c8a24b';
      out.push('<div class="rl-group" data-g="' + gi + '" style="--c:' + esc(c) + '">');
      out.push('<div class="rl-group-head"><span class="rl-dot"></span>' +
        '<span class="rl-group-name">' + t(g.dynasty || g.id || '') + '</span>' +
        (g.note ? '<span class="rl-group-note">' + t(g.note) + '</span>' : '') + '</div>');
      (g.rows || []).forEach(function (r, ri) {
        var s = clamp(isFinite(r.start) ? r.start : RL_MIN, RL_MIN, RL_MAX);
        var e = clamp(isFinite(r.end) ? r.end : s + 1, RL_MIN, RL_MAX);
        if (e < s) { var tmp = s; s = e; e = tmp; }
        var w = Math.max(7, (e - s) * RL_PPY);
        out.push('<div class="rl-row"><div class="rl-row-label" title="' + t(r.name) + '">' +
          t(r.name) + '</div><div class="rl-track">' +
          '<button type="button" class="rl-bar" data-g="' + gi + '" data-r="' + ri +
          '" data-start="' + s + '" data-end="' + e + '" style="left:' + left(e).toFixed(1) +
          'px;width:' + w.toFixed(1) + 'px" aria-label="' + t(r.name + (r.title ? '، ' + r.title : '') +
          '، ' + r.start + '–' + r.end + 'م') + '">' +
          (w > 62 ? '<span class="rb-name">' + t(r.name) + '</span>' : '') +
          '</button></div></div>');
      });
      out.push('</div>');
    });
    out.push('</div>');
    host.innerHTML = out.join('');

    /* التلميح */
    var tip = $('#rlTip');
    function show(bar) {
      if (!tip) return;
      var g = groups[+bar.getAttribute('data-g')];
      var r = g && (g.rows || [])[+bar.getAttribute('data-r')];
      if (!r) return;
      tip.innerHTML = '<strong>' + t(r.name) + '</strong>' +
        (r.title ? '<span class="rt-title">' + t(r.title) + '</span>' : '') +
        '<span class="rt-years">' + t(r.start) + ' – ' + t(r.end) + 'م · ' + t(g.dynasty || '') + '</span>' +
        (r.note ? '<span class="rt-note">' + t(r.note) + '</span>' : '') +
        (r.cite ? '<span class="rt-note">' + t(citeText(r.cite)) + '</span>' : '');
      tip.hidden = false;
      var b = bar.getBoundingClientRect();
      var w = tip.offsetWidth || 260, h = tip.offsetHeight || 70;
      tip.style.left = clamp(b.left + b.width / 2 - w / 2, 8, window.innerWidth - w - 8) + 'px';
      var top = b.top - h - 12;
      tip.style.top = (top < 8 ? b.bottom + 12 : top) + 'px';
    }
    function hide() { if (tip) tip.hidden = true; }
    host.addEventListener('mouseover', function (e) { var b = e.target.closest('.rl-bar'); if (b) show(b); });
    host.addEventListener('mouseout', function (e) { if (e.target.closest('.rl-bar')) hide(); });
    host.addEventListener('focusin', function (e) { var b = e.target.closest('.rl-bar'); if (b) show(b); });
    host.addEventListener('focusout', hide);
    window.addEventListener('scroll', hide, { passive: true });
    host.addEventListener('scroll', hide, { passive: true });
    /* ابدأ من أقدم سنة (أقصى اليمين) */
    host.scrollLeft = host.scrollWidth;
  }

  function highlightRulers(eraId) {
    var canvas = $('.rl-canvas');
    if (!canvas) return;
    var e = ERA_BY_ID[eraId];
    canvas.classList.toggle('is-filtered', !!e);
    if (!e) { $$('.rl-bar.is-hit', canvas).forEach(function (b) { b.classList.remove('is-hit'); }); return; }
    $$('.rl-bar', canvas).forEach(function (b) {
      var s = +b.getAttribute('data-start'), en = +b.getAttribute('data-end');
      b.classList.toggle('is-hit', en > e.start && s < e.end);
    });
  }

  /* ================= ٤) الخريطة ========================================== */
  var MAP_ERAS = Array.isArray(M.eras) ? M.eras : [];

  function svgText(x, y, cls, str, extra) {
    return '<text class="' + cls + '" x="' + x + '" y="' + y + '"' + (extra || '') + '>' + t(str) + '</text>';
  }

  function renderMap() {
    var host = $('#mapHost');
    if (!host || !MAP_ERAS.length) return;

    /* أزرار الحالات */
    var bar = $('#mapEras');
    if (bar) {
      bar.innerHTML = MAP_ERAS.map(function (e) {
        return '<button type="button" class="map-era-btn" data-map-era="' + esc(e.id) +
          '" aria-pressed="false" style="--c:' + esc(eraColor(e.era)) + '">' +
          '<span class="mb-year">' + t(e.id) + 'م</span>' +
          '<span class="mb-name">' + t(e.label) + '</span></button>';
      }).join('');
      bar.addEventListener('click', function (ev) {
        var b = ev.target.closest('.map-era-btn');
        if (b) setMapEra(b.getAttribute('data-map-era'));
      });
    }

    var s = [];
    s.push('<svg viewBox="' + (M.viewBox || '0 0 1000 800') + '" role="group" ' +
      'aria-label="خريطة شبه الجزيرة الأندلسية وتغيّر رقعة الحكم الإسلامي">');

    /* التعريفات */
    s.push('<defs>' +
      '<linearGradient id="seaGrad" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#15454e"/><stop offset="1" stop-color="#0a1f24"/></linearGradient>' +
      '<radialGradient id="seaVig" cx="50%" cy="45%" r="72%">' +
        '<stop offset="60%" stop-color="#000" stop-opacity="0"/>' +
        '<stop offset="100%" stop-color="#000" stop-opacity="0.35"/></radialGradient>' +
      '<pattern id="mapHatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
        '<rect width="9" height="9" fill="#d9c6b6"/>' +
        '<rect width="3.4" height="9" fill="#a4243b" fill-opacity=".8"/></pattern>' +
      '<marker id="arwConq" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="4.6" markerHeight="4.6" orient="auto">' +
        '<path d="M0,0 L10,5 L0,10 z" fill="#7a2f14"/></marker>' +
      '<marker id="arwGold" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5" markerHeight="5" orient="auto">' +
        '<path d="M0,0 L10,5 L0,10 z" fill="#c8a24b"/></marker>' +
      '<clipPath id="landClip">' +
        '<path d="' + (M.peninsula || '') + '"/>' +
        '<path d="' + (M.septimania || '') + '"/>' +
      '</clipPath>' +
      '</defs>');

    /* البحر واليابسة الأساسيّة */
    s.push('<rect class="map-sea" x="0" y="0" width="1000" height="800"/>');
    s.push('<path class="map-land" d="' + (M.peninsula || '') + '"/>');
    s.push('<path class="map-land" d="' + (M.septimania || '') + '"/>');
    s.push('<path class="map-nafr" d="' + (M.northAfrica || '') + '"/>');
    (M.balearics || []).forEach(function (b) {
      s.push('<ellipse class="map-isl" cx="' + b.cx + '" cy="' + b.cy + '" rx="' + b.rx + '" ry="' + b.ry + '"/>');
    });

    /* طبقات الأراضي — واحدة لكلّ حالة، تتلاشى بينها */
    s.push('<g class="map-territories" clip-path="url(#landClip)">');
    MAP_ERAS.forEach(function (e) {
      s.push('<g class="lyr-group" data-map-era="' + esc(e.id) + '">');
      (e.layers || []).forEach(function (l) {
        s.push('<path class="' + esc(l.cls || 'lyr-muslim') + '" d="' + l.d + '" fill="' + esc(l.fill) + '"' +
          (l.name ? '><title>' + t(l.name) + '</title></path>' : '/>'));
      });
      s.push('</g>');
    });
    s.push('</g>');

    /* حدود الساحل فوق التلوين */
    s.push('<path class="map-coast" d="' + (M.peninsula || '') + '"/>');
    s.push('<path class="map-coast" d="' + (M.septimania || '') + '"/>');

    /* الطبقات الفوقيّة: الملصقات والمعارك والأسهم */
    s.push('<g class="map-overlays">');
    MAP_ERAS.forEach(function (e) {
      s.push('<g class="lyr-group ovl-group" data-map-era="' + esc(e.id) + '">');
      (e.arrows || []).forEach(function (a) {
        s.push('<path class="mp-arrow" d="' + a.d + '" marker-end="url(#arwConq)"/>');
      });
      (e.arrowLabels || []).forEach(function (a) {
        s.push(svgText(a.x, a.y, 'mp-arrow-lbl', a.t));
      });
      (e.labels || []).forEach(function (l) {
        s.push(svgText(l.x, l.y, 'mp-label ' + (l.c || 'realm'), l.t));
      });
      (e.battles || []).forEach(function (b) {
        var r = b.big ? 15 : 11;
        s.push('<g class="mp-battle" transform="translate(' + b.x + ',' + b.y + ')" role="img" aria-label="' +
          t(b.n + '، ' + (b.y2 || '')) + '"><title>' + t(b.n + ' — ' + (b.y2 || '')) + '</title>' +
          '<circle class="bt-halo" r="' + r + '"/>' +
          '<path class="bt-glyph" d="M-4.6,4.6 L4.6,-4.6 M2.8,-6.4 l3.6,3.6 M4.6,4.6 L-4.6,-4.6 M-2.8,-6.4 l-3.6,3.6"/>' +
          '<text class="bt-label" y="' + (-r - 7) + '">' + t(b.n) + '</text>' +
          (b.y2 ? '<text class="bt-year" y="' + (r + 15) + '">' + t(b.y2) + '</text>' : '') +
          '</g>');
      });
      if (e.annotation) {
        var an = e.annotation;
        s.push('<path class="mp-anno-line" d="' + an.arrow + '" marker-end="url(#arwGold)"/>');
        var w = textW(an.t, 15);
        s.push(svgText(an.x - w / 2, an.y, 'mp-note-txt', an.t));
      }
      s.push('</g>');
    });
    s.push('</g>');

    /* المدن — طبقةٌ دائمة */
    s.push('<g class="map-cities">');
    (M.cities || []).forEach(function (c) {
      var dy = (c.dy || 0) + 4.5;
      var w = textW(c.n, 13.5);
      var lx = c.s === 'r' ? c.x + 9 + w / 2 : c.x - 9 - w / 2;
      s.push('<g><circle class="mp-city-dot" cx="' + c.x + '" cy="' + c.y + '" r="4.4"/>' +
        '<title>' + t(c.n) + '</title></g>');
      s.push(svgText(lx, c.y + dy, 'mp-city-label', c.n));
    });
    s.push('</g>');

    /* ملصقات العُدوة والجزائر */
    s.push('<g class="map-extra">');
    (M.northAfricaLabels || []).forEach(function (l) { s.push(svgText(l.x, l.y, 'mp-label nafr', l.t)); });
    (M.balearics || []).forEach(function (b) { s.push(svgText(b.lx, b.ly, 'mp-label isl', b.name)); });
    s.push('</g>');

    s.push('</svg>');
    host.innerHTML = s.join('');

    setMapEra(MAP_ERAS[0].id);
  }

  function setMapEra(id, silent) {
    var e = null;
    for (var i = 0; i < MAP_ERAS.length; i++) if (MAP_ERAS[i].id === id) { e = MAP_ERAS[i]; break; }
    if (!e) return;
    state.mapEra = id;

    $$('#mapHost .lyr-group').forEach(function (g) {
      g.classList.toggle('is-on', g.getAttribute('data-map-era') === id);
    });
    $$('#mapEras .map-era-btn').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-map-era') === id ? 'true' : 'false');
    });

    var c = eraColor(e.era);
    var note = $('#mapNote');
    if (note) {
      note.style.setProperty('--c', c);
      note.innerHTML = '<span class="mn-year">' + t(e.year) + '</span>' +
        '<h3>' + t(e.label) + '</h3><p>' + t(e.note) + '</p>' + citeChip(e.cite);
    }
    var lg = $('#mapLegend');
    if (lg) {
      var items = [
        { c: c, n: 'أرض الإسلام — ' + eraName(e.era) },
        { c: '#9aa8b4', n: 'الممالك النصرانية' }
      ];
      if (e.id === '1080') items.push({ c: '#4f7db0', n: 'ممالك الطوائف (كلٌّ بلونٍ مستقلّ)' });
      if (e.id === '711') items.push({ c: '#cfc6ae', n: 'مملكة القوط الغربيّين' });
      if (e.id === '1492') items.push({ c: '#a4243b', n: 'غرناطة الساقطة (تظليل انتقاليّ)' });
      items.push({ c: '#a4243b', n: 'موقعة', round: true });
      items.push({ c: '#10262f', n: 'مدينة', round: true });
      lg.innerHTML = '<h4>مفتاح الخريطة</h4>' + items.map(function (i) {
        return '<span class="lg-item"><span class="lg-swatch" style="background:' + esc(i.c) +
          (i.round ? ';border-radius:50%' : '') + '"></span>' + t(i.n) + '</span>';
      }).join('');
    }
    if (!silent) { /* لا شيء إضافيّ — التبديل بصريّ فقط */ }
  }

  /* ================= ٥) مخطّط العلاقات =================================== */
  var REL_W = 1000, REL_H = 620, NODE_W = 178, NODE_H = 56;
  var TRACK_COLOR = { muslim: '#0f766e', christian: '#4f7db0', maghrib: '#b0532e' };
  var TRACK_NAME = { muslim: 'المسار الأندلسيّ', christian: 'الممالك النصرانيّة', maghrib: 'العُدوة المغربيّة' };
  var KIND_STYLE = {
    succession: { c: '#c8a24b', dash: '', n: 'خلافةٌ ووراثة' },
    conflict:   { c: '#a4243b', dash: '', n: 'صراعٌ وحرب' },
    alliance:   { c: '#2d6a4f', dash: '', n: 'حلفٌ ونصرة' },
    tribute:    { c: '#8fa5b8', dash: '7 5', n: 'جزىً وتبعيّة' },
    invite:     { c: '#b0532e', dash: '7 5', n: 'استدعاءٌ وعبور' }
  };

  function boxEdge(cx, cy, hw, hh, tx, ty, gap) {
    var dx = tx - cx, dy = ty - cy;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var sx = dx === 0 ? Infinity : hw / Math.abs(dx);
    var sy = dy === 0 ? Infinity : hh / Math.abs(dy);
    var k = Math.min(sx, sy);
    if (!isFinite(k)) k = 0;
    return { x: cx + dx * k + dx / len * (gap || 0), y: cy + dy * k + dy / len * (gap || 0) };
  }

  function renderRelations() {
    var host = $('#relHost');
    var rel = D.relations;
    if (!host || !rel || !Array.isArray(rel.nodes) || !rel.nodes.length) return;

    var byId = {};
    var nodes = rel.nodes.map(function (n) {
      var o = {
        id: n.id, label: n.label || '', sub: n.sub || '', era: n.era, track: n.track || 'muslim',
        x: clamp(+n.x || 0, NODE_W / 2 + 6, REL_W - NODE_W / 2 - 6),
        y: clamp(+n.y || 0, NODE_H / 2 + 6, REL_H - NODE_H / 2 - 6)
      };
      byId[o.id] = o;
      return o;
    });
    var edges = (Array.isArray(rel.edges) ? rel.edges : []).filter(function (e) {
      return e && byId[e.from] && byId[e.to] && e.from !== e.to;
    });

    var s = ['<svg class="rel-svg" viewBox="0 0 ' + REL_W + ' ' + REL_H +
      '" role="group" aria-label="مخطّط انتقال السلطان والعلاقات بين الدول">'];

    s.push('<defs>' + Object.keys(KIND_STYLE).map(function (k) {
      return '<marker id="arw-' + k + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" ' +
        'orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="' + KIND_STYLE[k].c + '"/></marker>';
    }).join('') + '</defs>');

    /* الوصلات أوّلًا (تحت العقد) */
    var lbls = [];
    s.push('<g class="rel-edges">');
    edges.forEach(function (e, i) {
      var a = byId[e.from], b = byId[e.to];
      var st = KIND_STYLE[e.kind] || KIND_STYLE.succession;
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var bend = clamp(len * 0.15, 16, 70) * (i % 2 ? -1 : 1);
      var cx = mx + (-dy / len) * bend, cy = my + (dx / len) * bend;
      var p1 = boxEdge(a.x, a.y, NODE_W / 2, NODE_H / 2, cx, cy, 3);
      var p2 = boxEdge(b.x, b.y, NODE_W / 2, NODE_H / 2, cx, cy, 5);
      s.push('<path class="rel-edge" data-from="' + esc(e.from) + '" data-to="' + esc(e.to) +
        '" d="M' + p1.x.toFixed(1) + ',' + p1.y.toFixed(1) + ' Q' + cx.toFixed(1) + ',' + cy.toFixed(1) +
        ' ' + p2.x.toFixed(1) + ',' + p2.y.toFixed(1) + '" stroke="' + st.c + '"' +
        (st.dash ? ' stroke-dasharray="' + st.dash + '"' : '') +
        ' marker-end="url(#arw-' + (KIND_STYLE[e.kind] ? e.kind : 'succession') + ')">' +
        '<title>' + t((e.label ? e.label + ' — ' : '') + st.n) + '</title></path>');
      if (e.label) {
        var lx = 0.25 * p1.x + 0.5 * cx + 0.25 * p2.x;
        var ly = 0.25 * p1.y + 0.5 * cy + 0.25 * p2.y;
        lbls.push('<text class="rel-edge-lbl" data-from="' + esc(e.from) + '" data-to="' + esc(e.to) +
          '" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '">' + t(e.label) + '</text>');
      }
    });
    s.push('</g><g class="rel-edge-labels">' + lbls.join('') + '</g>');

    /* العقد */
    s.push('<g class="rel-nodes">');
    nodes.forEach(function (n) {
      var c = TRACK_COLOR[n.track] || '#c8a24b';
      var accent = n.era ? eraColor(n.era) : c;
      var x = n.x - NODE_W / 2, y = n.y - NODE_H / 2;
      var fs = 15.5;
      if (textW(n.label, fs) > NODE_W - 22) fs = Math.max(11, fs * (NODE_W - 22) / textW(n.label, fs));
      var sfs = 11.5;
      if (textW(n.sub, sfs) > NODE_W - 18) sfs = Math.max(9, sfs * (NODE_W - 18) / textW(n.sub, sfs));
      s.push('<g class="rel-node" data-id="' + esc(n.id) + '" style="--c:' + esc(c) +
        '" tabindex="0" role="button" aria-label="' + t(n.label + (n.sub ? '، ' + n.sub : '')) + '">' +
        '<title>' + t(n.label + (n.sub ? ' — ' + n.sub : '')) + '</title>' +
        '<rect class="rn-box" x="' + x + '" y="' + y + '" width="' + NODE_W + '" height="' + NODE_H +
        '" rx="12"/>' +
        '<rect class="rn-accent" x="' + (x + NODE_W - 7) + '" y="' + (y + 8) + '" width="4.5" height="' +
        (NODE_H - 16) + '" rx="2.2" fill="' + esc(accent) + '"/>' +
        '<text class="rn-label" x="' + n.x + '" y="' + (n.y - (n.sub ? 2 : -5)) +
        '" style="font-size:' + fs.toFixed(1) + 'px">' + t(n.label) + '</text>' +
        (n.sub ? '<text class="rn-sub" x="' + n.x + '" y="' + (n.y + 16) + '" style="font-size:' +
          sfs.toFixed(1) + 'px">' + t(n.sub) + '</text>' : '') +
        '</g>');
    });
    s.push('</g></svg>');
    host.innerHTML = s.join('');

    /* المفتاح */
    var lg = $('#relLegend');
    if (lg) {
      lg.innerHTML =
        Object.keys(TRACK_COLOR).map(function (k) {
          return '<span class="lg-item"><span class="lg-swatch" style="background:' + TRACK_COLOR[k] +
            '"></span>' + t(TRACK_NAME[k]) + '</span>';
        }).join('') +
        Object.keys(KIND_STYLE).map(function (k) {
          var st = KIND_STYLE[k];
          return '<span class="lg-item"><span class="lg-line" style="border-top-color:' + st.c +
            ';border-top-style:' + (st.dash ? 'dashed' : 'solid') + '"></span>' + t(st.n) + '</span>';
        }).join('');
    }

    var svg = $('.rel-svg', host);
    function focusNode(id) {
      state.relNode = id;
      svg.classList.toggle('has-focus', !!id);
      $$('.rel-node', svg).forEach(function (g) {
        g.classList.toggle('is-active', !!id && g.getAttribute('data-id') === id);
      });
      $$('.rel-edge, .rel-edge-lbl', svg).forEach(function (p) {
        p.classList.toggle('is-lit', !!id &&
          (p.getAttribute('data-from') === id || p.getAttribute('data-to') === id));
      });
    }
    svg.addEventListener('click', function (ev) {
      var g = ev.target.closest('.rel-node');
      focusNode(g && g.getAttribute('data-id') !== state.relNode ? g.getAttribute('data-id') : null);
    });
    svg.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var g = ev.target.closest('.rel-node');
      if (!g) return;
      ev.preventDefault();
      focusNode(g.getAttribute('data-id') !== state.relNode ? g.getAttribute('data-id') : null);
    });
  }

  /* ================= ٦) المصادر ========================================== */
  var PART_LABEL = { 1: 'ج١ ص١', 703: 'ج٢ ص١', 1163: 'ج٣ ص١', 2476: 'ج٥ ص١' };
  var FALLBACK_PARTS = [
    { title: 'العصر الأول: من الفتح إلى بداية عهد الناصر', page: 1 },
    { title: 'العصر الثاني: دول الطوائف منذ قيامها حتى الفتح المرابطي', page: 703 },
    { title: 'العصر الثالث: عصر المرابطين والموحدين في المغرب والأندلس', page: 1163 },
    { title: 'العصر الرابع: نهاية الأندلس وتاريخ العرب المتنصرين', page: 2476 }
  ];

  function renderSources() {
    var host = $('#sourcesHost');
    if (!host) return;
    var b = D.book || {};
    var title = b.title || BOOK_TITLE;
    var author = b.author || 'محمد عبد الله عنان';
    var url = b.url || BOOK_URL;
    var desc = b.desc || 'موسوعةٌ في تاريخ الأندلس من الفتح إلى الطرد، جمعت رواية المصادر العربية ' +
      'والإسبانية في نسقٍ واحد، وهي المرجع الوحيد لكلّ ما في هذه الصفحة.';
    var parts = (Array.isArray(b.parts) && b.parts.length) ? b.parts : FALLBACK_PARTS;

    host.innerHTML =
      '<article class="book-card">' +
        '<div class="book-spine" aria-hidden="true"><span>' + t(title) + '</span></div>' +
        '<div class="book-meta">' +
          '<h3>' + t(title) + '</h3>' +
          '<p class="book-author">' + t(author) + '</p>' +
          '<p class="book-desc">' + t(desc) + '</p>' +
          '<div class="book-parts">' + parts.map(function (p, i) {
            var page = p.page != null ? p.page : p.start_page;
            var lab = p.label || PART_LABEL[page] || ('الصفحة الإلكترونية ' + ar(page));
            return '<a class="book-part" href="' + esc(BOOK_URL + '/' + page) +
              '" target="_blank" rel="noopener noreferrer">' +
              '<span class="bp-n">' + t(i + 1) + '</span>' +
              '<span class="bp-t">' + t(p.title) + '</span>' +
              '<span class="bp-p">' + t(lab) + '</span></a>';
          }).join('') + '</div>' +
          '<div class="book-links">' +
            '<a class="btn-solid" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
              'تصفَّح الكتاب كاملًا على المكتبة الشاملة ↗</a>' +
          '</div>' +
        '</div>' +
      '</article>' +
      '<p class="source-note">كلُّ تاريخٍ وكلُّ واقعةٍ وكلُّ اسمٍ في هذه الصفحة مستقًى من كتاب ' +
      '«' + t(title) + '» لـ' + t(author) + ' وحده، لا من سواه. وتحمل كلُّ بطاقةِ حدثٍ ' +
      'وكلُّ حالةِ خريطةٍ رابطًا يفتح موضعها الدقيق من الكتاب: «المصدر: ' + t(title) +
      '، ج… ص…» على نسخة المكتبة الشاملة.</p>';
  }

  /* ================= ٧) مزامنة العصور ==================================== */
  function selectEra(id, opts) {
    opts = opts || {};
    if (id && !ERA_BY_ID[id]) id = null;
    state.era = id;

    $$('.era-pill').forEach(function (p) {
      var on = p.getAttribute('data-era') === id;
      p.classList.toggle('is-active', on);
      p.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    var canvas = $('#tlCanvas');
    if (canvas) {
      canvas.classList.toggle('is-filtered', !!id);
      $$('.tl-era', canvas).forEach(function (bnd) {
        var on = bnd.getAttribute('data-era') === id;
        bnd.classList.toggle('is-active', on);
        bnd.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      $$('.tl-event, .tl-stem', canvas).forEach(function (n) {
        n.classList.toggle('is-dim', !!id && n.getAttribute('data-era') !== id);
      });
    }
    $$('.tl-list-era').forEach(function (sec) {
      sec.classList.toggle('is-dim', !!id && sec.getAttribute('data-era') !== id);
    });

    highlightRulers(id);
    if (id && ERA_TO_MAP[id]) setMapEra(ERA_TO_MAP[id]);

    /* توسيط العصر داخل الشريط الأفقيّ */
    var e = ERA_BY_ID[id];
    var vp = $('#tlViewport');
    if (e && vp && vp.clientWidth) {
      var mid = tlLeft((e.start + e.end) / 2);
      var target = clamp(mid - vp.clientWidth / 2, 0, vp.scrollWidth - vp.clientWidth);
      if (vp.scrollTo && !reduceMotion) vp.scrollTo({ left: target, behavior: 'smooth' });
      else vp.scrollLeft = target;
    }
    if (opts.scrollToTimeline) {
      var sec = document.getElementById('timeline');
      if (sec) sec.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  /* ================= ٨) التنقّل والاختصارات ============================== */
  function setupNav() {
    var links = $$('.nav-list a[data-nav]');
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('data-nav')] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('is-current'); });
        var a = map[en.target.id];
        if (a) a.classList.add('is-current');
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    ['timeline', 'rulers', 'map', 'relations', 'sources'].forEach(function (id) {
      var s = document.getElementById(id);
      if (s) io.observe(s);
    });
  }

  function setupKeys() {
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (state.openEvent != null) { closeEvent(); return; }
      if (state.relNode) {
        var svg = $('.rel-svg');
        if (svg) {
          state.relNode = null;
          svg.classList.remove('has-focus');
          $$('.is-active, .is-lit', svg).forEach(function (n) { n.classList.remove('is-active', 'is-lit'); });
        }
        return;
      }
      if (state.era) selectEra(null, {});
    });
    var reset = $('#tlReset');
    if (reset) reset.addEventListener('click', function () { selectEra(null, {}); closeEvent(); });
  }

  /* ================= التشغيل ============================================= */
  function warn(msg) {
    var main = document.querySelector('main');
    if (!main) return;
    var d = document.createElement('p');
    d.className = 'noscript-note';
    d.textContent = msg;
    main.insertBefore(d, main.firstChild);
  }

  function init() {
    if (!D || !Array.isArray(D.eras) || !D.eras.length) {
      warn('تعذّر تحميل بيانات المحتوى (js/data.js).');
      return;
    }
    renderPills();
    renderTimeline();
    renderTimelineList();
    renderRulers();
    renderMap();
    renderRelations();
    renderSources();
    setupNav();
    setupKeys();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
