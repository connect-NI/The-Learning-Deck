/* ============================================================
   THE LEARNING DECK — script.js (complete rewrite)
   ============================================================ */

/* ── 1. CART MANAGEMENT (localStorage-based) ─────────────────── */
var Cart = {
  KEY: 'ld_cart',
  getItems: function () {
    try { return JSON.parse(localStorage.getItem(this.KEY) || '[]'); }
    catch (e) { return []; }
  },
  saveItems: function (items) {
    localStorage.setItem(this.KEY, JSON.stringify(items));
  },
  addItem: function (item) {
    var items = this.getItems();
    var existing = null;
    for (var i = 0; i < items.length; i++) {
      if (items[i].sessionId === item.sessionId) { existing = items[i]; break; }
    }
    if (existing) {
      existing.quantity += item.quantity;
      existing.subtotal = existing.quantity * existing.pricePerTicket;
    } else {
      item.id = 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
      item.subtotal = item.quantity * item.pricePerTicket;
      items.push(item);
    }
    this.saveItems(items);
    this.updateBadge();
  },
  removeItem: function (id) {
    var items = this.getItems().filter(function (i) { return i.id !== id; });
    this.saveItems(items);
    this.updateBadge();
    if (typeof window.renderCart === 'function') window.renderCart();
  },
  updateQty: function (id, delta) {
    var items = this.getItems();
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) {
        items[i].quantity = Math.max(1, items[i].quantity + delta);
        items[i].subtotal = items[i].quantity * items[i].pricePerTicket;
        break;
      }
    }
    this.saveItems(items);
    this.updateBadge();
    if (typeof window.renderCart === 'function') window.renderCart();
  },
  getCount: function () {
    return this.getItems().reduce(function (s, i) { return s + i.quantity; }, 0);
  },
  getTotal: function () {
    return this.getItems().reduce(function (s, i) { return s + i.subtotal; }, 0);
  },
  updateBadge: function () {
    var count = this.getCount();
    document.querySelectorAll('.cart-count').forEach(function (el) {
      el.textContent = count;
      el.style.display = count > 0 ? 'flex' : 'none';
    });
  }
};

/* ── 2. TOAST NOTIFICATION ──────────────────────────────────── */
function showToast(message, icon) {
  // Remove any existing toast
  var existing = document.getElementById('ld-toast');
  if (existing) existing.remove();

  var toast = document.createElement('div');
  toast.className = 'toast';
  toast.id = 'ld-toast';
  toast.innerHTML =
    '<span class="toast-icon">' + (icon || '✅') + '</span>' +
    '<span>' + message + '</span>';
  document.body.appendChild(toast);

  // Trigger show
  requestAnimationFrame(function () {
    requestAnimationFrame(function () { toast.classList.add('show'); });
  });

  // Auto hide after 3s
  setTimeout(function () {
    toast.classList.remove('show');
    setTimeout(function () { if (toast.parentNode) toast.remove(); }, 400);
  }, 3000);
}

