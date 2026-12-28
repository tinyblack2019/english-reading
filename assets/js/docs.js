/*!
 * docs.js — 知识清单 / 能力手册 / 错题集
 */
(function () {
  'use strict';
  var PB = window.PB, esc = PB.esc, $ = PB.$, $$ = PB.$$;
  var state = PB.state;
  function book() { return PB.BOOK; }
  function bs() { return PB.bookState(); }
  function fullGuard() { return !!(PB.BOOK && !PB.isLite(PB.BOOK)); }

  function scrollToId(id) {
    var target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function keepScroll(el, fn) {
    var y = window.scrollY;
    fn();
    requestAnimationFrame(function () { window.scrollTo(0, y); });
  }
  function levelClass(level) { return 'lv-' + String(level).replace('/', ''); }

  /* ============================================================
   * 知识清单
   * ============================================================ */
  function kqOf(qk) {
    var K = PB.KNOWLEDGE; if (!K) return null;
    if (qk.indexOf('pre') === 0) return K.preQuestions[parseInt(qk.slice(3), 10)];
    return K.practice[parseInt(qk.slice(1), 10)];
  }
  function kSelected(qk) { var v = bs().knowledgePractice[qk]; return typeof v === 'number' ? v : undefined; }
  function docTitleHTML(b) {
    if (b.id === 'mercy-watson-01') return 'Mercy Watson <em>to the Rescue</em>';
    var i = b.title.indexOf(': ');
    if (i >= 0) return esc(b.title.slice(0, i + 1)) + ' <em>' + esc(b.title.slice(i + 2)) + '</em>';
    if (b.title.indexOf('Mercy Watson ') === 0) return 'Mercy Watson <em>' + esc(b.title.slice(13)) + '</em>';
    return esc(b.title);
  }

  function miniQuizHTML(q, qk, selected) {
    var answered = typeof selected === 'number';
    var letters = ['A', 'B', 'C', 'D'];
    var opts = q.options.map(function (o, i) {
      var cls = '';
      if (answered) { if (i === q.answer) cls = 'correct'; else if (i === selected) cls = 'wrong'; else cls = 'dim'; }
      return '<button type="button" class="mq-opt ' + cls + '" data-kopt="' + i + '" data-qk="' + qk + '"' + (answered ? ' disabled' : '') + '>' +
        '<span class="mq-letter">' + letters[i] + '</span><span>' + esc(o) + '</span>' + (answered && i === q.answer ? '<i class="mq-mark">✓</i>' : '') + '</button>';
    }).join('');
    var fb = '';
    if (answered) {
      var ok = selected === q.answer;
      fb = '<div class="mq-fb ' + (ok ? 'ok' : 'bad') + '"><strong>' + (ok ? '🎉 答对啦！' : '💡 再想一想') + '</strong> ' + esc(q.explain) +
        '</div>';
    }
    return '<div class="mini-quiz" data-qk="' + qk + '" data-qtext="' + esc(q.q) + '">' +
      (qk.indexOf('pre') === 0 ? '<p class="mq-q">' + esc(q.q) + '</p>' : '<div class="mq-title">' + esc(q.q) + '</div>') +
      '<div class="mq-opts">' + opts + '</div>' + fb +
      (answered && qk.indexOf('p') === 0 ? '<button type="button" class="link-btn mq-reset" data-kreset="' + qk + '">↺ 重做这道题</button>' : '') +
    '</div>';
  }

  function docHeroHTML(opts) {
    return '<header class="doc-hero ' + opts.cls + '">' +
      '<div class="dh-left">' +
        '<span class="doc-kicker">' + opts.kicker + '</span>' +
        '<h1>' + opts.title + '</h1>' +
        '<p class="dh-sub">' + opts.sub + '</p>' +
        '<p class="dh-tag">' + opts.tag + '</p>' +
      '</div>' +
      '<div class="dh-right">' +
        '<div class="doc-meta">' + opts.meta.map(function (m) { return '<span>' + m + '</span>'; }).join('') + '</div>' +
        '<div class="doc-stamp" aria-hidden="true">' + opts.stamp + '</div>' +
      '</div>' +
    '</header>';
  }
  function docSecHead(no, en, title, desc) {
    return '<div class="doc-sec-head"><span class="doc-sec-no">' + no + '</span><div><span class="doc-sec-en">' + en + '</span><h2>' + title + '</h2>' + (desc ? '<p>' + desc + '</p>' : '') + '</div></div>';
  }
  function knowledgeSubnav() {
    var items = [['k-map', '词汇地图'], ['k-phonics', '拼读'], ['k-pre', '文化 & 读前'], ['k-words', '阅读词汇'], ['k-grammar', '语法'], ['k-colloc', '固定搭配'], ['k-usage', '常用词'], ['k-wordplay', '双关语'], ['k-skill', '阅读技能'], ['k-part', '过去分词'], ['k-practice', '小测']];
    return '<div class="doc-toolbar"><div class="doc-subnav">' + items.map(function (it) { return '<button type="button" class="subnav-pill" data-doc-scroll="' + it[0] + '">' + it[1] + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="btn btn-ghost btn-sm btn-print" data-print="1">🖨️ 打印 / 保存 PDF</button></div>';
  }

  function renderKnowledge(el) {
    var K = PB.KNOWLEDGE, BOOK = PB.BOOK;
    if (!K) { PB.navigate('book/home'); return; }
    var map = K.vocabMap;
    var html = knowledgeSubnav();
    html += '<article class="doc-paper knowledge-paper">';
    html += docHeroHTML({
      cls: 'knowledge-hero', kicker: 'KNOWLEDGE LIST · 知识清单',
      title: docTitleHTML(BOOK), sub: '《' + esc(BOOK.titleZh) + '》英文绘本精读知识清单',
      tag: K.tagline + ' · ' + K.kicker,
      meta: (function () { var m = []; if (BOOK.ar) m.push('AR ' + BOOK.ar); if (BOOK.lexile) m.push('Lexile ' + BOOK.lexile + 'L'); m.push((BOOK.chapterCount || (BOOK.chapters || []).length) + ' Chapters'); if (BOOK.stats && BOOK.stats.words) m.push('约 ' + Math.round(BOOK.stats.words / 100) * 100 + ' 词'); return m; })(), stamp: '思维<br>导图'
    });

    /* 01 Mind map */
    html += '<section class="doc-sec" id="k-map">' + docSecHead('01', 'VOCABULARY 1 · MIND MAP', '词汇模块 · 思维导图', '按故事场景分组记忆，看到单词就能想起画面。') +
      '<div class="mind-wrap">' +
        '<div class="mind-center"><span class="mc-emoji">🐷</span><div><strong>' + esc(map.centerEn) + '</strong><small>' + esc(map.centerZh) + ' · Story Vocabulary Map</small></div></div>' +
        '<div class="mind-branches">' + map.branches.map(function (b) {
          return '<div class="mind-branch mb-' + b.color + '"><div class="mb-head"><span>' + b.icon + '</span><h3>' + esc(b.title) + '</h3></div><div class="mb-items">' +
            b.items.map(function (it) { return '<div class="mb-item"><span>' + it.icon + '</span><div><b>' + esc(it.en) + '</b><small>' + esc(it.zh) + '</small></div></div>'; }).join('') + '</div></div>';
        }).join('') + '</div>' +
      '</div></section>';

    /* 02 Phonics */
    html += '<section class="doc-sec" id="k-phonics">' + docSecHead('02', 'SOUNDS AND SPELLING', K.phonics.title + ' · 拼读小课堂', K.phonics.intro) +
      '<div class="phonics-grid">' + K.phonics.sounds.map(function (s) {
        return '<div class="sound-card"><div class="sound-top"><span class="sound-ipa">' + s.ipa + '</span><div><strong>' + esc(s.spelling) + '</strong><small>常见拼写</small></div></div>' +
          '<p class="sound-tip">' + esc(s.tip) + '</p>' +
          '<div class="sound-words">' + s.words.map(function (w) {
            return '<button type="button" class="sound-word" data-speak="' + esc(w.w) + '" title="点我听发音"><span class="sw-w">' + esc(w.w) + ' <em>' + esc(w.ipa) + '</em></span><small>' + esc(w.zh) + '</small><i>🔊</i></button>';
          }).join('') + '</div>' +
          '<div class="error-box"><strong>⚠️ 常见错误</strong><p>' + esc(s.error.replace(/^常见错误：/, '')) + '</p></div></div>';
      }).join('') + '</div></section>';

    /* 03 Pre-reading */
    var cultureIcons = ['🏘️', '🚒', '🍞', '🥂'];
    html += '<section class="doc-sec" id="k-pre">' + docSecHead('03', 'STORY · PRE-READING', '故事模块 · 文化小贴士 & 读前问题', '读故事前，先了解一点背景，再带着问题去读。') +
      '<div class="sub-title">Pre-reading · Culture notes 文化小贴士</div>' +
      '<div class="culture-grid">' + K.culture.map(function (c, i) {
        return '<div class="culture-card"><div class="cc-top"><span class="cc-ico">' + cultureIcons[i % cultureIcons.length] + '</span><div><strong>' + esc(c.title) + '</strong><small>' + esc(c.en) + '</small></div></div><p>' + esc(c.zh) + '</p></div>';
      }).join('') + '</div>' +
      '<div class="sub-title">Questions · 读前小问题</div>' +
      '<div class="mq-grid">' + K.preQuestions.map(function (q, i) { return miniQuizHTML(q, 'pre' + i, kSelected('pre' + i)); }).join('') + '</div>' +
      '<div class="open-note"><span>💭</span><p><b>读前猜一猜：</b>' + esc(K.preOpen) + '</p></div>' +
      '</section>';

    /* 04 Reading words */
    html += '<section class="doc-sec" id="k-words">' + docSecHead('04', 'STORY · PRE-READING READING WORDS', '阅读词汇 · ' + K.readingWords.length + ' 个故事关键词', '体例参考思悦知识清单：音标 · 词性 · 英文释义 · 原句 · 例句 · 搭配。') +
      '<div class="rw-list">' + K.readingWords.map(function (w, i) {
        return '<div class="rw-card"><div class="rw-no">' + (i + 1) + '</div><div class="rw-body">' +
          '<div class="rw-head"><div class="rw-title"><strong>' + esc(w.word) + '</strong><span class="rw-ipa">' + esc(w.ipa) + '</span><span class="rw-pos">' + esc(w.pos) + '</span><span class="rw-zh">' + esc(w.zh) + '</span></div>' +
          '<button type="button" class="speak-btn" data-speak="' + esc(w.word) + '" aria-label="听发音">🔊</button><span class="level-badge ' + levelClass(w.level) + '">' + esc(w.level) + '</span></div>' +
          '<div class="rw-lines">' +
            '<p><span class="rw-tag t-en">英</span>' + esc(w.en) + '</p>' +
            '<p><span class="rw-tag t-orig">原</span><em>' + esc(w.book) + '</em></p>' +
            '<p><span class="rw-tag t-ex">例</span>' + esc(w.example) + ' <span class="rw-exzh">' + esc(w.exampleZh) + '</span></p>' +
            '<p><span class="rw-tag t-col">搭</span><b>' + esc(w.collocation) + '</b> · ' + esc(w.note) + '</p>' +
          '</div></div></div>';
      }).join('') + '</div></section>';

    /* 05 Grammar */
    html += '<section class="doc-sec" id="k-grammar">' + docSecHead('05', 'LANGUAGE · 语用模块', '语法精讲 · 三个重点', '先看含义和结构，再读原句，最后看小贴士。') +
      K.grammar.map(function (g) {
        var h = '<div class="grammar-card"><div class="gc-head"><span class="gc-badge">' + esc(g.badge) + '</span><div><h3>' + esc(g.title) + '</h3><p>' + esc(g.subtitle) + '</p></div></div>';
        h += '<div class="gc-meaning"><span>含义</span><p>' + esc(g.meaning) + '</p></div>';
        if (g.timeline && g.timeline.length) {
          h += '<div class="timeline" aria-label="时间轴示意"><span class="tl-label">时间轴</span><div class="tl-track">' + g.timeline.map(function (t, i) {
            return (i ? '<i class="tl-arrow">→</i>' : '') + '<div class="tl-item tl-' + t.type + '"><span>' + esc(t.label) + '</span></div>';
          }).join('') + '</div></div>';
        }
        h += '<div class="gc-structures">' + g.structures.map(function (s) {
          return '<div class="gc-row"><span class="gc-label">' + esc(s.label) + '</span><code class="gc-form">' + esc(s.form) + '</code><span class="gc-ex">' + esc(s.ex) + '</span></div>';
        }).join('') + '</div>';
        if (g.keywords) {
          h += '<div class="kw-table"><div class="kw-head"><span>小词</span><span>用法规则</span><span>例句</span></div>' + g.keywords.map(function (k) {
            return '<div class="kw-row"><strong>' + esc(k.word) + ' <small>' + esc(k.zh) + '</small></strong><span>' + esc(k.rule) + '</span><em>' + esc(k.ex) + '</em></div>';
          }).join('') + '</div>';
        }
        h += '<div class="gc-examples">' + g.examples.map(function (ex) {
          return '<div class="gc-ex-item"><p class="gc-ex-en">“' + esc(ex.en) + '”</p><p class="gc-ex-zh">' + esc(ex.zh) + '</p><p class="gc-ex-note">' + esc(ex.note) + '</p></div>';
        }).join('') + '</div>';
        if (g.compare) {
          h += '<div class="gc-compare">' + g.compare.map(function (c) {
            return '<div class="gcc-item"><span class="gcc-label">' + esc(c.label) + '</span><p class="gcc-ex">' + esc(c.ex) + '</p><p class="gcc-note">' + esc(c.note) + '</p></div>';
          }).join('') + '</div>';
        }
        h += '<div class="gc-tip"><span>💡</span><p>' + esc(g.tip) + '</p></div></div>';
        return h;
      }).join('') + '</section>';

    /* 06 Collocations */
    html += '<section class="doc-sec" id="k-colloc">' + docSecHead('06', 'COLLOCATIONS & PHRASES', '固定搭配 · 按场景记忆', '把搭配放回故事场景里，一次记住一串。') +
      K.collocationGroups.map(function (g) {
        return '<div class="collo-group"><div class="cg-head"><span class="cg-ico">' + g.icon + '</span><div><h3>' + esc(g.title) + ' <em>' + esc(g.en) + '</em></h3></div><span class="cg-count">' + g.items.length + ' 个</span></div>' +
          '<div class="table-scroll"><table class="collo-table"><thead><tr><th>搭配 / 短语</th><th>含义</th><th>用法提示</th></tr></thead><tbody>' +
          g.items.map(function (it) { return '<tr><td><b>' + esc(it.phrase) + '</b></td><td>' + esc(it.zh) + '</td><td>' + esc(it.note) + '</td></tr>'; }).join('') +
          '</tbody></table></div></div>';
      }).join('') + '</section>';

    /* 07 Usage words */
    html += '<section class="doc-sec" id="k-usage">' + docSecHead('07', 'USEFUL WORDS', '常用词 · 让表达更生动', '这些高频词在故事里反复出现，读熟它们，写作时也能用上。') +
      '<div class="usage-grid">' + K.usageWords.map(function (w) {
        return '<div class="usage-card"><div class="uc-head"><strong>' + esc(w.word) + '</strong><span class="uc-ipa">' + esc(w.ipa) + '</span><span class="uc-pos">' + esc(w.pos) + '</span><span class="uc-zh">' + esc(w.zh) + '</span></div>' +
          '<p class="uc-ex">“' + esc(w.ex) + '”</p><p class="uc-exzh">' + esc(w.zh) + '</p><p class="uc-note">' + esc(w.note) + '</p></div>';
      }).join('') + '</div></section>';

    /* 08 Wordplay */
    html += '<section class="doc-sec" id="k-wordplay">' + docSecHead('08', 'AUTHOR’S WORDPLAY', '文字游戏 · 作者的幽默密码', '读懂这三个词，就读懂了这本书一半的笑点。') +
      '<div class="wordplay-grid">' + K.wordplay.map(function (w) {
        return '<div class="wordplay-card"><div class="wp-top"><strong>' + esc(w.word) + '</strong><span>' + esc(w.ipa) + '</span></div>' +
          '<div class="wp-means"><div><span>意思 ①</span><p>' + esc(w.mean1) + '</p></div><div><span>意思 ②</span><p>' + esc(w.mean2) + '</p></div></div>' +
          '<blockquote>' + esc(w.ex) + '</blockquote><p class="wp-why">' + esc(w.why) + '</p></div>';
      }).join('') + '</div></section>';

    /* 09 Reading skills */
    var rs = K.readingSkill;
    html += '<section class="doc-sec" id="k-skill">' + docSecHead('09', 'READING SKILLS', '阅读技能 · 读懂故事，也读懂人', '文体特征、阅读策略、社会情感与故事山。') +
      '<div class="skill-top"><div class="skill-type"><span>文体 Text type</span><h3>' + esc(rs.textType) + '</h3></div><ul class="feature-list">' + rs.features.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="sub-title">Reading strategies · 阅读策略</div>' +
      '<div class="strategy-grid">' + rs.strategies.map(function (s, i) {
        return '<div class="strategy-card"><span class="st-no">' + (i + 1) + '</span><h4>' + esc(s.title) + '</h4><p>' + esc(s.text) + '</p></div>';
      }).join('') + '</div>' +
      '<div class="sub-title">Social & emotional skills · 社会情感</div>' +
      '<div class="sel-grid">' + rs.socialEmotional.map(function (s) {
        return '<div class="sel-card"><h4>' + esc(s.title) + '</h4><p>' + esc(s.text) + '</p></div>';
      }).join('') + '</div>' +
      '<div class="sub-title">Story mountain · 故事山</div>' +
      '<div class="mountain">' + rs.storyMountain.map(function (m, i) {
        return '<div class="mt-step"><span class="mt-no">' + (i + 1) + '</span><strong>' + esc(m.stage) + '</strong><p>' + esc(m.text) + '</p></div>';
      }).join('') + '</div>' +
      '</section>';

    /* 10 Participles */
    var half = Math.ceil(K.participles.length / 2);
    function partTable(rows) {
      return '<div class="table-scroll"><table class="part-table"><thead><tr><th>动词原形</th><th>过去式</th><th>过去分词</th><th>中文</th></tr></thead><tbody>' +
        rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td><b>' + esc(r[2]) + '</b></td><td>' + esc(r[3]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
    html += '<section class="doc-sec" id="k-part">' + docSecHead('10', 'IRREGULAR VERBS', '过去分词表 · 现在完成时的好帮手', '参考思悦知识清单体例，整理本书及高频不规则动词。') +
      '<div class="part-grid">' + partTable(K.participles.slice(0, half)) + partTable(K.participles.slice(half)) + '</div></section>';

    /* 11 Practice */
    html += '<section class="doc-sec" id="k-practice">' + docSecHead('11', 'QUICK CHECK', '知识清单小测 · ' + K.practice.length + ' 题', '读完了清单，来做 ' + K.practice.length + ' 道小题检验一下吧！') +
      '<div class="mq-grid practice-grid">' + K.practice.map(function (q, i) { return miniQuizHTML(q, 'p' + i, kSelected('p' + i)); }).join('') + '</div>' +
      '<div class="practice-foot"><button type="button" class="btn btn-ghost btn-sm" data-kresetall="1">↺ 全部重做</button><button type="button" class="btn btn-primary btn-sm" data-go="quiz">去闯关测验（5 题）→</button></div>' +
      '</section>';

    html += '</article>';
    el.innerHTML = html;
  }

  function onKnowledgeClick(e) {
    if (PB.currentRoute() !== 'knowledge') return;
    var t = e.target;
    var print = t.closest('[data-print]');
    if (print) { window.print(); return; }
    var sc = t.closest('[data-doc-scroll]');
    if (sc) { scrollToId(sc.getAttribute('data-doc-scroll')); return; }
    var sp = t.closest('[data-speak]');
    if (sp) { PB.speakWord(sp.getAttribute('data-speak')); return; }
    var rs = t.closest('[data-kresetall]');
    if (rs) {
      Object.keys(km.practice).forEach(function (k) { if (k.indexOf('p') === 0) delete km.practice[k]; });
      var view = document.getElementById('view-knowledge');
      keepScroll(view, function () { renderKnowledge(view); });
      return;
    }
    var kr = t.closest('[data-kreset]');
    if (kr) {
      var qk = kr.getAttribute('data-kreset'); delete km.practice[qk];
      var box = t.closest('.mini-quiz');
      if (box) box.outerHTML = miniQuizHTML(KQ_MAP[qk], qk, undefined);
      return;
    }
    var opt = t.closest('[data-kopt]');
    if (opt) {
      var kq = opt.getAttribute('data-qk');
      if (typeof km.practice[kq] === 'number') return;
      km.practice[kq] = parseInt(opt.getAttribute('data-kopt'), 10);
      var mq = t.closest('.mini-quiz');
      if (mq) mq.outerHTML = miniQuizHTML(KQ_MAP[kq], kq, km.practice[kq]);
      return;
    }
  }


  function onKnowledgeClick(e) {
    if (PB.currentRoute() !== 'book/knowledge') return;
    var t = e.target;
    var print = t.closest('[data-print]'); if (print) { window.print(); return; }
    var sc = t.closest('[data-doc-scroll]'); if (sc) { scrollToId(sc.getAttribute('data-doc-scroll')); return; }
    var sp = t.closest('[data-speak]'); if (sp) { PB.playWord(book(), sp.getAttribute('data-speak')); return; }
    var st = bs();
    var rs = t.closest('[data-kresetall]');
    if (rs) {
      Object.keys(st.knowledgePractice).forEach(function (k) { if (k.indexOf('p') === 0) delete st.knowledgePractice[k]; });
      PB.save();
      var view = document.getElementById('view-book-knowledge');
      keepScroll(view, function () { renderKnowledge(view); });
      return;
    }
    var kr = t.closest('[data-kreset]');
    if (kr) {
      var qk = kr.getAttribute('data-kreset'); delete st.knowledgePractice[qk]; PB.save();
      var box = t.closest('.mini-quiz'); if (box) box.outerHTML = miniQuizHTML(kqOf(qk), qk, undefined);
      return;
    }
    var opt = t.closest('[data-kopt]');
    if (opt) {
      var kq = opt.getAttribute('data-qk');
      if (typeof st.knowledgePractice[kq] === 'number') return;
      var idx = parseInt(opt.getAttribute('data-kopt'), 10);
      st.knowledgePractice[kq] = idx; PB.save();
      if (kq.indexOf('p') === 0) {
        var q = kqOf(kq);
        if (q && idx === q.answer) {
          var gained = PB.awardOnce(book().id, 'kp:' + kq, 1, '知识清单小测答对', '🗺️');
          if (gained) PB.toast('答对啦！+1⭐', { icon: '🌟', duration: 1800 });
        }
      }
      var mq = t.closest('.mini-quiz'); if (mq) mq.outerHTML = miniQuizHTML(kqOf(kq), kq, idx);
      return;
    }
  }

  PB.register('book/knowledge', {
    render: function (el) { renderKnowledge(el); },
    leave: function () { }
  });

  var wbAudio = { el: null, key: null };
  var wbSaveTimer = null;

  function wbState() { return bs().workbook; }
  function wbScheduleSave() { clearTimeout(wbSaveTimer); wbSaveTimer = setTimeout(function () { PB.save(); }, 200); }
  function wbVal(key) { var v = wbState().values[key]; return v == null ? '' : v; }
  function wbCheck(key) { return wbState().checks[key]; }
  function normalizeA(s) { return PB.normalizeAnswer(s).replace(/[’‘`]/g, "'"); }
  function accepted(ans, val) {
    val = normalizeA(val);
    if (!val) return false;
    return ans.some(function (a) { return normalizeA(a) === val; });
  }
  function fbHTML(ok, okText, badText) {
    if (ok === undefined) return '';
    return ok ? '<span class="fb ok">✓ ' + okText + '</span>' : '<span class="fb bad">✕ ' + badText + '</span>';
  }
  function itemClass(key) { var c = wbCheck(key); return c === true ? ' ok' : c === false ? ' bad' : ''; }

  function wbSubnav() {
    var W = PB.WORKBOOK || { sections: [] };
    var items = W.sections.map(function (s) { return [s.id, s.badge]; });
    return '<div class="doc-toolbar"><div class="doc-subnav">' + items.map(function (it) { return '<button type="button" class="subnav-pill" data-doc-scroll="wb-' + it[0] + '">' + it[1] + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="btn btn-ghost btn-sm btn-print" data-print="1">🖨️ 打印 / 保存 PDF</button></div>';
  }

  function splitPrompt(prompt, key, placeholder, value, type) {
    var parts = String(prompt).split('___');
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      out += esc(parts[i]);
      if (i < parts.length - 1) {
        if (type === 'example') out += '<span class="blank-example">' + esc(key) + '</span>';
        else out += '<input type="text" class="wb-input" data-wb-input data-key="' + esc(key) + '" value="' + esc(value || '') + '" placeholder="' + esc(placeholder || '填一填') + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="填空">';
      }
    }
    return out;
  }

  function exampleRow(html) {
    return '<div class="wb-example"><span class="wb-ex-no">例</span><div>' + html + '</div></div>';
  }

  function answerKeyHTML(ex) {
    switch (ex.type) {
      case 'fill':
        return ex.items.map(function (it, i) { return (i + 1) + '. <b>' + esc(it.display || it.answer[0]) + '</b>'; }).join('　');
      case 'table':
        return ex.items.map(function (it) { return esc(it.base) + ' → <b>' + esc(it.answer[0]) + '</b>'; }).join('　');
      case 'order':
        if (ex.mode === 'rank') {
          return ex.items.slice().sort(function (a, b) { return a.answer - b.answer; }).map(function (it) { return '<b>' + it.answer + '.</b> ' + esc(it.text); }).join('<br>');
        }
        return ex.items.map(function (it, i) { return (i + 1) + '. ' + esc(it.answer); }).join('<br>');
      case 'correct':
        return ex.items.map(function (it, i) { return (i + 1) + '. <b>' + esc(it.display || it.answer[0]) + '</b>'; }).join('　');
      case 'choice':
        return ex.items.map(function (it, i) { return (i + 1) + '. <b>' + 'ABC'[it.answer] + '</b>'; }).join('　');
      case 'tf':
        return ex.items.map(function (it, i) { return (i + 1) + '. <b>' + (it.answer ? 'T' : 'F') + '</b>'; }).join('　');
      case 'match':
        return ex.pairs.map(function (p, i) { return (i + 1) + '. <b>' + esc(p.left) + '</b> — ' + esc(p.right); }).join('<br>');
      case 'sort':
        return ex.categories.map(function (c) {
          return '<b>' + esc(c) + '</b>：' + ex.words.filter(function (w) { return w.cat === c; }).map(function (w) { return esc(w.w); }).join('、');
        }).join('<br>');
      default: return '';
    }
  }
  function answerKeyDetails(ex) {
    var body = answerKeyHTML(ex);
    if (!body) return '';
    return '<details class="wb-key"><summary>查看本题答案</summary><div class="wb-key-body">' + body + '</div></details>';
  }

  function renderExercise(ex) {
    var h = '<div class="wb-ex card" id="ex-' + ex.id + '">' +
      '<div class="wb-ex-head"><div class="wb-ex-title"><span class="wb-no">' + esc(ex.no) + '</span><h3>' + esc(ex.title) + '</h3></div><p class="wb-instr">' + esc(ex.instruction) + '</p></div><div class="wb-ex-body">';

    if (ex.type === 'fill') {
      if (ex.wordbank && ex.wordbank.length) {
        h += '<div class="wordbank"><span>词库 Word bank</span><div>' + ex.wordbank.map(function (w) { return '<button type="button" class="bank-chip" data-speak="' + esc(w) + '" title="点我听发音">' + esc(w) + '</button>'; }).join('') + '</div></div>';
      }
      if (ex.example) {
        h += exampleRow('<p>' + splitPrompt(ex.example.prompt, ex.example.answer, '', '', 'example') + '</p>');
      }
      h += ex.items.map(function (it, i) {
        var c = wbCheck(it.id);
        var fb = c === true ? '正确！' + (it.display ? '<b>' + esc(it.display) + '</b>' : '') : ('再想想' + (it.hint ? '：' + esc(it.hint) : '，注意时态和固定搭配。'));
        return '<div class="wb-item wb-fill-item' + itemClass(it.id) + '" data-key="' + it.id + '">' +
          '<div class="wb-line"><span class="wb-qno">' + (i + 1) + '</span><p class="wb-sentence">' + splitPrompt(it.prompt, it.id, '填空', wbVal(it.id)) + '</p>' +
          '<button type="button" class="btn btn-soft btn-sm" data-wb-check="' + it.id + '" data-ex="' + ex.id + '">检查</button></div>' +
          '<div class="wb-feedback">' + fbHTML(c, fb, fb) + '</div></div>';
      }).join('');
    }

    else if (ex.type === 'table') {
      h += '<div class="table-scroll"><table class="wb-table wb-table-input"><thead><tr><th class="th-num">#</th>' + ex.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
        ex.items.map(function (it, i) {
          var c = wbCheck(it.id);
          return '<tr class="wb-item' + itemClass(it.id) + '" data-key="' + it.id + '"><td class="num">' + (i + 1) + '</td><td><b>' + esc(it.base) + '</b></td><td>' + esc(it.past) + '</td>' +
            '<td><input type="text" class="wb-input wb-input-sm" data-wb-input data-key="' + it.id + '" value="' + esc(wbVal(it.id)) + '" placeholder="过去分词" autocomplete="off" spellcheck="false" aria-label="' + esc(it.base) + ' 的过去分词">' +
            (c === false ? '<span class="fb bad"> ✕ 再想想</span>' : c === true ? '<span class="fb ok"> ✓</span>' : '') + '</td>' +
            '<td><button type="button" class="btn btn-ghost btn-sm" data-wb-check="' + it.id + '" data-ex="' + ex.id + '">检查</button></td></tr>';
        }).join('') + '</tbody></table></div>';
    }

    else if (ex.type === 'choice') {
      if (ex.example) {
        h += exampleRow('<p class="wb-ex-q">' + esc(ex.example.q) + '</p><div class="q-options small">' + ex.example.options.map(function (o, i) {
          return '<span class="q-option static ' + (i === ex.example.answer ? 'correct' : 'dim') + '"><span class="q-letter">' + 'ABC'[i] + '</span><span class="q-text">' + esc(o) + '</span>' + (i === ex.example.answer ? '<span class="q-mark">✓</span>' : '') + '</span>';
        }).join('') + '</div>' + (ex.example.transcript ? '<p class="wb-ex-tr">🎧 听力原文：' + esc(ex.example.transcript) + '</p>' : ''));
      }
      h += ex.items.map(function (it, i) {
        var sel = wbState().choices[it.id];
        var answered = sel !== undefined;
        var ok = answered && sel === it.answer;
        var options = it.options.map(function (o, oi) {
          var cls = '';
          if (answered) { if (oi === it.answer) cls = 'correct'; else if (oi === sel) cls = 'wrong'; else cls = 'dim'; }
          return '<button type="button" class="q-option ' + cls + '" data-wb-opt="' + oi + '" data-key="' + it.id + '"' + (answered ? ' disabled' : '') + '><span class="q-letter">' + 'ABC'[oi] + '</span><span class="q-text">' + esc(o) + '</span>' +
            (answered && oi === it.answer ? '<span class="q-mark">✓</span>' : '') + (answered && oi === sel && oi !== it.answer ? '<span class="q-mark">✕</span>' : '') + '</button>';
        }).join('');
        var audioBtn = it.audio ? '<button type="button" class="btn btn-soft btn-sm wb-audio-btn" data-wb-audio="' + esc(it.audio) + '" data-audio-key="' + it.id + '">🔊 播放录音</button>' :
          (it.transcript ? '' : '');
        var trKey = 'tr:' + it.id;
        var trBtn = it.transcript ? '<button type="button" class="btn btn-ghost btn-sm" data-wb-transcript="' + it.id + '">' + (wbState().reveals[trKey] ? '收起听力原文' : '查看听力原文') + '</button>' : '';
        var trBox = (it.transcript && wbState().reveals[trKey]) ? '<div class="wb-transcript"><span>🎧 听力原文</span><p>' + esc(it.transcript) + '</p></div>' : '';
        var fb = '';
        if (answered) {
          fb = '<div class="wb-choice-fb ' + (ok ? 'ok' : 'bad') + '"><strong>' + (ok ? '✓ 答对啦！' : '✕ 再想一想') + '</strong> ' + esc(it.explain || '') +
            (ok ? '' : ' <button type="button" class="link-btn" data-wb-retry="' + it.id + '">↺ 再试一次</button>') + '</div>';
        }
        return '<div class="wb-choice-item wb-item' + (answered ? (ok ? ' ok' : ' bad') : '') + '" data-key="' + it.id + '">' +
          '<div class="wb-choice-head"><span class="wb-qno">' + (i + 1) + '</span><p class="wb-ex-q">' + esc(it.q) + '</p><span class="wb-audio-wrap">' + audioBtn + trBtn + '</span></div>' +
          '<div class="q-options small">' + options + '</div>' + trBox + fb + '</div>';
      }).join('');
    }

    else if (ex.type === 'match') {
      var rights = PB.shuffleSeeded(ex.pairs.map(function (p, i) { return { text: p.right, idx: i }; }), PB.hashStr(ex.id));
      var letters = 'ABCDEFGH';
      h += ex.pairs.map(function (p, i) {
        var key = ex.id + ':' + i; var val = wbVal(key); var c = wbCheck(key);
        return '<div class="wb-item wb-match-item' + itemClass(key) + '" data-key="' + key + '">' +
          '<div class="wb-line"><span class="wb-qno">' + (i + 1) + '</span><span class="wm-left">' + esc(p.left) + '</span>' +
          '<select class="select wm-select" data-wb-select data-key="' + key + '" aria-label="为 ' + esc(p.left) + ' 选择英文解释"><option value="">— 选择英文解释 —</option>' +
          rights.map(function (r, ri) { return '<option value="' + ri + '"' + (val === String(ri) ? ' selected' : '') + '>' + letters[ri] + '. ' + esc(r.text) + '</option>'; }).join('') + '</select>' +
          '</div><div class="wb-feedback">' + fbHTML(c, '配对正确！', '配对不太对，再读读英文解释。') + '</div></div>';
      }).join('') +
      '<div class="wb-group-check"><button type="button" class="btn btn-primary btn-sm" data-wb-check-group="' + ex.id + '">检查本题</button></div>';
    }

    else if (ex.type === 'sort') {
      h += '<div class="wb-sort-grid">' + ex.words.map(function (w, i) {
        var key = ex.id + ':' + i; var val = wbVal(key); var c = wbCheck(key);
        return '<div class="wb-item wb-sort-item' + itemClass(key) + '" data-key="' + key + '">' +
          '<button type="button" class="word-chip" data-speak="' + esc(w.w) + '">' + esc(w.w) + ' <i>🔊</i></button>' +
          '<select class="select select-sm" data-wb-select data-key="' + key + '" aria-label="为 ' + esc(w.w) + ' 选择分类"><option value="">选择分类</option>' +
          ex.categories.map(function (cat) { return '<option value="' + esc(cat) + '"' + (val === cat ? ' selected' : '') + '>' + esc(cat) + '</option>'; }).join('') + '</select>' +
          '<span class="wb-feedback">' + (c === true ? '<span class="fb ok">✓</span>' : c === false ? '<span class="fb bad">✕</span>' : '') + '</span></div>';
      }).join('') + '</div><div class="wb-group-check"><button type="button" class="btn btn-primary btn-sm" data-wb-check-group="' + ex.id + '">检查本题</button></div>';
    }

    else if (ex.type === 'order') {
      if (ex.mode === 'rank') {
        var n = ex.items.length;
        var shuffled = PB.shuffleSeeded(ex.items, PB.hashStr(ex.id));
        h += '<div class="wb-rank-list">' + shuffled.map(function (it) {
          var key = ex.id + ':' + it.id; var val = wbVal(key); var c = wbCheck(key);
          var opts = '<option value="">?</option>';
          for (var k = 1; k <= n; k++) opts += '<option value="' + k + '"' + (val === String(k) ? ' selected' : '') + '>' + k + '</option>';
          return '<div class="wb-item wb-rank-item' + itemClass(key) + '" data-key="' + key + '"><select class="select select-sm select-num" data-wb-select data-key="' + key + '" aria-label="选择事件顺序">' + opts + '</select>' +
            '<p>' + esc(it.text) + '</p><span class="wb-feedback">' + fbHTML(c, '顺序正确！', '再想想它的位置。') + '</span></div>';
        }).join('') + '</div><div class="wb-group-check"><button type="button" class="btn btn-primary btn-sm" data-wb-check-group="' + ex.id + '">检查本题</button></div>';
      } else {
        if (ex.example) {
          var exTokens = '<div class="order-tokens">' + ex.example.tokens.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>';
          h += exampleRow(exTokens + '<p class="wb-ex-ans">' + esc(ex.example.answer) + '</p>');
        }
        h += ex.items.map(function (it, i) {
          var c = wbCheck(it.id);
          return '<div class="wb-item wb-order-item' + itemClass(it.id) + '" data-key="' + it.id + '">' +
            '<div class="order-tokens small">' + it.tokens.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
            '<div class="wb-line"><span class="wb-qno">' + (i + 1) + '</span><input type="text" class="wb-input wb-input-wide" data-wb-input data-key="' + it.id + '" value="' + esc(wbVal(it.id)) + '" placeholder="在这里写出完整的句子…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="连词成句">' +
            '<button type="button" class="btn btn-soft btn-sm" data-wb-check="' + it.id + '" data-ex="' + ex.id + '">检查</button></div>' +
            '<div class="wb-feedback">' + fbHTML(c, '句子正确，标点也写对啦！', '再检查一下语序、大小写和标点符号。') + '</div></div>';
        }).join('');
      }
    }

    else if (ex.type === 'correct') {
      if (ex.example) {
        var exSent = ex.example.sentence.replace(new RegExp('\\b' + ex.example.wrong + '\\b', 'i'), '<strong class="wrong-word">' + esc(ex.example.wrong) + '</strong>');
        h += exampleRow('<p>' + exSent + '</p><p class="wb-ex-ans">改正为：<b>' + esc(ex.example.answer) + '</b></p>');
      }
      h += ex.items.map(function (it, i) {
        var c = wbCheck(it.id);
        var sent = it.sentence.replace(new RegExp('\\b' + it.wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), function (m) { return '<strong class="wrong-word">' + esc(m) + '</strong>'; });
        var fb = c === true ? '改对啦！正确答案：<b>' + esc(it.display || it.answer[0]) + '</b>' : '再想想：' + (it.explain || '联系故事情节。');
        return '<div class="wb-item wb-correct-item' + itemClass(it.id) + '" data-key="' + it.id + '">' +
          '<div class="wb-line"><span class="wb-qno">' + (i + 1) + '</span><p class="wb-sentence">' + sent + '</p>' +
          '<input type="text" class="wb-input wb-input-md" data-wb-input data-key="' + it.id + '" value="' + esc(wbVal(it.id)) + '" placeholder="替换加粗部分" autocomplete="off" spellcheck="false" aria-label="改正加粗部分">' +
          '<button type="button" class="btn btn-soft btn-sm" data-wb-check="' + it.id + '" data-ex="' + ex.id + '">检查</button></div>' +
          '<div class="wb-feedback">' + fbHTML(c, fb, fb) + '</div></div>';
      }).join('');
    }

    else if (ex.type === 'tf') {
      h += ex.items.map(function (it, i) {
        var sel = wbState().choices[it.id];
        var answered = sel !== undefined;
        var ok = answered && ((sel === 'T') === it.answer);
        return '<div class="wb-item wb-tf-item' + (answered ? (ok ? ' ok' : ' bad') : '') + '" data-key="' + it.id + '">' +
          '<div class="wb-line"><span class="wb-qno">' + (i + 1) + '</span><p class="wb-sentence">' + esc(it.q) + '</p><span class="wb-tf-btns">' +
          '<button type="button" class="tf-btn' + (sel === 'T' ? (ok ? ' chosen-ok' : ' chosen-bad') : '') + '" data-wb-tf="T" data-key="' + it.id + '">T</button>' +
          '<button type="button" class="tf-btn' + (sel === 'F' ? (ok ? ' chosen-ok' : ' chosen-bad') : '') + '" data-wb-tf="F" data-key="' + it.id + '">F</button></span></div>' +
          (answered ? '<div class="wb-feedback">' + (ok ? '<span class="fb ok">✓ 判断正确！ ' + esc(it.why) + '</span>' : '<span class="fb bad">✕ 再想一想。正确答案是 ' + (it.answer ? 'T' : 'F') + ' <button type="button" class="link-btn" data-wb-retry="' + it.id + '">↺ 再试一次</button></span>') + '</div>' : '') +
          '</div>';
      }).join('');
    }

    else if (ex.type === 'short') {
      h += ex.items.map(function (it, i) {
        var key = ex.id + ':' + it.id; var rk = 'ref:' + key; var shown = !!wbState().reveals[rk];
        return '<div class="wb-item wb-short-item" data-key="' + key + '">' +
          '<div class="wb-short-q"><span class="wb-qno">' + (i + 1) + '</span><p class="wb-sentence">' + esc(it.q) + '</p></div>' +
          '<textarea class="wb-textarea" data-wb-input data-key="' + key + '" rows="2" placeholder="试着用英文写一写你的答案…" aria-label="简答题作答">' + esc(wbVal(key)) + '</textarea>' +
          '<div class="wb-short-actions"><button type="button" class="btn btn-soft btn-sm" data-wb-reveal="' + key + '">' + (shown ? '收起参考答案' : '查看参考答案') + '</button></div>' +
          (shown ? '<div class="wb-ref"><span>参考答案</span><p>' + esc(it.answer) + '</p><small>' + esc(it.zh) + '</small></div>' : '') +
          '</div>';
      }).join('');
    }

    h += '</div>' + answerKeyDetails(ex) + '</div>';
    return h;
  }

  function renderWorkbook(el) {
    var W = PB.WORKBOOK, BOOK = PB.BOOK;
    if (!W) { PB.navigate('book/home'); return; }
    var html = wbSubnav();
    html += '<article class="doc-paper workbook-paper">';
    html += docHeroHTML({
      cls: 'workbook-hero', kicker: 'WORKBOOK · 能力手册',
      title: docTitleHTML(BOOK), sub: '《' + esc(BOOK.titleZh) + '》英文绘本 · 能力手册',
      tag: W.tagline + ' · 参考思悦《能力手册》体例：词汇练习 · 句法 · 技能 · 剑少题型 · 复习',
      meta: (BOOK.ar && BOOK.lexile ? ['AR ' + BOOK.ar, 'Lexile ' + BOOK.lexile + 'L'] : ['全彩桥梁书']).concat(['在线作答 · 自动批改']), stamp: '能力<br>手册'
    });
    html += '<p class="wb-intro">' + esc(W.intro) + '</p>';
    W.sections.forEach(function (sec) {
      html += '<section class="doc-sec wb-section" id="wb-' + sec.id + '">' +
        '<div class="doc-sec-head"><span class="doc-sec-ico">' + sec.icon + '</span><div><span class="doc-sec-en">' + esc(sec.en) + '</span><h2>' + esc(sec.badge) + '</h2></div></div>' +
        sec.exercises.map(renderExercise).join('') + '</section>';
    });
    html += '</article>';
    el.innerHTML = html;
    updateWbAudioBtns();
    if (wbJumpExId) {
      var targetId = wbJumpExId; wbJumpExId = null;
      setTimeout(function () {
        var t = document.getElementById('ex-' + targetId);
        if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); t.classList.add('wb-flash'); setTimeout(function () { t.classList.remove('wb-flash'); }, 2800); }
      }, 150);
    }
  }
  function rerenderWorkbook() {
    var view = document.getElementById('view-book-workbook');
    if (view) keepScroll(view, function () { renderWorkbook(view); });
  }
  function findEx(exId) {
    var W = PB.WORKBOOK; if (!W) return null;
    for (var i = 0; i < W.sections.length; i++) {
      var exs = W.sections[i].exercises;
      for (var j = 0; j < exs.length; j++) if (exs[j].id === exId) return exs[j];
    }
    return null;
  }
  function findExByItem(itemId) {
    var W = PB.WORKBOOK; if (!W) return null;
    for (var i = 0; i < W.sections.length; i++) {
      var exs = W.sections[i].exercises;
      for (var j = 0; j < exs.length; j++) {
        var items = exs[j].items || [];
        for (var k = 0; k < items.length; k++) if (items[k].id === itemId) return exs[j];
      }
    }
    return null;
  }
  function mistakeSnapshot(ex, key) {
    if (!ex) return null;
    if (ex.type === 'fill') { var it = ex.items.filter(function (x) { return x.id === key; })[0]; return it ? { prompt: it.prompt, answer: it.display || it.answer[0] } : null; }
    if (ex.type === 'table') { var it2 = ex.items.filter(function (x) { return x.id === key; })[0]; return it2 ? { prompt: it2.base + ' → ' + it2.past + ' → ___', answer: it2.answer[0] } : null; }
    if (ex.type === 'order') {
      var rawKey = key.indexOf(ex.id + ':') === 0 ? key.slice(ex.id.length + 1) : key;
      if (ex.mode === 'rank') { var it3 = ex.items.filter(function (x) { return x.id === rawKey; })[0]; return it3 ? { prompt: it3.text, answer: '排第 ' + it3.answer + ' 个' } : null; }
      var it4 = ex.items.filter(function (x) { return x.id === rawKey; })[0]; return it4 ? { prompt: it4.tokens.join(' / '), answer: it4.answer } : null;
    }
    if (ex.type === 'correct') { var it5 = ex.items.filter(function (x) { return x.id === key; })[0]; return it5 ? { prompt: it5.sentence, answer: it5.display || it5.answer[0] } : null; }
    if (ex.type === 'choice' || ex.type === 'tf') {
      var it6 = ex.items.filter(function (x) { return x.id === key; })[0]; if (!it6) return null;
      return { prompt: it6.q, answer: ex.type === 'tf' ? (it6.answer ? 'T（正确）' : 'F（错误）') : ('ABC'[it6.answer] + '. ' + it6.options[it6.answer]) };
    }
    if (ex.type === 'match') { var p = ex.pairs[parseInt(key.split(':')[1], 10)]; return p ? { prompt: 'Match：' + p.left, answer: p.right } : null; }
    if (ex.type === 'sort') { var w = ex.words[parseInt(key.split(':')[1], 10)]; return w ? { prompt: '分类：' + w.w, answer: w.cat } : null; }
    return null;
  }
  function addWbMistake(ex, key) {
    var mk = book().id + ':' + key, M = state.mistakes.workbook, snap = mistakeSnapshot(ex, key) || { prompt: '请回能力手册重新作答', answer: '' };
    if (M[mk]) { M[mk].wrongCount = (M[mk].wrongCount || 1) + 1; M[mk].at = Date.now(); }
    else M[mk] = { bookId: book().id, exId: ex.id, key: key, exNo: ex.no, exTitle: ex.title, prompt: snap.prompt, answer: snap.answer, wrongCount: 1, at: Date.now() };
    PB.save(); PB.updateBookTabs();
  }
  function syncWbResult(ex, key, ok) {
    if (!ex) return;
    var mk = book().id + ':' + key, M = state.mistakes.workbook;
    if (ok) {
      if (M[mk]) {
        delete M[mk]; PB.save();
        var g = PB.awardOnce(book().id, 'fixwb:' + key, 2, '订正对一道手册错题', '📕');
        PB.toast('订正正确！已从错题集移出' + (g ? '，+2⭐' : '。'), { icon: '✅', duration: 2400 });
        PB.updateBookTabs();
      } else {
        PB.awardOnce(book().id, 'wb:' + key, 1, '能力手册答对一题', '✏️');
        PB.save();
      }
    } else addWbMistake(ex, key);
  }
  function handleWbCheckOne(exId, key) {
    var ex = findEx(exId); if (!ex) return;
    var wb = wbState(); var val = wbVal(key); var ok = false;
    if (ex.type === 'fill' || ex.type === 'table') {
      var it = ex.items.filter(function (x) { return x.id === key; })[0];
      if (it) ok = accepted(it.answer, val);
    } else if (ex.type === 'order') {
      var it2 = ex.items.filter(function (x) { return x.id === key; })[0];
      if (it2) ok = PB.normalizeLoose(val) === PB.normalizeLoose(it2.answer);
    } else if (ex.type === 'correct') {
      var it3 = ex.items.filter(function (x) { return x.id === key; })[0];
      if (it3) ok = accepted(it3.answer, val);
    }
    wb.checks[key] = ok; syncWbResult(ex, key, ok); PB.save(); rerenderWorkbook();
  }
  function handleWbCheckGroup(exId) {
    var ex = findEx(exId); if (!ex) return;
    var wb = wbState();
    if (ex.type === 'match') {
      var rights = PB.shuffleSeeded(ex.pairs.map(function (p, i) { return { text: p.right, idx: i }; }), PB.hashStr(ex.id));
      ex.pairs.forEach(function (p, i) {
        var key = ex.id + ':' + i; var v = wbVal(key); var ri = parseInt(v, 10);
        var ok = (!isNaN(ri) && rights[ri] && rights[ri].idx === i);
        wb.checks[key] = ok; syncWbResult(ex, key, ok);
      });
    } else if (ex.type === 'sort') {
      ex.words.forEach(function (w, i) {
        var key = ex.id + ':' + i; var ok = (wbVal(key) === w.cat);
        wb.checks[key] = ok; syncWbResult(ex, key, ok);
      });
    } else if (ex.type === 'order' && ex.mode === 'rank') {
      ex.items.forEach(function (it) {
        var key = ex.id + ':' + it.id; var ok = (parseInt(wbVal(key), 10) === it.answer);
        wb.checks[key] = ok; syncWbResult(ex, key, ok);
      });
    }
    PB.save(); rerenderWorkbook();
  }
  function updateWbAudioBtns() {
    $$('[data-wb-audio]').forEach(function (b) {
      var key = b.getAttribute('data-audio-key');
      var playing = wbAudio.el && wbAudio.key === key && !wbAudio.el.paused && !wbAudio.el.ended;
      b.innerHTML = playing ? '⏸ 暂停录音' : '🔊 播放录音';
    });
  }
  function toggleWbAudio(src, key) {
    if (wbAudio.el && wbAudio.key === key) {
      if (wbAudio.el.paused) { wbAudio.el.play().catch(function () { PB.toast('请再点一次播放按钮。', { icon: '🔊' }); }); }
      else wbAudio.el.pause();
      updateWbAudioBtns(); return;
    }
    if (wbAudio.el) { try { wbAudio.el.pause(); } catch (e) { } }
    var a = new Audio(src);
    wbAudio = { el: a, key: key };
    a.addEventListener('ended', updateWbAudioBtns);
    a.addEventListener('pause', updateWbAudioBtns);
    a.addEventListener('play', updateWbAudioBtns);
    a.addEventListener('error', function () { PB.toast('听力音频加载失败。', { icon: '⚠️' }); });
    a.play().catch(function () { PB.toast('请再点一次播放按钮。', { icon: '🔊' }); });
    updateWbAudioBtns();
  }
  function onWorkbookClick(e) {
    if (PB.currentRoute() !== 'book/workbook') return;
    var t = e.target;
    var print = t.closest('[data-print]'); if (print) { window.print(); return; }
    var sc = t.closest('[data-doc-scroll]'); if (sc) { scrollToId(sc.getAttribute('data-doc-scroll')); return; }
    var sp = t.closest('[data-speak]'); if (sp) { PB.speakWord(sp.getAttribute('data-speak')); return; }
    var chk = t.closest('[data-wb-check]');
    if (chk) { handleWbCheckOne(chk.getAttribute('data-ex'), chk.getAttribute('data-wb-check')); return; }
    var grp = t.closest('[data-wb-check-group]'); if (grp) { handleWbCheckGroup(grp.getAttribute('data-wb-check-group')); return; }
    var opt = t.closest('[data-wb-opt]');
    if (opt) {
      var key = opt.getAttribute('data-key');
      if (wbState().choices[key] !== undefined) return;
      var selIdx = parseInt(opt.getAttribute('data-wb-opt'), 10);
      var ex = findExByItem(key);
      var it = ex ? ex.items.filter(function (x) { return x.id === key; })[0] : null;
      wbState().choices[key] = selIdx; PB.save();
      syncWbResult(ex, key, !!(it && selIdx === it.answer));
      rerenderWorkbook(); return;
    }
    var tf = t.closest('[data-wb-tf]');
    if (tf) {
      var k2 = tf.getAttribute('data-key');
      if (wbState().choices[k2] !== undefined) return;
      var v2 = tf.getAttribute('data-wb-tf');
      var ex2 = findExByItem(k2);
      var it2 = ex2 ? ex2.items.filter(function (x) { return x.id === k2; })[0] : null;
      wbState().choices[k2] = v2; PB.save();
      syncWbResult(ex2, k2, !!(it2 && ((v2 === 'T') === it2.answer)));
      rerenderWorkbook(); return;
    }
    var retry = t.closest('[data-wb-retry]');
    if (retry) { delete wbState().choices[retry.getAttribute('data-wb-retry')]; PB.save(); rerenderWorkbook(); return; }
    var aud = t.closest('[data-wb-audio]');
    if (aud) { toggleWbAudio(aud.getAttribute('data-wb-audio'), aud.getAttribute('data-audio-key')); return; }
    var tr = t.closest('[data-wb-transcript]');
    if (tr) {
      var k3 = 'tr:' + tr.getAttribute('data-wb-transcript');
      wbState().reveals[k3] = !wbState().reveals[k3]; PB.save(); rerenderWorkbook(); return;
    }
    var rv = t.closest('[data-wb-reveal]');
    if (rv) {
      var k4 = 'ref:' + rv.getAttribute('data-wb-reveal');
      wbState().reveals[k4] = !wbState().reveals[k4]; PB.save(); rerenderWorkbook(); return;
    }
  }
  function onWorkbookInput(e) {
    if (PB.currentRoute() !== 'book/workbook') return;
    var inp = e.target.closest('[data-wb-input]'); if (!inp) return;
    var key = inp.getAttribute('data-key');
    wbState().values[key] = inp.value;
    if (wbState().checks[key] !== undefined) {
      delete wbState().checks[key];
      var item = inp.closest('.wb-item');
      if (item) {
        item.classList.remove('ok', 'bad');
        var fb = item.querySelector('.wb-feedback'); if (fb) fb.innerHTML = '';
      }
    }
    wbScheduleSave();
  }
  function onWorkbookChange(e) {
    if (PB.currentRoute() !== 'book/workbook') return;
    var sel = e.target.closest('[data-wb-select]'); if (!sel) return;
    var key = sel.getAttribute('data-key');
    wbState().values[key] = sel.value;
    if (wbState().checks[key] !== undefined) {
      delete wbState().checks[key];
      var item = sel.closest('.wb-item');
      if (item) {
        item.classList.remove('ok', 'bad');
        var fb = item.querySelector('.wb-feedback'); if (fb) fb.innerHTML = '';
      }
    }
    PB.save();
  }

  var wbJumpExId = null;
  PB.register('book/workbook', {
    render: function (el) { renderWorkbook(el); },
    leave: function () {
      if (wbAudio.el) { try { wbAudio.el.pause(); } catch (e) { } }
    }
  });


  /* ============================================================
   * 错题集
   * ============================================================ */
  var mistakesUI = { bookId: null, filter: 'all', picks: {}, showAns: {} };
  var LETTERS = ['A', 'B', 'C', 'D'];

  function quizMistakes() {
    var bId = book().id, out = [];
    Object.keys(state.mistakes.quiz).forEach(function (k) { var e = state.mistakes.quiz[k]; if (e.bookId === bId) { e._key = k; out.push(e); } });
    return out.sort(function (a, b) { return (b.at || b.lastAt || 0) - (a.at || a.lastAt || 0); });
  }
  function wbMistakes() {
    var bId = book().id, out = [];
    Object.keys(state.mistakes.workbook).forEach(function (k) { var e = state.mistakes.workbook[k]; if (e.bookId === bId) { e._key = k; out.push(e); } });
    return out.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  }
  function wordMistakes() {
    var bId = book().id, map = {}, order = [];
    Object.keys(state.mistakes.words).forEach(function (k) {
      var e = state.mistakes.words[k]; if (e.bookId !== bId) return;
      if (!map[e.key]) { map[e.key] = { key: e.key, word: e.word, entries: [], at: e.at || 0 }; order.push(e.key); }
      map[e.key].entries.push(e);
      if ((e.at || 0) > map[e.key].at) map[e.key].at = e.at || 0;
    });
    return order.map(function (k) { return map[k]; }).sort(function (a, b) { return b.at - a.at; });
  }

  function quizMistakeCardHTML(key, e) {
    var pick = mistakesUI.picks[key], attempted = typeof pick === 'number';
    var opts = (e.options || []).map(function (o, i) {
      var cls = '';
      if (attempted) { if (i === e.answer) cls = 'correct'; else if (i === pick) cls = 'wrong'; else cls = 'dim'; }
      return '<button type="button" class="q-option ' + cls + '" data-mopt="' + i + '" data-mkey="' + esc(key) + '"><span class="q-letter">' + LETTERS[i] + '</span><span class="q-text">' + esc(o) + '</span>' +
        (attempted && i === e.answer ? '<span class="q-mark">✓</span>' : '') + (attempted && i === pick && i !== e.answer ? '<span class="q-mark">✕</span>' : '') + '</button>';
    }).join('');
    return '<div class="mistake-card quiz-mistake" data-mkey="' + esc(key) + '">' +
      '<div class="mc-top"><span class="mc-type quiz">🏆 闯关测验</span><span class="mc-count">做错 ' + (e.wrongCount || 1) + ' 次</span><span class="q-tag">' + esc(e.tag || '') + '</span></div>' +
      '<h3 class="mc-q">' + esc(e.question) + '</h3>' +
      '<div class="q-options small">' + opts + '</div>' +
      (attempted
        ? '<div class="q-feedback bad small"><p>' + esc(e.explain) + '</p><div class="qf-evidence"><span>📖 原文依据</span><blockquote>“' + esc(e.evidence || '') + '”</blockquote><small>' + esc(e.page || '') + '</small></div></div>'
        : '<p class="mc-hint">选一选正确的答案：答对就能移出错题集，还能 <b>+2⭐</b>；答错会显示解析和原文依据。</p>') +
    '</div>';
  }
  function wbMistakeCardHTML(key, e) {
    var show = !!mistakesUI.showAns[key];
    return '<div class="mistake-card wb-mistake">' +
      '<div class="mc-top"><span class="mc-type wb">✏️ 能力手册</span><span class="mc-sub">第 ' + esc(e.exNo || '') + ' 题 · ' + esc(e.exTitle || '') + '</span><span class="mc-count">做错 ' + (e.wrongCount || 1) + ' 次</span></div>' +
      '<p class="mc-prompt">' + esc(e.prompt || '') + '</p>' +
      '<div class="mc-actions"><button type="button" class="btn btn-primary btn-sm" data-gowb="' + esc(e.exId) + '">✏️ 去能力手册订正 →</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-showans="' + esc(key) + '">' + (show ? '收起答案' : '查看答案') + '</button></div>' +
      (show ? '<div class="mc-answer">参考答案：<b>' + esc(e.answer || '') + '</b></div>' : '') +
    '</div>';
  }
  function wordMistakeCardHTML(g) {
    var first = g.entries[0] || {};
    return '<div class="mistake-card word-mistake">' +
      '<div class="mc-top"><span class="mc-type word">🔤 跟读易错词</span><span class="mc-count">标出 ' + g.entries.length + ' 次</span></div>' +
      '<div class="mw-main"><div class="mw-word">' + esc(g.word) + '</div><button type="button" class="btn btn-soft btn-sm" data-mword="' + esc(g.word) + '">🔊 听发音</button></div>' +
      (first.sentence ? '<p class="mw-ctx">“' + esc(first.sentence) + '”</p><p class="mw-ctx-zh">' + esc(first.sentenceZh || '') + '</p>' : '') +
      '<div class="mc-actions"><button type="button" class="btn btn-primary btn-sm" data-resolve-word="' + esc(g.key) + '">✅ 我读会了，移出（+1⭐）</button><button type="button" class="btn btn-ghost btn-sm" data-go="book/read">去绘本里读一读 →</button></div>' +
    '</div>';
  }
  function msSection(icon, title, count, inner) {
    if (!count) return '';
    return '<section class="ms-section"><div class="ms-head"><h2>' + icon + ' ' + title + ' <span>' + count + '</span></h2></div><div class="ms-cards">' + inner + '</div></section>';
  }

  function renderMistakes(el) {
    if (!fullGuard()) { PB.navigate('book/home'); return; }
    var b = book();
    if (mistakesUI.bookId !== b.id) { mistakesUI = { bookId: b.id, filter: 'all', picks: {}, showAns: {} }; }
    var qm = quizMistakes(), wm = wbMistakes(), words = wordMistakes();
    var total = qm.length + wm.length + words.length;
    var tabs = [['all', '全部', total], ['quiz', '闯关测验', qm.length], ['workbook', '能力手册', wm.length], ['words', '跟读易错词', words.length]];
    var html = '<div class="page-head"><div><span class="eyebrow">MISTAKE BOOK · 错题集</span><h1>错题集</h1><p>闯关测验答错的题、能力手册做错的题、跟读时标出的易错词都会自动收进这里。<b>订正正确后自动移出，还能赚积分！</b></p></div>' +
      '<div class="mistake-sum card"><span>📕 待订正</span><strong>' + total + ' <small>项</small></strong><small>' + (total ? '答对 / 读会一项就能移出' : '全部清空啦！') + '</small></div></div>';
    html += '<div class="mistake-tabs">' + tabs.map(function (t) {
      return '<button type="button" class="mistake-tab' + (mistakesUI.filter === t[0] ? ' active' : '') + '" data-mfilter="' + t[0] + '">' + t[1] + ' <i>' + t[2] + '</i></button>';
    }).join('') + '</div>';

    if (!total) {
      html += '<div class="mistake-empty card"><div class="me-emoji">🌈</div><h2>错题集是空的，太棒啦！</h2><p>到现在还没有需要订正的题目和易错词。继续保持，去读绘本、挑战测验吧！</p>' +
        '<div class="me-actions"><button type="button" class="btn btn-primary btn-lg" data-go="book/quiz">🏆 去闯关测验</button><button type="button" class="btn btn-soft btn-lg" data-go="book/read">📖 去跟读绘本</button></div></div>';
    } else {
      html += '<div class="ms-wrap">';
      var f = mistakesUI.filter;
      if ((f === 'all' || f === 'quiz')) {
        if (qm.length) html += msSection('🏆', '闯关测验错题', qm.length, qm.map(function (e) { return quizMistakeCardHTML(e._key, e); }).join(''));
        else if (f === 'quiz') html += '<div class="ms-none card">闯关测验目前没有错题，真棒！<button type="button" class="link-btn" data-go="book/quiz">去挑战测验 →</button></div>';
      }
      if ((f === 'all' || f === 'workbook')) {
        if (wm.length) html += msSection('✏️', '能力手册错题', wm.length, wm.map(function (e) { return wbMistakeCardHTML(e._key, e); }).join(''));
        else if (f === 'workbook') html += msSection('✏️', '能力手册错题', 0, '') + '<div class="ms-none card">能力手册目前没有错题，真棒！<button type="button" class="link-btn" data-go="book/workbook">去做能力手册 →</button></div>';
      }
      if ((f === 'all' || f === 'words')) {
        if (words.length) html += msSection('🔤', '跟读易错词', words.length, words.map(wordMistakeCardHTML).join(''));
        else if (f === 'words') html += msSection('🔤', '跟读易错词', 0, '') + '<div class="ms-none card">还没有标记易错词。跟读时点「✏️ 标错词」，把读得不好的单词标出来，就会出现在这里啦。<button type="button" class="link-btn" data-go="book/read">去跟读绘本 →</button></div>';
      }
      html += '</div>';
    }
    el.innerHTML = html;
  }

  function onMistakesClick(e) {
    if (PB.currentRoute() !== 'book/mistakes') return;
    var t = e.target; if (!t.closest) return;
    var tab = t.closest('[data-mfilter]'); if (tab) { mistakesUI.filter = tab.getAttribute('data-mfilter'); keepScroll(document.getElementById('view-book-mistakes'), function () { renderMistakes(document.getElementById('view-book-mistakes')); }); return; }
    var opt = t.closest('[data-mopt]');
    if (opt) {
      var key = opt.getAttribute('data-mkey'), idx = parseInt(opt.getAttribute('data-mopt'), 10), M = state.mistakes.quiz, entry = M[key];
      if (!entry) return;
      if (idx === entry.answer) {
        delete M[key]; delete mistakesUI.picks[key]; PB.save();
        var g = PB.awardOnce(book().id, 'fixq:' + entry.qid, 2, '订正对一道测验错题', '📕');
        PB.toast('订正成功！已移出错题集' + (g ? '，+2⭐' : '。'), { icon: '🎉', duration: 2400 });
        PB.confetti(26); PB.updateBookTabs(); rerenderMistakes();
      } else {
        entry.wrongCount = (entry.wrongCount || 1) + 1; entry.lastAt = Date.now(); mistakesUI.picks[key] = idx; PB.save(); PB.updateBookTabs();
        PB.toast('再想一想～看看解析和原文依据，再选一次吧。', { icon: '💡', duration: 2200 });
        rerenderMistakes();
      }
      return;
    }
    var gb = t.closest('[data-gowb]');
    if (gb) { wbJumpExId = gb.getAttribute('data-gowb'); PB.navigate('book/workbook'); return; }
    var sa = t.closest('[data-showans]');
    if (sa) { var k = sa.getAttribute('data-showans'); mistakesUI.showAns[k] = !mistakesUI.showAns[k]; rerenderMistakes(); return; }
    var mw = t.closest('[data-mword]'); if (mw) { PB.playWord(book(), mw.getAttribute('data-mword')); return; }
    var rw = t.closest('[data-resolve-word]');
    if (rw) {
      var wk = rw.getAttribute('data-resolve-word'), bId = book().id, removed = 0;
      Object.keys(state.mistakes.words).forEach(function (k) { var en = state.mistakes.words[k]; if (en.bookId === bId && en.key === wk) { delete state.mistakes.words[k]; removed++; } });
      if (removed) {
        PB.save();
        var gw = PB.awardOnce(bId, 'fixword:' + wk, 1, '读会一个易错词', '🔤');
        PB.toast('太棒了！这个易错词已经移出错题集' + (gw ? '，+1⭐' : '。'), { icon: '✅', duration: 2400 });
        PB.updateBookTabs(); rerenderMistakes();
      }
      return;
    }
  }
  function rerenderMistakes() {
    var view = document.getElementById('view-book-mistakes');
    if (view) keepScroll(view, function () { renderMistakes(view); });
  }

  PB.register('book/mistakes', {
    render: function (el) { renderMistakes(el); },
    leave: function () { }
  });

  /* ---------------- 文档类视图的持久事件委托 ---------------- */
  var kv = document.getElementById('view-book-knowledge'); if (kv) kv.addEventListener('click', onKnowledgeClick);
  var wv = document.getElementById('view-book-workbook');
  if (wv) { wv.addEventListener('click', onWorkbookClick); wv.addEventListener('input', onWorkbookInput); wv.addEventListener('change', onWorkbookChange); }
  var mv = document.getElementById('view-book-mistakes'); if (mv) mv.addEventListener('click', onMistakesClick);
})();
