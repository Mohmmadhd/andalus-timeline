(function () {
  'use strict';

  var data = window.ANDALUS_MONUMENTS || {};
  var items = Array.isArray(data.items) ? data.items : [];
  var mapHost = document.getElementById('realMap');
  var listHost = document.getElementById('monList');
  var detailHost = document.getElementById('monDetail');
  var emptyHost = document.getElementById('monEmpty');

  if (!mapHost || !listHost || !items.length || !window.L) {
    if (listHost) listHost.innerHTML = '<p class="mon-empty">تعذّر تحميل بيانات الخريطة.</p>';
    return;
  }

  var state = { query: '', status: 'all', region: 'all', selected: null };
  var markers = {};
  var visibleItems = items.slice();

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalize(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  function tone(item) {
    if (item.statusTags.indexOf('mixed') !== -1) return 'mixed';
    if (item.statusTags.indexOf('archaeological') !== -1) return 'archaeological';
    return 'standing';
  }

  function toneColor(item) {
    var key = tone(item);
    if (key === 'mixed') return '#795039';
    if (key === 'archaeological') return '#aa5439';
    return '#3d6748';
  }

  function arabicNumber(value) {
    return String(value).replace(/\d/g, function (digit) { return '٠١٢٣٤٥٦٧٨٩'[+digit]; });
  }

  function markerIcon(item, selected) {
    var size = selected ? 40 : 34;
    return L.divIcon({
      className: 'mon-map-icon',
      html: '<span class="mon-pin is-' + tone(item) + (selected ? ' is-selected' : '') + '">' +
        '<span>' + esc(arabicNumber(item.number)) + '</span></span>',
      iconSize: [size, size + 7],
      iconAnchor: [size / 2, size + 5],
      popupAnchor: [0, -size]
    });
  }

  function popupHtml(item) {
    return '<strong>' + esc(item.name) + '</strong>' +
      '<small>' + esc(item.location) + ' · ' + esc(item.status) + '</small>';
  }

  var map = L.map(mapHost, {
    center: [39.25, -3.6],
    zoom: 6,
    minZoom: 5,
    maxZoom: 19,
    zoomControl: true,
    attributionControl: true
  });

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  var cluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: true,
    disableClusteringAtZoom: 16,
    maxClusterRadius: 54,
    chunkedLoading: true,
    iconCreateFunction: function (group) {
      return L.divIcon({
        className: 'mon-cluster-icon',
        html: '<span class="mon-cluster">' + esc(arabicNumber(group.getChildCount())) + '</span>',
        iconSize: [42, 42],
        iconAnchor: [21, 21]
      });
    }
  });

  items.forEach(function (item) {
    var marker = L.marker([item.lat, item.lng], {
      icon: markerIcon(item, false),
      title: item.name,
      keyboard: true,
      riseOnHover: true
    });
    marker.bindPopup(popupHtml(item), { closeButton: false, offset: [0, -2] });
    marker.on('click', function () { selectMonument(item, false); });
    markers[item.id] = marker;
  });

  map.addLayer(cluster);

  function itemMatches(item) {
    if (state.status !== 'all' && item.statusTags.indexOf(state.status) === -1) return false;
    if (state.region !== 'all' && item.region !== state.region) return false;
    if (!state.query) return true;
    var haystack = normalize([
      item.name, item.localName, item.location, item.status, item.description
    ].join(' '));
    return haystack.indexOf(state.query) !== -1;
  }

  function renderList() {
    if (!visibleItems.length) {
      listHost.innerHTML = '';
      emptyHost.hidden = false;
      return;
    }
    emptyHost.hidden = true;
    /* الصفّ زرٌّ حقيقيّ، فيُلَفُّ في عنصر listitem كي تبقى دلالةُ الزرّ ودلالةُ القائمة معًا */
    listHost.innerHTML = visibleItems.map(function (item) {
      var color = toneColor(item);
      return '<div role="listitem">' +
        '<button type="button" class="mon-row' + (state.selected === item.id ? ' is-selected' : '') +
        '" data-id="' + esc(item.id) + '" style="--row-color:' + color + '">' +
        '<span class="mon-row-number">' + esc(arabicNumber(item.number)) + '</span>' +
        '<span class="mon-row-copy">' +
          '<span class="mon-row-title">' + esc(item.name) + '</span>' +
          '<span class="mon-row-local" lang="es">' + esc(item.localName) + '</span>' +
          '<span class="mon-row-meta">' +
            '<span class="mon-row-status"><i class="status-dot is-' + tone(item) + '"></i>' + esc(item.status) + '</span>' +
            '<span>' + esc(item.location) + '</span>' +
          '</span>' +
        '</span>' +
      '</button></div>';
    }).join('');
  }

  function renderDetail(item) {
    if (!item) {
      detailHost.hidden = true;
      detailHost.innerHTML = '';
      return;
    }
    detailHost.style.setProperty('--detail-color', toneColor(item));
    detailHost.innerHTML =
      '<button type="button" class="mon-detail-close" aria-label="إغلاق التفاصيل">×</button>' +
      '<span class="mon-detail-number">الأثر ' + esc(arabicNumber(item.number)) + '</span>' +
      '<h2>' + esc(item.name) + '</h2>' +
      '<p class="mon-detail-local" lang="es">' + esc(item.localName) + '</p>' +
      '<div class="mon-detail-tags"><span>' + esc(item.status) + '</span><span>' + esc(item.location) +
        '</span><span>' + esc(item.region) + '</span></div>' +
      '<p class="mon-detail-desc">' + esc(item.description) + '</p>' +
      '<p class="mon-coordinates">' + item.lat.toFixed(5) + ', ' + item.lng.toFixed(5) + '</p>' +
      '<div class="mon-detail-links">' +
        (item.sourceUrl ? '<a href="' + esc(item.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' +
          'المصدر: ' + esc(item.sourceLabel || 'المرجع') + '</a>' : '') +
        '<a href="' + esc(item.googleMaps) + '" target="_blank" rel="noopener noreferrer">خرائط Google</a>' +
        '<a href="' + esc(item.openStreetMap) + '" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>' +
        (item.osmElement ? '<a href="' + esc(item.osmElement) + '" target="_blank" rel="noopener noreferrer">سجل الموضع</a>' : '') +
      '</div>';
    detailHost.hidden = false;
    var closeButton = detailHost.querySelector('.mon-detail-close');
    if (closeButton) closeButton.addEventListener('click', function () { closeDetail(true); });
  }

  function refreshSelection() {
    Object.keys(markers).forEach(function (id) {
      markers[id].setIcon(markerIcon(itemById(id), state.selected === id));
    });
    if (cluster.refreshClusters) cluster.refreshClusters();
    listHost.querySelectorAll('.mon-row').forEach(function (row) {
      row.classList.toggle('is-selected', row.getAttribute('data-id') === state.selected);
    });
  }

  function itemById(id) {
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return null;
  }

  function selectMonument(item, focusMap) {
    if (!item) return;
    state.selected = item.id;
    renderDetail(item);
    refreshSelection();
    var directory = document.querySelector('.mon-directory');
    if (directory) directory.scrollTo({ top: 0, behavior: 'smooth' });
    if (history.replaceState) history.replaceState(null, '', '#' + item.id);

    var marker = markers[item.id];
    if (!marker) return;
    if (focusMap) {
      cluster.zoomToShowLayer(marker, function () {
        map.setView(marker.getLatLng(), Math.max(map.getZoom(), 15), { animate: true });
        marker.openPopup();
      });
    }
  }

  /* restoreFocus: يُمرَّر فقط حين يُغلق القارئُ البطاقةَ بنفسه (زرُّ الإغلاق أو Esc).
     أمّا الإغلاقُ الناتجُ عن التصفية فلا يَنقل التركيز، وإلّا سُحب من حقل البحث
     ثمّ ضاع كلّيًّا حين يُعاد بناء القائمة. */
  function closeDetail(restoreFocus) {
    var previous = state.selected;
    state.selected = null;
    renderDetail(null);
    refreshSelection();
    map.closePopup();
    if (history.replaceState && previous) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    if (!restoreFocus) return;
    var selectedRow = previous && listHost.querySelector('[data-id="' + previous + '"]');
    if (selectedRow) selectedRow.focus();
  }

  function updateResultText() {
    var result = document.getElementById('resultCount');
    var active = document.getElementById('activeFilter');
    if (result) result.textContent = arabicNumber(visibleItems.length) + (visibleItems.length === 1 ? ' أثر' : ' أثرًا');
    if (!active) return;
    var parts = [];
    if (state.status !== 'all') {
      parts.push(state.status === 'standing' ? 'قائم' : state.status === 'mixed' ? 'مختلط' : 'أثري');
    }
    if (state.region !== 'all') parts.push(state.region);
    if (state.query) parts.push('بحث نشط');
    active.textContent = parts.length ? parts.join(' · ') : 'كل المواقع';
  }

  function updateVisible() {
    visibleItems = items.filter(itemMatches);
    cluster.clearLayers();
    cluster.addLayers(visibleItems.map(function (item) { return markers[item.id]; }));
    if (state.selected && !visibleItems.some(function (item) { return item.id === state.selected; })) closeDetail();
    renderList();
    updateResultText();
  }

  function fitVisible() {
    if (!visibleItems.length) return;
    var bounds = L.latLngBounds(visibleItems.map(function (item) { return [item.lat, item.lng]; }));
    if (visibleItems.length === 1) map.setView(bounds.getCenter(), 16, { animate: true });
    else map.fitBounds(bounds, { padding: [36, 36], maxZoom: 9, animate: true });
  }

  function initFilters() {
    var regionSelect = document.getElementById('monRegion');
    if (regionSelect) {
      (data.regions || []).forEach(function (region) {
        var option = document.createElement('option');
        option.value = region;
        option.textContent = region;
        regionSelect.appendChild(option);
      });
      regionSelect.addEventListener('change', function () {
        state.region = regionSelect.value;
        updateVisible();
        fitVisible();
      });
    }

    var search = document.getElementById('monSearch');
    var timer;
    if (search) search.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        state.query = normalize(search.value);
        updateVisible();
      }, 120);
    });

    document.querySelectorAll('.mon-status-filter button').forEach(function (button) {
      button.addEventListener('click', function () {
        state.status = button.getAttribute('data-status') || 'all';
        document.querySelectorAll('.mon-status-filter button').forEach(function (candidate) {
          candidate.setAttribute('aria-pressed', candidate === button ? 'true' : 'false');
        });
        updateVisible();
        fitVisible();
      });
    });

    var fitButton = document.getElementById('fitMap');
    if (fitButton) fitButton.addEventListener('click', fitVisible);
  }

  listHost.addEventListener('click', function (event) {
    var row = event.target.closest('.mon-row');
    if (!row) return;
    selectMonument(itemById(row.getAttribute('data-id')), true);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && state.selected) closeDetail(true);
  });

  var total = document.getElementById('summaryTotal');
  if (total) total.textContent = arabicNumber(items.length);
  initFilters();
  updateVisible();
  fitVisible();

  requestAnimationFrame(function () {
    map.invalidateSize();
    var hashItem = itemById(location.hash.replace(/^#/, ''));
    if (hashItem) selectMonument(hashItem, true);
  });
})();