/* ── 3. BOOKING WIDGET ───────────────────────────────────────── */
function initBookingWidget() {
  if (typeof COURSE_SESSIONS === 'undefined' || typeof COURSE_INFO === 'undefined') return;

  var state = {
    mode: 'online',
    city: null,
    sessionId: null,
    quantity: 1
  };

  function getCities() {
    var cities = [];
    COURSE_SESSIONS.forEach(function (s) {
      if (s.mode === 'offline' && s.city && cities.indexOf(s.city) === -1) {
        cities.push(s.city);
      }
    });
    return cities;
  }

  function getFilteredSessions() {
    return COURSE_SESSIONS.filter(function (s) {
      if (s.mode !== state.mode) return false;
      if (state.mode === 'offline' && state.city && s.city !== state.city) return false;
      return true;
    });
  }

  function spotsClass(n) {
    if (n < 5) return 'spots-danger';
    if (n < 10) return 'spots-warn';
    return 'spots-ok';
  }

  function spotsLabel(n) {
    if (n < 5) return 'Only ' + n + ' left!';
    if (n < 10) return n + ' remaining';
    return n + ' spots';
  }

  function renderCities() {
    var cityWrap = document.getElementById('bw-city-wrap');
    if (!cityWrap) return;
    if (state.mode !== 'offline') { cityWrap.style.display = 'none'; return; }
    cityWrap.style.display = '';
    var cities = getCities();
    var grid = document.getElementById('bw-city-grid');
    if (!grid) return;
    grid.innerHTML = '';
    cities.forEach(function (city) {
      var btn = document.createElement('button');
      btn.className = 'city-btn' + (state.city === city ? ' active' : '');
      btn.textContent = city;
      btn.addEventListener('click', function () {
        state.city = (state.city === city) ? null : city;
        state.sessionId = null;
        renderCities();
        renderSessions();
        renderQty();
        renderNote();
      });
      grid.appendChild(btn);
    });
  }

  function renderSessions() {
    var list = document.getElementById('bw-sessions-list');
    if (!list) return;
    var sessions = getFilteredSessions();
    if (sessions.length === 0) {
      list.innerHTML = '<div class="no-sessions">No sessions found. Try another filter.</div>';
      return;
    }
    list.innerHTML = '';
    sessions.forEach(function (s) {
      var isSelected = s.id === state.sessionId;
      var card = document.createElement('div');
      card.className = 'session-card' + (isSelected ? ' selected' : '');
      card.innerHTML =
        '<div class="session-card-left">' +
        '<div class="session-card-date">' + s.dateLabel + '</div>' +
        (s.city ? '<div class="session-card-city">📍 ' + s.city + '</div>' : '<div class="session-card-city">🎥 Online</div>') +
        '</div>' +
        '<span class="session-card-spots ' + spotsClass(s.spotsLeft) + '">' + spotsLabel(s.spotsLeft) + '</span>' +
        '<div class="session-radio"></div>';
      card.addEventListener('click', function () {
        state.sessionId = isSelected ? null : s.id;
        renderSessions();
        renderQty();
        renderNote();
      });
      list.appendChild(card);
    });
  }

  function renderQty() {
    var qtyRow = document.getElementById('bw-qty-row');
    if (!qtyRow) return;
    var qtyVal = document.getElementById('bw-qty-val');
    var qtyPrice = document.getElementById('bw-qty-price');
    var addBtn = document.getElementById('bw-add-btn');

    if (state.sessionId) {
      qtyRow.style.display = 'flex';
      if (qtyVal) qtyVal.textContent = state.quantity;
      if (qtyPrice) qtyPrice.textContent = '$' + (state.quantity * COURSE_INFO.pricePerTicket).toLocaleString();
      if (addBtn) addBtn.disabled = false;
    } else {
      qtyRow.style.display = 'none';
      if (addBtn) addBtn.disabled = true;
    }
    // Update total row
    var totalRow = document.getElementById('bw-total-row');
    if (totalRow && state.sessionId) {
      totalRow.style.display = 'flex';
      var total = state.quantity * COURSE_INFO.pricePerTicket;
      totalRow.innerHTML = '<span class="bw-total-row">Total: <strong>$' + total.toLocaleString() + ' USD</strong> <span style="font-size:.72rem;color:var(--text-muted);margin-left:6px">≈ ₮' + (total * 3600).toLocaleString() + ' MNT</span></span>';
    } else if (totalRow) {
      totalRow.style.display = 'none';
    }
  }

  function renderNote() {
    var note = document.getElementById('bw-note');
    if (!note) return;
    if (state.mode === 'online') {
      note.innerHTML = '🎥 <span>Zoom/Google Meet link will be emailed within 24 hours of booking.</span>';
    } else {
      note.innerHTML = '📍 <span>Venue address will be emailed within 24 hours of booking.</span>';
    }
  }

  // Mode toggle buttons
  document.querySelectorAll('.mode-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var newMode = this.getAttribute('data-mode');
      if (newMode === state.mode) return;
      state.mode = newMode;
      state.city = null;
      state.sessionId = null;
      document.querySelectorAll('.mode-btn').forEach(function (b) { b.classList.remove('active'); });
      this.classList.add('active');
      renderCities();
      renderSessions();
      renderQty();
      renderNote();
    });
  });

  // Qty buttons
  var qtyMinus = document.getElementById('bw-qty-minus');
  var qtyPlus = document.getElementById('bw-qty-plus');
  if (qtyMinus) {
    qtyMinus.addEventListener('click', function () {
      if (state.quantity > 1) { state.quantity--; renderQty(); }
    });
  }
  if (qtyPlus) {
    qtyPlus.addEventListener('click', function () {
      state.quantity++;
      renderQty();
    });
  }

  // Add to cart button
  var addBtn = document.getElementById('bw-add-btn');
  if (addBtn) {
    addBtn.addEventListener('click', function () {
      if (!state.sessionId) return;
      var session = null;
      for (var i = 0; i < COURSE_SESSIONS.length; i++) {
        if (COURSE_SESSIONS[i].id === state.sessionId) { session = COURSE_SESSIONS[i]; break; }
      }
      if (!session) return;

      Cart.addItem({
        sessionId: session.id,
        courseName: COURSE_INFO.name,
        courseId: COURSE_INFO.id,
        mode: session.mode,
        city: session.city || null,
        dateLabel: session.dateLabel,
        days: session.days,
        quantity: state.quantity,
        pricePerTicket: COURSE_INFO.pricePerTicket
      });

      showToast('Added to cart! 🎉', '🛒');
      // Reset selection
      state.sessionId = null;
      state.quantity = 1;
      renderSessions();
      renderQty();
    });
  }

  // Initial render
  renderCities();
  renderSessions();
  renderQty();
  renderNote();
}

