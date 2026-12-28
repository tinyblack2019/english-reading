/*!
 * study.js — 单词学习 / 闯关测验（接入积分与错题集）
 */
(function () {
  'use strict';
  var PB = window.PB, state = PB.state, esc = PB.esc, $ = PB.$, $$ = PB.$$;

  function book() { return PB.BOOK; }
  function bs() { return PB.bookState(); }
  function fullGuard() { return !!(PB.BOOK && !PB.isLite(PB.BOOK)); }

  /* ============================================================
   * 单词学习
   * ============================================================ */
  var vocab = { bookId: null, mode: 'cards', status: 'all', cat: 'all', level: 'all', q: '', idx: 0, flipped: false, groupDone: false, keyHandler: null };
  var LEVELS = ['A1', 'A2', 'A2/B1', 'B1', 'B2'];

  function vocabStatus(id) { var v = bs().vocab[id]; return v ? v.status : 'new'; }
  function filteredVocab() {
    var b = book(), q = vocab.q.trim().toLowerCase();
    return b.vocab.filter(function (w) {
      var st = vocabStatus(w.id);
      if (vocab.status !== 'all' && st !== vocab.status) return false;
      if (vocab.cat !== 'all' && w.cat !== vocab.cat) return false;
      if (vocab.level !== 'all' && w.level !== vocab.level) return false;
      if (q) {
        var hay = (w.word + ' ' + w.zh + ' ' + w.en + ' ' + w.phrase + ' ' + w.phraseZh + ' ' + w.example).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }
  function vocabProgressHTML() {
    var b = book();
    var known = b.vocab.filter(function (w) { return vocabStatus(w.id) === 'known'; }).length;
    var practice = b.vocab.filter(function (w) { return vocabStatus(w.id) === 'practice'; }).length;
    return '<div class="vocab-progress card"><div class="vp-top"><span>学习进度</span><strong>' + known + ' / ' + b.vocab.length + '</strong></div>' +
      '<div class="vp-bar"><i style="width:' + (known / b.vocab.length * 100) + '%"></i></div>' +
      '<div class="vp-sub"><span>已掌握 ' + known + ' 个</span><span>需再练 ' + practice + ' 个</span><span>未学习 ' + (b.vocab.length - known - practice) + ' 个</span></div></div>';
  }
  function updateVocabHeader(el) { var box = $('.vocab-progress', el); if (box) box.outerHTML = vocabProgressHTML(); }
  function deckDots(pos, count) {
    if (count > 24) return '<span class="dot-text">' + (pos + 1) + ' / ' + count + '</span>';
    var out = ''; for (var i = 0; i < count; i++) out += '<i class="' + (i === pos ? 'on' : (i < pos ? 'past' : '')) + '"></i>';
    return out;
  }
  function flashcardHTML(w, pos, count) {
    var st = vocabStatus(w.id);
    var stBadge = st === 'known' ? '<span class="v-status known">已掌握 ✓</span>' : st === 'practice' ? '<span class="v-status practice">需再练</span>' : '<span class="v-status new">还没学</span>';
    return '<div class="flash-stage">' +
      '<button type="button" class="flash-nav prev" data-vnav="-1" aria-label="上一个单词">‹</button>' +
      '<div class="flashcard cat-' + w.cat + (vocab.flipped ? ' flipped' : '') + '" id="flashcard" tabindex="0" role="button" aria-label="翻转单词卡">' +
        '<div class="flash-face flash-front">' +
          '<div class="ff-top"><span class="v-cat-pill">' + esc(w.catZh) + '</span>' + stBadge + '</div>' +
          '<div class="ff-emoji">' + w.emoji + '</div>' + '<div class="ff-word">' + esc(w.word) + '</div>' +
          '<div class="ff-ipa"><span>' + esc(w.ipa) + '</span><button type="button" class="speak-btn" data-vspeak="' + esc(w.word) + '" aria-label="听单词发音">🔊</button></div>' +
          '<div class="ff-meta"><span class="v-pos">' + esc(w.pos) + '</span><span class="level-badge ' + lvClass(w.level) + '">' + esc(w.level) + '</span></div>' +
          '<div class="ff-hint">点卡片翻面，看看意思和例句</div>' +
        '</div>' +
        '<div class="flash-face flash-back">' +
          '<div class="fb-head"><div><strong>' + esc(w.zh) + '</strong><span>' + esc(w.pos) + ' · ' + esc(w.ipa) + '</span></div><button type="button" class="speak-btn" data-vspeak="' + esc(w.word) + '" aria-label="听单词发音">🔊</button></div>' +
          '<p class="fb-en">' + esc(w.en) + '</p>' +
          '<div class="fb-block"><span class="fb-label">📖 绘本原句</span><p class="fb-ex">' + esc(w.example) + '</p><p class="fb-exzh">' + esc(w.exampleZh) + '</p></div>' +
          '<div class="fb-block"><span class="fb-label">🔗 常用搭配</span><p class="fb-phrase">' + esc(w.phrase) + ' <em>' + esc(w.phraseZh) + '</em></p></div>' +
          '<div class="fb-tip">💡 ' + esc(w.tip) + '</div>' +
        '</div>' +
      '</div>' +
      '<button type="button" class="flash-nav next" data-vnav="1" aria-label="下一个单词">›</button>' +
    '</div>' +
    '<div class="flash-progress"><span>第 <b>' + (pos + 1) + '</b> / ' + count + ' 张</span><span class="flash-dots">' + deckDots(pos, count) + '</span></div>' +
    '<div class="flash-actions">' +
      '<button type="button" class="btn btn-ghost" data-vmark="practice">🤔 还不熟，再练练</button>' +
      '<button type="button" class="btn btn-soft" id="flash-flip">🔄 翻面看释义</button>' +
      '<button type="button" class="btn btn-primary" data-vmark="known">✅ 认识了，掌握！+1⭐</button>' +
    '</div>';
  }
  function lvClass(level) { return 'lv-' + String(level).replace('/', ''); }
  function listCardHTML(w) {
    var st = vocabStatus(w.id);
    var badge = st === 'known' ? '<span class="v-status known">已掌握 ✓</span>' : st === 'practice' ? '<span class="v-status practice">需再练</span>' : '';
    return '<button type="button" class="v-list-card cat-' + w.cat + '" data-vopen="' + w.id + '">' +
      '<div class="vl-top"><span class="vl-emoji">' + w.emoji + '</span><span class="vl-badges"><span class="level-badge ' + lvClass(w.level) + '">' + esc(w.level) + '</span>' + badge + '</span></div>' +
      '<div class="vl-word">' + esc(w.word) + '</div><div class="vl-ipa">' + esc(w.ipa) + ' <span>' + esc(w.pos) + '</span></div>' +
      '<div class="vl-zh">' + esc(w.zh) + '</div><div class="vl-foot"><span class="vl-cat">' + esc(w.catZh) + '</span><span class="vl-speak" data-vspeak="' + esc(w.word) + '" role="button" aria-label="听单词发音">🔊</span></div></button>';
  }
  function renderVocabBody(el) {
    var body = $('#vocab-body', el); if (!body) return;
    var deck = filteredVocab();
    if (vocab.mode === 'cards') {
      if (vocab.groupDone) {
        body.innerHTML = '<div class="v-done card"><div class="v-done-emoji">🎉</div><h3>这一组单词学完啦！</h3><p>换一组单词，或者再复习一遍吧。</p>' +
          '<div class="v-done-actions"><button type="button" class="btn btn-primary" data-vredo="1">🔄 再来一轮</button><button type="button" class="btn btn-ghost" data-vstatus-reset="all">查看全部单词</button><button type="button" class="btn btn-ghost" data-go="book/quiz">去闯关测验 →</button></div></div>';
        return;
      }
      if (!deck.length) {
        body.innerHTML = '<div class="v-empty card"><div class="v-done-emoji">🔍</div><h3>没有符合条件的单词</h3><p>换一个筛选条件试试看。</p><button type="button" class="btn btn-primary" data-vfilter-reset="1">重置筛选</button></div>';
        return;
      }
      vocab.idx = (vocab.idx % deck.length + deck.length) % deck.length;
      body.innerHTML = flashcardHTML(deck[vocab.idx], vocab.idx, deck.length);
      bindFlashcard(el, body);
    } else {
      var countEl = '<div class="v-count">共找到 <b>' + deck.length + '</b> 个单词' + (vocab.q ? '（搜索：“' + esc(vocab.q) + '”）' : '') + '</div>';
      if (!deck.length) {
        body.innerHTML = countEl + '<div class="v-empty card"><div class="v-done-emoji">🔍</div><h3>没有符合条件的单词</h3><p>换一个关键词或筛选条件试试看。</p><button type="button" class="btn btn-primary" data-vfilter-reset="1">重置筛选</button></div>';
        return;
      }
      body.innerHTML = countEl + '<div class="v-list-grid">' + deck.map(listCardHTML).join('') + '</div>';
      body.querySelectorAll('.v-list-card').forEach(function (card) {
        card.addEventListener('click', function (e) {
          var sp = e.target.closest('[data-vspeak]');
          var w = book().vocab.filter(function (x) { return x.id === card.getAttribute('data-vopen'); })[0];
          if (sp) { e.stopPropagation(); if (w) PB.playOneShot(w.audio); return; }
          openWordModal(card.getAttribute('data-vopen'), el);
        });
      });
    }
  }
  function bindFlashcard(el, body) {
    var deck = filteredVocab(); if (!deck.length) return;
    var w = deck[vocab.idx], card = $('#flashcard', body), flipBtn = $('#flash-flip', body);
    function doFlip() {
      vocab.flipped = !vocab.flipped;
      if (card) card.classList.toggle('flipped', vocab.flipped);
      if (flipBtn) flipBtn.innerHTML = vocab.flipped ? '↩️ 回到正面' : '🔄 翻面看释义';
    }
    if (card) {
      card.addEventListener('click', function (e) { if (e.target.closest('[data-vspeak]')) { e.stopPropagation(); PB.playOneShot(w.audio); return; } doFlip(); });
      card.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); doFlip(); } });
    }
    if (flipBtn) flipBtn.addEventListener('click', doFlip);
    body.querySelectorAll('[data-vspeak]').forEach(function (b) { if (card && card.contains(b)) return; b.addEventListener('click', function (e) { e.stopPropagation(); PB.playOneShot(w.audio); }); });
    body.querySelectorAll('[data-vnav]').forEach(function (b) {
      b.addEventListener('click', function () { var d = parseInt(b.getAttribute('data-vnav'), 10); vocab.idx = (vocab.idx + d + deck.length) % deck.length; vocab.flipped = false; renderVocabBody(el); });
    });
    body.querySelectorAll('[data-vmark]').forEach(function (b) { b.addEventListener('click', function () { markVocab(w.id, b.getAttribute('data-vmark'), el); }); });
  }
  function markVocab(wordId, status, el) {
    var w = book().vocab.filter(function (x) { return x.id === wordId; })[0]; if (!w) return;
    var st = bs(), old = st.vocab[wordId] || { count: 0 };
    st.vocab[wordId] = { status: status, at: Date.now(), count: (old.count || 0) + 1 };
    PB.save();
    var gained = false;
    if (status === 'known') gained = PB.awardOnce(book().id, 'vocab:' + wordId, 1, '掌握单词 ' + w.word, '🔤');
    PB.toast(w.word + ' · ' + (status === 'known' ? ('已掌握，真棒！' + (gained ? ' +1⭐' : '')) : '加入“需再练”，等会儿再来复习。'), { icon: status === 'known' ? '✅' : '🤔', duration: 2000 });
    vocab.flipped = false;
    if (vocab.mode === 'cards') {
      var nextId = null;
      if (vocab.status === 'all') {
        var allDeck = filteredVocab();
        if (allDeck.length) nextId = allDeck[(vocab.idx + 1) % allDeck.length].id;
      } else {
        var d = filteredVocab();
        if (d.length && vocab.idx < d.length) nextId = d[vocab.idx].id;
      }
      var newDeck = filteredVocab();
      if (!newDeck.length) { vocab.groupDone = true; vocab.idx = 0; }
      else if (nextId) { var ni = newDeck.findIndex(function (x) { return x.id === nextId; }); vocab.idx = ni >= 0 ? ni : 0; }
      else { vocab.groupDone = true; vocab.idx = 0; }
      if (vocab.status === 'all' && newDeck.length === 1) { vocab.groupDone = false; vocab.idx = 0; }
    }
    updateVocabHeader(el); renderVocabBody(el);
  }
  function openWordModal(wordId, el) {
    var w = book().vocab.filter(function (x) { return x.id === wordId; })[0]; if (!w) return;
    var st = vocabStatus(w.id);
    var html = '<div class="word-modal"><div class="wm-head"><span class="wm-emoji">' + w.emoji + '</span><div><h2>' + esc(w.word) + '</h2>' +
      '<div class="wm-ipa"><span>' + esc(w.ipa) + '</span><span class="v-pos">' + esc(w.pos) + '</span><span class="level-badge ' + lvClass(w.level) + '">' + esc(w.level) + '</span><span class="v-cat-pill">' + esc(w.catZh) + '</span></div>' +
      '<button type="button" class="btn btn-soft btn-sm" data-wm-speak="' + esc(w.word) + '">🔊 听发音</button></div>' +
      '<span class="v-status ' + (st === 'new' ? 'new' : st) + '">' + (st === 'known' ? '已掌握 ✓' : st === 'practice' ? '需再练' : '还没学') + '</span></div>' +
      '<div class="wm-zh">' + esc(w.zh) + '</div><p class="wm-en">' + esc(w.en) + '</p>' +
      '<div class="wm-block"><span class="fb-label">📖 绘本原句</span><p class="wm-ex">' + esc(w.example) + '</p><p class="wm-exzh">' + esc(w.exampleZh) + '</p></div>' +
      '<div class="wm-grid"><div class="wm-block"><span class="fb-label">🔗 常用搭配</span><p>' + esc(w.phrase) + ' <em>' + esc(w.phraseZh) + '</em></p></div>' +
      '<div class="wm-block"><span class="fb-label">💡 记忆小贴士</span><p>' + esc(w.tip) + '</p></div></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-wm-mark="practice">🤔 还不熟，再练练</button><button type="button" class="btn btn-primary" data-wm-mark="known">✅ 认识了，掌握！</button></div></div>';
    PB.openModal(html, {
      onOpen: function (root) {
        var sp = $('[data-wm-speak]', root); if (sp) sp.addEventListener('click', function () { PB.playOneShot(w.audio); });
        $$('[data-wm-mark]', root).forEach(function (b) {
          b.addEventListener('click', function () {
            var status = b.getAttribute('data-wm-mark'), st2 = bs(), old = st2.vocab[wordId] || { count: 0 };
            st2.vocab[wordId] = { status: status, at: Date.now(), count: (old.count || 0) + 1 }; PB.save();
            var gained = status === 'known' ? PB.awardOnce(book().id, 'vocab:' + wordId, 1, '掌握单词 ' + w.word, '🔤') : false;
            PB.closeModal();
            if (el && document.body.contains(el)) { updateVocabHeader(el); renderVocabBody(el); }
            PB.toast(w.word + ' · ' + (status === 'known' ? ('已掌握，真棒！' + (gained ? ' +1⭐' : '')) : '加入“需再练”。'), { icon: status === 'known' ? '✅' : '🤔', duration: 1800 });
          });
        });
      }
    });
  }
  function resetVocabFilters() { vocab.status = 'all'; vocab.cat = 'all'; vocab.level = 'all'; vocab.q = ''; vocab.idx = 0; vocab.flipped = false; vocab.groupDone = false; }
  function renderVocab(el) {
    var b = book();
    if (vocab.bookId !== b.id) { vocab.bookId = b.id; resetVocabFilters(); vocab.mode = 'cards'; }
    var head = '<div class="page-head"><div><span class="eyebrow">' + (b.ar ? 'VOCABULARY · AR ' + b.ar : 'VOCABULARY · 完整学习版') + '</span><h1>单词学习</h1><p>从《' + esc(b.titleZh) + '》中精选 <b>' + b.vocab.length + '</b> 个核心词。在单词卡里认词，掌握一个 <b>+1⭐</b>；再到词表里查例句和搭配。</p></div>' + vocabProgressHTML() + '</div>';
    var statusChips = [['all', '全部'], ['new', '还没学'], ['practice', '需再练'], ['known', '已掌握']].map(function (x) {
      return '<button type="button" class="chip ' + (vocab.status === x[0] ? 'active' : '') + '" data-vstatus="' + x[0] + '">' + x[1] + '</button>';
    }).join('');
    var catOpts = '<option value="all">全部分类</option>' + Object.keys(b.vocabCats).map(function (k) { return '<option value="' + k + '"' + (vocab.cat === k ? ' selected' : '') + '>' + b.vocabCats[k] + '</option>'; }).join('');
    var lvOpts = '<option value="all">全部难度</option>' + LEVELS.map(function (l) { return '<option value="' + l + '"' + (vocab.level === l ? ' selected' : '') + '>' + l + '</option>'; }).join('');
    var toolbar = '<div class="toolbar card vocab-toolbar"><div class="tb-row">' +
      '<div class="segmented"><button type="button" data-vmode="cards" class="' + (vocab.mode === 'cards' ? 'active' : '') + '">🃏 单词卡</button><button type="button" data-vmode="list" class="' + (vocab.mode === 'list' ? 'active' : '') + '">📋 词表</button></div>' +
      '<div class="chip-row">' + statusChips + '</div></div><div class="tb-row tb-row-2">' +
      '<select id="v-cat" class="select" aria-label="按分类筛选">' + catOpts + '</select>' +
      '<select id="v-level" class="select" aria-label="按难度筛选">' + lvOpts + '</select>' +
      '<div class="search-wrap"' + (vocab.mode === 'list' ? '' : ' hidden') + '><span>🔍</span><input type="search" id="v-search" placeholder="搜索单词、中文或例句" value="' + esc(vocab.q) + '" aria-label="搜索单词"></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="v-reset">重置筛选</button></div></div>';
    el.innerHTML = head + toolbar + '<div id="vocab-body"></div>';
    $$('[data-vmode]', el).forEach(function (btn) { btn.addEventListener('click', function () { vocab.mode = btn.getAttribute('data-vmode'); vocab.idx = 0; vocab.flipped = false; vocab.groupDone = false; renderVocab(el); }); });
    $$('[data-vstatus]', el).forEach(function (btn) { btn.addEventListener('click', function () { vocab.status = btn.getAttribute('data-vstatus'); vocab.idx = 0; vocab.flipped = false; vocab.groupDone = false; renderVocab(el); }); });
    $('#v-cat', el).addEventListener('change', function (e) { vocab.cat = e.target.value; vocab.idx = 0; vocab.flipped = false; vocab.groupDone = false; renderVocab(el); });
    $('#v-level', el).addEventListener('change', function (e) { vocab.level = e.target.value; vocab.idx = 0; vocab.flipped = false; vocab.groupDone = false; renderVocab(el); });
    $('#v-reset', el).addEventListener('click', function () { resetVocabFilters(); vocab.bookId = book().id; renderVocab(el); });
    var search = $('#v-search', el);
    if (search) search.addEventListener('input', function (e) { vocab.q = e.target.value; vocab.idx = 0; vocab.flipped = false; vocab.groupDone = false; renderVocabBody(el); });
    renderVocabBody(el);
    var body = $('#vocab-body', el);
    body.addEventListener('click', function (e) {
      if (e.target.closest('[data-vfilter-reset]')) { resetVocabFilters(); renderVocab(el); }
      else if (e.target.closest('[data-vredo]')) { vocab.groupDone = false; vocab.idx = 0; vocab.flipped = false; renderVocabBody(el); }
      else if (e.target.closest('[data-vstatus-reset]')) { resetVocabFilters(); renderVocab(el); }
    });
  }
  PB.register('book/vocab', {
    render: function (el) {
      if (!fullGuard()) { PB.navigate('book/home'); return; }
      renderVocab(el);
      if (vocab.keyHandler) document.removeEventListener('keydown', vocab.keyHandler);
      vocab.keyHandler = function (e) {
        if (PB.currentRoute() !== 'book/vocab' || PB.isModalOpen() || vocab.mode !== 'cards' || vocab.groupDone) return;
        var tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'select' || tag === 'textarea' || e.target.closest('#flashcard')) return;
        var view = document.getElementById('view-book-vocab'); if (!view) return;
        var deck = filteredVocab(); if (!deck.length) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); vocab.idx = (vocab.idx + 1) % deck.length; vocab.flipped = false; renderVocabBody(view); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); vocab.idx = (vocab.idx - 1 + deck.length) % deck.length; vocab.flipped = false; renderVocabBody(view); }
      };
      document.addEventListener('keydown', vocab.keyHandler);
    },
    leave: function () { if (vocab.keyHandler) { document.removeEventListener('keydown', vocab.keyHandler); vocab.keyHandler = null; } }
  });

  /* ============================================================
   * 闯关测验
   * ============================================================ */
  var quiz = { bookId: null, phase: 'intro', idx: 0, answers: [], locked: false };
  var LETTERS = ['A', 'B', 'C', 'D'];

  function quizScore() { return quiz.answers.filter(function (a) { return a && a.correct; }).length; }
  function qKey(q) { return book().id + ':' + q.id; }
  function recordWrong(q) {
    var k = qKey(q), m = state.mistakes.quiz;
    if (m[k]) { m[k].wrongCount = (m[k].wrongCount || 1) + 1; m[k].lastAt = Date.now(); }
    else {
      m[k] = { bookId: book().id, qid: q.id, question: q.question, options: q.options.slice(), answer: q.answer, explain: q.explain, evidence: q.evidence, page: q.page, tag: q.tag, wrongCount: 1, addedAt: Date.now(), lastAt: Date.now() };
    }
    PB.save(); PB.updateBookTabs();
  }
  function resolveWrong(q) {
    var k = qKey(q), m = state.mistakes.quiz;
    if (m[k]) {
      delete m[k]; PB.save(); PB.updateBookTabs();
      var gained = PB.awardOnce(book().id, 'fixq:' + q.id, 2, '订正对一道测验错题', '📕');
      PB.toast('订正成功！已从错题集移出' + (gained ? '，+2⭐' : '。'), { icon: '✅', duration: 2400 });
      return true;
    }
    return false;
  }

  function renderQuiz(el) {
    var b = book();
    if (quiz.bookId !== b.id) { quiz.bookId = b.id; quiz.phase = 'intro'; quiz.idx = 0; quiz.answers = []; quiz.locked = false; }
    var st = bs();
    if (quiz.phase === 'intro') {
      var best = st.quiz.best;
      el.innerHTML = '<div class="page-head"><div><span class="eyebrow">QUIZ CHALLENGE · 5 QUESTIONS</span><h1>闯关测验</h1><p>读完绘本，来挑战 5 道英文选择题吧！答对一题 <b>+1⭐</b>；答错的题会自动进入 <b>错题集</b>，订正对了还能再得 <b>+2⭐</b>。</p></div></div>' +
        '<section class="quiz-intro card"><div class="qi-art"><div class="qi-book">📖</div><div class="qi-badge">?</div><div class="qi-badge b2">🏆</div></div>' +
        '<div class="qi-body"><h2>' + esc(b.title) + '<br><em>Reading Challenge</em></h2>' +
        '<p>5 道题，覆盖<strong>细节理解、因果推断、语境词义</strong>和<strong>双关与推理</strong>。选错会有小提示和原文依据，并且自动收进错题集。</p>' +
        '<div class="qi-tags"><span>🔍 细节理解</span><span>🧠 因果推断</span><span>📚 语境词义</span><span>😄 双关与推理</span></div>' +
        '<div class="qi-best">' + (best != null ? '🏅 最好成绩：<strong>' + best + ' / 5</strong> <span>· 已挑战 ' + (st.quiz.attempts || []).length + ' 次</span>' : '还没有挑战记录，来试试看吧！') + '</div>' +
        '<div class="qi-actions"><button type="button" class="btn btn-primary btn-lg" id="quiz-start">' + (best != null ? '再挑战一次 →' : '开始闯关 →') + '</button><button type="button" class="btn btn-ghost btn-lg" data-go="book/read">回去再读一遍绘本</button></div></div></section>';
      $('#quiz-start', el).addEventListener('click', function () { quiz.phase = 'playing'; quiz.idx = 0; quiz.answers = []; quiz.locked = false; renderQuiz(el); });
      return;
    }
    if (quiz.phase === 'playing') {
      var total = b.quiz.length, q = b.quiz[quiz.idx], ans = quiz.answers[quiz.idx], selected = ans ? ans.selected : null;
      var dots = b.quiz.map(function (_, i) { var cls = i < quiz.idx ? (quiz.answers[i].correct ? 'done-ok' : 'done-bad') : (i === quiz.idx ? 'now' : ''); return '<i class="' + cls + '"></i>'; }).join('');
      var options = q.options.map(function (opt, i) {
        var cls = ''; if (ans) { if (i === q.answer) cls = 'correct'; else if (i === selected) cls = 'wrong'; else cls = 'dim'; }
        return '<button type="button" class="q-option ' + cls + '" data-qopt="' + i + '"' + (ans ? ' disabled' : '') + '><span class="q-letter">' + LETTERS[i] + '</span><span class="q-text">' + esc(opt) + '</span>' +
          (ans && i === q.answer ? '<span class="q-mark">✓</span>' : '') + (ans && i === selected && i !== q.answer ? '<span class="q-mark">✕</span>' : '') + '</button>';
      }).join('');
      var fb = '';
      if (ans) {
        fb = '<div class="q-feedback ' + (ans.correct ? 'ok' : 'bad') + '"><div class="qf-head">' + (ans.correct ? '🎉 答对啦！' : '💡 再想一想～ 这道题已收进错题集') + '</div><p>' + esc(q.explain) + '</p>' +
          '<div class="qf-evidence"><span>📖 原文依据</span><blockquote>“' + esc(q.evidence) + '”</blockquote><small>' + esc(q.page) + '</small></div></div>';
      }
      el.innerHTML = '<div class="quiz-top"><button type="button" class="link-btn" id="quiz-quit">← 退出测验</button><div class="quiz-progress"><span>第 <b>' + (quiz.idx + 1) + '</b> / ' + total + ' 题</span><div class="quiz-dots">' + dots + '</div></div><span class="q-tag">' + esc(q.tag) + '</span></div>' +
        '<section class="quiz-card card"><div class="quiz-qno">QUESTION ' + (quiz.idx + 1) + '</div><h2 class="quiz-question">' + esc(q.question) + '</h2><div class="q-options">' + options + '</div>' + fb +
        (ans ? '<div class="quiz-next-row"><button type="button" class="btn btn-primary btn-lg" id="quiz-next">' + (quiz.idx === total - 1 ? '查看闯关成绩 →' : '下一题 →') + '</button></div>' : '') + '</section>';
      $('#quiz-quit', el).addEventListener('click', function () { quiz.phase = 'intro'; renderQuiz(el); });
      $$('[data-qopt]', el).forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (quiz.locked) return;
          var i = parseInt(btn.getAttribute('data-qopt'), 10), ok = i === q.answer;
          quiz.answers[quiz.idx] = { selected: i, correct: ok }; quiz.locked = true;
          if (ok) {
            if (!resolveWrong(q)) {
              var gained = PB.awardOnce(b.id, 'quiz:' + q.id, 1, '测验答对一题', '🏆');
              if (gained) PB.toast('答对啦！+1⭐', { icon: '🏆', duration: 1600 });
            }
          } else recordWrong(q);
          renderQuiz(el);
        });
      });
      var next = $('#quiz-next', el);
      if (next) next.addEventListener('click', function () {
        if (quiz.idx === total - 1) {
          var score = quizScore();
          st.quiz.attempts = st.quiz.attempts || [];
          st.quiz.attempts.push({ at: Date.now(), score: score, total: total });
          st.quiz.best = st.quiz.best == null ? score : Math.max(st.quiz.best, score);
          PB.save();
          if (score === total) PB.awardOnce(b.id, 'quiz:perfect', 3, '测验满分奖励', '🏆');
          PB.logSession({ type: 'quiz', icon: '🏆', title: '完成《' + b.titleZh + '》闯关测验：' + score + ' / ' + total, detail: score === total ? '全部答对，故事小专家！' : '答错的题已收进错题集，订正对了就能移出并赚积分。', bookId: b.id });
          PB.save(); quiz.phase = 'result';
          if (score >= 4) PB.confetti(46);
          renderQuiz(el);
        } else { quiz.idx += 1; quiz.locked = false; renderQuiz(el); }
      });
      return;
    }
    // result
    var score = quizScore(), total = b.quiz.length;
    var stars = score === 5 ? 3 : score === 4 ? 2 : score === 3 ? 1 : 0;
    var msg = score === 5 ? '满分！你是故事小专家！' : score === 4 ? '太棒了！只差一点点就满分！' : score === 3 ? '不错哦！答错的题已经放进错题集，去订正一下吧。' : '没关系！答错的题都收进错题集了，订正对了还能赚积分！';
    var wrongs = (st.quiz.attempts && quiz.answers.filter(function (a) { return !a.correct; }).length) || 0;
    var reviewList = b.quiz.map(function (q, i) {
      var a = quiz.answers[i] || { selected: -1, correct: false };
      return '<div class="qr-item ' + (a.correct ? 'ok' : 'bad') + '"><div class="qr-head"><span class="qr-no">' + (a.correct ? '✓' : '✕') + '</span><div><strong>' + (i + 1) + '. ' + esc(q.question) + '</strong><p>' +
        (a.correct ? '你选了：' + LETTERS[a.selected] + '. ' + esc(q.options[a.selected]) : '你选了：' + (a.selected >= 0 ? LETTERS[a.selected] + '. ' + esc(q.options[a.selected]) : '未作答') + '　→　正确答案：' + LETTERS[q.answer] + '. ' + esc(q.options[q.answer]) + '　· 已收进错题集') + '</p></div></div></div>';
    }).join('');
    el.innerHTML = '<section class="quiz-result card"><div class="qr-emoji">' + (score >= 4 ? '🎉' : score === 3 ? '👍' : '💪') + '</div>' +
      '<div class="qr-stars">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < stars ? 'on' : '') + '">★</span>'; }).join('') + '</div>' +
      '<h1>' + score + ' <small>/ ' + total + '</small></h1><p class="qr-msg">' + msg + '</p>' +
      '<p class="qr-best">' + (st.quiz.best === score ? '🏅 这是你的最好成绩！' : '🏅 历史最好成绩：' + st.quiz.best + ' / ' + total) + '</p>' +
      '<div class="qr-actions"><button type="button" class="btn btn-primary btn-lg" id="quiz-retry">🔄 再挑战一次</button>' +
      (wrongs ? '<button type="button" class="btn btn-soft btn-lg" data-go="book/mistakes">📕 去错题集订正（' + PB.countBookMistakes(b.id) + '）</button>' : '') +
      '<button type="button" class="btn btn-ghost btn-lg" data-go="book/home">回绘本首页</button></div></section>' +
      '<section class="section-block"><div class="section-head"><div><span class="eyebrow">ANSWER REVIEW</span><h2>逐题回顾</h2></div><p class="section-note">看看每道题你选了什麼，以及正确答案。</p></div><div class="qr-list">' + reviewList + '</div></section>';
    $('#quiz-retry', el).addEventListener('click', function () { quiz.phase = 'playing'; quiz.idx = 0; quiz.answers = []; quiz.locked = false; renderQuiz(el); window.scrollTo(0, 0); });
  }
  PB.register('book/quiz', {
    render: function (el) {
      if (!fullGuard()) { PB.navigate('book/home'); return; }
      renderQuiz(el);
    },
    leave: function () { }
  });
})();
