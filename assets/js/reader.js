/*!
 * reader.js — 绘本翻阅 / 逐句跟读（录音回放 + 点词听音 + 自评 + 易错词标记）
 */
(function () {
  'use strict';
  var PB = window.PB, state = PB.state, esc = PB.esc, $ = PB.$, $$ = PB.$$;
  var TOKEN_RE = /[A-Za-zÀ-ÖØ-öø-ÿ0-9]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ0-9]+)*/g;

  var rd = {
    bookId: null, idx: 0, audio: null,
    current: { sid: null, queue: null, queuePos: 0 },
    sessionBookId: null, sessionVisited: {},
    recs: {}, recording: null, pendingSid: null, stream: null, micError: null,
    playAudio: null, playKey: null, leaving: false,
    markSid: null, clickHandler: null, keyHandler: null, sentenceMap: {}
  };

  function book() { return PB.BOOK; }
  function bs() { return PB.bookState(); }
  function page() { return book().pages[rd.idx]; }
  function sessionFor(bookId) {
    if (rd.sessionBookId !== bookId) { rd.sessionBookId = bookId; rd.sessionVisited = {}; }
    return rd.sessionVisited;
  }
  function buildSentenceMap() {
    rd.sentenceMap = {};
    book().pages.forEach(function (p) {
      p.sentences.forEach(function (s) { rd.sentenceMap[s.id] = { s: s, p: p }; });
    });
  }

  /* ---------------- 范读音频 ---------------- */
  function ensureAudio() {
    if (!rd.audio) {
      rd.audio = new Audio(); rd.audio.preload = 'auto';
      rd.audio.addEventListener('ended', onAudioEnded);
      rd.audio.addEventListener('error', function () {
        if (rd.current.sid || rd.current.queue) { PB.toast('范读音频加载失败，请检查网络或刷新页面。', { icon: '⚠️' }); stopReaderAudio(); }
      });
    }
    return rd.audio;
  }
  function clearPlayingMarks() { $$('.sentence-card.playing').forEach(function (c) { c.classList.remove('playing'); }); }
  function updatePlayPageBtn() {
    var b = document.getElementById('btn-play-page'); if (!b) return;
    b.innerHTML = rd.current.queue ? '⏹ 停止范读' : '🔊 范读本页';
    b.classList.toggle('is-playing', !!rd.current.queue);
  }
  function stopReaderAudio() {
    if (rd.audio) { try { rd.audio.pause(); rd.audio.currentTime = 0; } catch (e) { } }
    rd.current = { sid: null, queue: null, queuePos: 0 };
    clearPlayingMarks(); updatePlayPageBtn();
  }
  function stopRecPlayback() {
    if (rd.playAudio) { try { rd.playAudio.pause(); } catch (e) { } }
    var oldKey = rd.playKey; rd.playAudio = null; rd.playKey = null;
    if (oldKey) updateSentenceCard(oldKey);
  }
  function playLoaded() {
    var a = ensureAudio(); var p = a.play();
    if (p && p.catch) p.catch(function () { PB.toast('点击播放按钮后再试一次。', { icon: '🔊' }); stopReaderAudio(); });
  }
  function highlightCard(sid) {
    clearPlayingMarks();
    var card = document.querySelector('.sentence-card[data-sid="' + sid + '"]');
    if (card) card.classList.add('playing');
  }
  function playSingleSentence(sid) {
    var item = rd.sentenceMap[sid]; if (!item || !item.s.audio) return;
    rd.current = { sid: sid, queue: null, queuePos: 0 };
    ensureAudio().src = item.s.audio; highlightCard(sid); playLoaded(); updatePlayPageBtn();
  }
  function playQueueItem() {
    var c = rd.current;
    if (!c.queue || c.queuePos >= c.queue.length) { stopReaderAudio(); return; }
    var sid = c.queue[c.queuePos], item = rd.sentenceMap[sid]; if (!item) { c.queuePos++; playQueueItem(); return; }
    ensureAudio().src = item.s.audio; c.sid = sid; highlightCard(sid);
    var list = document.getElementById('sentence-list');
    var card = document.querySelector('.sentence-card[data-sid="' + sid + '"]');
    if (card && list && list.scrollHeight > list.clientHeight + 10) {
      list.scrollTo({ top: Math.max(0, card.offsetTop - list.offsetTop - 16), behavior: 'smooth' });
    }
    playLoaded();
  }
  function onAudioEnded() {
    var c = rd.current;
    if (c.queue) { c.queuePos += 1; playQueueItem(); } else stopReaderAudio();
  }
  function togglePlaySentence(sid) {
    if (rd.recording) stopRecording();
    PB.stopOneShot(); stopRecPlayback();
    var c = rd.current;
    if (!c.queue && c.sid === sid && rd.audio && !rd.audio.paused) { stopReaderAudio(); return; }
    stopReaderAudio(); playSingleSentence(sid);
  }
  function togglePlayPage() {
    if (rd.current.queue) { stopReaderAudio(); return; }
    if (rd.recording) stopRecording();
    var p = page(), sids = p.sentences.filter(function (s) { return s.audio; }).map(function (s) { return s.id; });
    if (!sids.length) { PB.toast('这一页没有范读音频，点单词可以听单词发音哦。', { icon: '🔊' }); return; }
    stopReaderAudio(); PB.stopOneShot(); stopRecPlayback();
    rd.current = { sid: null, queue: sids, queuePos: 0 };
    updatePlayPageBtn(); playQueueItem();
  }

  /* ---------------- 麦克风 & 录音 ---------------- */
  function micErrorText(err) {
    switch (err && err.name) {
      case 'Insecure': return '当前页面无法使用麦克风（需要 HTTPS 或 localhost 访问）；可以继续听范读并自评。';
      case 'NotAllowedError': case 'SecurityError': case 'PermissionDeniedError':
        return '麦克风权限被拒绝。可点地址栏左侧的图标重新允许；现在也可以继续听范读并自评。';
      case 'NotFoundError': case 'DevicesNotFoundError': return '没有找到麦克风设备，检查一下麦克风是否连接好；也可以继续听范读并自评。';
      case 'NotReadableError': return '麦克风被其他程序占用了，关掉录音软件后再试；也可以继续听范读并自评。';
      default: return '暂时无法使用麦克风，可以继续听范读并自评。';
    }
  }
  function updateMicChip() {
    var chip = document.getElementById('mic-chip'); if (!chip) return;
    if (rd.recording) { chip.className = 'mic-chip on'; chip.innerHTML = '🔴 正在录音'; chip.title = ''; }
    else if (rd.pendingSid) { chip.className = 'mic-chip wait'; chip.innerHTML = '⏳ 等待授权'; chip.title = ''; }
    else if (rd.stream && rd.stream.active) { chip.className = 'mic-chip on'; chip.innerHTML = '🎙 麦克风已开启'; chip.title = '本轮学习已获得麦克风权限，录音会一直复用，不会反复询问'; }
    else if (rd.micError) { chip.className = 'mic-chip warn'; chip.innerHTML = '🎙 未开启麦克风'; chip.title = rd.micError; }
    else { chip.className = 'mic-chip'; chip.innerHTML = '🎙 首次录音时授权一次'; chip.title = '点句子上的录音按钮时，浏览器只会请求一次麦克风权限'; }
  }
  function getMicStream() {
    return new Promise(function (resolve, reject) {
      if (rd.stream && rd.stream.active) { resolve(rd.stream); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { reject({ name: 'Insecure' }); return; }
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        .then(function (st) { rd.stream = st; rd.micError = null; updateMicChip(); resolve(st); }, reject);
    });
  }
  function startRecording(sid) {
    if (rd.pendingSid) return;
    if (rd.recording) { var same = rd.recording.sid === sid; stopRecording(); if (same) return; }
    if (!window.MediaRecorder) { PB.toast('当前浏览器不支持录音，可以继续听范读并自评。', { icon: '🎙' }); return; }
    stopReaderAudio(); PB.stopOneShot(); stopRecPlayback();
    rd.pendingSid = sid; updateMicChip(); updateSentenceCard(sid);
    getMicStream().then(function (stream) {
      rd.pendingSid = null;
      if (rd.leaving) { updateMicChip(); return; }
      var rec;
      try { rec = new MediaRecorder(stream); }
      catch (e) { rd.micError = '录音初始化失败'; updateMicChip(); updateSentenceCard(sid); PB.toast('当前浏览器无法录音，可以继续听范读并自评。', { icon: '🎙' }); return; }
      var chunks = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      var rs = { sid: sid, rec: rec, chunks: chunks, startedAt: Date.now(), timer: null, maxTimer: null, finalized: false };
      rec.onstop = function () { finalizeRecording(rs); };
      rec.onerror = function () {
        clearInterval(rs.timer); clearTimeout(rs.maxTimer);
        if (rd.recording === rs) rd.recording = null;
        updateMicChip(); updateSentenceCard(sid); PB.toast('录音出了点小问题，请再试一次。', { icon: '🎙' });
      };
      rd.recording = rs; rd.micError = null;
      try { rec.start(); } catch (e) { rd.recording = null; updateMicChip(); updateSentenceCard(sid); PB.toast('录音启动失败，请再试一次。', { icon: '🎙' }); return; }
      rs.timer = setInterval(function () {
        var el = document.querySelector('[data-rec-time="' + sid + '"]');
        if (el) el.textContent = PB.fmtTime((Date.now() - rs.startedAt) / 1000);
      }, 200);
      rs.maxTimer = setTimeout(function () { if (rd.recording === rs) stopRecording(); }, 20000);
      updateMicChip(); updateSentenceCard(sid);
    }, function (err) {
      rd.pendingSid = null; rd.micError = micErrorText(err); updateMicChip(); updateSentenceCard(sid);
      PB.toast(rd.micError, { icon: '🎙', duration: 4600 });
    });
  }
  function stopRecording() {
    var rs = rd.recording; if (!rs) return;
    clearInterval(rs.timer); clearTimeout(rs.maxTimer);
    try { if (rs.rec.state !== 'inactive') rs.rec.stop(); else finalizeRecording(rs); } catch (e) { finalizeRecording(rs); }
  }
  function finalizeRecording(rs) {
    if (rs.finalized) return; rs.finalized = true;
    clearInterval(rs.timer); clearTimeout(rs.maxTimer);
    if (rd.recording === rs) rd.recording = null;
    updateMicChip();
    if (rd.leaving) return;
    var dur = (Date.now() - rs.startedAt) / 1000;
    if (dur < 0.35 || !rs.chunks.length) { PB.toast('录音太短啦，再点一次开始，读完一整句再停止吧。', { icon: '🎙' }); updateSentenceCard(rs.sid); return; }
    var blob;
    try { blob = new Blob(rs.chunks, { type: rs.rec.mimeType || 'audio/webm' }); } catch (e) { blob = new Blob(rs.chunks); }
    var old = rd.recs[rs.sid]; if (old && old.url) URL.revokeObjectURL(old.url);
    rd.recs[rs.sid] = { url: URL.createObjectURL(blob), dur: dur, at: Date.now() };
    updateSentenceCard(rs.sid);
    PB.toast('录好啦！点「听我的录音」和范读比一比，再给自己评一评。', { icon: '🎧', duration: 2400 });
  }
  function togglePlayRec(sid) {
    var rec = rd.recs[sid]; if (!rec) return;
    if (rd.playAudio && rd.playKey === sid && !rd.playAudio.paused) { rd.playAudio.pause(); rd.playKey = null; updateSentenceCard(sid); return; }
    stopReaderAudio(); PB.stopOneShot(); stopRecPlayback();
    var a = new Audio(rec.url); rd.playAudio = a; rd.playKey = sid;
    a.addEventListener('ended', function () { if (rd.playKey === sid) { rd.playKey = null; } updateSentenceCard(sid); });
    a.play().catch(function () { PB.toast('再点一次「听我的录音」试试。', { icon: '🔊' }); });
    updateSentenceCard(sid);
  }
  function releaseMic() {
    if (rd.recording) { var rs = rd.recording; clearInterval(rs.timer); clearTimeout(rs.maxTimer); try { if (rs.rec.state !== 'inactive') rs.rec.stop(); } catch (e) { } rd.recording = null; }
    if (rd.stream) { try { rd.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } rd.stream = null; }
    rd.pendingSid = null; rd.micError = null;
  }
  function clearRecs() {
    Object.keys(rd.recs).forEach(function (k) { try { URL.revokeObjectURL(rd.recs[k].url); } catch (e) { } });
    rd.recs = {}; rd.playKey = null; rd.playAudio = null; rd.markSid = null;
  }

  /* ---------------- 句子卡片 ---------------- */
  function tokenize(text) {
    var out = [], m; TOKEN_RE.lastIndex = 0;
    while ((m = TOKEN_RE.exec(text)) !== null) out.push({ raw: m[0], start: m.index, end: m.index + m[0].length });
    return out;
  }
  function sidMistakes(sid) {
    var out = [], bId = book().id, prefix = bId + ':' + sid + '|';
    Object.keys(state.mistakes.words).forEach(function (k) {
      if (k.indexOf(prefix) === 0) out.push(state.mistakes.words[k]);
    });
    return out;
  }
  function hasMark(sid, key) { return !!state.mistakes.words[book().id + ':' + sid + '|' + key]; }

  function sentenceTextHTML(s, sid) {
    var text = s.text, len = text.length, tokens = tokenize(text);
    var phraseAt = new Array(len).fill(null);
    (s.marks || []).forEach(function (m) { for (var k = m[0]; k < m[1] && k < len; k++) phraseAt[k] = m[2]; });
    var tokAt = new Array(len).fill(-1);
    tokens.forEach(function (t, ti) { for (var k = t.start; k < t.end && k < len; k++) tokAt[k] = ti; });
    var html = '', i = 0;
    while (i < len) {
      var pk = phraseAt[i], ti = tokAt[i];
      var marked = ti >= 0 ? hasMark(sid, PB.wordKey(tokens[ti].raw)) : false;
      var j = i + 1;
      while (j < len && phraseAt[j] === pk && tokAt[j] === ti) j++;
      var seg = esc(text.slice(i, j));
      if (ti >= 0) {
        var raw = tokens[ti].raw;
        var tip = (rd.markSid === sid) ? (marked ? '再点一次取消标记' : '点一下标为易错词') : ('点我听 ' + raw + ' 的发音');
        seg = '<span class="tok' + (pk ? ' in-phrase' : '') + (marked ? ' marked' : '') + '" data-playword="' + esc(raw) + '" title="' + esc(tip) + '">' + seg + '</span>';
      } else if (pk) {
        var info = book().phrases[pk];
        seg = '<span class="phrase-mark" data-phrase="' + esc(pk) + '" title="' + esc(info ? info.phrase + '：' + info.zh : '') + '">' + seg + '</span>';
      }
      html += seg; i = j;
    }
    return html;
  }
  function wrongChips(list) {
    if (!list.length) return '';
    return '<span class="wrong-wrap"><span class="wrong-label">易错词</span>' + list.map(function (m) {
      return '<button type="button" class="wrong-chip" data-playword="' + esc(m.word) + '" title="点我听正确发音">🔊 ' + esc(m.word) + '</button>';
    }).join('') + '</span>';
  }
  function sentenceCardHTML(s) {
    var sid = s.id, b = bs();
    var recording = rd.recording && rd.recording.sid === sid;
    var pending = rd.pendingSid === sid;
    var rec = rd.recs[sid];
    var playingRec = rd.playKey === sid && rd.playAudio && !rd.playAudio.paused;
    var practiced = !!b.practiced[sid];
    var mistakes = sidMistakes(sid);
    var marking = rd.markSid === sid;
    var cardCls = 'sentence-card' + (recording ? ' recording-card' : '') + (marking ? ' marking' : '') + (rd.current.sid === sid && !rd.current.queue ? ' playing' : '');
    var html = '<div class="' + cardCls + '" data-sid="' + sid + '">' +
      '<div class="sentence-main"><p class="sentence-text">' + sentenceTextHTML(s, sid) + '</p><p class="sentence-zh">' + esc(s.zh) + '</p></div>' +
      '<div class="sentence-actions">' +
        '<button type="button" class="icon-btn play-btn" data-action="play" title="听整句范读" aria-label="听整句范读">🔊</button>' +
        '<button type="button" class="mic-btn' + (recording ? ' listening' : '') + '" data-action="mic" ' + (pending ? 'disabled' : '') + ' title="录下自己读的句子，和范读对比">' +
          '<span class="mic-ico">' + (recording ? '⏹' : (pending ? '⏳' : '🎙')) + '</span><span>' + (recording ? '停止' : (pending ? '授权中' : '录音')) + '</span></button>' +
      '</div>' +
      '<div class="sentence-result">';
    if (recording) {
      html += '<div class="live-box rec-live"><span class="pulse-dot"></span><span class="live-label">正在录音…</span><span class="rec-time" data-rec-time="' + sid + '">0:00</span><span class="rec-tip">读完再点「停止」，最长 20 秒</span></div>';
    } else if (pending) {
      html += '<div class="live-box rec-live"><span class="pulse-dot"></span><span class="live-label">等待麦克风授权…</span><span class="rec-tip">请在浏览器弹窗中点“允许”，只需授权一次</span></div>';
    } else {
      html += '<div class="rec-row">' +
        (rec ? '<button type="button" class="rec-play-btn' + (playingRec ? ' playing' : '') + '" data-action="playrec"><span>' + (playingRec ? '⏹ 停止回放' : '▶ 听我的录音') + '</span><small>' + Math.round(rec.dur) + 's</small></button>' : '') +
        (practiced ? '<span class="self-badge">🌟 读得顺</span>' : '<button type="button" class="self-btn pass" data-action="pass">🌟 读得顺 <small>+2⭐</small></button>') +
        '<button type="button" class="mark-toggle-btn' + (marking ? ' active' : '') + '" data-action="marktoggle">' + (marking ? '✓ 完成标词' : '✏️ 标错词') + '</button>' +
      '</div>';
      if (marking) html += '<div class="mark-tip">✏️ 标错词模式：点句中读得不好的单词把它标红，再点一次取消；标好后点「完成标词」。</div>';
      else if (!rec && !practiced) html += '<div class="rec-hint">💡 先听 🔊 范读跟读；点 🎙 可录下自己的声音回放对比（可选），读得顺就点「读得顺」。</div>';
      else if (rec && !practiced) html += '<div class="rec-hint">💡 回放自己的录音，和 🔊 范读比一比：读得顺点「读得顺」；哪个词没读好，点「标错词」标出来。</div>';
      if (mistakes.length) html += '<div class="result-row">' + wrongChips(mistakes) + '</div>';
    }
    html += '</div></div>';
    return html;
  }
  function updateSentenceCard(sid) {
    var card = document.querySelector('.sentence-card[data-sid="' + sid + '"]');
    var item = rd.sentenceMap[sid]; if (!card || !item) return;
    card.outerHTML = sentenceCardHTML(item.s);
  }
  function passSentence(sid) {
    var b = bs();
    if (b.practiced[sid]) { PB.toast('这一句已经读顺过关啦！', { icon: '🌟', duration: 1600 }); return; }
    b.practiced[sid] = { at: Date.now() };
    PB.save();
    PB.awardOnce(book().id, 'sentence:' + sid, 2, '跟读一句，读得顺！', '🎙️');
    PB.save();
    updateSentenceCard(sid); renderCoachFoot();
    PB.toast('读得顺！已记入跟读记录，+2⭐', { icon: '🌟', duration: 2000 });
  }
  function toggleMarkMode(sid) {
    var old = rd.markSid;
    rd.markSid = (rd.markSid === sid) ? null : sid;
    if (old && old !== sid) updateSentenceCard(old);
    updateSentenceCard(sid);
  }
  function toggleWordMistake(sid, raw) {
    var item = rd.sentenceMap[sid]; if (!item) return;
    var bId = book().id, key = PB.wordKey(raw), full = bId + ':' + sid + '|' + key;
    if (state.mistakes.words[full]) {
      delete state.mistakes.words[full];
      PB.toast('已取消「' + raw + '」的易错标记。', { icon: '✏️', duration: 1500 });
    } else {
      state.mistakes.words[full] = { bookId: bId, sid: sid, key: key, word: raw, sentence: item.s.text, sentenceZh: item.s.zh, at: Date.now() };
      PB.toast('已把「' + raw + '」加入易错词，可在错题集里听发音复习。', { icon: '📕', duration: 2200 });
    }
    PB.save(); updateSentenceCard(sid); PB.updateBookTabs();
  }

  /* ---------------- 页面骨架 & 翻页 ---------------- */
  function recordVisit(p) {
    var b = book(), st = bs(), pid = p.id;
    var first = !st.pagesVisited[pid];
    if (first) st.pagesVisited[pid] = Date.now();
    st.lastPage = pid;
    sessionFor(b.id)[pid] = true;
    PB.save();
    if (first) PB.awardOnce(b.id, 'page:' + pid, 1, '翻开新的一页', '📄');
  }
  function sessionCount() { return Object.keys(sessionFor(book().id)).length; }

  function renderReadShell(el) {
    var b = book(), lite = PB.isLite(b);
    if (lite) {
      el.innerHTML = '<div class="reader-top card"><div class="rt-left"><div class="eyebrow" id="rt-eyebrow">翻阅版</div><div class="reader-title" id="rt-title"></div></div>' +
        '<div class="rt-tools"><span class="pill pill-cream">📖 翻阅原版跨页</span></div></div>' +
        '<div class="lite-reader-note">✨ 这本书的逐句跟读、单词卡、测验与知识清单正在整理中。现在可以翻阅原版跨页、记录阅读次数并赚积分（每翻开新的一页 +1⭐，读完一本 +15⭐）。</div>' +
        '<div class="reader-grid lite"><div class="stage card"><div class="stage-img-wrap"><img id="spread-img" src="' + b.pages[0].img + '" alt="绘本跨页" loading="eager"></div>' +
        '<div class="stage-foot"><button type="button" class="btn btn-ghost btn-sm" data-reader-prev>‹ 上一页</button><span class="stage-count" id="stage-count"></span><button type="button" class="btn btn-ghost btn-sm" data-reader-next>下一页 ›</button></div></div></div>' +
        '<div class="coach-foot lite-foot card" id="coach-foot"></div>';
      return;
    }
    el.innerHTML =
      '<div class="reader-top card">' +
        '<div class="rt-left"><div class="eyebrow" id="rt-eyebrow">CHAPTER</div><div class="reader-title" id="rt-title"></div></div>' +
        '<div class="rt-tools">' +
          '<span class="mic-chip" id="mic-chip">🎙 首次录音时授权一次</span>' +
          '<select id="chapter-jump" class="select" aria-label="按章节跳转"></select>' +
          '<button type="button" class="btn btn-soft btn-sm" id="btn-play-page">🔊 范读本页</button>' +
          '<label class="switch"><input type="checkbox" id="toggle-zh"' + (state.settings && state.settings.showZh ? ' checked' : '') + '><span class="switch-ui"></span><span>中文提示</span></label>' +
        '</div>' +
      '</div>' +
      '<div class="reader-grid">' +
        '<div class="stage card">' +
          '<div class="stage-img-wrap"><img id="spread-img" src="' + b.pages[0].img + '" alt="绘本跨页" loading="eager"></div>' +
          '<div class="stage-foot"><button type="button" class="btn btn-ghost btn-sm" data-reader-prev>‹ 上一页</button><span class="stage-count" id="stage-count"></span><button type="button" class="btn btn-ghost btn-sm" data-reader-next>下一页 ›</button></div>' +
        '</div>' +
        '<aside class="coach card">' +
          '<div class="coach-head"><div><h2>逐句跟读</h2><p id="coach-sub">点句子里的单词听发音；点 🎙 录下整句，回放对比范读，再自评。</p></div><span class="coach-count" id="coach-count"></span></div>' +
          '<div class="sentence-list' + (state.settings && state.settings.showZh ? ' show-zh' : '') + '" id="sentence-list"></div>' +
          '<div class="coach-foot" id="coach-foot"></div>' +
        '</aside>' +
      '</div>';
    var sel = $('#chapter-jump', el);
    if (sel) {
      sel.innerHTML = (b.chapters || []).map(function (c) { return '<option value="' + c.n + '">第 ' + c.n + ' 章 · ' + esc(c.zh) + '</option>'; }).join('');
      sel.addEventListener('change', function () {
        var ch = parseInt(sel.value, 10), pi = b.pages.findIndex(function (p) { return p.chapter === ch; });
        if (pi >= 0) setPage(pi);
      });
    }
    var tz = $('#toggle-zh', el);
    if (tz) tz.addEventListener('change', function (e) {
      state.settings = state.settings || {}; state.settings.showZh = e.target.checked; PB.save();
      var list = $('#sentence-list', el); if (list) list.classList.toggle('show-zh', e.target.checked);
    });
  }
  function coachFootHTML() {
    var b = book(), total = b.pages.length, idx = rd.idx, last = idx === total - 1;
    var sv = sessionCount();
    var prevBtn = '<button type="button" class="btn btn-ghost btn-sm" data-reader-prev ' + (idx === 0 ? 'disabled' : '') + '>‹ 上一页</button>';
    if (!last) return '<div class="cf-hint">本次阅读已翻 <b>' + sv + ' / ' + total + '</b> 页 · 每翻开新的一页 +1⭐</div><div class="cf-actions">' + prevBtn + '<button type="button" class="btn btn-soft" data-reader-next>下一页 ›</button></div>';
    if (sv < total) {
      return '<div class="cf-hint">本次阅读已翻 <b>' + sv + ' / ' + total + '</b> 页，还差 <b>' + (total - sv) + '</b> 页就能完成打卡啦！</div>' +
        '<div class="cf-actions">' + prevBtn + '<button type="button" class="btn btn-primary" data-go-unread>还差 ' + (total - sv) + ' 页 · 去本次未读的一页</button></div>';
    }
    var extra = PB.isLite(b) ? '' : (' · 已读顺 ' + Object.keys(bs().practiced || {}).length + ' 句');
    return '<div class="cf-hint">🎉 本次阅读已翻完全部 <b>' + total + '</b> 页' + extra + '，点右边完成阅读打卡吧！</div>' +
      '<div class="cf-actions">' + prevBtn + '<button type="button" class="btn btn-primary" data-finish-read>🎉 完成本次阅读</button></div>';
  }
  function renderCoachFoot() {
    var foot = document.getElementById('coach-foot'); if (!foot) return;
    foot.innerHTML = coachFootHTML();
    var stagePrev = document.querySelector('.stage-foot [data-reader-prev]');
    var stageNext = document.querySelector('.stage-foot [data-reader-next]');
    if (stagePrev) stagePrev.disabled = rd.idx === 0;
    if (stageNext) stageNext.disabled = rd.idx === book().pages.length - 1;
  }
  function renderSpread() {
    var b = book(), p = page(), pages = b.pages, lite = PB.isLite(b);
    var eyebrow = document.getElementById('rt-eyebrow'), title = document.getElementById('rt-title'), img = document.getElementById('spread-img');
    if (lite) {
      if (eyebrow) eyebrow.textContent = '翻阅版 · 第 ' + (rd.idx + 1) + ' / ' + pages.length + ' 页';
      if (title) title.innerHTML = esc(b.titleZh) + ' <span>' + esc(b.series) + '</span>';
    } else {
      if (eyebrow) eyebrow.textContent = 'CHAPTER ' + p.chapter + ' · 第 ' + p.chapter + ' 章';
      if (title) title.innerHTML = esc(p.chapterZh) + ' <span>' + esc(p.chapterEn) + '</span>';
    }
    if (img) { img.src = p.img; img.alt = esc(b.title) + ' ' + p.label; }
    var sc = document.getElementById('stage-count'); if (sc) sc.textContent = (rd.idx + 1) + ' / ' + pages.length + ' · ' + p.label;
    if (!lite) {
      var sel = document.getElementById('chapter-jump'); if (sel) sel.value = String(p.chapter);
      var sub = document.getElementById('coach-sub');
      if (sub) sub.textContent = '本页 ' + p.sentences.length + ' 句 · 点单词听发音，点 🎙 录音回放，再自评。';
      var cc = document.getElementById('coach-count'); if (cc) cc.textContent = p.sentences.length ? p.sentences.length + ' 句' : '看图说一说';
      var list = document.getElementById('sentence-list');
      if (list) {
        if (p.sentences.length) list.innerHTML = p.sentences.map(sentenceCardHTML).join('');
        else if (p.prompt) list.innerHTML = '<div class="prompt-card"><div class="prompt-ico">🖼️</div><h3>看图说一说</h3><p class="prompt-en">' + esc(p.prompt.en) + '</p><p class="prompt-zh">' + esc(p.prompt.zh) + '</p><div class="prompt-tip">小提示：试着用英语说一说图里的人在哪里、心情怎么样，然后点“下一页”继续。</div></div>';
        else list.innerHTML = '<div class="prompt-card"><div class="prompt-ico">📖</div><h3>这一页只有图画</h3><p class="prompt-zh">看看图里发生了什么，然后翻到下一页吧。</p></div>';
        list.scrollTop = 0;
      }
      updateMicChip(); updatePlayPageBtn();
    }
    renderCoachFoot();
  }
  function setPage(idx) {
    idx = PB.clamp(idx, 0, book().pages.length - 1);
    stopReaderAudio(); stopRecPlayback(); PB.stopOneShot();
    if (rd.recording) stopRecording();
    if (rd.markSid) rd.markSid = null;
    rd.idx = idx;
    recordVisit(page());
    renderSpread();
    var stage = document.querySelector('.stage');
    if (stage && window.innerWidth < 960) {
      var y = stage.getBoundingClientRect().top + window.scrollY - 78;
      if (window.scrollY > y || window.scrollY < y - 300) window.scrollTo({ top: y, behavior: 'smooth' });
    }
  }
  function completeBookReading() {
    var b = book(), st = bs(), total = b.pages.length;
    if (sessionCount() < total) { PB.toast('先把整本绘本读完再打卡吧！', { icon: '📖' }); return; }
    st.readCount = (st.readCount || 0) + 1;
    var now = Date.now(), first = !st.firstReadAt;
    if (first) st.firstReadAt = now;
    st.lastReadAt = now; st.completed = true; st.lastPage = b.pages[0].id; PB.save();
    var gained = 0;
    if (first) { if (PB.awardOnce(b.id, 'finish:first', 15, '第一次读完绘本《' + b.titleZh + '》！', '🎉')) gained += 15; }
    else { if (PB.awardOnce(b.id, 'finish:' + st.readCount, 5, '第 ' + st.readCount + ' 次读完绘本《' + b.titleZh + '》！', '📖')) gained += 5; }
    PB.logSession({ type: 'finish', icon: '📖', title: '第 ' + st.readCount + ' 次读完《' + b.titleZh + '》', detail: '读完全部 ' + total + ' 页' + (PB.isLite(b) ? '' : '，累计读顺 ' + Object.keys(st.practiced || {}).length + ' 句') + '。', bookId: b.id });
    PB.save(); PB.updateBookTabs();
    rd.sessionVisited = {};
    PB.confetti(56);
    renderSpread();
    var practiced = Object.keys(st.practiced || {}).length;
    PB.openModal('<div class="modal-celebrate"><div class="cele-emoji">🎉</div>' +
      '<h2>' + (first ? '读完一本绘本啦！' : '又读完一遍啦！') + '</h2>' +
      '<p class="modal-lead">这是你第 <b>' + st.readCount + '</b> 次完整读完<br><b>' + esc(b.title) + '</b>（' + esc(b.titleZh) + '）</p>' +
      '<div class="review-result-grid">' +
        '<div><span>累计阅读次数</span><strong>' + st.readCount + ' <small>次</small></strong></div>' +
        '<div><span>本次获得积分</span><strong>+' + gained + ' <small>⭐</small></strong></div>' +
        '<div><span>' + (PB.isLite(b) ? '翻阅跨页' : '读顺句子') + '</span><strong>' + (PB.isLite(b) ? total + ' <small>页</small>' : practiced + ' <small>/ ' + b.stats.sentences + ' 句</small>') + '</strong></div>' +
      '</div>' +
      '<p class="rule-note">积分可以去宠物乐园买食物、升级宠物；也可以在书架上再翻开这本书，读一遍就会再记一次阅读次数。</p>' +
      '<div class="modal-actions"><button type="button" class="btn btn-primary btn-lg" data-go="library" data-autofocus>返回书架</button><button type="button" class="btn btn-soft btn-lg" data-go="pet">去宠物乐园 🐾</button><button type="button" class="btn btn-ghost" data-close="1">留在绘本</button></div></div>', { className: 'modal-narrow' });
  }

  function onReaderClick(e) {
    var t = e.target; if (!t.closest) return;
    var word = t.closest('[data-playword]');
    if (word) {
      var card0 = word.closest('.sentence-card');
      if (card0 && rd.markSid === card0.getAttribute('data-sid')) {
        toggleWordMistake(card0.getAttribute('data-sid'), word.getAttribute('data-playword'));
      } else {
        stopReaderAudio(); stopRecPlayback(); PB.playWord(book(), word.getAttribute('data-playword'));
      }
      return;
    }
    var ph = t.closest('[data-phrase]');
    if (ph) {
      var info = book().phrases[ph.getAttribute('data-phrase')];
      if (info) PB.toast(info.phrase + '：' + info.zh + '。' + info.note, { icon: '💡', duration: 3800 });
      return;
    }
    var act = t.closest('[data-action]');
    if (act) {
      var card = act.closest('.sentence-card'); if (!card) return;
      var sid = card.getAttribute('data-sid'), action = act.getAttribute('data-action');
      if (action === 'play') togglePlaySentence(sid);
      else if (action === 'mic') { if (rd.recording && rd.recording.sid === sid) stopRecording(); else startRecording(sid); }
      else if (action === 'pass') passSentence(sid);
      else if (action === 'playrec') togglePlayRec(sid);
      else if (action === 'marktoggle') toggleMarkMode(sid);
      return;
    }
    if (t.closest('#btn-play-page')) { togglePlayPage(); return; }
    if (t.closest('#spread-img')) {
      var p = page();
      PB.openModal('<div class="zoom-wrap"><img src="' + p.img + '" alt="' + esc(p.label) + ' 大图"><p>' + esc(book().titleZh) + ' · ' + esc(p.label) + '（点右上角 ✕ 关闭）</p></div>', { className: 'modal-zoom' });
      return;
    }
    if (t.closest('[data-reader-prev]')) { if (rd.idx > 0) setPage(rd.idx - 1); return; }
    if (t.closest('[data-reader-next]')) { if (rd.idx < book().pages.length - 1) setPage(rd.idx + 1); return; }
    if (t.closest('[data-go-unread]')) {
      var pi = book().pages.findIndex(function (x) { return !sessionFor(book().id)[x.id]; });
      if (pi >= 0) setPage(pi); else renderSpread();
      return;
    }
    if (t.closest('[data-finish-read]')) { completeBookReading(); return; }
  }

  PB.register('book/read', {
    render: function (el) {
      var b = PB.currentBook(); if (!b) { PB.navigate('library'); return; }
      rd.leaving = false; rd.bookId = b.id; rd.idx = 0;
      stopReaderAudio(); stopRecPlayback(); PB.stopOneShot(); clearRecs(); releaseMic();
      if (!PB.isLite(b)) { buildSentenceMap(); if (!rd.audio) ensureAudio(); }
      var startId = bs().lastPage || b.pages[0].id;
      var idx = b.pages.findIndex(function (p) { return p.id === startId; });
      rd.idx = idx >= 0 ? idx : 0;
      sessionFor(b.id);
      renderReadShell(el);

      if (rd.clickHandler) el.removeEventListener('click', rd.clickHandler);
      rd.clickHandler = onReaderClick;
      el.addEventListener('click', rd.clickHandler);

      if (rd.keyHandler) document.removeEventListener('keydown', rd.keyHandler);
      rd.keyHandler = function (e) {
        if (PB.currentRoute() !== 'book/read' || PB.isModalOpen()) return;
        var tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
        if (e.key === 'ArrowLeft' && rd.idx > 0) setPage(rd.idx - 1);
        else if (e.key === 'ArrowRight' && rd.idx < book().pages.length - 1) setPage(rd.idx + 1);
      };
      document.addEventListener('keydown', rd.keyHandler);

      recordVisit(page());
      renderSpread();
    },
    leave: function () {
      rd.leaving = true;
      stopReaderAudio(); stopRecPlayback(); PB.stopOneShot();
      releaseMic(); clearRecs();
      if (rd.keyHandler) { document.removeEventListener('keydown', rd.keyHandler); rd.keyHandler = null; }
    }
  });
})();