/* ── 4. FAQ ACCORDION ────────────────────────────────────────── */
function initFaq() {
  document.querySelectorAll('.faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = this.closest('.faq-item');
      var wasOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(function (i) { i.classList.remove('open'); });
      if (!wasOpen) item.classList.add('open');
    });
  });
}

/* ── 5. CURRICULUM ACCORDION ────────────────────────────────── */
function initCurriculum() {
  document.querySelectorAll('.curric-header').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var block = this.closest('.curric-block');
      var wasOpen = block.classList.contains('open');
      // Optional: close others
      // document.querySelectorAll('.curric-block.open').forEach(function(b){b.classList.remove('open');});
      block.classList.toggle('open');
    });
  });
  // Open first by default
  var first = document.querySelector('.curric-block');
  if (first) first.classList.add('open');
}

/* ── 6. LANGUAGE SYSTEM ──────────────────────────────────────── */
var Lang = (function () {
  var STORAGE_KEY = 'ld_lang';

  var T = {
    mn: {
      /* nav top level */
      'Our Courses':   'Манай Хичээлүүд',
      'Why Us?':       'Яагаад Бид?',
      'Resources':     'Эх Сурвалж',
      'Pricing':       'Үнэ',
      'Book a Demo':   'Демо Захиалах',
      '🌐 EN ▾':       '🌐 MN ▾',
      /* course categories */
      'Skills for Business':    'Бизнесийн Хичээлүүд',
      '7 Programs':             '7 Хөтөлбөр',
      'Skills for Individuals': 'Хувь Хүний Хичээлүүд',
      '8 Programs':             '8 Хөтөлбөр',
      'Tailor a Course':        'Хичээл Тохируулах',
      /* B2B courses */
      'Leadership & Change Management':       'Манлайлал ба Өөрчлөлтийн Менежмент',
      'Agile Transformation':                 'Agile Хувиргалт',
      'Corporate Data Strategy & BI':         'Корпорейт Өгөгдлийн Стратеги ба BI',
      'Digital Transformation Strategy':      'Дижитал Хувиргалтын Стратеги',
      'AI Integration in Business':           'Бизнест AI Нэвтрүүлэх',
      'Project Management for Teams':         'Багийн Төслийн Менежмент',
      'Corporate Communication & Influence':  'Корпорейт Харилцаа ба Нөлөөлөл',
      /* B2C courses */
      'PMP — Project Management Professional': 'PMP — Төслийн Менежментийн Мэргэжилтэн',
      'PRINCE2 Foundation & Practitioner':     'PRINCE2 Суурь ба Дадлагажигч',
      'Certified Business Analyst':            'Гэрчилгээт Бизнес Аналитик',
      'AI Prompting & Automation':             'AI Хэрэглэлт ба Автоматжуулалт',
      'Social Media Marketing':                'Социал Медиа Маркетинг',
      'Scrum Master Certification':            'Scrum Мастер Гэрчилгээ',
      'Change Management Professional':        'Өөрчлөлтийн Менежментийн Мэргэжилтэн',
      'Digital Marketing Strategy':            'Дижитал Маркетингийн Стратеги',
      /* resources */
      'Customer Stories': 'Үйлчлүүлэгчдийн Түүхүүд',
      'Course Templates': 'Хичээлийн Загварууд',
      'Help Center':      'Тусламжийн Төв',
      'Knowledge Hub':    'Мэдлэгийн Төв',
      'FAQ':              'Түгээмэл Асуултууд',
    },
    ru: {
      'Our Courses':   'Курсы',
      'Why Us?':       'Почему мы?',
      'Resources':     'Ресурсы',
      'Pricing':       'Цены',
      'Book a Demo':   'Демо',
      '🌐 EN ▾':       '🌐 RU ▾',
      'Skills for Business':    'Для бизнеса',
      '7 Programs':             '7 программ',
      'Skills for Individuals': 'Для физических лиц',
      '8 Programs':             '8 программ',
      'Tailor a Course':        'Подобрать курс',
      'Leadership & Change Management':       'Лидерство и управление изменениями',
      'Agile Transformation':                 'Agile-трансформация',
      'Corporate Data Strategy & BI':         'Стратегия корпоративных данных и BI',
      'Digital Transformation Strategy':      'Стратегия цифровой трансформации',
      'AI Integration in Business':           'Интеграция ИИ в бизнес',
      'Project Management for Teams':         'Управление проектами для команд',
      'Corporate Communication & Influence':  'Корпоративные коммуникации и влияние',
      'PMP — Project Management Professional': 'PMP — Специалист по управлению проектами',
      'PRINCE2 Foundation & Practitioner':     'PRINCE2 Основы и Практик',
      'Certified Business Analyst':            'Сертифицированный бизнес-аналитик',
      'AI Prompting & Automation':             'AI-подсказки и автоматизация',
      'Social Media Marketing':                'Маркетинг в социальных сетях',
      'Scrum Master Certification':            'Сертификация Scrum Master',
      'Change Management Professional':        'Специалист по управлению изменениями',
      'Digital Marketing Strategy':            'Стратегия цифрового маркетинга',
      'Customer Stories': 'Истории клиентов',
      'Course Templates': 'Шаблоны курсов',
      'Help Center':      'Центр помощи',
      'Knowledge Hub':    'База знаний',
      'FAQ':              'ЧаВО',
    }
  };

  /* Snapshot the English text of every non-empty text node in the nav.
     Skips the lang-dropdown buttons so they always show in their native script. */
  function storeOriginals(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var node;
    while (node = walker.nextNode()) {
      var trimmed = node.nodeValue.trim();
      if (!trimmed) continue;
      var parent = node.parentNode;
      var inLangMenu = parent && parent.nodeType === 1 && parent.closest && parent.closest('.lang-dropdown');
      if (inLangMenu) continue;
      node._origEn        = node.nodeValue;   /* full value incl. whitespace */
      node._origEnTrimmed = trimmed;
    }
  }

  /* Replace every tagged text node with the target language (or restore English). */
  function apply(lang) {
    var t = (lang !== 'en') ? (T[lang] || {}) : {};
    var nav = document.querySelector('.nav');
    if (!nav) return;

    var walker = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [];
    var node;
    while (node = walker.nextNode()) { nodes.push(node); }

    nodes.forEach(function (node) {
      if (!node._origEn) return;                            /* untagged = skip */
      var orig       = node._origEnTrimmed;
      var translated = t[orig] !== undefined ? t[orig] : orig;
      node.nodeValue = node._origEn.replace(orig, translated);
    });

    localStorage.setItem(STORAGE_KEY, lang);
  }

  function getSaved() { return localStorage.getItem(STORAGE_KEY) || 'en'; }

  return { storeOriginals: storeOriginals, apply: apply, getSaved: getSaved };
}());

