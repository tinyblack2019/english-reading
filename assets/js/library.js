/*!
 * library.js — 绘本书架 / 宠物乐园 / 绘本首页
 */
(function () {
  'use strict';
  var PB = window.PB, state = PB.state, esc = PB.esc, $ = PB.$, $$ = PB.$$;

  function bookSummary(id) {
    var b = PB.BOOKS[id], bs = state.books[id] || {};
    var pages = b.pages.length;
    var visited = Object.keys(bs.pagesVisited || {}).length;
    var readCount = bs.readCount || 0;
    var practiced = Object.keys(bs.practiced || {}).length;
    var known = b.vocab ? b.vocab.filter(function (w) { return bs.vocab && bs.vocab[w.id] && bs.vocab[w.id].status === 'known'; }).length : 0;
    var quizBest = bs.quiz ? bs.quiz.best : null;
    var wrongs = PB.countBookMistakes(id);
    var statusKey = readCount > 0 ? 'done' : (visited > 0 ? 'reading' : 'new');
    return {
      book: b, bs: bs, pages: pages, visited: visited, readCount: readCount, practiced: practiced,
      known: known, vocabTotal: b.vocab ? b.vocab.length : 0, quizBest: quizBest, wrongs: wrongs,
      statusKey: statusKey, pct: pages ? Math.round(visited / pages * 100) : 0, lite: PB.isLite(b)
    };
  }
  PB.bookSummary = bookSummary;

  function petMiniHTML() {
    PB.tickPets();
    var type = PB.activePetType(), pet = PB.ensurePet(), need = PB.petNeed(pet.level);
    var pct = Math.min(100, Math.round(pet.exp / need * 100));
    var ready = pet.exp >= need && pet.level < PB.PET_MAX_LEVEL;
    var line = ready ? '成长值满啦！快点“升级”按钮给我升级吧！' : (pet.fullness < 40 ? '我有点饿了，想吃点好吃的…' : '今天也要一起读绘本哦！');
    return '<button type="button" class="pet-mini card" data-go="pet" aria-label="去宠物乐园">' +
      '<div class="pm-avatar">' + type.emoji + '<span class="pm-level">Lv.' + pet.level + '</span></div>' +
      '<div class="pm-info"><div class="pm-name">' + esc(type.name) + ' <small>' + esc(PB.petTitle(type, pet.level)) + '</small></div>' +
      '<div class="pm-line">' + esc(line) + '</div>' +
      '<div class="pm-bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="pm-sub"><span>成长值 ' + pet.exp + ' / ' + need + '</span><span>' + (ready ? '✨ 可以升级' : '饱食度 ' + pet.fullness + '%') + '</span></div></div>' +
      '<span class="pm-go">去照顾 →</span></button>';
  }

  /* ============================================================
   * 绘本书架（主页）
   * ============================================================ */
  PB.register('library', {
    render: function (el) {
      var ids = PB.BOOK_ORDER.filter(function (id) { return !!PB.BOOKS[id]; });
      var sums = ids.map(bookSummary);
      var finished = sums.filter(function (s) { return s.readCount > 0; }).length;
      var totalReads = sums.reduce(function (a, s) { return a + s.readCount; }, 0);
      var totalWrongs = sums.reduce(function (a, s) { return a + s.wrongs; }, 0);

      var html = '<section class="library-hero card">' +
        '<div class="lh-left">' +
          '<span class="eyebrow">MY PICTURE BOOK SHELF</span>' +
          '<h1>我的英文绘本书架</h1>' +
          '<p class="lib-sub">选一本喜欢的绘本，点一下封面就能开始阅读。读绘本、录跟读、做测验都能赚 <b>⭐ 积分</b>，积分可以给宠物买好吃的，还能帮它升级哦！</p>' +
          '<div class="lib-stats">' +
            '<div class="ls-tile"><span>📚</span><div><b>' + finished + ' / ' + sums.length + '</b><small>读完的绘本</small></div></div>' +
            '<div class="ls-tile"><span>📖</span><div><b>' + totalReads + ' 次</b><small>累计阅读次数</small></div></div>' +
            '<div class="ls-tile"><span>⭐</span><div><b>' + state.stars + '</b><small>我的积分</small></div></div>' +
            '<div class="ls-tile"><span>📕</span><div><b>' + totalWrongs + ' 道</b><small>错题待订正</small></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="lh-pet">' + petMiniHTML() + '</div>' +
      '</section>';

      html += '<section class="section-block">' +
        '<div class="section-head"><div><span class="eyebrow">BOOKSHELF</span><h2>我的绘本</h2></div><p class="section-note">共 ' + sums.length + ' 本绘本 · 每读完一遍都会记录阅读次数，继续读还能赚积分！</p></div>' +
        '<div class="shelf">' + sums.map(function (s) {
          var b = s.book;
          var statusLabel = s.statusKey === 'done' ? '已读完 ✓' : (s.statusKey === 'reading' ? '阅读中' : '未开始');
          var stateText = s.statusKey === 'done' ? ('已完整读完 ' + s.readCount + ' 次') : (s.statusKey === 'reading' ? ('已读 ' + s.visited + ' / ' + s.pages + ' 页，继续加油！') : '还没开始，点封面翻开它吧');
          var cta = s.statusKey === 'new' ? '开始阅读' : (s.statusKey === 'reading' ? '继续阅读' : '再读一遍');
          return '<article class="shelf-card st-' + s.statusKey + (s.lite ? ' is-lite' : '') + '">' +
            '<div class="shelf-top"><span class="pill pill-pink">' + esc(b.series) + '</span><span class="status-pill sp-' + s.statusKey + '">' + statusLabel + '</span></div>' +
            '<button type="button" class="shelf-cover-btn" data-open-book="' + b.id + '" aria-label="打开 ' + esc(b.title) + '">' +
              '<img src="' + b.cover + '" alt="' + esc(b.title) + ' 封面" loading="lazy">' +
              (s.lite ? '<span class="lite-ribbon">新书 · 翻阅版</span>' : '') +
              (s.readCount > 0 ? '<span class="read-count-badge">📖 已读 ' + s.readCount + ' 次</span>' : '') +
              '<span class="cover-hover">' + cta + ' →</span>' +
            '</button>' +
            '<div class="shelf-info">' +
              '<h3>' + esc(b.title) + '</h3>' +
              '<p class="shelf-zh">' + esc(b.titleZh) + '</p>' +
              '<div class="shelf-meta">' +
                '<span>📖 已读 <b>' + s.readCount + '</b> 次</span><span>📄 ' + s.visited + ' / ' + s.pages + ' 页</span>' +
                (s.lite ? '<span>✨ 逐句内容整理中</span>' : '<span>🔤 单词 ' + s.known + ' / ' + s.vocabTotal + '</span>') +
                (s.book.ar ? '<span>🎯 AR ' + s.book.ar + '</span>' : '') +
              '</div>' +
              '<div class="shelf-bar"><i style="width:' + s.pct + '%"></i></div>' +
              '<div class="shelf-foot"><span class="shelf-state">' + stateText + '</span>' +
                '<button type="button" class="btn btn-primary btn-sm" data-open-book="' + b.id + '">' + cta + ' →</button></div>' +
            '</div>' +
          '</article>';
        }).join('') + '</div>' +
      '</section>';

      html += '<section class="section-block"><div class="earn-strip card"><div class="es-head"><span class="es-ico">⭐</span><div><h3>积分怎么赚？</h3><p>每一次认真学习都会得到积分奖励，去宠物乐园就能给宠物买食物、升级！</p></div><button type="button" class="btn btn-primary" data-go="pet">🐾 去宠物乐园</button></div>' +
        '<div class="es-chips"><span>📄 翻开新的一页 <b>+1</b></span><span>🎙 跟读一句读得顺 <b>+2</b></span><span>🎉 读完一本绘本 <b>+15</b></span><span>🔤 掌握一个单词 <b>+1</b></span><span>🏆 测验答对一题 <b>+1</b></span><span>📕 订正一道错题 <b>+2</b></span><span>✏️ 手册答对一题 <b>+1</b></span><span>🗺️ 清单小测答对 <b>+1</b></span></div></div></section>';

      el.innerHTML = html;
    },
    leave: function () { }
  });

  /* ============================================================
   * 宠物乐园
   * ============================================================ */
  function rerenderPet(el) {
    var y = window.scrollY; renderPet(el);
    requestAnimationFrame(function () { window.scrollTo(0, y); });
  }
  function renderPet(el) {
    PB.tickPets();
    var pet = PB.ensurePet(), type = PB.activePetType(), need = PB.petNeed(pet.level);
    var ready = pet.exp >= need && pet.level < PB.PET_MAX_LEVEL;
    var maxed = pet.level >= PB.PET_MAX_LEVEL && pet.exp >= need;
    var expPct = Math.min(100, Math.round(pet.exp / need * 100));
    var mood = pet.fullness >= 70 ? { t: '😄 心情超好', c: 'good' } : (pet.fullness >= 40 ? { t: '🙂 状态不错', c: 'fine' } : { t: '🥺 有点饿了', c: 'hungry' });
    var line = ready ? ('成长值满啦！快给我升级吧，我已经等不及要长大啦！') : maxed ? ('我已经满级啦！谢谢你一直照顾我～') : (pet.fullness < 40 ? '肚子咕咕叫了…可以喂我一点好吃的吗？' : type.lines[(pet.level + Math.floor(Date.now() / 600000)) % type.lines.length]);

    var petTabs = Object.keys(PB.PET_TYPES).map(function (id) {
      var t = PB.PET_TYPES[id], p = PB.ensurePet(id);
      return '<button type="button" class="pet-switch-btn' + (id === state.pet.activeId ? ' active' : '') + '" data-pet-switch="' + id + '"><span class="psb-emoji">' + t.emoji + '</span><span><b>' + esc(t.name) + '</b><small>Lv.' + p.level + '</small></span></button>';
    }).join('');

    var html = '<div class="page-head"><div><span class="eyebrow">MY PET · 积分与养成</span><h1>宠物乐园</h1><p>用学习赚来的积分给宠物买食物，喂食增加成长值；成长值满啦，就点「升级」让它长大！</p></div><div class="pet-switch">' + petTabs + '</div></div>';

    html += '<div class="pet-grid">' +
      '<section class="pet-stage-card card">' +
        '<div class="pet-speech">' + esc(line) + '</div>' +
        '<div class="pet-stage" data-pet-tap="1" title="点点宠物，和它打招呼">' +
          '<div class="pet-avatar" id="pet-avatar">' + type.emoji +
            (pet.level >= 8 ? '<span class="pet-crown">👑</span>' : (pet.level >= 4 ? '<span class="pet-crown small">✨</span>' : '')) +
          '</div>' +
          '<div class="pet-shadow"></div><span class="pet-heart">💖</span><span class="pet-heart h2">✨</span>' +
        '</div>' +
        '<div class="pet-id"><h2>' + esc(type.name) + ' <span class="pet-lv">Lv.' + pet.level + '</span></h2><p class="pet-title">🏅 ' + esc(PB.petTitle(type, pet.level)) + ' · ' + esc(type.desc) + '</p></div>' +
        '<div class="pet-bars">' +
          '<div class="pb-row"><span>成长值</span><div class="pb-bar exp"><i style="width:' + expPct + '%"></i></div><b>' + pet.exp + ' / ' + need + '</b></div>' +
          '<div class="pb-row"><span>饱食度</span><div class="pb-bar full"><i style="width:' + pet.fullness + '%"></i></div><b>' + pet.fullness + '%</b></div>' +
        '</div>' +
        '<div class="pet-mood ' + mood.c + '">' + mood.t + '</div>' +
        '<div class="pet-upgrade-row">' +
          (ready ? '<button type="button" class="btn btn-primary btn-lg upgrade-btn" data-pet-upgrade="1">⬆️ 升级到 Lv.' + (pet.level + 1) + '（奖励 +2⭐）</button>'
            : (maxed ? '<span class="pet-maxed">🎉 已达到最高等级 Lv.' + pet.level + '！</span>' : '<button type="button" class="btn btn-ghost btn-lg" disabled>⬆️ 成长值满了就能升级</button><span class="upgrade-hint">还差 <b>' + (need - pet.exp) + '</b> 成长值，快去喂食吧</span>')) +
        '</div>' +
      '</section>' +

      '<section class="pet-shop card">' +
        '<div class="ps-head"><div><h2>🛒 宠物小铺</h2><p>用积分买食物，放进背包后再喂给宠物。</p></div><span class="my-stars">⭐ <b class="js-stars">' + state.stars + '</b> 积分</span></div>' +
        '<div class="shop-list">' + PB.FOODS.map(function (f) {
          var owned = state.pet.inventory[f.id] || 0;
          var can = state.stars >= f.price;
          return '<div class="shop-item">' +
            '<span class="si-emoji">' + f.emoji + '</span>' +
            '<div class="si-info"><strong>' + esc(f.name) + ' <small>' + esc(f.desc) + '</small></strong><span class="si-stats">成长值 <b>+' + f.exp + '</b> · 饱食度 <b>+' + f.fullness + '</b>' + (owned ? ' · 已有 ' + owned + ' 份' : '') + '</span></div>' +
            '<button type="button" class="btn btn-' + (can ? 'primary' : 'ghost') + ' btn-sm si-buy" data-buy="' + f.id + '">' + f.price + '⭐ 购买</button>' +
          '</div>';
        }).join('') + '</div>' +
      '</section>' +
    '</div>';

    html += '<div class="pet-lower">' +
      '<section class="pet-bag card"><h3>🎒 我的背包</h3>' +
        (Object.keys(state.pet.inventory).some(function (k) { return state.pet.inventory[k] > 0; })
          ? '<div class="bag-grid">' + PB.FOODS.filter(function (f) { return state.pet.inventory[f.id] > 0; }).map(function (f) {
              return '<div class="bag-item"><span class="bi-emoji">' + f.emoji + '</span><div><strong>' + esc(f.name) + ' × ' + state.pet.inventory[f.id] + '</strong><small>成长值 +' + f.exp + ' · 饱食度 +' + f.fullness + '</small></div><button type="button" class="btn btn-primary btn-sm" data-feed="' + f.id + '">喂给宠物</button></div>';
            }).join('') + '</div>'
          : '<div class="bag-empty">背包空空的～去上面的小铺买点食物，再来喂宠物吧！</div>') +
      '</section>' +
      '<section class="pet-ledger card"><h3>🧾 积分记录 <small>最近 12 条</small></h3>' +
        (state.ledger.length ? '<div class="ledger-list">' + state.ledger.slice(0, 12).map(function (l) {
          return '<div class="ledger-item"><span class="li-ico">' + (l.icon || '⭐') + '</span><span class="li-reason">' + esc(l.reason) + '</span><b class="' + (l.n >= 0 ? 'plus' : 'minus') + '">' + (l.n >= 0 ? '+' : '') + l.n + '⭐</b></div>';
        }).join('') + '</div>' : '<div class="bag-empty">还没有积分记录。去读绘本、跟读或做测验，就能赚到第一笔积分啦！</div>') +
      '</section>' +
    '</div>';

    html += '<section class="section-block"><div class="earn-strip card"><div class="es-head"><span class="es-ico">💡</span><div><h3>宠物养成小攻略</h3><p>积分 → 买食物 → 喂食增加成长值 → 成长值满 → 点「升级」，宠物会获得新称号，还会奖励 2⭐ 积分！</p></div><button type="button" class="btn btn-soft" data-go="library">📚 去绘本书架赚积分</button></div></div></section>';

    el.innerHTML = html;

    $$('[data-pet-switch]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-pet-switch');
        if (id === state.pet.activeId) return;
        state.pet.activeId = id; PB.ensurePet(id); PB.save();
        PB.toast('现在照顾的是 ' + PB.PET_TYPES[id].name + '！', { icon: PB.PET_TYPES[id].emoji });
        rerenderPet(el);
      });
    });
    $$('[data-buy]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var r = PB.buyFood(b.getAttribute('data-buy'));
        if (!r.ok) { PB.toast(r.msg, { icon: '🪙' }); return; }
        PB.toast('买到 ' + r.food.name + '！已放进背包，快去喂宠物吧。', { icon: r.food.emoji });
        rerenderPet(el);
      });
    });
    $$('[data-feed]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var r = PB.feedPet(b.getAttribute('data-feed'));
        if (!r.ok) { PB.toast(r.msg, { icon: '😋' }); return; }
        PB.toast('宠物吃了 ' + r.food.name + '，成长值 +' + r.gained + '！' + (r.ready ? '成长值满啦，快点“升级”吧！' : ''), { icon: r.food.emoji, duration: r.ready ? 3200 : 2400 });
        rerenderPet(el);
        setTimeout(function () {
          var av = document.getElementById('pet-avatar'); if (av) av.classList.add('bounce');
        }, 40);
      });
    });
    var up = $('[data-pet-upgrade]', el);
    if (up) up.addEventListener('click', function () {
      var r = PB.upgradePet();
      if (!r.ok) { PB.toast(r.msg, { icon: '✨' }); return; }
      PB.confetti(70);
      rerenderPet(el);
      PB.toast('升级成功！现在是 Lv.' + r.level + '「' + PB.petTitle(r.type, r.level) + '」，奖励 +2⭐！', { icon: '🎉', duration: 3600 });
    });
    var stage = $('[data-pet-tap]', el);
    if (stage) stage.addEventListener('click', function () {
      var av = document.getElementById('pet-avatar'); if (!av) return;
      av.classList.remove('bounce'); void av.offsetWidth; av.classList.add('bounce');
      var p = PB.ensurePet(), tp = PB.activePetType();
      PB.toast(tp.lines[Math.floor(Math.random() * tp.lines.length)], { icon: tp.emoji, duration: 1800 });
    });
  }
  PB.register('pet', {
    render: function (el) { renderPet(el); },
    leave: function () { }
  });

  /* ============================================================
   * 绘本首页（当前绘本）
   * ============================================================ */
  function heroTitleHTML(b) {
    if (b.id === 'mercy-watson-01') return 'Mercy Watson<br><em>to the Rescue</em>';
    var i = b.title.indexOf(': ');
    if (i >= 0) return esc(b.title.slice(0, i)) + ':<br><em>' + esc(b.title.slice(i + 2)) + '</em>';
    if (b.title.indexOf('Mercy Watson ') === 0) return 'Mercy Watson<br><em>' + esc(b.title.slice(13)) + '</em>';
    return esc(b.title);
  }

  function statTile(go, icon, label, value, sub, pct, color) {
    pct = Math.max(0, Math.min(100, pct || 0));
    return '<button type="button" class="stat-tile stat-' + color + '" data-go="' + go + '">' +
      '<div class="stat-icon">' + icon + '</div>' +
      '<div class="stat-info"><span class="stat-label">' + label + '</span><strong class="stat-value">' + esc(value) + '</strong>' +
      '<div class="stat-bar"><i style="width:' + pct + '%"></i></div><span class="stat-sub">' + esc(sub) + '</span></div></button>';
  }

  PB.register('book/home', {
    render: function (el) {
      var b = PB.currentBook(); if (!b) { PB.navigate('library'); return; }
      var s = bookSummary(b.id), lite = s.lite;
      var sentences = b.stats ? b.stats.sentences : 0;
      var visited = s.visited, statusKey = s.statusKey;
      var quizLen = (b.quiz && b.quiz.length) || 5;
      var vocabLen = s.vocabTotal || 0;
      var bookMetaPill = (b.ar && b.lexile) ? ('AR ' + b.ar + ' · Lexile ' + b.lexile + 'L') : '全彩桥梁书 · 完整学习版';
      var quizScoreTxt = s.quizBest != null ? (s.quizBest + ' / ' + quizLen) : '未挑战';
      var wbDesc = (PB.WORKBOOK && PB.WORKBOOK.sections) ? ('在线作答自动批改 · 共 ' + PB.WORKBOOK.sections.length + ' 大板块') : '在线作答自动批改';

      var heroCta = lite
        ? '<button type="button" class="btn btn-primary btn-lg" data-go="book/read">' + (visited > 0 ? '继续翻阅绘本' : '开始翻阅绘本') + ' →</button>'
        : '<button type="button" class="btn btn-primary btn-lg" data-go="book/read">' + (visited > 0 ? '继续跟读绘本' : '开始跟读绘本') + ' →</button>';
      var secondCta = lite
        ? '<button type="button" class="btn btn-cream btn-lg" data-go="library">← 返回书架</button>'
        : (s.wrongs > 0 ? '<button type="button" class="btn btn-cream btn-lg" data-go="book/mistakes">📕 错题集（' + s.wrongs + '）</button>' : '<button type="button" class="btn btn-cream btn-lg" data-go="book/vocab">🔤 学单词</button>');

      var html = '<div class="book-crumb-row"><button type="button" class="link-btn" data-go="library">← 返回绘本书架</button><span class="crumb-sep">/</span><span>' + esc(b.series) + '</span></div>';

      html += '<section class="hero card">' +
        '<div class="hero-copy">' +
          '<div class="hero-topline"><span class="pill pill-pink">' + esc(b.series) + '</span>' +
            (lite ? '<span class="pill pill-cream">新书上架 · 翻阅版</span>' : '<span class="pill pill-cream">' + bookMetaPill + '</span>') +
            '<span class="pill pill-teal">' + (statusKey === 'done' ? '已读完 · 共读 ' + s.readCount + ' 次' : (statusKey === 'reading' ? '阅读中' : '未开始')) + '</span></div>' +
          '<h1 class="hero-title">' + heroTitleHTML(b) + '</h1>' +
          '<p class="hero-zh">' + esc(b.titleZh) + '</p>' +
          '<p class="hero-byline">作者 <strong>' + esc(b.author) + '</strong> · 插画 <strong>' + esc(b.illustrator) + '</strong></p>' +
          '<p class="hero-blurb">' + esc(b.blurbZh) + '</p>' +
          '<div class="hero-meta"><span>📖 已完整阅读 ' + s.readCount + ' 次</span><span>📄 ' + visited + ' / ' + s.pages + ' 页</span>' +
            (lite ? '<span>✨ 翻阅版</span>' : '<span>🎙 跟读 ' + s.practiced + ' / ' + sentences + ' 句</span><span>🎯 6 大学习模块</span>') + '</div>' +
          '<div class="hero-cta">' + heroCta + secondCta + '</div>' +
          (lite ? '<div class="hero-plan-strip"><span>🚧</span><span><strong>翻阅版已开放：</strong>逐句跟读、单词卡、闯关测验、知识清单与能力手册正在整理中，先来翻阅原版绘本并记录阅读次数吧！</span></div>'
                : '<div class="hero-plan-strip active"><span>⭐</span><span>翻开新页 <b>+1</b> · 跟读读得顺 <b>+2</b> · 读完一本 <b>+15</b>，积分可以去宠物乐园买食物、升级宠物！</span><button type="button" class="link-btn" data-go="pet">去宠物乐园 →</button></div>') +
        '</div>' +
        '<div class="hero-art">' +
          '<div class="hero-blob"></div>' +
          '<div class="hero-cover-wrap"><img src="' + b.cover + '" alt="' + esc(b.title) + ' 绘本封面" class="hero-cover" width="1100" height="1411"></div>' +
          (lite ? '<span class="float-tag tag-ar">新书</span><span class="float-tag tag-audio">📖 翻阅版</span>' : '<span class="float-tag tag-ar">' + (b.ar ? 'AR ' + b.ar : '完整版') + '</span><span class="float-tag tag-audio">🎙 录音跟读</span><span class="float-tag tag-words">' + vocabLen + ' 个核心词</span>') +
        '</div>' +
      '</section>';

      if (!lite) {
        html += '<section class="stats-row" aria-label="学习进度">' +
          statTile('book/read', '📖', '跟读进度', visited + ' / ' + s.pages + ' 页', '读顺 ' + s.practiced + ' / ' + sentences + ' 句', visited / s.pages * 100, 'pink') +
          statTile('book/vocab', '🔤', '单词掌握', s.known + ' / ' + s.vocabTotal, '单词卡标记“已掌握”', s.known / s.vocabTotal * 100, 'teal') +
          statTile('book/quiz', '🏆', '闯关测验', quizScoreTxt, (s.bs.quiz && s.bs.quiz.attempts ? '已挑战 ' + s.bs.quiz.attempts.length + ' 次' : quizLen + ' 道英文选择题'), s.quizBest != null ? s.quizBest / quizLen * 100 : 0, 'amber') +
          statTile('book/mistakes', '📕', '错题集', s.wrongs ? s.wrongs + ' 道待订正' : '全部清空 ✓', s.wrongs ? '订正对了还能赚积分' : '继续保持，真棒！', s.wrongs ? 45 : 100, 'violet') +
        '</section>';

        var maps = [
          { go: 'book/read', no: '01', icon: '📖', color: 'pink', title: '跟读绘本', desc: s.pages + ' 页原书画面 · ' + sentences + ' 句；点单词听发音，录整句回放自评', status: '已读 ' + visited + '/' + s.pages + ' 页 · 读顺 ' + s.practiced + ' 句', pct: visited / s.pages * 100, cta: '去跟读' },
          { go: 'book/vocab', no: '02', icon: '🔤', color: 'teal', title: '单词学习', desc: vocabLen + ' 个核心词卡片与完整词表；掌握一个 +1⭐', status: '已掌握 ' + s.known + ' / ' + s.vocabTotal, pct: s.known / s.vocabTotal * 100, cta: '学单词' },
          { go: 'book/quiz', no: '03', icon: '🏆', color: 'amber', title: '闯关测验', desc: quizLen + ' 道英文选择题 · 答错自动进入错题集', status: s.quizBest != null ? '最好成绩 ' + s.quizBest + ' / ' + quizLen : '还没有挑战过', pct: s.quizBest != null ? s.quizBest / quizLen * 100 : 0, cta: '去闯关' },
          { go: 'book/mistakes', no: '04', icon: '📕', color: 'violet', title: '错题集', desc: '测验错题 · 手册错题 · 跟读易错词，订正对就能移出', status: s.wrongs ? s.wrongs + ' 道待订正' : '暂时没有错题', pct: s.wrongs ? 40 : 100, cta: '去订正' },
          { go: 'book/knowledge', no: '05', icon: '🗺️', color: 'indigo', title: '知识清单', desc: '思维导图 · 拼读 · 阅读词汇 · 语法 · 固定搭配 · 双关语', status: '可打印 / 存 PDF', pct: 100, cta: '看清单' },
          { go: 'book/workbook', no: '06', icon: '✏️', color: 'orange', title: '能力手册', desc: wbDesc, status: '做错的题会自动进入错题集', pct: 100, cta: '做练习' }
        ];
        html += '<section class="section-block"><div class="section-head"><div><span class="eyebrow">LEARNING MAP</span><h2>学习地图</h2></div><p class="section-note">推荐顺序：跟读绘本 → 学单词 → 闯关测验 → 订正错题 → 知识清单 & 能力手册。</p></div>' +
          '<div class="map-grid map-grid-3">' + maps.map(function (c) {
            return '<button type="button" class="map-card map-' + c.color + '" data-go="' + c.go + '">' +
              '<div class="map-top"><span class="map-no">' + c.no + '</span><span class="map-icon">' + c.icon + '</span><span class="map-go">' + c.cta + ' →</span></div>' +
              '<h3>' + c.title + '</h3><p class="map-desc">' + c.desc + '</p>' +
              '<div class="map-bar"><i style="width:' + Math.min(100, c.pct) + '%"></i></div><div class="map-status">' + esc(c.status) + '</div></button>';
          }).join('') + '</div></section>';

        html += '<section class="section-block"><div class="section-head"><div><span class="eyebrow">FOR PARENTS</span><h2>给家长的使用建议</h2></div></div>' +
          '<div class="parent-tips card">' +
            '<div class="tip-item"><span>1</span><div><strong>每天 10–15 分钟</strong><p>每次读 2–3 页即可。点任意单词听发音；点 🎙 录下整句，回放对比范读，再点「读得顺」或「标错词」。</p></div></div>' +
            '<div class="tip-item"><span>2</span><div><strong>麦克风只需授权一次</strong><p>第一次录音时浏览器会询问权限，允许后整轮学习都复用同一路麦克风；不想录音也可以直接听范读并自评。</p></div></div>' +
            '<div class="tip-item"><span>3</span><div><strong>错题集自动收集</strong><p>闯关测验答错的题、能力手册做错的题、跟读时标出的易错词，都会进入错题集；订正正确后自动移出并获得积分。</p></div></div>' +
            '<div class="tip-item"><span>4</span><div><strong>积分与宠物</strong><p>学习赚积分 → 宠物乐园买食物 → 喂食攒成长值 → 升级宠物。数据都保存在本机浏览器，不上传。</p></div></div>' +
          '</div></section>';
      } else {
        html += '<section class="section-block"><div class="lite-notice card"><div class="ln-emoji">🚧</div><div><h3>翻阅版已开放，更多学习内容整理中</h3><p>这本新书已经可以在书架上翻阅原版跨页、记录阅读次数和赚取积分。它的逐句跟读、单词卡、闯关测验、知识清单和能力手册正在制作中，敬请期待！</p><div class="ln-actions"><button type="button" class="btn btn-primary" data-go="book/read">📖 开始翻阅</button><button type="button" class="btn btn-ghost" data-go="library">← 返回书架</button></div></div></div></section>';
      }

      el.innerHTML = html;
    },
    leave: function () { }
  });
})();
