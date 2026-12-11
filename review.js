/* Game Review: engine analysis of a finished game, move classification, accuracy, graph and interactive lines.
 *
 * Method (all numbers come from Stockfish, nothing is invented):
 *  1. Every position of the game (before and after each move) is searched to a fixed depth with two lines (MultiPV 2).
 *  2. Scores become win chance:  win% = 50 + 50 * (2 / (1 + e^(-0.00368208 * centipawns)) - 1)   (the Lichess curve).
 *  3. Loss of a move = win% of the engine's best line before the move - win% after the move actually played
 *     (from the mover's point of view). The "after" value is the engine score of the next position.
 *  4. Accuracy of a move  = 103.1668 * e^(-0.04354 * loss) - 3.1669, limited to 0..100.
 *     Accuracy of a player = average of (a) the mean of move accuracies weighted by how volatile the position was
 *     and (b) the harmonic mean of move accuracies. Both are the Lichess definitions.
 *  5. Labels: Best = engine's top move (or equal value); Excellent loss <= 2; Good <= 5; Inaccuracy <= 10;
 *     Mistake <= 20; Blunder > 20 (win-chance points). Extra context rules decide Brilliant, Great, Miss and Book.
 */
(function () {
  'use strict';
  var App = window.App, C = window.Chess, Art = window.Art, G = App.G, IC = Art.icons;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var PV = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  var DEPTHS = { quick: 11, standard: 14, deep: 18 };

  var CLS = [
    { k: 'brilliant', label: 'Brilliant', col: '#1baca6', g: '!!' },
    { k: 'great', label: 'Great', col: '#5c8bb0', g: '!' },
    { k: 'best', label: 'Best', col: '#81b64c', g: '★' },
    { k: 'excellent', label: 'Excellent', col: '#96bc4b', g: '↑' },
    { k: 'good', label: 'Good', col: '#97af8b', g: '✓' },
    { k: 'book', label: 'Book', col: '#a88865', g: 'B' },
    { k: 'inaccuracy', label: 'Inaccuracy', col: '#f7c631', g: '?!' },
    { k: 'mistake', label: 'Mistake', col: '#e58f2a', g: '?' },
    { k: 'miss', label: 'Miss', col: '#e8664f', g: '✕' },
    { k: 'blunder', label: 'Blunder', col: '#ca3431', g: '??' }
  ];
  var CI = {}; CLS.forEach(function (c) { CI[c.k] = c; });
  var BAD = { inaccuracy: 1, mistake: 1, miss: 1, blunder: 1 };
  var NOTE = {
    brilliant: 'A sound sacrifice the engine confirms. These are rare.',
    great: 'The only move that holds the position together.',
    best: "The engine's top choice.",
    excellent: 'Almost as strong as the best move.',
    good: 'A decent move that is a little behind the best.',
    book: 'A known opening move.',
    inaccuracy: 'Gives away some of the advantage.',
    mistake: 'A clear error that changes the evaluation.',
    miss: 'Passed up a winning chance the opponent allowed.',
    blunder: 'A serious error that swings the game.'
  };

  var R = {
    on: false, status: 'idle', error: '', prog: 0, progText: '', depthKey: 'standard', depth: 14,
    main: null, an: [], res: [], acc: { w: null, b: null }, counts: { w: {}, b: {} }, opening: '', skipped: 0,
    tab: 'summary', sel: 0, peek: false, token: 0, v: null, scroll: { summary: 0, moves: 0 }, eng: null
  };
  var cache = null;

  /* ---------- small helpers ---------- */
  function wp(cp) { return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }
  function cpOf(l) { return l.mate != null ? (l.mate > 0 ? 10000 : -10000) : l.cp; }
  function matVal(st, color) { var t = 0; st.b.forEach(function (p) { if (p && p[0] === color) t += PV[p[1]]; }); return t; }
  function frames() { return R.main ? R.main.frames : G.frames; }
  function nm(color) { return G.bot && color === G.playerColor ? 'mynamesorxx' : (G.bot ? G.bot.name : (color === 'w' ? 'White' : 'Black')); }
  function evText(cpW, mateW) {
    if (mateW != null) return (mateW > 0 ? '+' : '−') + 'M' + Math.abs(mateW);
    var v = cpW / 100; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
  }
  function lineEvalW(an, i) { // white-point-of-view score text for position i
    var a = an[i]; if (!a || !a.ok) return null;
    var l = a.lines[0], sgn = a.st.turn === 'w' ? 1 : -1;
    if (a.terminal) return a.mateText;
    return l.mate != null ? { mate: l.mate * sgn } : { cp: l.cp * sgn };
  }
  function fmtEv(e) { return e == null ? '?' : e.text ? e.text : (e.mate != null ? evText(0, e.mate) : evText(e.cp, null)); }
  function pvSan(st, pv, n) {
    var out = [], s = st;
    for (var i = 0; i < pv.length && i < n; i++) {
      var lg = C.legal(s), m = C.findUci(s, pv[i], lg); if (!m) break;
      out.push({ san: C.san(s, m, lg), num: s.turn === 'w' ? s.full : s.full, turn: s.turn }); s = C.make(s, m);
    }
    return out;
  }
  function pvText(st, pv, n) {
    var parts = pvSan(st, pv, n), s = '';
    parts.forEach(function (x, i) { if (x.turn === 'w') s += x.num + '. '; else if (i === 0) s += x.num + '... '; s += x.san + ' '; });
    return s.trim();
  }
  function glyph(k, sz) {
    var c = CI[k]; if (!c) return '';
    return '<span class="rvg" style="--c:' + c.col + ';' + (sz ? 'width:' + sz + 'px;height:' + sz + 'px;' : '') + '" aria-hidden="true">' + c.g + '</span>';
  }

  /* ---------- engine (one worker for the whole review) ---------- */
  function Eng() { this.w = null; this.ready = null; this.q = Promise.resolve(); this.dead = false; this.abort = null; }
  Eng.prototype.boot = function () {
    if (this.ready) return this.ready;
    var self = this;
    this.ready = App.sfURL().then(function (url) {
      return new Promise(function (res, rej) {
        var w = new Worker(url), stage = 0, to = setTimeout(function () { rej(new Error('Stockfish did not start')); }, 25000);
        w.onerror = function () { clearTimeout(to); rej(new Error('The Stockfish worker failed to load')); };
        w.onmessage = function (e) {
          var s = String(e.data);
          if (s === 'uciok' && stage === 0) { stage = 1; w.postMessage('setoption name Hash value 16'); w.postMessage('setoption name Contempt value 0'); w.postMessage('isready'); }
          else if (s === 'readyok' && stage === 1) { clearTimeout(to); self.w = w; res(w); }
        };
        w.postMessage('uci');
      });
    });
    return this.ready;
  };
  Eng.prototype.search = function (fen, depth, ms, mpv) {
    var self = this;
    var job = this.q.then(function () { return self.boot(); }).then(function (w) {
      return new Promise(function (res) {
        if (self.dead) return res(null);
        var lines = {}, done = false;
        var guard = setTimeout(function () { fin(null); }, ms + 20000);
        function fin(v) { if (done) return; done = true; clearTimeout(guard); w.onmessage = null; self.abort = null; res(v); }
        self.abort = function () { fin(null); };
        w.onmessage = function (e) {
          var s = String(e.data);
          if (s.indexOf('info') === 0 && s.indexOf(' pv ') > 0 && s.indexOf('score') > 0 && s.indexOf('bound') < 0) {
            var m = /depth (\d+).*?(?:multipv (\d+) )?score (cp|mate) (-?\d+).*? pv (.+)$/.exec(s);
            if (m) {
              var idx = +(m[2] || 1), pv = m[5].trim().split(/\s+/).filter(function (t) { return /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(t); });
              if (pv.length) lines[idx] = { idx: idx, depth: +m[1], cp: m[3] === 'cp' ? +m[4] : null, mate: m[3] === 'mate' ? +m[4] : null, pv: pv };
            }
          } else if (s.indexOf('bestmove') === 0) {
            var out = Object.keys(lines).map(function (k) { return lines[k]; }).sort(function (a, b) { return a.idx - b.idx; });
            fin(out.length ? out : null);
          }
        };
        w.postMessage('setoption name MultiPV value ' + (mpv || 2));
        w.postMessage('position fen ' + fen);
        w.postMessage('go depth ' + depth + ' movetime ' + ms);
      });
    });
    this.q = job.catch(function () { /* keep the queue alive */ });
    return job;
  };
  Eng.prototype.terminate = function () { this.dead = true; if (this.abort) this.abort(); if (this.w) { try { this.w.terminate(); } catch (e) { /* ignore */ } } this.w = null; };

  /* ---------- analysis ---------- */
  function sigOf(F) { return F.map(function (f) { return f.mv ? C.uci(f.mv) : 'x' + C.toFEN(f.st); }).join(' ') + '|' + R.depth; }
  function analyse() {
    var F = frames(), my = ++R.token, sig = sigOf(F);
    if (cache && cache.sig === sig) { R.an = cache.an; R.status = 'done'; compute(); return; }
    R.status = 'running'; R.prog = 0; R.progText = 'Starting Stockfish…'; R.error = ''; R.an = []; R.res = []; R.acc = { w: null, b: null };
    if (R.eng) R.eng.terminate();
    R.eng = new Eng();
    var an = new Array(F.length), idx = 0, fail = 0;
    function step() {
      if (my !== R.token) return;
      if (idx >= F.length) {
        if (!an.some(function (a) { return a && a.ok && !a.terminal; }) && F.length > 1) { return failWith('No position of this game could be analysed.'); }
        R.an = an; cache = { sig: sig, an: an }; R.status = 'done'; compute(); if (R.on) { App.renderPanel(); } return;
      }
      var i = idx++, st = F[i].st;
      progress(i, F.length);
      var s = C.status(st);
      if (s.over) {
        var mated = s.kind === 'checkmate';
        an[i] = { ok: true, terminal: true, st: st, lines: [{ cp: mated ? -10000 : 0, mate: null, pv: [], depth: 0 }], mateText: { text: mated ? (st.turn === 'w' ? '0-1' : '1-0') : '\u00bd-\u00bd' } };
        return step();
      }
      if (!C.engineSafe(st)) { an[i] = { ok: false, st: st, why: 'edited' }; return step(); }
      R.eng.search(C.toFEN(st), R.depth, 4000, 2).then(function (lines) {
        if (my !== R.token) return;
        if (!lines) { fail++; an[i] = { ok: false, st: st, why: 'engine' }; if (fail >= 3 && !an.some(function (a) { return a && a.ok; })) return failWith('Stockfish stopped answering.'); }
        else an[i] = { ok: true, st: st, lines: lines };
        step();
      }, function (err) { if (my === R.token) failWith(String(err && err.message || err)); });
    }
    function failWith(msg) {
      R.status = 'error'; R.error = msg; if (R.eng) { R.eng.terminate(); R.eng = null; } if (R.on) App.renderPanel();
    }
    step();
  }
  function progress(i, n) {
    R.prog = i / n; R.progText = 'Analysing position ' + (i + 1) + ' of ' + n;
    var bar = $('#rvBar'), tx = $('#rvProg');
    if (bar) bar.style.width = (R.prog * 100).toFixed(1) + '%'; if (tx) tx.textContent = R.progText;
  }

  /* ---------- classification ---------- */
  function evalMover(a, mover) { var v = cpOf(a.lines[0]); return a.st.turn === mover ? v : -v; }
  function compute() {
    var F = frames(), an = R.an, res = new Array(F.length), inBook = true, i;
    R.counts = { w: {}, b: {} }; CLS.forEach(function (c) { R.counts.w[c.k] = 0; R.counts.b[c.k] = 0; });
    R.skipped = 0; R.opening = '';
    var wpW = [];
    for (i = 0; i < F.length; i++) {
      var a = an[i], v = a && a.ok ? cpOf(a.lines[0]) * (a.st.turn === 'w' ? 1 : -1) : null;
      wpW.push(v == null ? (wpW.length ? wpW[wpW.length - 1] : 50) : wp(v));
      if (a && a.ok && !a.terminal && a.lines[0].mate != null && false) wpW[i] = wpW[i];
    }
    R.wpW = wpW;
    for (i = 1; i < F.length; i++) {
      var fr = F[i], mv = fr.mv; if (!mv) { inBook = false; continue; }
      var pre = an[i - 1], post = an[i], mover = mv.mover, r = { i: i, mover: mover, cls: null, note: '' };
      res[i] = r;
      if (inBook && window.Book && window.Book.has(fr.st)) { r.book = true; var nmB = window.Book.name(fr.st); if (nmB) R.opening = nmB; } else inBook = false;
      if (!pre || !post || !pre.ok || !post.ok) { r.note = 'This position was edited with the admin tools, so it could not be analysed.'; R.skipped++; if (!r.book) continue; }
      if (pre && pre.ok && pre.st.turn !== mover) { r.note = 'Played out of turn, so it was not scored.'; R.skipped++; r.cls = null; continue; }
      if (!pre || !post || !pre.ok || !post.ok) { r.cls = 'book'; R.counts[mover].book++; continue; }
      var best = pre.lines[0], second = pre.lines[1] || null;
      var wpB = wp(cpOf(best)), wpA = wp(evalMover(post, mover));
      var loss = Math.max(0, wpB - wpA), played = C.uci(mv);
      r.loss = loss; r.wpB = wpB; r.wpA = wpA; r.bestUci = best.pv[0]; r.bestLine = best.pv; r.isBest = played === best.pv[0];
      r.acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
      var nLegal = C.legal(pre.st).length, prev = res[i - 1], prevLoss = prev && prev.loss != null ? prev.loss : 0;
      r.wp2 = second ? wp(cpOf(second)) : null;
      var cls;
      if (loss <= 0.25 || r.isBest) cls = 'best';
      else if (loss <= 2) cls = 'excellent';
      else if (loss <= 5) cls = 'good';
      else if (loss <= 10) cls = 'inaccuracy';
      else if (loss <= 20) cls = 'mistake';
      else cls = 'blunder';
      if (cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder') {
        var gift = prevLoss >= 10 && wpB >= 65, mateMiss = best.mate != null && best.mate > 0 && best.mate <= 8 && wpA < 90;
        if (loss >= 10 && wpA >= 30 && (gift || mateMiss)) cls = 'miss';
      }
      if (cls === 'best') {
        var gap = r.wp2 != null ? wpB - r.wp2 : 0;
        if (nLegal > 1 && gap >= 15 && wpB <= 97 && wpB >= 8) cls = 'great';
        if (nLegal > 1 && isSacrifice(pre, post, mv, mover) && loss <= 1.5 && wpA >= 50 && (r.wp2 == null || r.wp2 <= 90)) cls = 'brilliant';
      }
      if (r.book) cls = 'book';
      r.cls = cls; R.counts[mover][cls]++;
    }
    R.res = res;
    // accuracy
    var N = F.length - 1, ws = Math.max(2, Math.min(8, Math.floor(N / 10)));
    ['w', 'b'].forEach(function (c) {
      var num = 0, den = 0, inv = 0, n = 0;
      for (var k = 1; k < F.length; k++) {
        var r2 = res[k]; if (!r2 || r2.cls == null || r2.mover !== c || r2.acc == null) continue;
        var lo = Math.max(0, k - 1 - Math.floor(ws / 2)), seg = wpW.slice(lo, lo + ws), mean = seg.reduce(function (s, x) { return s + x; }, 0) / seg.length;
        var sd = Math.sqrt(seg.reduce(function (s, x) { return s + (x - mean) * (x - mean); }, 0) / seg.length), w = Math.max(0.5, Math.min(12, sd));
        num += r2.acc * w; den += w; inv += 1 / Math.max(r2.acc, 1); n++;
      }
      R.acc[c] = n ? (num / den + n / inv) / 2 : null;
    });
    R.sel = Math.min(R.sel, F.length - 1);
  }
  // A sacrifice: after the move and the engine's reply (and two more plies when available) the mover is clearly down material.
  function isSacrifice(pre, post, mv, mover) {
    var opp = C.opp(mover), st0 = pre.st, m0 = matVal(st0, mover) - matVal(st0, opp);
    var st1 = C.make(st0, C.findUci(st0, C.uci(mv), C.legal(st0)) || mv), pv = post.lines[0].pv || [], st = st1, d2 = null, d4 = null, k;
    if (C.legal(st).length === 0) return false;
    for (k = 0; k < Math.min(pv.length, 3); k++) {
      var m = C.findUci(st, pv[k]); if (!m) break; st = C.make(st, m);
      if (k === 0) d2 = (matVal(st, mover) - matVal(st, opp)) - m0;
      if (k === 2) d4 = (matVal(st, mover) - matVal(st, opp)) - m0;
    }
    if (d2 == null) return false;
    return d2 <= -2 && (d4 == null || d4 <= -2 || post.lines[0].mate != null);
  }

  /* ---------- view helpers ---------- */
  function badgeEl() {
    var b = $('#rvBadge');
    if (!b) { b = document.createElement('div'); b.id = 'rvBadge'; b.className = 'rv-badge'; $('#board').appendChild(b); }
    return b;
  }
  function updateBadge() {
    var b = badgeEl(), r = R.res[R.sel], F = frames();
    if (!R.on || R.v || !r || !r.cls || R.peek === true && false || !F[R.sel] || !F[R.sel].mv) { b.hidden = true; return; }
    var d = App.sqToDisp(F[R.sel].mv.t), c = CI[r.cls];
    b.hidden = false; b.style.left = (d[0] * 12.5 + 12.5) + '%'; b.style.top = (d[1] * 12.5) + '%'; b.style.setProperty('--c', c.col); b.textContent = c.g;
    b.style.visibility = R.peek ? 'hidden' : 'visible';
  }
  function syncSel() {
    if (R.v) return;
    if (R.peek && G.view !== R.sel - 1) R.peek = false;
    if (!R.peek) R.sel = G.view;
  }

  /* ---------- variations (never touch the real game) ---------- */
  function saveMain() { if (!R.saved) R.saved = { frames: G.frames, view: G.view, over: G.over, redo: G.redo, clock: { w: G.clock.w, b: G.clock.b } }; }
  function restoreMainData() {
    if (!R.saved) return;
    G.frames = R.saved.frames; G.view = R.saved.view; G.over = R.saved.over; G.redo = R.saved.redo; G.clock.w = R.saved.clock.w; G.clock.b = R.saved.clock.b; R.saved = null;
  }
  function stopTimer() { if (R.v && R.v.timer) { clearInterval(R.v.timer); R.v.timer = null; } }
  function startVar(kind, i) {
    var F = frames(), r = R.res[i]; if (!r || !r.bestLine) return;
    stopVar(true); saveMain();
    var baseIdx = i - 1, bf = F[baseIdx], pre = R.an[baseIdx];
    var base = { st: bf.st, mv: bf.mv, hl: bf.hl, label: null, admin: false, cap: { w: bf.cap.w.slice(), b: bf.cap.b.slice() }, clk: bf.clk };
    var fr = [base];
    if (kind === 'line') {
      var st = bf.st, cap = { w: base.cap.w.slice(), b: base.cap.b.slice() };
      r.bestLine.slice(0, 12).forEach(function (u) {
        var lg = C.legal(st), m = C.findUci(st, u, lg); if (!m) return;
        var mover = st.turn, sn = C.san(st, m, lg), ns = C.make(st, m);
        cap = { w: cap.w.slice(), b: cap.b.slice() };
        if (m.c) cap[mover].push(m.c); else if (m.e === 2) cap[mover].push(C.opp(mover) + 'p');
        fr.push({ st: ns, mv: { f: m.f, t: m.t, san: sn, p: m.p || null, e: m.e, mover: mover, piece: st.b[m.f] }, hl: null, label: null, admin: false, cap: cap, clk: bf.clk });
        st = ns;
      });
    }
    G.frames = fr; G.view = 0; G.over = null; G.redo = []; G.sel = -1; G.targets = []; G.promo = null; G.unseen = 0;
    R.v = { kind: kind, i: i, base: baseIdx, fb: null, showBest: false, timer: null, tries: 0, played: false };
    R.peek = false;
    App.renderAll();
  }
  function stopVar(silent) {
    if (!R.v) return; stopTimer(); R.v = null; restoreMainData();
    if (!silent) { G.sel = -1; G.targets = []; G.promo = null; App.renderAll(); }
  }
  function resetRetry() {
    var v = R.v; if (!v || v.kind !== 'retry') return;
    G.frames = [G.frames[0]]; G.view = 0; v.fb = null; v.played = false; v.tries++; v.showBest = false; G.sel = -1; G.targets = []; G.promo = null; App.renderAll();
  }
  function autoPlay() {
    var v = R.v; if (!v) return;
    if (v.timer) { stopTimer(); App.renderPanel(); return; }
    if (G.view >= G.frames.length - 1) G.view = 0;
    v.timer = setInterval(function () {
      if (!R.v || G.view >= G.frames.length - 1) { stopTimer(); App.renderPanel(); return; }
      App.navTo(G.view + 1);
    }, 900);
    App.renderPanel();
  }
  // a move made on the board while exploring: judge it if this is a retry
  function onVarMove(fr, st, mm) {
    var v = R.v; if (!v || v.kind !== 'retry' || v.played) return;
    v.played = true; v.fb = { state: 'checking', san: fr.mv.san };
    var r = R.res[v.i], played = C.uci(mm), my = R.token;
    if (played === r.bestUci) { v.fb = { state: 'done', cls: 'best', san: fr.mv.san, ok: true, text: 'That is the engine’s best move. Well found.' }; App.renderPanel(); return; }
    if (!R.eng) R.eng = new Eng();
    R.eng.search(C.toFEN(fr.st), Math.min(R.depth, 14), 3000, 1).then(function (lines) {
      if (!R.v || R.v !== v || my !== R.token) return;
      if (!lines) { v.fb = { state: 'err', san: fr.mv.san, text: 'The engine could not check that move.' }; App.renderPanel(); return; }
      var l = lines[0], afterMover = (fr.st.turn === st.turn ? 1 : -1) * 0, val = cpOf(l);
      var mover = st.turn, sideVal = fr.st.turn === mover ? val : -val, loss = Math.max(0, r.wpB - wp(sideVal));
      var cls = loss <= 0.25 ? 'best' : loss <= 2 ? 'excellent' : loss <= 5 ? 'good' : loss <= 10 ? 'inaccuracy' : loss <= 20 ? 'mistake' : 'blunder';
      var ok = loss <= 5, better = loss < (r.loss || 0) - 1;
      v.fb = { state: 'done', cls: cls, san: fr.mv.san, ok: ok, text: ok ? (better ? 'Better than your original ' + frames()[v.i].mv.san + '.' : 'A fine move.') + ' The engine’s top choice was ' + r.bestSan + '.' : 'Not quite. ' + fr.mv.san + ' is ' + phr(cls) + '.' };
      App.renderPanel();
    });
  }
  function phr(k) { var l = CI[k].label.toLowerCase(); if (k === 'best') return 'the best move'; if (BAD[k]) return a(l); return a(l) + ' move'; }
  function a(w) { return (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w; }

  /* ---------- arrows ---------- */
  function arrows() {
    if (!R.on) return null;
    var out = [];
    function arrow(uci, st, col, w) {
      var m = C.findUci(st, uci); if (!m) return;
      var piece = st.b[m.f]; out.push({ f: m.f, t: m.t, knight: piece && piece[1] === 'n', col: col, w: w });
    }
    if (R.v) {
      var v = R.v, r0 = R.res[v.i], cur = G.frames[G.view];
      if (v.kind === 'retry' && v.showBest && G.frames.length === 1) arrow(r0.bestUci, cur.st, '#3fb950', 17);
      if (v.kind === 'line' && R.res[v.i]) { var nx = r0.bestLine[G.view]; if (nx && G.view < G.frames.length - 1) arrow(nx, cur.st, '#3fb950', 15); }
      return out.length ? out : null;
    }
    if (R.peek) {
      var r = R.res[R.sel], F = frames(); if (!r || !r.bestUci) return null;
      var pre = F[R.sel - 1].st;
      if (!r.isBest) arrow(C.uci(F[R.sel].mv), pre, '#ca3431', 10);
      arrow(r.bestUci, pre, '#3fb950', 17);
    }
    return out.length ? out : null;
  }

  /* ---------- rendering ---------- */
  function accCard(c) {
    var v = R.acc[c], bot = G.bot && c === G.botColor;
    return '<div class="rv-acc"><div class="rv-acc-who">' + (c === 'w' ? '<i class="sqw"></i>' : '<i class="sqb"></i>') + '<span>' + nm(c) + '</span></div><div class="rv-acc-n">' + (v == null ? '–' : v.toFixed(1)) + '</div><div class="rv-acc-l">Accuracy</div></div>';
  }
  function graphSVG() {
    var W = 340, H = 92, N = R.wpW.length - 1; if (N < 1) return '';
    var X = function (i) { return (i / N * W).toFixed(1); }, Y = function (p) { return (H - p / 100 * H).toFixed(1); };
    var pts = R.wpW.map(function (p, i) { return X(i) + ',' + Y(p); });
    var s = '<svg class="rv-graph" id="rvGraph" data-rv="graph" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Evaluation graph. Higher means better for White."><rect width="' + W + '" height="' + H + '" fill="#262421"/>';
    s += '<polygon points="0,' + H + ' ' + pts.join(' ') + ' ' + W + ',' + H + '" fill="#e9e7e2"/>';
    s += '<line x1="0" x2="' + W + '" y1="' + H / 2 + '" y2="' + H / 2 + '" stroke="#8b8987" stroke-width="1" stroke-dasharray="3 3"/>';
    s += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#9a9895" stroke-width="1.2"/>';
    R.res.forEach(function (r, i) {
      if (!r || !r.cls || ['brilliant', 'miss', 'mistake', 'blunder'].indexOf(r.cls) < 0) return;
      s += '<circle cx="' + X(i) + '" cy="' + Y(R.wpW[i]) + '" r="3.3" fill="' + CI[r.cls].col + '" stroke="#262421" stroke-width="1"/>';
    });
    var sx = X(Math.min(N, R.sel));
    s += '<line x1="' + sx + '" x2="' + sx + '" y1="0" y2="' + H + '" stroke="#81b64c" stroke-width="2"/></svg>';
    return s;
  }
  function countsHTML() {
    var h = '<div class="rv-counts">';
    CLS.forEach(function (c) {
      var w = R.counts.w[c.k], b = R.counts.b[c.k];
      h += '<div class="rv-crow' + (!w && !b ? ' z' : '') + '"><span class="n" style="color:' + c.col + '">' + w + '</span><span class="mid">' + glyph(c.k, 20) + '<b>' + c.label + '</b></span><span class="n" style="color:' + c.col + '">' + b + '</span></div>';
    });
    return h + '</div>';
  }
  function keyMomentsHTML() {
    var F = frames(), items = [];
    R.res.forEach(function (r, i) { if (r && r.cls && ['brilliant', 'great', 'miss', 'mistake', 'blunder'].indexOf(r.cls) >= 0) items.push(i); });
    if (!items.length) return '<p class="rv-note">No key moments: the game was played cleanly.</p>';
    return '<div class="rv-km">' + items.map(function (i) {
      var r = R.res[i], mv = F[i].mv, c = CI[r.cls];
      var alt = BAD[r.cls] ? ' <span class="alt">Best was ' + r.bestSan + '</span>' : '';
      return '<button class="rv-kmrow" data-rvi="' + i + '">' + glyph(r.cls, 22) + '<span class="t"><b>' + Math.ceil(i / 2) + (mv.mover === 'w' ? '.' : '...') + ' ' + mv.san + '</b> <span style="color:' + c.col + '">' + c.label + '</span>' + alt + '</span><span class="who">' + nm(mv.mover) + '</span></button>';
    }).join('') + '</div>';
  }
  function movesListHTML() {
    var F = frames(), rows = [], cur = null, i;
    for (i = 1; i < F.length; i++) {
      var fr = F[i];
      if (fr.admin) { cur = null; rows.push({ edit: fr.label, i: i }); continue; }
      var m = fr.mv;
      if (m.mover === 'w' || !cur || cur.b) { cur = { n: F[i - 1].st.full, w: null, b: null }; rows.push(cur); }
      if (m.mover === 'w') cur.w = i; else { cur.b = i; cur = null; }
    }
    return rows.map(function (r) {
      if (r.edit) return '<div class="erow"><span>⚙</span><button data-rvi="' + r.i + '">' + r.edit + '</button></div>';
      var cell = function (k) {
        if (k == null) return '<span></span>';
        var rr = R.res[k], c = rr && rr.cls ? glyph(rr.cls, 18) : '';
        return '<button data-rvi="' + k + '" class="' + (R.sel === k ? 'cur' : '') + '">' + c + '<span>' + F[k].mv.san + '</span></button>';
      };
      return '<div class="rv-mrow"><span class="n">' + r.n + '.</span>' + cell(r.w) + cell(r.b) + '</div>';
    }).join('');
  }
  function detailHTML() {
    var F = frames(), v = R.v, h = '';
    if (v) return varHTML();
    var i = R.sel, fr = F[i], r = R.res[i];
    if (i === 0) return '<div class="rv-detail"><div class="rv-dh"><b>Starting position</b></div><p class="rv-note">Use the arrows or click a move to step through the game.</p></div>';
    if (fr.admin) return '<div class="rv-detail"><div class="rv-dh"><b>Admin edit</b></div><p class="rv-note">' + fr.label + '. Edited positions are analysed as played, but the edit itself is not a move.</p></div>';
    if (R.status === 'running') return '<div class="rv-detail"><div class="rv-dh"><b>' + fr.mv.san + '</b></div><p class="rv-note">Classifications appear when the analysis finishes.</p></div>';
    if (R.status === 'error') return '<div class="rv-detail"><div class="rv-dh"><b>' + fr.mv.san + '</b></div><p class="rv-note">No classification: the engine analysis could not be completed.</p></div>';
    if (!r || !r.cls) return '<div class="rv-detail"><div class="rv-dh"><b>' + fr.mv.san + '</b></div><p class="rv-note">' + ((r && r.note) || 'Not analysed.') + '</p></div>';
    var c = CI[r.cls], pre = R.an[i - 1], post = R.an[i];
    h += '<div class="rv-detail"><div class="rv-dh">' + glyph(r.cls, 26) + '<div><b>' + fr.mv.san + ' is ' + phr(r.cls) + '</b><span class="rv-who">' + nm(r.mover) + (r.cls === 'book' && R.opening ? ' · ' + (window.Book.name(fr.st) || R.opening) : '') + '</span></div><span class="rv-ev">' + fmtEv(lineEvalW(R.an, i)) + '</span></div>';
    h += '<p class="rv-note">' + NOTE[r.cls] + (r.loss != null && r.loss >= 2 ? ' It costs about ' + r.loss.toFixed(1) + ' points of win chance.' : '') + '</p>';
    var showAlt = !r.isBest && r.bestSan && (BAD[r.cls] || r.cls === 'excellent' || r.cls === 'good');
    if (showAlt || R.peek) h += '<div class="rv-alt"><b>Engine suggests ' + r.bestSan + '</b><span class="pv">' + pvText(pre.st, r.bestLine, 8) + '</span></div>';
    h += '<div class="rv-btns">';
    if (r.bestUci) {
      h += '<button class="btn sm ' + (R.peek ? 'on' : '') + '" data-rv="peek">' + (R.peek ? 'Hide best move' : 'Show best move') + '</button>';
      h += '<button class="btn sm" data-rv="line">Play the line</button>';
      if (BAD[r.cls] && G.bot && r.mover === G.playerColor) h += '<button class="btn sm g" data-rv="retry">Retry</button>';
    }
    h += '</div>';
    if (R.peek) h += '<p class="rv-note dim">Showing the position before ' + fr.mv.san + '. Green is the engine’s move' + (r.isBest ? '' : ', red is the move played') + '.</p>';
    return h + '</div>';
  }
  function varHTML() {
    var v = R.v, F = frames(), r = R.res[v.i], h = '<div class="rv-detail var">';
    if (v.kind === 'line') {
      var parts = pvSan(F[v.base].st, r.bestLine, G.frames.length - 1);
      h += '<div class="rv-dh"><b>Engine line from move ' + Math.ceil(v.i / 2) + '</b><span class="rv-who">Your game is untouched</span></div><div class="rv-line">';
      parts.forEach(function (x, k) { h += (x.turn === 'w' ? '<span class="mn">' + x.num + '.</span>' : (k === 0 ? '<span class="mn">' + x.num + '...</span>' : '')) + '<button class="mv ' + (G.view === k + 1 ? 'cur' : '') + '" data-rvstep="' + (k + 1) + '">' + x.san + '</button>'; });
      h += '</div><div class="rv-btns"><button class="btn sm" data-rv="auto">' + (v.timer ? 'Pause' : 'Auto-play') + '</button><button class="btn sm" data-rv="free">Try your own moves</button><button class="btn sm g" data-rv="back">Back to review</button></div><p class="rv-note dim">You can also move pieces on the board from the end of the line.</p>';
    } else {
      var fb = v.fb;
      h += '<div class="rv-dh"><b>Retry: find a better move than ' + F[v.i].mv.san + '</b></div>';
      if (!v.played) h += '<p class="rv-note">It is ' + (F[v.base].st.turn === 'w' ? 'White' : 'Black') + ' to move. Make a move on the board.</p>';
      else if (fb && fb.state === 'checking') h += '<p class="rv-note"><span class="spin"></span> Checking ' + fb.san + ' with Stockfish…</p>';
      else if (fb) h += '<div class="rv-fb ' + (fb.ok ? 'ok' : 'no') + '">' + (fb.cls ? glyph(fb.cls, 22) : '') + '<span><b>' + fb.san + (fb.cls ? ' is ' + phr(fb.cls) : '') + '</b><br>' + fb.text + '</span></div>';
      h += '<div class="rv-btns">' + (v.played ? '<button class="btn sm g" data-rv="again">Try again</button>' : '') + '<button class="btn sm ' + (v.showBest ? 'on' : '') + '" data-rv="vbest">' + (v.showBest ? 'Hide best move' : 'Show best move') + '</button><button class="btn sm" data-rv="toline">Show the line</button><button class="btn sm" data-rv="back">Back to review</button></div>';
    }
    return h + '</div>';
  }
  function panelHTML() {
    syncSel();
    var old = $('#panel .rv-scroll'); if (old) R.scroll[R.tab] = old.scrollTop;
    var F = frames(), h = '<div class="ph sm"><span class="bi" style="width:22px;height:22px">' + IC.chart + '</span>Game Review<button class="snd" data-rv="close" aria-label="Back to game" title="Back to game">' + IC.close + '</button></div><div class="pbody rv">';
    if (R.status === 'running') {
      h += '<div class="rv-run"><div class="rv-runt"><span class="spin"></span><b id="rvProg">' + R.progText + '</b></div><div class="rv-barw"><i id="rvBar" style="width:' + (R.prog * 100).toFixed(1) + '%"></i></div><p class="rv-note">Stockfish is checking every position of the game. You can already step through the moves.</p></div>';
    } else if (R.status === 'error') {
      h += '<div class="rv-err"><b>Analysis could not be completed</b><p>' + R.error + ' No evaluations, classifications or accuracy scores are shown because none were produced.</p><button class="btn sm g" data-rv="retryAnalysis">Try the analysis again</button></div>';
    }
    if (R.status === 'done' || R.status === 'running' || R.status === 'error') {
      h += '<div class="rv-tabs" role="tablist"><button role="tab" data-rv="tab:summary" class="' + (R.tab === 'summary' ? 'on' : '') + '">Summary</button><button role="tab" data-rv="tab:moves" class="' + (R.tab === 'moves' ? 'on' : '') + '">Moves</button></div>';
      h += '<div class="rv-scroll" id="rvScroll">';
      if (R.tab === 'summary') {
        if (R.status === 'done') {
          h += '<div class="rv-accs">' + accCard('w') + accCard('b') + '</div>';
          h += graphSVG();
          if (R.opening) h += '<div class="rv-open">Opening: <b>' + R.opening + '</b></div>';
          h += countsHTML();
          h += '<h6>Key moments</h6>' + keyMomentsHTML();
          var hasRetry = R.res.some(function (r) { return r && r.cls && BAD[r.cls] && G.bot && r.mover === G.playerColor; });
          if (hasRetry) h += '<button class="btn g rv-wide" data-rv="retryNext">Retry your mistakes</button>';
          if (R.skipped) h += '<p class="rv-note dim">' + R.skipped + ' move' + (R.skipped > 1 ? 's were' : ' was') + ' not scored because the position was edited or played out of turn.</p>';
          h += '<p class="rv-note dim rv-foot">Stockfish 10, depth ' + R.depth + ', two lines per position. Accuracy uses win chance = 50 + 50 × (2 / (1 + e<sup>−0.00368 × cp</sup>) − 1) and per move 103.17 × e<sup>−0.0435 × loss</sup> − 3.17, then averages the volatility-weighted and harmonic means.</p>';
          h += '<div class="rv-depth">Depth <select id="rvDepth" aria-label="Analysis depth">' + ['quick', 'standard', 'deep'].map(function (k) { return '<option value="' + k + '"' + (k === R.depthKey ? ' selected' : '') + '>' + k[0].toUpperCase() + k.slice(1) + ' (' + DEPTHS[k] + ')</option>'; }).join('') + '</select></div>';
        } else h += '<p class="rv-note">Accuracy, the evaluation graph and move counts appear when the analysis finishes.</p>';
      } else h += '<div class="rv-moves">' + movesListHTML() + '</div>';
      h += '</div>';
      h += detailHTML();
      h += '<div class="nav-row"><button data-nav="first" aria-label="First" title="First (Home)">' + IC.first + '</button><button data-nav="prev" aria-label="Previous" title="Previous (Left arrow)">' + IC.prev + '</button><button data-nav="next" aria-label="Next" title="Next (Right arrow)">' + IC.next + '</button><button data-nav="last" aria-label="Last" title="Last (End)">' + IC.last + '</button></div>';
      h += '<div class="ctl-row"><button class="btn sm" data-rv="close">Back to game</button><button class="btn sm" data-act="rematch">Rematch</button><button class="btn sm g" data-act="newgame">New game</button></div>';
    }
    return h + '</div>';
  }
  function afterPanel(p) {
    var sc = $('#rvScroll', p);
    if (sc) {
      sc.scrollTop = R.scroll[R.tab] || 0;
      if (R.tab === 'moves') { var cur = sc.querySelector('.rv-mrow .cur'); if (cur) { var top = cur.offsetTop - sc.offsetTop; if (top < sc.scrollTop + 10 || top > sc.scrollTop + sc.clientHeight - 40) sc.scrollTop = Math.max(0, top - sc.clientHeight / 2); } }
    }
    var navs = $$('[data-nav]', p);
    if (navs.length) { navs[0].disabled = navs[1].disabled = G.view === 0; navs[2].disabled = navs[3].disabled = G.view >= G.frames.length - 1; }
    updateBadge();
  }

  /* ---------- open / close ---------- */
  function open() {
    if (R.on || G.route !== 'game' || !G.over) return;
    if (!G.frames.some(function (f) { return f.mv; })) { App.toast('Play at least one move to review a game'); return; }
    var tok = R.token;
    R.on = true; R.main = { frames: G.frames, view: G.view, over: G.over }; R.saved = null; R.v = null; R.peek = false; R.sel = 0; R.tab = 'summary'; R.scroll = { summary: 0, moves: 0 };
    R.depth = DEPTHS[R.depthKey];
    G.route = 'review'; G.view = 0; G.sel = -1; G.targets = []; G.promo = null; G.userFlip = false;
    App.renderAll(); analyse(); App.renderPanel();
  }
  function close(silent) {
    if (!R.on) return;
    stopTimer(); if (R.v) { R.v = null; restoreMainData(); }
    R.token++; if (R.eng) { R.eng.terminate(); R.eng = null; }
    R.on = false; G.route = 'game'; G.frames = R.main.frames; G.over = R.main.over; G.view = R.main.frames.length - 1; R.main = null; R.peek = false;
    var b = $('#rvBadge'); if (b) b.hidden = true;
    if (!silent) { G.sel = -1; G.targets = []; App.renderAll(); }
  }

  /* ---------- events ---------- */
  function jump(i) { R.peek = false; if (R.v) stopVar(true), App.renderAll(); App.navTo(i); }
  document.addEventListener('click', function (e) {
    if (!R.on) return;
    var t = e.target.closest('[data-rv],[data-rvi],[data-rvstep]'); if (!t || !t.closest('#panel')) return;
    if (t.dataset.rvi != null) { R.peek = false; if (R.v) { stopVar(true); } if (R.tab === 'summary') { /* stay on summary, just move the board */ } App.renderAll(); App.navTo(+t.dataset.rvi); return; }
    if (t.dataset.rvstep != null) { App.navTo(+t.dataset.rvstep); return; }
    var act = t.dataset.rv, r = R.res[R.sel];
    if (act === 'close') close();
    else if (act.indexOf('tab:') === 0) { var old = $('#rvScroll'); if (old) R.scroll[R.tab] = old.scrollTop; R.tab = act.slice(4); App.renderPanel(); }
    else if (act === 'peek') { if (R.peek) { R.peek = false; App.navTo(R.sel); } else { R.peek = true; var s = R.sel; App.navTo(s - 1); } }
    else if (act === 'line') { startVar('line', R.sel); }
    else if (act === 'retry') { startVar('retry', R.sel); }
    else if (act === 'back') { var back = R.v ? R.v.i : R.sel; stopVar(true); G.view = back; App.renderAll(); }
    else if (act === 'auto') autoPlay();
    else if (act === 'free') { stopTimer(); G.view = G.frames.length - 1; App.renderAll(); App.toast('Move any piece from this position'); }
    else if (act === 'again') resetRetry();
    else if (act === 'vbest') { R.v.showBest = !R.v.showBest; App.renderAll(); }
    else if (act === 'toline') { var ii = R.v.i; startVar('line', ii); }
    else if (act === 'retryNext') {
      var mine = []; R.res.forEach(function (x, i) { if (x && x.cls && BAD[x.cls] && G.bot && x.mover === G.playerColor) mine.push(i); });
      if (!mine.length) return; var nxt = mine.filter(function (i) { return i > R.sel; })[0]; if (nxt == null) nxt = mine[0];
      R.sel = nxt; startVar('retry', nxt);
    }
    else if (act === 'retryAnalysis') { cache = null; analyse(); App.renderPanel(); }
    else if (act === 'graph') {
      var rect = t.getBoundingClientRect(), x = (e.clientX - rect.left) / rect.width, N = R.wpW.length - 1;
      R.peek = false; if (R.v) stopVar(true); App.renderAll(); App.navTo(Math.round(x * N));
    }
  });
  document.addEventListener('change', function (e) {
    if (!R.on || e.target.id !== 'rvDepth') return;
    R.depthKey = e.target.value; R.depth = DEPTHS[R.depthKey]; analyse(); App.renderPanel();
  });

  window.Review = {
    open: open, close: close, panelHTML: panelHTML, afterPanel: afterPanel, arrows: arrows, onVarMove: onVarMove,
    canPlay: function () { return !!R.v; }, state: R
  };
  // fill in the engine's best move text once results exist
  var origCompute = compute;
  compute = function () {
    origCompute();
    R.res.forEach(function (r, i) {
      if (!r || !r.bestUci || !R.an[i - 1]) return;
      var st = R.an[i - 1].st, m = C.findUci(st, r.bestUci); r.bestSan = m ? C.san(st, m) : r.bestUci;
    });
  };
})();