/* ── 6b. LANGUAGE DROPDOWN ───────────────────────────────────── */
function initLangDropdown() {
  document.querySelectorAll('.lang-wrap').forEach(function (wrap) {
    /* Toggle open/close */
    var trigger = wrap.querySelector('button');
    if (!trigger) return;
    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      var isActive = wrap.classList.contains('active');
      document.querySelectorAll('.lang-wrap.active').forEach(function (w) { w.classList.remove('active'); });
      if (!isActive) wrap.classList.add('active');
    });

    /* Language selection */
    wrap.querySelectorAll('.lang-dropdown button').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var text = this.textContent;
        var lang = text.indexOf('Монгол') !== -1 ? 'mn'
                 : text.indexOf('Русский') !== -1 ? 'ru'
                 : 'en';
        Lang.apply(lang);
        document.querySelectorAll('.lang-wrap.active').forEach(function (w) { w.classList.remove('active'); });
      });
    });
  });

  document.addEventListener('click', function () {
    document.querySelectorAll('.lang-wrap.active').forEach(function (w) { w.classList.remove('active'); });
  });
}

/* ── 6b. NAV ITEM DROPDOWNS (Why Us?, etc.) ──────────────────── */
function initNavDropdowns() {
  document.querySelectorAll('.nav-item').forEach(function (item) {
    var trigger = item.querySelector('.nav-item-trigger');
    if (!trigger) return;
    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      var isOpen = item.classList.contains('open');
      document.querySelectorAll('.nav-item.open').forEach(function (i) { i.classList.remove('open'); });
      if (!isOpen) item.classList.add('open');
    });
  });
  document.addEventListener('click', function () {
    document.querySelectorAll('.nav-item.open').forEach(function (i) { i.classList.remove('open'); });
  });
}

