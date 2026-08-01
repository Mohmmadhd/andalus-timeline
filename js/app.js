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
  var state = { era: null, mapEra: null, openEvent: null, openMon: null, relNode: null };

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
  /* TL_PAD أوسعُ من شريطَي التلاشي على الحافّتين (٣٠px) كي لا يُحجب أوّلُ عصرٍ وآخرُه */
  var TL_MIN = 700, TL_MAX = 1620, TL_PPY = 3.4, TL_PAD = 58;
  var TL_W = (TL_MAX - TL_MIN) * TL_PPY + TL_PAD * 2;
  var TL_LANES = 6, TL_LANE_TOP = 84, TL_LANE_H = 47, TL_MARK = 34, TL_AXIS_H = 56;
  function tlLeft(year) { return TL_PAD + (TL_MAX - clamp(year, TL_MIN, TL_MAX)) * TL_PPY; }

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

      /* اسمُ العصر يُقاس على عرض شريطه: يُلَفُّ ويُصغَّر حتى يسع كاملًا بلا بَتْر */
      var inner = Math.max(24, w - 12);
      var fit = fitBlock(e.name, inner, 38, 15.2, 8.5);
      var ysz = clamp(fit.size * 0.78, 8, 11.6);
      var years = ar(e.start) + '–' + ar(e.end) + 'م' + (e.range_h ? ' · ' + ar(e.range_h) : '');
      if (textW(years, ysz) > inner) years = ar(e.start) + '–' + ar(e.end) + 'م';
      var tight = textW(years, ysz) > inner || fit.lines.length * fit.lh + ysz * 1.25 > 54;

      html.push('<button type="button" class="tl-era' + (tight ? ' is-tight' : '') + '" data-era="' +
        esc(e.id) + '" style="--c:' + esc(e.color || eraColor(e.id)) + ';left:' + tlLeft(en).toFixed(1) +
        'px;width:' + w.toFixed(1) + 'px" aria-pressed="false" title="' +
        t(e.name + ' — ' + ar(e.start) + '–' + ar(e.end) + 'م' +
          (e.summary ? ' — ' + e.summary : '')) + '">' +
        '<span class="te-name" style="font-size:' + fit.size.toFixed(1) + 'px">' +
        fit.lines.map(function (ln) { return t(ln); }).join('<br>') + '</span>' +
        '<span class="te-years" style="font-size:' + ysz.toFixed(1) + 'px">' + esc(years) +
        '</span></button>');
    });

    /* العلامات — توزيعٌ على مسارات لتفادي التراكب، ثم ارتفاعٌ يتكيّف مع المستعمَل */
    var laneEnd = [], lanes = [];
    for (var i = 0; i < TL_LANES; i++) laneEnd.push(-1e9);
    var maxLane = 0;
    EVENTS.forEach(function (ev, k) {
      var u = (ev.year - TL_MIN) * TL_PPY;      /* محورٌ تصاعديّ للمقارنة */
      var lane = TL_LANES - 1;
      for (var j = 0; j < TL_LANES; j++) { if (u - laneEnd[j] >= 42) { lane = j; break; } }
      laneEnd[lane] = u;
      lanes[k] = lane;
      if (lane > maxLane) maxLane = lane;
    });
    var axisTop = TL_LANE_TOP + (maxLane + 1) * TL_LANE_H + 16;
    canvas.style.height = (axisTop + TL_AXIS_H) + 'px';

    EVENTS.forEach(function (ev, k) {
      var top = TL_LANE_TOP + lanes[k] * TL_LANE_H;
      var left = tlLeft(ev.year);
      var c = eraColor(ev.era);
      html.push('<span class="tl-stem" style="left:' + left.toFixed(1) + 'px;top:' + (top + TL_MARK) +
        'px;height:' + Math.max(0, axisTop - top - TL_MARK) + 'px;color:' + esc(c) +
        '" data-era="' + esc(ev.era) + '" data-k="' + k + '"></span>');
      html.push('<button type="button" class="tl-event" data-k="' + k + '" data-era="' + esc(ev.era) +
        '" data-year="' + t(ev.year) + 'م" style="--c:' + esc(c) + ';left:' + (left - 17).toFixed(1) +
        'px;top:' + top + 'px" aria-label="' + t((ev.label ? ev.label + ' — ' : '') + (ev.title || '')) +
        '">' + iconSvg(ev.type) + '</button>');
    });

    /* المحور */
    var axis = ['<div class="tl-axis" style="top:' + axisTop + 'px"><div class="tl-axis-line"></div>'];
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
  var RL_MIN = 700, RL_MAX = 1500, RL_PPY = 1.25, RL_LABEL = 200, RL_PAD = 24;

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

    /* عمود الأسماء يتّسع لأطول اسمٍ في البيانات (بحدٍّ أعلى معقول) */
    var need = 0;
    groups.forEach(function (g) {
      (g.rows || []).forEach(function (r) { need = Math.max(need, textW(r.name || '', 13.3)); });
    });
    RL_LABEL = clamp(Math.ceil(need) + 26, 200, 268);

    var span = RL_MAX - RL_MIN;
    var plotW = span * RL_PPY + RL_PAD * 2;
    function left(year) { return RL_PAD + (RL_MAX - clamp(year, RL_MIN, RL_MAX)) * RL_PPY; }

    var out = ['<div class="rl-canvas" style="width:' + (plotW + RL_LABEL) +
      'px;--label-w:' + RL_LABEL + 'px">'];

    /* خطوط القرون — طبقةٌ واحدةٌ خلف كلّ الصفوف */
    for (var gy = Math.ceil(RL_MIN / 100) * 100; gy <= RL_MAX; gy += 100) {
      out.push('<div class="rl-grid" style="left:' + left(gy).toFixed(1) + 'px"></div>');
    }

    /* المحور */
    out.push('<div class="rl-axis-row"><div class="rl-axis-spacer"></div><div class="rl-axis">');
    for (var y = Math.ceil(RL_MIN / 50) * 50; y <= RL_MAX; y += 50) {
      var major = (y % 100 === 0);
      out.push('<div class="rl-tick" style="left:' + left(y).toFixed(1) + 'px;opacity:' +
        (major ? .6 : .25) + '"></div>');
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
  /* الآثار الباقية (§٥): تُرسم دفاعيًّا — إن غابت البيانات سقطت الحالة التاسعة
     وبقي سائر الموقع على حاله. */
  var MONUMENTS = Array.isArray(D.monuments) ? D.monuments.filter(function (m) {
    return m && isFinite(+m.x) && isFinite(+m.y);
  }) : [];
  var HAS_MON = MONUMENTS.length > 0;
  var MON_HINTS = (M.monumentHints && typeof M.monumentHints === 'object') ? M.monumentHints : {};
  var MAP_ERAS = (Array.isArray(M.eras) ? M.eras : []).filter(function (e) {
    return e && (e.id !== 'monuments' || HAS_MON);
  });

  /* موضع العلامة (مع إزاحةٍ بصريّةٍ عند التزاحم) وموضع ملصقها */
  function monGeom(m) {
    var x = +m.x, y = +m.y;
    var h = MON_HINTS[Math.round(x) + ',' + Math.round(y)] || {};
    var mx = x + (h.ox || 0), my = y + (h.oy || 0);
    return { x: x, y: y, mx: mx, my: my, lx: mx, ly: my + (h.above ? -24 : 27), tie: !!(h.ox || h.oy) };
  }

  function svgText(x, y, cls, str, extra) {
    return '<text class="' + cls + '" x="' + x + '" y="' + y + '"' + (extra || '') + '>' + t(str) + '</text>';
  }
  function mapEraColor(e) { return (e && e.color) || eraColor(e && e.era); }

  /* نجمةٌ ثمانيّةٌ (على هيئة رُبع الحزب) لعلامات الآثار — نصفُ القطر r */
  function star8Path(r) {
    var d = '', inner = r * 0.58;
    for (var i = 0; i < 16; i++) {
      var a = (Math.PI / 8) * i - Math.PI / 2;
      var rad = (i % 2 === 0) ? r : inner;
      d += (i ? 'L' : 'M') + (Math.cos(a) * rad).toFixed(2) + ',' + (Math.sin(a) * rad).toFixed(2);
    }
    return d + 'Z';
  }

  function renderMap() {
    var host = $('#mapHost');
    if (!host || !MAP_ERAS.length) return;

    /* أزرار الحالات */
    var bar = $('#mapEras');
    if (bar) {
      bar.innerHTML = MAP_ERAS.map(function (e) {
        return '<button type="button" class="map-era-btn' + (e.modern ? ' is-modern' : '') +
          '" data-map-era="' + esc(e.id) + '" aria-pressed="false" style="--c:' +
          esc(mapEraColor(e)) + '">' +
          '<span class="mb-year">' + (e.short ? t(e.short) : t(e.id) + 'م') + '</span>' +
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
    s.push('<path class="map-outland" d="' + (M.septimania || '') + '"/>');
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

    /* المدن — طبقةٌ دائمة (تُخفى مدنُ الآثار في الحالة التاسعة منعًا للتكرار) */
    var monCities = {};
    MONUMENTS.forEach(function (m) { if (m.city) monCities[m.city] = 1; });
    s.push('<g class="map-cities">');
    (M.cities || []).forEach(function (c) {
      var dy = (c.dy || 0) + 4.5;
      var w = textW(c.n, 12.5);
      var lx = c.s === 'r' ? c.x + 9 + w / 2 : c.x - 9 - w / 2;
      s.push('<g class="mp-city' + (monCities[c.n] ? ' is-mon-city' : '') + '">' +
        '<circle class="mp-city-dot" cx="' + c.x + '" cy="' + c.y + '" r="4.4"/>' +
        '<title>' + t(c.n) + '</title>' +
        svgText(lx, c.y + dy, 'mp-city-label', c.n) + '</g>');
    });
    s.push('</g>');

    /* الآثار الباقية — طبقةٌ مستقلّةٌ تظهر في الحالة التاسعة فقط */
    if (HAS_MON) {
      s.push('<g class="lyr-group mon-layer" data-map-era="monuments">');
      MONUMENTS.forEach(function (m, i) {
        var g = monGeom(m), c = eraColor(m.era);
        var nm = m.name || m.city || '';
        var lbl = m.city || nm;
        if (g.tie) {
          s.push('<path class="mon-tie" d="M' + g.x + ',' + g.y + ' L' + g.mx + ',' + g.my + '"/>');
          s.push('<circle class="mon-anchor" cx="' + g.x + '" cy="' + g.y + '" r="2.6"/>');
        }
        s.push('<g class="mon-mark" data-mon="' + i + '" role="button" tabindex="0" ' +
          'style="--c:' + esc(c) + '" transform="translate(' + g.mx + ',' + g.my + ')" ' +
          'aria-label="' + t('أثرٌ باقٍ: ' + nm + (m.city && m.city !== nm ? ' — ' + m.city : '')) + '">' +
          '<title>' + t(nm + (m.city && m.city !== nm ? ' — ' + m.city : '')) + '</title>' +
          '<circle class="mon-ring" r="13"/>' +
          '<circle class="mon-disc" r="9.6"/>' +
          '<path class="mon-star" d="' + star8Path(7.6) + '"/>' +
          '<circle class="mon-hit" r="19"/>' +
          '</g>');
        s.push(svgText(g.lx, g.ly, 'mon-label', lbl));
      });
      s.push('</g>');
    }

    /* ملصقات العُدوة والجزائر */
    s.push('<g class="map-extra">');
    (M.northAfricaLabels || []).forEach(function (l) { s.push(svgText(l.x, l.y, 'mp-label nafr', l.t)); });
    (M.balearics || []).forEach(function (b) { s.push(svgText(b.lx, b.ly, 'mp-label isl', b.name)); });
    s.push('</g>');

    s.push('</svg>');
    host.innerHTML = s.join('');

    if (HAS_MON) {
      host.addEventListener('click', function (ev) {
        var g = ev.target.closest ? ev.target.closest('.mon-mark') : null;
        if (g) openMonument(parseInt(g.getAttribute('data-mon'), 10));
      });
      host.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Enter' && ev.key !== ' ' && ev.key !== 'Spacebar') return;
        var g = ev.target.closest ? ev.target.closest('.mon-mark') : null;
        if (!g) return;
        ev.preventDefault();
        openMonument(parseInt(g.getAttribute('data-mon'), 10));
      });
    }

    setMapEra(MAP_ERAS[0].id);
  }

  function setMapEra(id, silent) {
    var e = null;
    for (var i = 0; i < MAP_ERAS.length; i++) if (MAP_ERAS[i].id === id) { e = MAP_ERAS[i]; break; }
    if (!e) return;
    var wasMon = state.mapEra === 'monuments';
    state.mapEra = id;
    if (wasMon && id !== 'monuments') closeMonument();

    $$('#mapHost .lyr-group').forEach(function (g) {
      g.classList.toggle('is-on', g.getAttribute('data-map-era') === id);
    });
    $$('#mapEras .map-era-btn').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-map-era') === id ? 'true' : 'false');
    });
    var stage = $('.map-stage');
    if (stage) stage.classList.toggle('is-monuments', !!e.modern);

    var c = mapEraColor(e);
    var note = $('#mapNote');
    if (note) {
      note.style.setProperty('--c', c);
      note.innerHTML = '<span class="mn-year">' + t(e.year) + '</span>' +
        '<h3>' + t(e.label) + '</h3><p>' + t(e.note) + '</p>' + citeChip(e.cite);
    }
    var lg = $('#mapLegend');
    if (lg) {
      var items;
      if (e.modern) {
        /* في الحالة الحديثة: مفتاحٌ بالعصور التي تنتمي إليها الآثار الباقية */
        var seen = {}, ord = [];
        MONUMENTS.forEach(function (m) {
          if (m.era && !seen[m.era]) { seen[m.era] = 1; ord.push(m.era); }
        });
        items = [{ c: '#c7c0b0', n: 'شبه الجزيرة اليوم (إسبانيا والبرتغال)' }];
        ord.forEach(function (k) { items.push({ c: eraColor(k), n: 'أثرٌ من ' + eraName(k), star: true }); });
      } else {
        items = [
          { c: c, n: 'أرض الإسلام — ' + eraName(e.era) },
          { c: '#9aa8b4', n: 'الممالك النصرانية' }
        ];
        if (e.id === '1080') items.push({ c: '#4f7db0', n: 'ممالك الطوائف (كلٌّ بلونٍ مستقلّ)' });
        if (e.id === '711') items.push({ c: '#cfc6ae', n: 'مملكة القوط الغربيّين' });
        if (e.id === '1492') items.push({ c: '#a4243b', n: 'غرناطة الساقطة (تظليل انتقاليّ)' });
        items.push({ c: '#a4243b', n: 'موقعة', round: true });
        items.push({ c: '#10262f', n: 'مدينة', round: true });
      }
      lg.innerHTML = '<h4>مفتاح الخريطة</h4>' + items.map(function (i) {
        if (i.star) {
          return '<span class="lg-item"><span class="lg-star" style="color:' + esc(i.c) + '">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star8"/></svg></span>' +
            t(i.n) + '</span>';
        }
        return '<span class="lg-item"><span class="lg-swatch" style="background:' + esc(i.c) +
          (i.round ? ';border-radius:50%' : '') + '"></span>' + t(i.n) + '</span>';
      }).join('');
    }
    if (!silent) { /* لا شيء إضافيّ — التبديل بصريّ فقط */ }
  }

  /* ---------- بطاقة الأثر الباقي (§٥) ------------------------------------- */
  function openMonument(k) {
    var m = MONUMENTS[k];
    var host = $('#monCardHost');
    if (!m || !host) return;
    if (state.openMon === k) { closeMonument(); return; }
    state.openMon = k;
    var c = eraColor(m.era);
    var items = Array.isArray(m.items) ? m.items.filter(function (it) { return it && it.name; }) : [];

    host.innerHTML =
      '<article class="event-card mon-card" role="region" aria-label="تفصيل الأثر الباقي" ' +
        'style="--c:' + esc(c) + '">' +
        '<div class="ec-top">' +
          '<span class="ec-ic mon-ic"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
            '<use href="#i-star8"/></svg></span>' +
          '<div class="ec-head">' +
            '<h3 class="ec-title">' + t(m.name || m.city || '') + '</h3>' +
            '<div class="ec-meta">' +
              (m.city ? '<span class="ec-date">' + t(m.city) + '</span>' : '') +
              (m.dynasty ? '<span>' + t(m.dynasty) + '</span>' : '') +
              (m.era ? '<span class="ec-era">' + t(eraName(m.era)) + '</span>' : '') +
            '</div>' +
          '</div>' +
          '<button type="button" class="ec-close" aria-label="إغلاق البطاقة">✕</button>' +
        '</div>' +
        '<div class="ec-body">' + t(m.desc || '') + '</div>' +
        (items.length ? '<ul class="mon-items">' + items.map(function (it) {
          return '<li><span class="mi-name">' + t(it.name) + '</span>' +
            (it.desc ? '<span class="mi-desc">' + t(it.desc) + '</span>' : '') + '</li>';
        }).join('') + '</ul>' : '') +
        '<div class="ec-foot">' + citeChip(m.cite) +
          '<span class="ec-hint">اضغط Esc للإغلاق</span></div>' +
      '</article>';

    $$('#mapHost .mon-mark').forEach(function (g) {
      g.classList.toggle('is-open', g.getAttribute('data-mon') === String(k));
    });
    var btn = $('.ec-close', host);
    if (btn) btn.addEventListener('click', function () { closeMonument(true); });
    var card = $('.mon-card', host);
    if (card && card.scrollIntoView) {
      card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  }
  function closeMonument(refocus) {
    var host = $('#monCardHost');
    var k = state.openMon;
    if (host) host.innerHTML = '';
    state.openMon = null;
    $$('#mapHost .mon-mark.is-open').forEach(function (g) { g.classList.remove('is-open'); });
    if (refocus && k != null) {
      var g = $('#mapHost .mon-mark[data-mon="' + k + '"]');
      if (g && g.focus) g.focus();
    }
  }

  /* ================= ٥) مخطّط العلاقات =================================== */
  var REL_W = 1000, REL_H = 620, NODE_W = 178, NODE_H = 56;

  /* لفّ نصٍّ عربيٍّ على أسطر داخل عرضٍ معلوم */
  function wrapText(str, maxW, size) {
    var words = String(str == null ? '' : str).split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var trial = cur ? cur + ' ' + words[i] : words[i];
      if (cur && textW(trial, size) > maxW) { lines.push(cur); cur = words[i]; }
      else cur = trial;
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  /* أكبر مقاسٍ يسع النصَّ داخل صندوقٍ (عرض × ارتفاع) */
  function fitBlock(str, maxW, maxH, hi, lo) {
    for (var s = hi; s >= lo; s -= 0.5) {
      var lines = wrapText(str, maxW, s), wide = 0;
      for (var i = 0; i < lines.length; i++) wide = Math.max(wide, textW(lines[i], s));
      if (wide <= maxW && lines.length * s * 1.18 <= maxH) return { lines: lines, size: s, lh: s * 1.18 };
    }
    var l = wrapText(str, maxW, lo);
    return { lines: l, size: lo, lh: lo * 1.18 };
  }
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

  /* تخطيط العقد: البيانات تعطي مواضع إرشاديّة، وهذه الدالّة توسّع البطاقات
     ما أمكن ثمّ تُزحزح صفوفَ العقد المتلاصقة رأسيًّا كي يسع كلُّ اسمٍ كاملًا
     بلا بَتْرٍ ولا تراكب. */
  function layoutRelations(src) {
    var DES_W = 176, H = 58, GAP_X = 14;
    var nodes = src.map(function (n) {
      return {
        id: n.id, label: n.label || '', sub: n.sub || '', era: n.era,
        track: n.track || 'muslim', x: +n.x || 0, y: +n.y || 0
      };
    });

    /* ١) صفوفٌ متزاحمة → تُوزَّع على صفّين متعاقبين (زيغزاغ) */
    var rows = {}, stagger = H / 2 + 8;
    nodes.forEach(function (n) {
      var k = n.track + '|' + Math.round(n.y / 30);
      (rows[k] || (rows[k] = [])).push(n);
    });
    Object.keys(rows).forEach(function (k) {
      var row = rows[k].slice().sort(function (a, b) { return a.x - b.x; });
      if (row.length < 2) return;
      var min = Infinity;
      for (var i = 1; i < row.length; i++) min = Math.min(min, row[i].x - row[i - 1].x);
      if (min >= DES_W + GAP_X) return;
      var base = row[0].y;
      row.forEach(function (n, j) { n.y = base + (j % 2 ? stagger : -stagger); });
    });

    /* ٢) قَولبةٌ داخل اللوحة بإزاحةٍ وتحجيمٍ موحَّدين (لا قَصّ لعقدةٍ بعينها) */
    function fitAxis(get, set, half, span) {
      var lo = Infinity, hi = -Infinity;
      nodes.forEach(function (n) { lo = Math.min(lo, get(n)); hi = Math.max(hi, get(n)); });
      var room = span - 2 * (half + 6), used = hi - lo;
      var k = used > room && used > 0 ? room / used : 1;
      var mid = (lo + hi) / 2, c = span / 2;
      nodes.forEach(function (n) {
        set(n, clamp(c + (get(n) - mid) * k, half + 6, span - half - 6));
      });
    }
    fitAxis(function (n) { return n.x; }, function (n, v) { n.x = v; }, DES_W / 2, REL_W);
    fitAxis(function (n) { return n.y; }, function (n, v) { n.y = v; }, H / 2, REL_H);

    /* ٣) عرض البطاقة = أضيق تباعدٍ أفقيّ بين عقدتين متداخلتين رأسيًّا */
    var w = DES_W;
    for (var a = 0; a < nodes.length; a++) {
      for (var b = a + 1; b < nodes.length; b++) {
        if (Math.abs(nodes[a].y - nodes[b].y) >= H) continue;
        var dx = Math.abs(nodes[a].x - nodes[b].x);
        if (dx > 6) w = Math.min(w, dx - GAP_X);
      }
    }
    NODE_W = clamp(Math.round(w), 96, DES_W);
    NODE_H = H;

    /* ٤) فضُّ ما بقي من تراكبٍ (إن وُجد) بإزاحةٍ رأسيّةٍ لطيفة */
    for (var it = 0; it < 40; it++) {
      var hit = false;
      for (var i2 = 0; i2 < nodes.length; i2++) {
        for (var j2 = i2 + 1; j2 < nodes.length; j2++) {
          var A = nodes[i2], B = nodes[j2];
          var ox = (NODE_W + 8) - Math.abs(A.x - B.x);
          var oy = (NODE_H + 8) - Math.abs(A.y - B.y);
          if (ox <= 0 || oy <= 0) continue;
          hit = true;
          var d = oy / 2 + 0.5, sgn = A.y <= B.y ? -1 : 1;
          A.y = clamp(A.y + sgn * d, NODE_H / 2 + 6, REL_H - NODE_H / 2 - 6);
          B.y = clamp(B.y - sgn * d, NODE_H / 2 + 6, REL_H - NODE_H / 2 - 6);
        }
      }
      if (!hit) break;
    }
    return nodes;
  }

  function renderRelations() {
    var host = $('#relHost');
    var rel = D.relations;
    if (!host || !rel || !Array.isArray(rel.nodes) || !rel.nodes.length) return;

    var byId = {};
    var nodes = layoutRelations(rel.nodes);
    nodes.forEach(function (n) { byId[n.id] = n; });
    var edges = (Array.isArray(rel.edges) ? rel.edges : []).filter(function (e) {
      return e && byId[e.from] && byId[e.to] && e.from !== e.to;
    });

    var s = ['<svg class="rel-svg" viewBox="0 0 ' + REL_W + ' ' + REL_H +
      '" role="group" aria-label="مخطّط انتقال السلطان والعلاقات بين الدول">'];

    s.push('<defs>' + Object.keys(KIND_STYLE).map(function (k) {
      return '<marker id="arw-' + k + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" ' +
        'orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="' + KIND_STYLE[k].c + '"/></marker>';
    }).join('') + '</defs>');

    /* الوصلات أوّلًا (تحت العقد).
       تُروَّح الوصلات الواردة إلى عقدةٍ واحدة بانحناءاتٍ متدرّجة كي لا تتراكب،
       وتُوزَّع ملصقاتُها على مواضع مختلفة من المنحنى. */
    var fanTot = {}, fanSeen = {};
    edges.forEach(function (e) { fanTot[e.to] = (fanTot[e.to] || 0) + 1; });

    var lbls = [], pend = [];
    s.push('<g class="rel-edges">');
    edges.forEach(function (e, i) {
      var a = byId[e.from], b = byId[e.to];
      var st = KIND_STYLE[e.kind] || KIND_STYLE.succession;
      var tot = fanTot[e.to], k = (fanSeen[e.to] = (fanSeen[e.to] || 0));
      fanSeen[e.to] = k + 1;
      var factor = tot > 1 ? (k - (tot - 1) / 2) / ((tot - 1) / 2) : (i % 2 ? 0.5 : -0.5);
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var bend = clamp(len * 0.17, 20, 92) * factor;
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
        var lines = wrapText(e.label, 96, 10);
        if (lines.length > 2) lines = [lines[0], lines[1] + '…'];
        var lw = 0;
        for (var q = 0; q < lines.length; q++) lw = Math.max(lw, textW(lines[q], 10));
        pend.push({
          e: e, lines: lines, w: lw + 6, h: lines.length * 11 + 4,
          p1: p1, p2: p2, cx: cx, cy: cy,
          soft: (e.kind === 'succession')
        });
      }
    });

    /* مواضعُ الملصقات: نجرّب نقاطًا على المنحنى بإزاحاتٍ عموديّة، ونختار أوّل
       موضعٍ لا يقع على بطاقةٍ ولا على ملصقٍ سابق (وإلّا فأقلّها تداخلًا). */
    var occupied = nodes.map(function (n) {
      return { x: n.x - NODE_W / 2 - 2, y: n.y - NODE_H / 2 - 2, w: NODE_W + 4, h: NODE_H + 4 };
    });
    function overlapArea(a, b) {
      var ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      var oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      return ox > 0 && oy > 0 ? ox * oy : 0;
    }
    var TS = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];
    var OFF = [0, -17, 17, -32, 32, -48, 48, -64, 64];
    /* الأقصر أوّلًا: الوصلات الطويلة تجد متّسعًا أسهل فيما بعد */
    pend.sort(function (a, b) {
      var la = Math.abs(a.p2.x - a.p1.x) + Math.abs(a.p2.y - a.p1.y);
      var lb = Math.abs(b.p2.x - b.p1.x) + Math.abs(b.p2.y - b.p1.y);
      return la - lb;
    });
    pend.forEach(function (L) {
      var nx = L.p2.y - L.p1.y, ny = L.p1.x - L.p2.x;      /* عموديّ على الوتر */
      var nl = Math.sqrt(nx * nx + ny * ny) || 1;
      nx /= nl; ny /= nl;
      var best = null;
      for (var ti = 0; ti < TS.length && (!best || best.cost > 0); ti++) {
        var tp = TS[ti], u = 1 - tp;
        var bx = u * u * L.p1.x + 2 * u * tp * L.cx + tp * tp * L.p2.x;
        var by = u * u * L.p1.y + 2 * u * tp * L.cy + tp * tp * L.p2.y;
        for (var oi = 0; oi < OFF.length; oi++) {
          var px = bx + nx * OFF[oi], py = by + ny * OFF[oi];
          var box = { x: px - L.w / 2, y: py - L.h / 2, w: L.w, h: L.h };
          if (box.x < 2 || box.y < 2 || box.x + box.w > REL_W - 2 || box.y + box.h > REL_H - 2) continue;
          var cost = 0;
          for (var oj = 0; oj < occupied.length; oj++) {
            cost += overlapArea(box, occupied[oj]) * (occupied[oj].lbl ? 2.2 : 1.6);
          }
          cost += Math.abs(OFF[oi]) * 0.28 + Math.abs(tp - 0.5) * 34;
          if (!best || cost < best.cost) best = { x: px, y: py, box: box, cost: cost };
          if (cost < 12) break;
        }
      }
      if (!best) best = { x: L.cx, y: L.cy, box: { x: L.cx - L.w / 2, y: L.cy - L.h / 2, w: L.w, h: L.h } };
      occupied.push({ x: best.box.x - 3, y: best.box.y - 3, w: best.box.w + 6, h: best.box.h + 6, lbl: 1 });
      var top = best.y - (L.lines.length - 1) * 5.5;
      lbls.push('<text class="rel-edge-lbl' + (L.soft ? ' is-soft' : '') + '" data-from="' +
        esc(L.e.from) + '" data-to="' + esc(L.e.to) + '" x="' + best.x.toFixed(1) + '" y="' +
        top.toFixed(1) + '">' +
        L.lines.map(function (ln, j) {
          return '<tspan x="' + best.x.toFixed(1) + '" dy="' + (j ? 11 : 0) + '">' + t(ln) + '</tspan>';
        }).join('') + '</text>');
    });
    s.push('</g><g class="rel-edge-labels">' + lbls.join('') + '</g>');

    /* العقد */
    s.push('<g class="rel-nodes">');
    var innerW = NODE_W - 16, innerH = NODE_H - 10;
    nodes.forEach(function (n) {
      var c = TRACK_COLOR[n.track] || '#c8a24b';
      var accent = n.era ? eraColor(n.era) : c;
      var x = n.x - NODE_W / 2, y = n.y - NODE_H / 2;

      var sub = n.sub ? fitBlock(n.sub, innerW, 26, 10.8, 7.5) : null;
      if (sub && sub.lines.length > 2) { sub.lines = sub.lines.slice(0, 2); sub.lines[1] += '…'; }
      var subH = sub ? sub.lines.length * sub.lh : 0;
      var lab = fitBlock(n.label, innerW, Math.max(14, innerH - subH - 2), 15.5, 8);

      var total = lab.lines.length * lab.lh + subH;
      var base = n.y - total / 2 + lab.size * 0.86;
      var txt = lab.lines.map(function (ln, i) {
        return '<text class="rn-label" x="' + n.x + '" y="' + (base + i * lab.lh).toFixed(1) +
          '" style="font-size:' + lab.size.toFixed(1) + 'px">' + t(ln) + '</text>';
      }).join('');
      if (sub) {
        var sbase = base + (lab.lines.length - 1) * lab.lh + lab.size * 0.35 + sub.lh;
        txt += sub.lines.map(function (ln, i) {
          return '<text class="rn-sub" x="' + n.x + '" y="' + (sbase + i * sub.lh).toFixed(1) +
            '" style="font-size:' + sub.size.toFixed(1) + 'px">' + t(ln) + '</text>';
        }).join('');
      }

      s.push('<g class="rel-node" data-id="' + esc(n.id) + '" style="--c:' + esc(c) +
        '" tabindex="0" role="button" aria-label="' + t(n.label + (n.sub ? '، ' + n.sub : '')) + '">' +
        '<title>' + t(n.label + (n.sub ? ' — ' + n.sub : '')) + '</title>' +
        '<rect class="rn-box" x="' + x + '" y="' + y + '" width="' + NODE_W + '" height="' + NODE_H +
        '" rx="10"/>' +
        '<rect class="rn-accent" x="' + (x + NODE_W - 6.5) + '" y="' + (y + 6) + '" width="4" height="' +
        (NODE_H - 12) + '" rx="2" fill="' + esc(accent) + '"/>' + txt +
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
    /* مزامنة الخريطة — إلا في حالة «الآثار الباقية»: لا نُخرج القارئ منها تلقائيًّا (§٥) */
    if (id && ERA_TO_MAP[id] && state.mapEra !== 'monuments') setMapEra(ERA_TO_MAP[id]);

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
      if (state.openMon != null) { closeMonument(true); return; }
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
  /* ================= تزحلقُ طبقات منظر الحمراء ==========================
     زخرفةٌ محضة: تتحرّك القمم والتلال أبطأ من الصفحة بفارقٍ يسير.
     تُعطَّل كلّيًّا عند تفضيل «تقليل الحركة». */
  function setupScapeParallax() {
    if (reduceMotion) return;
    var scape = $('.hero-scape');
    var hero = $('#hero');
    if (!scape || !hero || !window.requestAnimationFrame) return;
    var layers = $$('[data-par]', scape).map(function (g) {
      return { el: g, k: parseFloat(g.getAttribute('data-par')) || 0 };
    });
    if (!layers.length) return;

    var ticking = false;
    function apply() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var h = hero.offsetHeight || 1;
      if (y > h) return;                       /* خرجت الواجهة من الشاشة */
      for (var i = 0; i < layers.length; i++) {
        var d = (y * layers[i].k).toFixed(2);
        layers[i].el.setAttribute('transform', 'translate(0 ' + d + ')');
      }
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(apply);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    apply();
  }

  function warn(msg) {
    var main = document.querySelector('main');
    if (!main) return;
    var d = document.createElement('p');
    d.className = 'noscript-note';
    d.textContent = msg;
    main.insertBefore(d, main.firstChild);
  }

  function init() {
    setupScapeParallax();          /* زخرفةُ الواجهة مستقلّةٌ عن البيانات */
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
