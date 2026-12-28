/*!
 * core.js — 多绘本状态、积分与宠物规则、路由与通用 UI
 */
(function () {
  'use strict';

  var BOOK_ORDER = ['mercy-watson-01', 'mercy-watson-02', 'mercy-watson-04', 'mercy-watson-05', 'mercy-watson-06'];
  var BOOKS = window.PB_BOOKS || {};
  var STORAGE_KEY = 'pb_english_state_v2';
  var DAY = 86400000;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function hashStr(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function shuffleSeeded(arr, seed) {
    var a = arr.slice(), s = (seed >>> 0) || 1;
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function startOfDay(ts) { var d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function addDays(ts, n) { return ts + n * DAY; }
  function fmtDate(ts, withWeek) {
    if (ts == null) return '—';
    var d = new Date(ts);
    var s = (d.getMonth() + 1) + '月' + d.getDate() + '日';
    if (withWeek) s += '（周' + '日一二三四五六'[d.getDay()] + '）';
    return s;
  }
  function fmtDateTime(ts) {
    if (ts == null) return '—';
    var d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    return Math.floor(sec / 60) + ':' + pad2(sec % 60);
  }
  function normalizeAnswer(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
  }
  function normalizeLoose(s) {
    return normalizeAnswer(s).replace(/[.,!?;:"“”()\-—–]/g, '').replace(/\s+/g, ' ').trim();
  }
  function wordKey(raw) { var s = String(raw || '').toLowerCase(); if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return s.replace(/[’']/g, '').replace(/[^a-z0-9]/g, ''); }

  /* ============================================================
   * 宠物与食物定义
   * ============================================================ */
  var PET_TYPES = {
    pig: {
      id: 'pig', name: '梅西猪', emoji: '🐷', desc: '爱吃黄油吐司的小猪，圆滚滚最可爱',
      titles: ['小猪宝宝', '贪吃小猪', '吐司小达人', '快乐跟屁虫', '猪猪小勇士', '猪猪小明星', '猪猪小学者', '猪猪大英雄', '猪猪传奇', '绘本守护者', '全能猪猪王'],
      lines: ['哼哼！今天也要一起读绘本吗？', '闻到黄油吐司的香味啦～', '读得真棒，给你一个大大的拥抱！', '肚子咕咕叫了，想吃点好吃的…', '我们是最好的朋友！']
    },
    cat: {
      id: 'cat', name: '咪咪猫', emoji: '🐱', desc: '爱撒娇的小猫咪，喜欢趴在书页上',
      titles: ['奶喵宝宝', '撒娇小猫', '毛线球玩家', '窗台小懒猫', '机灵小猫咪', '书房小主人', '故事小听众', '勇敢猫队长', '星光魔术猫', '绘本守护猫', '全能猫大王'],
      lines: ['喵～今天读哪一页？', '蹭蹭你，学习辛苦啦！', '这个故事真好听，再读一遍嘛～', '喵呜…肚子有点饿了。', '你读书的时候，我就在旁边陪你。']
    },
    dog: {
      id: 'dog', name: '旺旺狗', emoji: '🐶', desc: '元气满满的小狗，最爱出门撒欢',
      titles: ['奶狗宝宝', '摇尾巴小狗', '接球小能手', '元气跟屁虫', '勇敢小狗狗', '阳光小明星', '聪明小学者', '飞毛腿英雄', '传奇小猎犬', '绘本守护犬', '全能狗队长'],
      lines: ['汪汪！一起学习吧！', '尾巴摇起来啦，好开心！', '你太厉害了，给你点个赞！', '汪…想吃肉肉了。', '不管读多久，我都陪着你！']
    },
    dino: {
      id: 'dino', name: '咕噜龙', emoji: '🦖', desc: '从绘本书里钻出来的小恐龙，好奇心超强',
      titles: ['恐龙蛋', '刚孵出的小龙', '好奇小恐龙', '爱看书的小龙', '喷火小勇士', '故事收藏家', '知识小恐龙', '远古小英雄', '星光巨龙', '绘本守护龙', '全能恐龙大王'],
      lines: ['吼～今天学点什么新东西？', '我第一次读到这么有趣的故事！', '哇，你越来越厉害了！', '咕噜咕噜…肚子饿了。', '明天也要一起读书哦！']
    }
  };
  var FOODS = [
    { id: 'cookie', name: '香脆小饼干', emoji: '🍪', price: 2, exp: 6, fullness: 10, desc: '入门小零食，便宜又开心' },
    { id: 'carrot', name: '甜甜胡萝卜', emoji: '🥕', price: 3, exp: 10, fullness: 16, desc: '健康满满，宠物爱吃' },
    { id: 'fish', name: '鲜香小鱼干', emoji: '🐟', price: 5, exp: 18, fullness: 24, desc: '香喷喷的营养加餐' },
    { id: 'meal', name: '豪华大餐', emoji: '🍱', price: 8, exp: 32, fullness: 36, desc: '成长值超高的一顿大餐' },
    { id: 'cake', name: '魔法蛋糕', emoji: '🎂', price: 12, exp: 50, fullness: 45, desc: '传说中的升级神器' }
  ];
  var FOOD_MAP = {};
  FOODS.forEach(function (f) { FOOD_MAP[f.id] = f; });
  var PET_MAX_LEVEL = 12;

  /* ============================================================
   * 状态
   * ============================================================ */
  function defaultBookState() {
    return {
      pagesVisited: {}, lastPage: null, practiced: {}, vocab: {},
      quiz: { best: null, attempts: [] },
      workbook: { values: {}, checks: {}, reveals: {}, choices: {} },
      knowledgePractice: {}, readCount: 0, firstReadAt: null, lastReadAt: null,
      completed: false, awarded: {}
    };
  }
  function defaultState() {
    return {
      version: 2, activeBookId: null, stars: 0, ledger: [], books: {},
      mistakes: { quiz: {}, workbook: {}, words: {} },
      pet: { activeId: 'pig', inventory: { cookie: 0, carrot: 0, fish: 0, meal: 0, cake: 0 }, pets: {} },
      sessions: [], settings: { showZh: false }
    };
  }
  function loadState() {
    var base = defaultState();
    try {
      var raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (raw && raw.version === 2) {
        base.activeBookId = raw.activeBookId && BOOKS[raw.activeBookId] ? raw.activeBookId : null;
        base.stars = Number(raw.stars) || 0;
        base.ledger = Array.isArray(raw.ledger) ? raw.ledger.slice(0, 100) : [];
        base.books = raw.books || {};
        base.mistakes = {
          quiz: (raw.mistakes && raw.mistakes.quiz) || {},
          workbook: (raw.mistakes && raw.mistakes.workbook) || {},
          words: (raw.mistakes && raw.mistakes.words) || {}
        };
        if (raw.pet) {
          base.pet.activeId = PET_TYPES[raw.pet.activeId] ? raw.pet.activeId : 'pig';
          base.pet.inventory = Object.assign({ cookie: 0, carrot: 0, fish: 0, meal: 0, cake: 0 }, raw.pet.inventory || {});
          base.pet.pets = raw.pet.pets || {};
        }
        base.sessions = Array.isArray(raw.sessions) ? raw.sessions : [];
        if (raw.settings) base.settings = Object.assign({ showZh: false }, raw.settings);
      }
    } catch (e) { /* 忽略损坏的本地数据 */ }
    Object.keys(base.books).forEach(function (id) {
      var d = defaultBookState(), b = base.books[id] || {};
      Object.keys(b).forEach(function (k) { d[k] = b[k]; });
      d.workbook = Object.assign({ values: {}, checks: {}, reveals: {}, choices: {} }, b.workbook || {});
      d.quiz = Object.assign({ best: null, attempts: [] }, b.quiz || {});
      base.books[id] = d;
    });
    return base;
  }
  var state = loadState();
  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { } }
  function currentBook() { return state.activeBookId ? BOOKS[state.activeBookId] : null; }
  function bookState(bookId) {
    bookId = bookId || state.activeBookId;
    if (!bookId || !BOOKS[bookId]) return null;
    if (!state.books[bookId]) state.books[bookId] = defaultBookState();
    return state.books[bookId];
  }
  function logSession(s) {
    s = Object.assign({}, s); s.id = 's' + Date.now() + Math.random().toString(36).slice(2, 6); s.at = s.at || Date.now();
    state.sessions.unshift(s); if (state.sessions.length > 80) state.sessions.length = 80;
  }

  /* ============================================================
   * 积分
   * ============================================================ */
  function updateStarsUI(pulse) {
    $$('.js-stars').forEach(function (el) { el.textContent = state.stars; });
    if (pulse) {
      $$('.stars-chip').forEach(function (el) {
        el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
      });
    }
  }
  function addLedger(n, reason, icon) {
    state.ledger.unshift({ at: Date.now(), n: n, reason: reason, icon: icon || '⭐' });
    if (state.ledger.length > 100) state.ledger.length = 100;
  }
  function addStars(n, reason, icon) {
    if (!n) return;
    state.stars += n; addLedger(n, reason, icon); save(); updateStarsUI(true);
  }
  function spendStars(n, reason, icon) {
    if (state.stars < n) return false;
    state.stars -= n; addLedger(-n, reason || '消费积分', icon || '🛒'); save(); updateStarsUI(true); return true;
  }
  /** 同一奖励只发一次：guardKey 记录在对应绘本的 awarded 里 */
  function awardOnce(bookId, guardKey, n, reason, icon) {
    var bs = bookState(bookId); if (!bs) return false;
    if (bs.awarded[guardKey]) return false;
    bs.awarded[guardKey] = Date.now();
    addStars(n, reason, icon);
    return true;
  }

  /* ============================================================
   * 宠物
   * ============================================================ */
  function petNeed(level) { return 20 + (level - 1) * 10; }
  function activePetType() { return PET_TYPES[state.pet.activeId] || PET_TYPES.pig; }
  function ensurePet(id) {
    id = id || state.pet.activeId;
    if (!state.pet.pets[id]) state.pet.pets[id] = { level: 1, exp: 0, fullness: 70, lastTick: Date.now(), adoptedAt: Date.now() };
    return state.pet.pets[id];
  }
  function tickPets() {
    var now = Date.now(), changed = false;
    Object.keys(state.pet.pets).forEach(function (id) {
      var p = state.pet.pets[id];
      if (!p.lastTick) { p.lastTick = now; return; }
      var steps = Math.floor((now - p.lastTick) / (30 * 60000));
      if (steps > 0) { p.fullness = Math.max(0, p.fullness - steps * 8); p.lastTick += steps * 30 * 60000; changed = true; }
    });
    if (changed) save();
  }
  function petTitle(type, level) { return type.titles[Math.min(type.titles.length - 1, Math.max(0, level - 1))]; }
  function buyFood(foodId) {
    var f = FOOD_MAP[foodId]; if (!f) return { ok: false, msg: '没有这种食物' };
    if (state.stars < f.price) return { ok: false, msg: '积分不够啦，去学习赚积分吧！' };
    spendStars(f.price, '购买 ' + f.name, f.emoji);
    state.pet.inventory[foodId] = (state.pet.inventory[foodId] || 0) + 1;
    save();
    return { ok: true, food: f };
  }
  function feedPet(foodId) {
    tickPets();
    var f = FOOD_MAP[foodId]; if (!f) return { ok: false, msg: '没有这种食物' };
    if ((state.pet.inventory[foodId] || 0) <= 0) return { ok: false, msg: '背包里没有这个食物，先去小铺买一份吧。' };
    var pet = ensurePet(); var need = petNeed(pet.level);
    if (pet.level >= PET_MAX_LEVEL && pet.exp >= need) return { ok: false, msg: '宠物已经满级啦，真是了不起！' };
    state.pet.inventory[foodId] -= 1;
    var before = pet.exp;
    pet.fullness = Math.min(100, pet.fullness + f.fullness);
    pet.exp = Math.min(need, pet.exp + f.exp);
    pet.lastTick = Date.now();
    save();
    return { ok: true, food: f, gained: pet.exp - before, ready: pet.exp >= need && pet.level < PET_MAX_LEVEL, need: need };
  }
  function upgradePet() {
    tickPets();
    var pet = ensurePet(); var need = petNeed(pet.level);
    if (pet.exp < need) return { ok: false, msg: '成长值还没满，再喂一些食物吧。' };
    if (pet.level >= PET_MAX_LEVEL) return { ok: false, msg: '已经达到最高等级啦！' };
    pet.level += 1; pet.exp -= need; save();
    addStars(2, '宠物升级奖励', '🎉');
    return { ok: true, level: pet.level, type: activePetType() };
  }

  /* ============================================================
   * 通用 UI
   * ============================================================ */
  var toastTimer = null;
  function toast(msg, opts) {
    opts = opts || {};
    var el = document.getElementById('toast'); if (!el) return;
    el.innerHTML = (opts.icon ? '<span class="toast-ico">' + opts.icon + '</span>' : '') + '<span>' + esc(msg) + '</span>';
    el.classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, opts.duration || 2600);
  }
  function openModal(html, opts) {
    opts = opts || {};
    var root = document.getElementById('modal-root');
    root.innerHTML = '<div class="modal-overlay" data-overlay="1"><div class="modal ' + (opts.className || '') + '" role="dialog" aria-modal="true">' +
      (opts.closable === false ? '' : '<button class="modal-x" type="button" data-close="1" aria-label="关闭">✕</button>') +
      '<div class="modal-body">' + html + '</div></div></div>';
    root.classList.add('open'); document.body.classList.add('modal-open');
    var f = root.querySelector('[data-autofocus]') || root.querySelector('.modal-x');
    if (f && f.focus) setTimeout(function () { try { f.focus(); } catch (e) { } }, 30);
    if (typeof opts.onOpen === 'function') opts.onOpen(root);
  }
  function closeModal() {
    var root = document.getElementById('modal-root'); if (!root) return;
    root.classList.remove('open'); root.innerHTML = ''; document.body.classList.remove('modal-open');
  }
  function isModalOpen() { var r = document.getElementById('modal-root'); return r && r.classList.contains('open'); }
  function confetti(n) {
    n = n || 36;
    var wrap = document.createElement('div'); wrap.className = 'confetti-layer';
    var colors = ['#FF7A9E', '#FFC94A', '#1FA9A1', '#7C6BF2', '#FF9F5A', '#58C48F'];
    for (var i = 0; i < n; i++) {
      var s = document.createElement('i'); s.style.left = (Math.random() * 100) + '%'; s.style.background = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * 0.45) + 's'; s.style.animationDuration = (1.5 + Math.random() * 1.2) + 's';
      s.style.width = (7 + Math.random() * 7) + 'px'; s.style.height = (10 + Math.random() * 10) + 'px';
      wrap.appendChild(s);
    }
    document.body.appendChild(wrap); setTimeout(function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, 3200);
  }

  /* ============================================================
   * 音频 / 发音
   * ============================================================ */
  var oneShot = null;
  function playOneShot(src, onEnded) {
    stopOneShot();
    try {
      oneShot = new Audio(src);
      oneShot.addEventListener('ended', function () { if (typeof onEnded === 'function') onEnded(); });
      oneShot.addEventListener('error', function () { toast('音频加载失败，请检查网络或刷新页面。', { icon: '⚠️' }); });
      var p = oneShot.play(); if (p && p.catch) p.catch(function () { toast('请再点一次播放按钮。', { icon: '🔊' }); });
    } catch (e) { toast('当前浏览器无法播放音频。', { icon: '⚠️' }); }
  }
  function stopOneShot() { if (oneShot) { try { oneShot.pause(); oneShot.currentTime = 0; } catch (e) { } oneShot = null; } }
  function speakWord(text) {
    if (!('speechSynthesis' in window)) { toast('可以点范读听整句发音。', { icon: '🔊' }); return; }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text)); u.lang = 'en-US'; u.rate = 0.8;
      var voices = window.speechSynthesis.getVoices() || [];
      var v = voices.filter(function (x) { return /^en[-_]US/i.test(x.lang); })[0] || voices.filter(function (x) { return /^en/i.test(x.lang); })[0];
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch (e) { }
  }
  /** 点读任意单词：优先使用预生成的单词音频 */
  function playWord(book, raw) {
    if (!raw) return;
    var k = wordKey(raw), src = book && book.wordAudio ? book.wordAudio[k] : null;
    if (src) playOneShot(src); else speakWord(String(raw).replace(/[’']s$/, 's'));
  }

  /* ============================================================
   * 路由与页头
   * ============================================================ */
  var routes = {}, currentRoute = null;
  function register(name, def) { routes[name] = def; }
  function parseHash() {
    var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0].trim();
    return routes[h] ? h : null;
  }
  function setActiveBook(id) {
    if (!BOOKS[id]) return null;
    state.activeBookId = id; save();
    PB.BOOK_ID = id; PB.BOOK = BOOKS[id];
    PB.KNOWLEDGE = (window.PB_KNOWLEDGE && window.PB_KNOWLEDGE[id]) || null;
    PB.WORKBOOK = (window.PB_WORKBOOK && window.PB_WORKBOOK[id]) || null;
    updateBookTabs();
    return PB.BOOK;
  }
  function isLite(book) { return !book || book.full === false; }
  function allowedRoute(route) {
    if (route.indexOf('book/') === 0) {
      var b = currentBook(); if (!b) return false;
      if (isLite(b)) return route === 'book/home' || route === 'book/read';
    }
    return true;
  }
  function navigate(route) {
    if (!routes[route]) route = 'library';
    if (!allowedRoute(route)) { toast(isLite(currentBook()) ? '这本书的该模块正在整理中，先看看翻阅版吧！' : '请先选择一本绘本。', { icon: '📚' }); route = currentBook() ? 'book/home' : 'library'; }
    var target = '#/' + route;
    if (location.hash === target) showRoute(route); else location.hash = target;
  }
  function countBookMistakes(bookId) {
    var m = state.mistakes, n = 0;
    Object.keys(m.quiz).forEach(function (k) { if (m.quiz[k].bookId === bookId) n++; });
    Object.keys(m.workbook).forEach(function (k) { if (m.workbook[k].bookId === bookId) n++; });
    Object.keys(m.words).forEach(function (k) { if (m.words[k].bookId === bookId) n++; });
    return n;
  }
  function updateBookTabs() {
    var box = document.getElementById('book-tabs'); if (!box) return;
    var b = currentBook();
    if (!b || !currentRoute || currentRoute.indexOf('book/') !== 0) { box.hidden = true; box.innerHTML = ''; document.body.classList.remove('has-book-tabs'); return; }
    box.hidden = false; document.body.classList.add('has-book-tabs');
    var tabs = [['book/home', '🏠', '绘本首页']];
    if (isLite(b)) { tabs.push(['book/read', '📖', '翻阅绘本']); }
    else { tabs.push(['book/read', '📖', '跟读绘本'], ['book/vocab', '🔤', '单词学习'], ['book/quiz', '🏆', '闯关测验'], ['book/mistakes', '📕', '错题集'], ['book/knowledge', '🗺️', '知识清单'], ['book/workbook', '✏️', '能力手册']); }
    var wrongCount = countBookMistakes(b.id);
    box.innerHTML = '<div class="book-tabs-inner">' +
      '<button type="button" class="book-crumb" data-go="book/home" title="返回这本书的首页"><span class="bc-dot"></span><span class="bc-title">' + esc(b.titleZh || b.title) + '</span><span class="bc-series">' + esc(b.series) + '</span></button>' +
      '<nav class="book-tab-nav" aria-label="绘本学习导航">' + tabs.map(function (t) {
        var on = currentRoute === t[0];
        return '<a href="#/' + t[0] + '" class="book-tab' + (on ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + ' <span>' + t[2] + '</span>' + (t[0] === 'book/mistakes' && wrongCount ? '<i class="tab-badge">' + wrongCount + '</i>' : '') + '</a>';
      }).join('') + '</nav></div>';
  }
  function showRoute(route) {
    if (!routes[route]) route = 'library';
    if (!allowedRoute(route)) {
      toast(currentBook() ? '这本书的该模块正在整理中，先看看翻阅版吧！' : '请先选择一本绘本。', { icon: '📚' });
      route = currentBook() ? 'book/home' : 'library';
      try { history.replaceState(null, '', '#/' + route); } catch (e) { }
    }
    if (currentRoute && routes[currentRoute] && typeof routes[currentRoute].leave === 'function') {
      try { routes[currentRoute].leave(); } catch (e) { console.warn(e); }
    }
    stopOneShot(); if (isModalOpen()) closeModal();
    currentRoute = route;
    $$('.view').forEach(function (v) { v.hidden = true; v.classList.remove('active'); });
    var el = document.getElementById('view-' + route.replace('/', '-'));
    if (el) { el.hidden = false; el.classList.add('active'); }
    $$('.global-nav .nav-link').forEach(function (a) {
      var on = a.getAttribute('data-nav') === route;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    updateBookTabs();
    window.scrollTo(0, 0);
    try { routes[route].render(el); } catch (e) {
      console.error(e);
      el.innerHTML = '<div class="card error-card"><h2>页面加载出了点小问题</h2><p>' + esc(e.message) + '</p><button class="btn btn-primary" data-go="library">返回书架</button></div>';
    }
    updateStarsUI(false);
  }

  /* ============================================================
   * 事件委托 & 启动
   * ============================================================ */
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var overlay = e.target.closest('[data-overlay]');
    if (overlay && e.target === overlay) { closeModal(); return; }
    var closer = e.target.closest('[data-close]');
    if (closer) { var goAfter = closer.getAttribute('data-go'); closeModal(); if (goAfter) navigate(goAfter); return; }
    var go = e.target.closest('[data-go]');
    if (go) { if (isModalOpen()) closeModal(); navigate(go.getAttribute('data-go')); return; }
    var bookBtn = e.target.closest('[data-open-book]');
    if (bookBtn) { openBook(bookBtn.getAttribute('data-open-book')); }
  });
  function openBook(id) {
    if (!BOOKS[id]) return;
    setActiveBook(id);
    navigate('book/home');
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isModalOpen()) closeModal(); });
  window.addEventListener('hashchange', function () {
    var r = parseHash();
    if (!r) { location.replace('#/library'); return; }
    showRoute(r);
  });

  function boot() {
    if (state.activeBookId && BOOKS[state.activeBookId]) setActiveBook(state.activeBookId);
    tickPets();
    var initial = parseHash();
    if (!initial) { initial = 'library'; try { history.replaceState(null, '', '#/library'); } catch (e) { location.hash = '#/library'; } }
    showRoute(initial);
    updateStarsUI(false);
  }

  var PB = {
    BOOKS: BOOKS, BOOK_ORDER: BOOK_ORDER, BOOK_ID: null, BOOK: null, KNOWLEDGE: null, WORKBOOK: null,
    state: state, save: save, DAY: DAY,
    routes: routes, register: register, navigate: navigate, currentRoute: function () { return currentRoute; },
    setActiveBook: setActiveBook, currentBook: currentBook, bookState: bookState, isLite: isLite, openBook: openBook, countBookMistakes: countBookMistakes, updateBookTabs: updateBookTabs,
    toast: toast, openModal: openModal, closeModal: closeModal, isModalOpen: isModalOpen, confetti: confetti,
    playOneShot: playOneShot, stopOneShot: stopOneShot, speakWord: speakWord, playWord: playWord, wordKey: wordKey,
    addStars: addStars, spendStars: spendStars, awardOnce: awardOnce, updateStarsUI: updateStarsUI,
    PET_TYPES: PET_TYPES, FOODS: FOODS, FOOD_MAP: FOOD_MAP, PET_MAX_LEVEL: PET_MAX_LEVEL,
    petNeed: petNeed, activePetType: activePetType, ensurePet: ensurePet, tickPets: tickPets, petTitle: petTitle,
    buyFood: buyFood, feedPet: feedPet, upgradePet: upgradePet,
    logSession: logSession,
    $: $, $$: $$, esc: esc, pad2: pad2, clamp: clamp, startOfDay: startOfDay, addDays: addDays,
    fmtDate: fmtDate, fmtDateTime: fmtDateTime, fmtTime: fmtTime, shuffleSeeded: shuffleSeeded, hashStr: hashStr,
    normalizeAnswer: normalizeAnswer, normalizeLoose: normalizeLoose
  };
  window.PB = PB;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