/* ── 7. HOMEPAGE COURSE TABS ─────────────────────────────────── */
function initCourseTabs() {
  var tabs = document.querySelectorAll('.courses-tab-btn');
  var panels = document.querySelectorAll('.courses-tab-panel');
  if (!tabs.length) return;
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var target = this.getAttribute('data-tab');
      tabs.forEach(function (t) { t.classList.remove('active'); });
      panels.forEach(function (p) { p.classList.remove('active'); });
      this.classList.add('active');
      var panel = document.getElementById('tab-' + target);
      if (panel) panel.classList.add('active');
    });
  });
}

/* ── 8. SCROLL ANIMATIONS ────────────────────────────────────── */
function initScrollAnimations() {
  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll('.anim').forEach(function (el) {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        e.target.style.opacity = '1';
        e.target.style.transform = 'translateY(0)';
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.anim').forEach(function (el) {
    el.style.opacity = '0';
    el.style.transform = 'translateY(24px)';
    el.style.transition = 'opacity .55s ease, transform .55s ease';
    io.observe(el);
  });
}

/* ── 9. CART PAGE RENDER ─────────────────────────────────────── */
window.renderCart = function () {
  var container = document.getElementById('cart-items-container');
  var summaryContainer = document.getElementById('cart-summary-container');
  if (!container) return;

  var items = Cart.getItems();

  if (items.length === 0) {
    container.innerHTML =
      '<div class="empty-cart">' +
      '<div class="empty-cart-icon">🛒</div>' +
      '<h2>Your cart is empty</h2>' +
      '<p>You haven\'t added any sessions yet.</p>' +
      '<a href="b2c.html" class="btn-primary">Browse Courses →</a>' +
      '</div>';
    if (summaryContainer) summaryContainer.innerHTML = '';
    return;
  }

  // Course accent colors map
  var accentMap = {
    'pmp': '#3B82F6',
    'prince2': '#8B5CF6',
    'ba': '#14B8A6',
    'ai-prompting': '#F97316',
    'smm': '#EC4899'
  };

  // Render items
  var html = '';
  items.forEach(function (item) {
    var accent = accentMap[item.courseId] || '#4F46E5';
    var modeLabel = item.mode === 'online' ? 'Online' : 'Offline — ' + item.city;
    var modeBg = item.mode === 'online' ? 'rgba(16,185,129,.1)' : 'rgba(79,70,229,.1)';
    var modeColor = item.mode === 'online' ? '#059669' : '#4F46E5';
    var initials = item.courseName.split(' ').slice(0, 2).map(function(w){return w[0];}).join('');
    html +=
      '<div class="cart-item" id="ci-' + item.id + '">' +
      '<div class="cart-item-img" style="background:' + accent + '">' + initials + '</div>' +
      '<div class="cart-item-info">' +
      '<div class="cart-item-name">' + item.courseName + '</div>' +
      '<span class="cart-item-mode-badge" style="background:' + modeBg + ';color:' + modeColor + '">' + modeLabel + '</span>' +
      '<div class="cart-item-meta">' +
      '📅 ' + item.dateLabel + ' &nbsp;·&nbsp; ⏱ ' + item.days + ' days' +
      '</div>' +
      '<div class="cart-item-actions">' +
      '<button class="qty-btn" onclick="Cart.updateQty(\'' + item.id + '\', -1)">−</button>' +
      '<span class="qty-val">' + item.quantity + '</span>' +
      '<button class="qty-btn" onclick="Cart.updateQty(\'' + item.id + '\', 1)">+</button>' +
      '<span style="font-size:.8rem;color:var(--text-muted);margin-left:4px">ticket' + (item.quantity > 1 ? 's' : '') + '</span>' +
      '<button class="remove-btn" onclick="Cart.removeItem(\'' + item.id + '\')">Remove</button>' +
      '</div>' +
      '</div>' +
      '<div class="cart-item-price">' +
      '$' + item.subtotal.toLocaleString() +
      '<span class="price-mnt">≈ ₮' + (item.subtotal * 3600).toLocaleString() + '</span>' +
      '</div>' +
      '</div>';
  });
  container.innerHTML = html;

  // Render summary
  if (summaryContainer) {
    var total = Cart.getTotal();
    var summaryRows = '';
    items.forEach(function (item) {
      summaryRows +=
        '<div class="summary-row">' +
        '<span class="sr-label">' + item.courseName + ' × ' + item.quantity + '</span>' +
        '<span class="sr-val">$' + item.subtotal.toLocaleString() + '</span>' +
        '</div>';
    });
    summaryContainer.innerHTML =
      '<div class="cart-summary">' +
      '<h3>Order Summary</h3>' +
      '<div class="summary-rows">' + summaryRows + '</div>' +
      '<div class="summary-total">' +
      '<span class="st-label">Total (USD)</span>' +
      '<span class="st-val">$' + total.toLocaleString() + '</span>' +
      '</div>' +
      '<div class="summary-mnt">≈ ₮' + (total * 3600).toLocaleString() + ' MNT</div>' +
      '<button class="checkout-btn" onclick="proceedCheckout()">Proceed to Checkout →</button>' +
      '<a href="b2c.html" class="continue-link">← Continue Shopping</a>' +
      '<div class="checkout-note">After payment confirmation, you will receive your Zoom/Google Meet link (online) or venue address (offline) via email within 24 hours.</div>' +
      '</div>';
  }
};

function proceedCheckout() {
  var items = Cart.getItems();
  if (!items.length) return;
  var total = Cart.getTotal();
  var msg = '🎉 Thank you for your order!\n\nOrder Summary:\n';
  items.forEach(function (item) {
    msg += '• ' + item.courseName + ' (' + item.dateLabel + ') × ' + item.quantity + ' = $' + item.subtotal + '\n';
  });
  msg += '\nTotal: $' + total + ' USD';
  msg += '\n\nIn a live app, you would now be redirected to the payment gateway.\n\nYou will receive your session details via email within 24 hours of payment confirmation.';
  alert(msg);
}

/* ── 10. INIT ON DOM READY ───────────────────────────────────── */
document.addEventListener('DOMContentLoaded', function () {
  Cart.updateBadge();

  /* Language: snapshot English originals first, then restore saved preference */
  var nav = document.querySelector('.nav');
  if (nav) {
    Lang.storeOriginals(nav);
    var savedLang = Lang.getSaved();
    if (savedLang !== 'en') Lang.apply(savedLang);
  }

  initFaq();
  initLangDropdown();
  initNavDropdowns();
  initCourseTabs();
  initScrollAnimations();
  initCurriculum();
  initBookingWidget();
  if (document.getElementById('cart-items-container')) {
    window.renderCart();
  }
});
