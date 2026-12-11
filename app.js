(function () {
  'use strict';
  var C = window.Chess, A = window.Art, IC = A.icons;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var PLAYER = 'mynamesorxx';
  var VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  /* ================= bots ================= */
  // Ratings are nominal: they describe the settings below, not a measured Elo.
  var BOTS = [
    { id: 'martin', name: 'Martin', rating: 250, level: 1, tier: 'Beginner', accent: '#5f9a3a',
      blurb: 'Plays on whims. Hangs pieces, forgets about checks and wins more by luck than by plan.',
      av: { bg: '#6aa84f', skin: '#f1c9a0', skinD: '#dcae82', hair: 'messy', hairC: '#6b4423', shirt: '#2f6fb5', mouth: 'grin', brow: 'up' },
      cfg: { skill: 0, depth: 1, movetime: 40, mpv: 4, tol: 600, style: 'random', any: .45, weak: .2, b: { depth: 1, ms: 60 } },
      say: { start: ["Hi, I'm Martin! I push pawns and hope for the best.", "Let's play! Which way does the horsey move again?"], cap: ['Ooh, shiny!', 'Mine now!'], chk: ['Wait, is that bad for me?', 'Oops. Is that check?'], win: ['I won?! Did you let me?'], lose: ["Wow, you're really good at this!"], draw: ["A draw! That's basically winning, right?"] } },
    { id: 'nelson', name: 'Nelson', rating: 800, level: 2, tier: 'Intermediate', accent: '#4a86c5',
      blurb: 'Knows a few openings and grabs material whenever he can, even when it costs him later.',
      av: { bg: '#4a86c5', skin: '#e9c19b', skinD: '#d3a479', hair: 'short', hairC: '#5b5047', shirt: '#44546a', mouth: 'smile', brow: 'flat', glasses: '#2c3440' },
      cfg: { skill: 3, depth: 2, movetime: 80, mpv: 4, tol: 120, style: 'greedy', any: .08, weak: .22, b: { depth: 2, ms: 200 } },
      say: { start: ["Nelson here. I know a few openings and I'm not afraid to use them."], cap: ['Free material. Thank you.', "I'll take that."], chk: ["Check! Didn't see that coming, did you?"], win: ['Good game. I got lucky in the middlegame.'], lose: ["Well played. I'll study that one."], draw: ['A fair result.'] } },
    { id: 'wally', name: 'Wally', rating: 1000, level: 3, tier: 'Improving', accent: '#d9822b',
      blurb: 'Loves an attack. Chases checks and captures, and punishes loose pieces if you leave any.',
      av: { bg: '#e08a35', skin: '#f4cfa8', skinD: '#e0b185', hair: 'curly', hairC: '#c4571f', shirt: '#2f8f6a', mouth: 'smirk', brow: 'up', freckles: true },
      cfg: { skill: 6, depth: 4, movetime: 150, mpv: 4, tol: 70, style: 'attacker', any: .02, weak: .14, b: { depth: 2, ms: 350 } },
      say: { start: ["Name's Wally. Active pieces and a good tactic, that's my game."], cap: ['Snap!', "Gotcha. That one wasn't protected."], chk: ['Check! Keep your king safe.'], win: ['Tactics win again!'], lose: ['Ha, you got me. Rematch?'], draw: ['Draw? I was just getting started.'] } },
    { id: 'li', name: 'Li', rating: 1800, level: 4, tier: 'Advanced', accent: '#2f9a96',
      blurb: 'Patient and positional. Prefers quiet, well-timed moves and rarely gives anything away.',
      av: { bg: '#2c9a96', skin: '#f0cfae', skinD: '#dcb48c', hair: 'bun', hairC: '#1f1b1a', shirt: '#2a3b4d', mouth: 'flat', brow: 'flat', glasses: '#b5413a' },
      cfg: { skill: 13, depth: 9, movetime: 650, mpv: 3, tol: 25, style: 'positional', any: 0, weak: .03, b: { depth: 3, ms: 700 } },
      say: { start: ["I'm Li. Quiet moves, solid structure, patient endgames."], cap: ['An exchange. Noted.'], chk: ['Check.'], win: ['A calm game. Thank you.'], lose: ['Well calculated.'], draw: ['Balanced, as it should be.'] } },
    { id: 'antonio', name: 'Antonio', rating: 2850, level: 5, tier: 'Grandmaster', accent: '#a8782a',
      blurb: 'Plays near full strength. Calculates deep, finds the only move and converts every edge.',
      av: { bg: '#8c6a2b', skin: '#d9a77c', skinD: '#c28d62', hair: 'slick', hairC: '#26211f', shirt: '#1d2430', mouth: 'flat', brow: 'stern', suit: true, tie: '#b02a2a', beard: true },
      cfg: { skill: 20, depth: 0, movetime: 2200, mpv: 1, tol: 0, style: 'best', any: 0, weak: 0, b: { depth: 4, ms: 1500 } },
      say: { start: ['I am Antonio. Try to keep up.'], cap: ['Material, as expected.'], chk: ['Check.'], win: ['As expected.'], lose: ["Impressive. That doesn't happen often."], draw: ['A draw. Respectable.'] } }
  ];
  var botById = function (id) { return BOTS.filter(function (b) { return b.id === id; })[0]; };
  var LV = ['#81b64c', '#81b64c', '#c8b23a', '#e08a35', '#d9503f'];
  function pips(n) { var s = '<span class="pips" style="--lvl:' + LV[n - 1] + '" aria-label="Difficulty ' + n + ' of 5">'; for (var i = 1; i <= 5; i++) s += '<i class="' + (i <= n ? 'f' : '') + '"></i>'; return s + '</span>'; }
  var TCS = [{ id: 'none', label: 'No clock', ms: 0, inc: 0 }, { id: '3', label: '3 min', ms: 180000, inc: 0 }, { id: '5', label: '5 min', ms: 300000, inc: 0 }, { id: '10', label: '10 min', ms: 600000, inc: 0 }, { id: '15+10', label: '15 | 10', ms: 900000, inc: 10000 }];

  /* ================= settings ================= */
  var S = { theme: 'green', sound: true, hints: true, anim: true };
  try { var sv = JSON.parse(localStorage.getItem('chessly.settings') || '{}'); for (var k in sv) S[k] = sv[k]; } catch (e) { /* storage unavailable */ }
  function saveS() { try { localStorage.setItem('chessly.settings', JSON.stringify(S)); } catch (e) { /* ignore */ } }
  function applySettings() {
    document.body.className = document.body.className.replace(/theme-\w+/g, '').trim();
    if (S.theme !== 'green') document.body.classList.add('theme-' + S.theme);
    document.body.classList.toggle('noanim', !S.anim);
  }

  /* ================= sound ================= */
  var actx = null;
  function tone(f, d, type, v, when) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var t0 = actx.currentTime + (when || 0), o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(Math.max(40, f * .5), t0 + d);
      g.gain.setValueAtTime(v || .12, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
      o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + d + .02);
    } catch (e) { /* audio unavailable */ }
  }
  function sound(kind) {
    if (kind === 'move') tone(220, .09, 'triangle', .16);
    else if (kind === 'cap') { tone(180, .1, 'square', .1); tone(140, .12, 'triangle', .18, .03); }
    else if (kind === 'chk') { tone(220, .09, 'triangle', .16); tone(700, .18, 'sine', .1, .08); }
    else if (kind === 'end') { tone(520, .2, 'sine', .12); tone(390, .25, 'sine', .12, .16); tone(260, .4, 'sine', .12, .34); }
    else if (kind === 'edit') tone(330, .07, 'sine', .1);
  }

  /* ================= game state ================= */
  var G = {
    route: 'home', selBot: 'wally', selColor: 'w', selTc: 'none',
    bot: null, playerColor: 'w', tc: TCS[0], frames: [], redo: [], view: 0, userFlip: false,
    clock: { w: 0, b: 0, last: 0 }, over: null, frozen: false, ignoreTurn: false, botPause: false, botHold: false,
    epoch: 0, thinking: false, botJob: -1, sel: -1, targets: [], drag: null, promo: null, say: '', sayT: 0, confirmResign: false, hover: -1,
    confirmNew: false, drawBusy: false, unseen: 0, overHidden: false
  };
  function newFrame(st) { return { st: st, mv: null, hl: null, label: null, admin: false, cap: { w: [], b: [] }, clk: { w: G.clock.w, b: G.clock.b } }; }
  function resetFrames() { G.frames = [newFrame(C.startState())]; G.redo = []; G.view = 0; G.over = null; G.sel = -1; G.targets = []; G.promo = null; G.unseen = 0; G.overHidden = false; G.drawBusy = false; G.confirmNew = false; }
  function last() { return G.frames[G.frames.length - 1]; }
  function live() { return G.view === G.frames.length - 1; }
  function stV() { return G.frames[G.view].st; }
  function botColor() { return G.bot ? C.opp(G.playerColor) : null; }
  function inGame() { return G.route === 'game' || G.route === 'review'; }
  function flipped() { var base = inGame() || G.route === 'bots' ? (G.route === 'bots' ? (G.selColor === 'b') : G.playerColor === 'b') : false; return base !== G.userFlip; }
  function sqToDisp(s) { var f = s & 7, r = s >> 3; return flipped() ? [7 - f, r] : [f, 7 - r]; }
  function dispToSq(c, r) { return flipped() ? r * 8 + (7 - c) : (7 - r) * 8 + c; }

  /* ================= engines ================= */
  var sfBlob = null, engines = { ok: true, why: '' };
  function sfURL() {
    if (!sfBlob && window.__SF_SRC) { var bin = atob(window.__SF_SRC), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); sfBlob = Promise.resolve(URL.createObjectURL(new Blob([u8], { type: 'text/javascript' }))); }
    if (!sfBlob) sfBlob = fetch('sf.js').then(function (r) { if (!r.ok) throw new Error('sf.js ' + r.status); return r.blob(); }).then(function (b) { return URL.createObjectURL(b); });
    return sfBlob;
  }
  function Engine() { this.w = null; this.token = 0; this.pending = null; }
  Engine.prototype.cancel = function () {
    this.token++;
    if (this.w) { try { this.w.terminate(); } catch (e) { /* ignore */ } this.w = null; }
    if (this.pending) { var p = this.pending; this.pending = null; p(null); }
  };
  Engine.prototype.boot = function () {
    var self = this;
    return sfURL().then(function (url) {
      return new Promise(function (res, rej) {
        var w = new Worker(url), stage = 0, to = setTimeout(function () { rej(new Error('Stockfish did not answer')); }, 20000);
        w.onerror = function (e) { clearTimeout(to); rej(new Error('worker error')); };
        w.onmessage = function (e) {
          var s = String(e.data);
          if (s === 'uciok' && stage === 0) { stage = 1; w.postMessage('isready'); }
          else if (s === 'readyok' && stage === 1) { clearTimeout(to); self.w = w; res(w); }
        };
        w.postMessage('uci');
      });
    });
  };
  // o: {fen, skill, depth, movetime, multipv, onInfo}; resolves [{idx,depth,cp,mate,pv:[uci]}] or null if cancelled/failed
  Engine.prototype.search = function (o) {
    var self = this; this.cancel(); var my = this.token;
    return this.boot().then(function (w) {
      if (my !== self.token) { try { w.terminate(); } catch (e) { /* ignore */ } self.w = null; return null; }
      return new Promise(function (res) {
        var lines = {}, finished = false, lastEmit = 0;
        function snap() { return Object.keys(lines).map(function (k) { return lines[k]; }).sort(function (a, b) { return a.idx - b.idx; }); }
        function done(v) { if (finished) return; finished = true; clearTimeout(guard); self.pending = null; res(v); }
        var guard = setTimeout(function () { done(null); self.cancel(); }, (o.movetime || 9000) + 15000);
        self.pending = function () { finished = true; clearTimeout(guard); res(null); };
        w.onmessage = function (e) {
          var s = String(e.data);
          if (s.indexOf('info') === 0 && s.indexOf(' pv ') > 0 && s.indexOf('score') > 0 && s.indexOf('bound') < 0) {
            var m = /depth (\d+).*?(?:multipv (\d+) )?score (cp|mate) (-?\d+).*? pv (.+)$/.exec(s);
            if (m) {
              var idx = +(m[2] || 1);
              lines[idx] = { idx: idx, depth: +m[1], cp: m[3] === 'cp' ? +m[4] : null, mate: m[3] === 'mate' ? +m[4] : null, pv: m[5].trim().split(/\s+/).filter(function (t) { return /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(t); }) };
              if (o.onInfo && Date.now() - lastEmit > 250) { lastEmit = Date.now(); o.onInfo(snap()); }
            }
          } else if (s.indexOf('bestmove') === 0) {
            var bm = s.split(' ')[1], out = snap();
            if (!out.length && bm && bm !== '(none)') out = [{ idx: 1, depth: 1, cp: 0, mate: null, pv: [bm] }];
            done(out);
          }
        };
        w.postMessage('setoption name Skill Level value ' + (o.skill == null ? 20 : o.skill));
        w.postMessage('setoption name MultiPV value ' + (o.multipv || 1));
        w.postMessage('position fen ' + o.fen);
        w.postMessage('go' + (o.depth ? ' depth ' + o.depth : '') + (o.movetime ? ' movetime ' + o.movetime : ''));
      });
    }).catch(function (err) {
      engines.ok = false; engines.why = String(err && err.message || err);
      updateEngineBadge();
      return null;
    });
  };
  engines.bot = new Engine(); engines.ana = new Engine();
  function updateEngineBadge() { var el = $('#engBadge'); if (el) el.textContent = engines.ok ? 'Stockfish 10 (WebAssembly-free build)' : 'Built-in engine (Stockfish could not start)'; }

  /* ================= clocks ================= */
  function fmtClock(ms) {
    ms = Math.max(0, ms);
    if (ms < 10000) return '0:' + (ms / 1000).toFixed(1).padStart(4, '0');
    var s = Math.floor(ms / 1000), m = Math.floor(s / 60); s = s % 60;
    return m + ':' + String(s).padStart(2, '0');
  }
  function clockRunning() { return G.route === 'game' && G.tc.ms > 0 && !G.over && !G.frozen && G.frames.length > 1; }
  function tick() {
    var now = performance.now();
    if (clockRunning()) {
      var t = last().st.turn; G.clock[t] -= now - G.clock.last;
      if (G.clock[t] <= 0) {
        G.clock[t] = 0;
        var other = C.opp(t), onlyKing = !last().st.b.some(function (p) { return p && p[0] === other && p[1] !== 'k'; });
        endGame(onlyKing ? { kind: 'timeout', winner: null, text: 'Draw', sub: 'timeout vs insufficient material' } : { kind: 'timeout', winner: other, sticky: true });
        G.over.sticky = true; renderAll();
      }
    }
    G.clock.last = now;
    paintClocks();
  }
  setInterval(tick, 100);
  function paintClocks() {
    ['top', 'bot'].forEach(function (pos) {
      var el = $('#clk-' + pos); if (!el) return;
      var color = rowColor(pos), timed, ms;
      if (G.route === 'game') { timed = G.tc.ms > 0; ms = G.clock[color]; }
      else if (G.route === 'review') { timed = G.tc.ms > 0; var fr = G.frames[G.view]; ms = fr && fr.clk ? fr.clk[color] : 0; }
      else if (G.route === 'bots') { var tc = TCS.filter(function (t) { return t.id === G.selTc; })[0] || TCS[0]; timed = tc.ms > 0; ms = tc.ms; }
      else { timed = false; ms = 0; }
      el.hidden = false;
      el.textContent = timed ? fmtClock(ms) : '--:--';
      el.classList.toggle('na', !timed);
      el.classList.toggle('run', timed && G.route === 'game' && clockRunning() && last().st.turn === color);
      el.classList.toggle('low', timed && G.route === 'game' && ms < 20000 && ms > 0);
    });
  }
  function rowColor(pos) { var bottom = flipped() ? 'b' : 'w'; return pos === 'bot' ? bottom : C.opp(bottom); }

  /* ================= game flow ================= */
  function startGame() {
    var bot = botById(G.selBot), color = G.selColor === 'r' ? (Math.random() < .5 ? 'w' : 'b') : G.selColor;
    G.bot = bot; G.playerColor = color; G.tc = TCS.filter(function (t) { return t.id === G.selTc; })[0] || TCS[0];
    G.clock = { w: G.tc.ms, b: G.tc.ms, last: performance.now() };
    G.userFlip = false; G.frozen = false; G.ignoreTurn = false; G.botPause = false; G.botHold = false;
    resetFrames(); G.route = 'game'; G.epoch++; G.confirmResign = false; G.extra = { w: 0, b: 0 };
    engines.bot.cancel();
    botSay('start');
    renderAll(); afterChange({ noEdit: true });
    if (window.__admin) window.__admin.render();
  }
  function resetPosition(restartClocks) {
    G.clock = { w: G.tc.ms, b: G.tc.ms, last: performance.now() };
    resetFrames(); G.botHold = false; G.epoch++; engines.bot.cancel(); G.confirmResign = false; G.extra = { w: 0, b: 0 };
    if (G.bot) botSay('start');
    renderAll(); afterChange({ noEdit: true });
  }
  function endGame(o) {
    var text = o.text, sub = o.sub, w = o.winner;
    if (!text) {
      if (w) {
        var mine = G.bot ? w === G.playerColor : null;
        text = G.bot ? (mine ? 'You won!' : 'You lost') : (w === 'w' ? 'White wins' : 'Black wins');
      } else text = 'Draw';
    }
    if (!sub) sub = { checkmate: 'by checkmate', stalemate: 'by stalemate', insufficient: 'by insufficient material', fifty: 'by the 50-move rule', repetition: 'by repetition', resign: 'by resignation', timeout: 'on time', agreed: 'by agreement' }[o.kind] || '';
    G.over = { kind: o.kind, winner: w, text: text, sub: sub, sticky: !!o.sticky }; G.overHidden = false;
    sound('end');
    if (G.bot) botSay(!w ? 'draw' : (w === G.playerColor ? 'lose' : 'win'));
  }
  function recomputeOver() {
    if (G.over && G.over.sticky) return;
    var prevOver = !!G.over; G.over = null;
    var f = last(), st = f.st, lg = C.legal(st), s = C.status(st, lg);
    if (s.over) { endGame({ kind: s.kind, winner: s.winner }); if (!prevOver) return; return; }
    var key = C.key(st), n = 0;
    for (var i = 0; i < G.frames.length; i++) if (C.key(G.frames[i].st) === key) n++;
    if (n >= 3) endGame({ kind: 'repetition', winner: null });
  }
  function afterChange(o) {
    o = o || {};
    G.epoch++; engines.bot.cancel(); G.thinking = false; G.botJob = -1;
    G.sel = -1; G.targets = []; G.promo = null; G.confirmResign = false;
    var wasOver = !!G.over;
    recomputeOver();
    if (!o.noSound && o.sound) sound(o.sound);
    renderAll(o.anim);
    if (window.__admin) window.__admin.onChange();
    scheduleBot();
  }
  function commitMove(st, m, o) {
    o = o || {};
    var lg = C.legal(st), mm = lg.filter(function (x) { return x.f === m.f && x.t === m.t && (x.p || null) === (m.p || null); })[0] || m;
    var wasLive = G.view === G.frames.length - 1;
    var piece = st.b[mm.f], mover = st.turn, sn = C.san(st, mm, lg), ns = C.make(st, mm), prev = last();
    // clocks
    var now = performance.now();
    if (G.tc.ms > 0 && G.frames.length > 1) { G.clock[mover] -= now - G.clock.last; G.clock[mover] += G.tc.inc; }
    G.clock.last = now;
    var cap = { w: prev.cap.w.slice(), b: prev.cap.b.slice() };
    if (mm.c) cap[mover].push(mm.c); else if (mm.e === 2) cap[mover].push(C.opp(mover) + 'p');
    var fr = { st: ns, mv: { f: mm.f, t: mm.t, san: sn, p: mm.p || null, e: mm.e, mover: mover, piece: piece }, hl: null, label: null, admin: false, cap: cap, clk: { w: G.clock.w, b: G.clock.b } };
    G.frames.push(fr); G.redo = [];
    if (wasLive) { G.view = G.frames.length - 1; G.unseen = 0; } else G.unseen++;
    if (G.extra && G.extra[mover] > 0) { G.extra[mover]--; fr.st = ns = Object.assign({}, ns, { turn: mover, ep: -1 }); }
    var kind = /[+#]$/.test(sn) ? 'chk' : (C.isCapture(mm) ? 'cap' : 'move');
    if (!o.fromBot) G.botHold = false;
    if (G.bot && mover === botColor() && C.isCapture(mm) && Math.random() < .35) botSay('cap');
    else if (G.bot && mover === botColor() && /\+$/.test(sn) && Math.random() < .6) botSay('chk');
    afterChange({ anim: wasLive ? { f: mm.f, t: mm.t, e: mm.e } : null, sound: kind });
    if (G.route === 'review' && window.Review) window.Review.onVarMove(fr, st, mm);
  }
  // admin edit -> new frame with full-position change
  function commitEdit(st, label, hl, anim, capAdd, merge) {
    var prev = last(); st.ep = -1;
    var cap = { w: prev.cap.w.slice(), b: prev.cap.b.slice() };
    if (capAdd) cap[capAdd.color].push(capAdd.code);
    var fr = { st: st, mv: null, hl: hl || null, label: label, admin: true, cap: cap, clk: { w: G.clock.w, b: G.clock.b } };
    if (merge && prev.admin && G.frames.length > 1) { fr.cap = prev.cap; G.frames[G.frames.length - 1] = fr; }
    else G.frames.push(fr);
    G.view = G.frames.length - 1; G.redo = []; G.botHold = false; G.unseen = 0;
    afterChange({ anim: anim, sound: 'edit' });
  }

  /* ================= bot ================= */
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function botSay(ev) {
    if (!G.bot) return;
    var lines = G.bot.say[ev]; if (!lines) return;
    G.say = rnd(lines); clearTimeout(G.sayT);
    var el = $('#botSay'); if (el) el.textContent = G.say;
    if (ev === 'cap' || ev === 'chk') G.sayT = setTimeout(function () { var e2 = $('#botSay'); if (G.over) return; G.say = ''; if (e2) e2.textContent = ''; var bb = $('#botBubble'); if (bb) bb.style.visibility = 'hidden'; }, 3800);
    var bb2 = $('#botBubble'); if (bb2) bb2.style.visibility = 'visible';
  }
  function lineScore(l) { return l.mate != null ? (l.mate > 0 ? 100000 - l.mate : -100000 - l.mate) : l.cp; }
  function pickMove(lines, cfg, st, lg) {
    var r = Math.random();
    if (r < cfg.any) return rnd(lg);
    lines = lines.filter(function (l) { return l.move; });
    if (!lines.length) return rnd(lg);
    lines.sort(function (a, b) { return lineScore(b) - lineScore(a); });
    if (lines.length > 1 && Math.random() < cfg.weak) return lines[1 + Math.floor(Math.random() * (lines.length - 1))].move;
    var best = lineScore(lines[0]), cands = lines.filter(function (l) { return lineScore(l) >= best - cfg.tol; });
    if (best > 90000) return lines[0].move; // always finish a forced mate
    var wts = cands.map(function (l) {
      var m = l.move, w = 1, cap = C.isCapture(m), chk = C.inCheck(C.make(st, m));
      if (cfg.style === 'greedy') w += cap ? 3 : 0;
      else if (cfg.style === 'attacker') w += (cap ? 1.5 : 0) + (chk ? 2 : 0);
      else if (cfg.style === 'positional') w += (!cap && !chk ? 1.2 : 0) + (m.e >= 3 ? 1 : 0);
      else if (cfg.style === 'best') w = cands.indexOf(l) === 0 ? 10 : 1;
      return w;
    });
    var tot = wts.reduce(function (a, b) { return a + b; }, 0), x = Math.random() * tot;
    for (var i = 0; i < cands.length; i++) { x -= wts[i]; if (x <= 0) return cands[i].move; }
    return cands[0].move;
  }
  function scheduleBot() {
    if (G.route !== 'game' || !G.bot || G.over || G.frozen || G.botPause || G.botHold || G.promo) return;
    var f = last(); if (f.st.turn !== botColor()) return;
    if (G.botJob === G.epoch) return;
    G.botJob = G.epoch; botTurn(G.epoch);
  }
  function botTurn(epoch) {
    var bot = G.bot, st = last().st, lg = C.legal(st); if (!lg.length) return;
    G.thinking = true; paintPlayers();
    var t0 = performance.now(), minThink = 500 + Math.random() * 600;
    var p;
    if (engines.ok && C.engineSafe(st)) {
      p = engines.bot.search({ fen: C.toFEN(st), skill: bot.cfg.skill, depth: bot.cfg.depth, movetime: bot.cfg.movetime, multipv: bot.cfg.mpv }).then(function (lines) {
        if (!lines) return null;
        return lines.map(function (l) { return { move: C.findUci(st, l.pv[0], lg), cp: l.cp, mate: l.mate }; });
      });
    } else p = Promise.resolve(null);
    p.then(function (lines) {
      if (epoch !== G.epoch) return;
      if (!lines || !lines.length) {
        var res = C.searchRoot(st, { depth: bot.cfg.b.depth, ms: bot.cfg.b.ms });
        lines = res.map(function (x) { return { move: x.move, cp: x.cp, mate: x.mate }; });
      }
      var choice = pickMove(lines, bot.cfg, st, lg);
      var wait = Math.max(0, minThink - (performance.now() - t0));
      setTimeout(function () {
        if (epoch !== G.epoch) return;
        G.thinking = false; G.botJob = -1;
        commitMove(st, choice, { fromBot: true });
      }, wait);
    });
  }

  /* ================= input ================= */
  var boardEl, sqsEl, piecesEl, arrowsEl, sqEls = [], pieceEls = new Map();
  function sqAt(e) {
    var r = boardEl.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (x < 0 || x >= 1 || y < 0 || y >= 1) return -1;
    return dispToSq(Math.floor(x * 8), Math.floor(y * 8));
  }
  function stateFor(color) { var st = last().st; if (st.turn === color) return st; var c = C.cloneState(st); c.turn = color; c.ep = -1; return c; }
  function playable(sq) {
    if (G.route === 'bots') return null;
    if (G.route === 'review' && !(window.Review && window.Review.canPlay())) return null;
    if (!live() || (G.over && !G.ignoreTurn) || G.frozen || G.promo) return null;
    var p = last().st.b[sq]; if (!p) return null;
    var color = p[0], st = last().st;
    if (G.ignoreTurn) return stateFor(color);
    if (color !== st.turn) return null;
    if (G.bot && G.route !== 'review' && color !== G.playerColor) return null;
    return st;
  }
  function movesFrom(sq) { var st = playable(sq); if (!st) return []; return C.legal(st).filter(function (m) { return m.f === sq; }); }
  function tryMove(from, to) {
    var st = playable(from); if (!st) return false;
    var ms = C.legal(st).filter(function (m) { return m.f === from && m.t === to; });
    if (!ms.length) return false;
    if (ms[0].p) { G.promo = { st: st, moves: ms, to: to }; G.sel = -1; G.targets = []; renderBoard(); return true; }
    commitMove(st, ms[0]); return true;
  }
  function adminMode() { var a = window.__admin; return a && a.open ? a.tab : null; }

  function onDown(e) {
    if (e.button === 2) { var am0 = adminMode(); if (am0 === 'b' && window.__admin.erase) { e.preventDefault(); } }
    if (e.button !== 0 && e.button !== 2 && e.pointerType === 'mouse') return;
    var sq = sqAt(e); if (sq < 0) return;
    if (G.promo) return;
    var am = adminMode();
    if (am === 'a' || am === 'b') { window.__admin.boardDown(e, sq); return; }
    if (G.route === 'bots') return;
    var st = last().st;
    // click-to-move target
    if (G.sel >= 0 && G.targets.some(function (m) { return m.t === sq; })) { var from = G.sel; tryMove(from, sq); return; }
    var mv = movesFrom(sq);
    var wasSel = G.sel === sq;
    if (mv.length) {
      G.sel = sq; G.targets = mv;
      var el = pieceEls.get(sq);
      if (el) { G.drag = { sq: sq, el: el, x0: e.clientX, y0: e.clientY, moved: false, wasSel: wasSel, id: e.pointerId }; try { boardEl.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
      paintSquares();
    } else if (G.sel >= 0 || G.targets.length) { G.sel = -1; G.targets = []; paintSquares(); }
  }
  function onMove(e) {
    var am = adminMode();
    if (am === 'a' || am === 'b') { window.__admin.boardMove(e); return; }
    var d = G.drag; if (!d) return;
    var dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) { d.moved = true; d.el.classList.add('drag'); }
    d.el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    var s = sqAt(e); if (s !== G.hover) { G.hover = s; paintSquares(); }
  }
  function onUp(e) {
    var am = adminMode();
    if (am === 'a' || am === 'b') { window.__admin.boardUp(e); return; }
    var d = G.drag; if (!d) return; G.drag = null; G.hover = -1;
    try { boardEl.releasePointerCapture(d.id); } catch (x) { /* ignore */ }
    d.el.classList.remove('drag');
    if (!d.moved) { d.el.style.transform = ''; if (d.wasSel) { G.sel = -1; G.targets = []; } paintSquares(); return; }
    var to = sqAt(e), ok = G.targets.some(function (m) { return m.t === to; });
    if (ok) {
      d.el.style.transition = 'none'; d.el.style.transform = '';
      var r = boardEl.getBoundingClientRect(), disp = sqToDisp(to);
      d.el.style.left = disp[0] * 12.5 + '%'; d.el.style.top = disp[1] * 12.5 + '%';
      void d.el.offsetWidth; d.el.style.transition = '';
      tryMove(d.sq, to);
    } else {
      d.el.classList.add('snap'); d.el.style.transform = '';
      setTimeout(function () { d.el.classList.remove('snap'); }, 180);
      paintSquares();
    }
  }
  function onCancel() { var d = G.drag; if (d) { d.el.classList.remove('drag'); d.el.style.transform = ''; G.drag = null; } }

  /* ================= rendering: board ================= */
  function buildBoard() {
    boardEl = $('#board'); sqsEl = $('#sqs'); piecesEl = $('#pieces'); arrowsEl = $('#arrows');
    sqsEl.innerHTML = ''; sqEls = [];
    for (var i = 0; i < 64; i++) {
      var el = document.createElement('div'); el.className = 'sq';
      el.innerHTML = '<i class="rk"></i><i class="fl"></i>';
      sqsEl.appendChild(el); sqEls.push(el);
    }
    boardEl.addEventListener('pointerdown', onDown);
    boardEl.addEventListener('pointermove', onMove);
    boardEl.addEventListener('pointerup', onUp);
    boardEl.addEventListener('pointercancel', onCancel);
    boardEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    boardEl.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }
  function highlightsFor(fr) { return fr.mv ? [fr.mv.f, fr.mv.t] : (fr.hl || null); }
  function paintSquares() {
    var st = stV(), fr = G.frames[G.view], hl = highlightsFor(fr), chk = {};
    var tcol = st.turn;
    C.kingSquares(st.b, tcol).forEach(function (k) { if (C.attacked(st.b, k, C.opp(tcol))) chk[k] = 1; });
    var tgt = {}; if (G.route === 'game' || G.route === 'home' || G.route === 'review') G.targets.forEach(function (m) { tgt[m.t] = m; });
    var asel = window.__admin && window.__admin.open ? window.__admin.selSet() : null;
    var bm = window.__admin ? window.__admin.bmSquares() : null;
    for (var i = 0; i < 64; i++) {
      var c = i & 7, r = i >> 3, s = dispToSq(c, r), el = sqEls[i], f = s & 7, rk = s >> 3;
      var cls = 'sq ' + (((f + rk) & 1) ? 'l' : 'd');
      if (hl && (hl[0] === s || hl[1] === s)) cls += ' last';
      if (G.sel === s) cls += ' sel';
      if (chk[s]) cls += ' chk';
      if (S.hints && tgt[s] && !G.promo) cls += ' hint' + (st.b[s] || tgt[s].e === 2 ? ' cp' : '');
      if (G.drag && G.drag.moved && G.hover === s && tgt[s]) cls += ' over';
      if (asel && asel.has(s)) cls += ' asel';
      if (bm && bm.from === s) cls += ' bmf';
      if (bm && bm.to === s) cls += ' bmt';
      el.className = cls; el.dataset.s = s;
      el.firstChild.textContent = c === 0 ? (rk + 1) : '';
      el.lastChild.textContent = r === 7 ? C.FILES[f] : '';
    }
  }
  function placeEl(el, s) { var d = sqToDisp(s); el.style.left = d[0] * 12.5 + '%'; el.style.top = d[1] * 12.5 + '%'; }
  function makePiece(code) {
    var wrap = document.createElement('div'); wrap.innerHTML = A.pieceEl(code);
    return wrap.firstChild;
  }
  function setCode(el, code) { A.setPiece(el, code); }
  function syncPieces(st, anim) {
    var old = pieceEls, next = new Map(), want = [], s;
    for (s = 0; s < 64; s++) if (st.b[s]) want.push(s);
    if (anim) {
      var mvs = anim.moves || [[anim.f, anim.t]];
      if (!anim.moves && anim.e === 3) mvs = mvs.concat([[anim.t + 1, anim.t - 1]]);
      if (!anim.moves && anim.e === 4) mvs = mvs.concat([[anim.t - 2, anim.t + 1]]);
      var taken = [];
      mvs.forEach(function (p) { var el = old.get(p[0]); if (el) { taken.push([el, p[1]]); old.delete(p[0]); } });
      taken.forEach(function (x) {
        var to = x[1]; if (!st.b[to]) { x[0].remove(); return; }
        var capEl = old.get(to); if (capEl) { capEl.remove(); old.delete(to); }
        next.set(to, x[0]); if (x[0].dataset.code !== st.b[to]) setCode(x[0], st.b[to]);
      });
      if (!anim.moves && anim.e === 2) { var cs = (anim.f & 56) | (anim.t & 7), ce = old.get(cs); if (ce) { ce.remove(); old.delete(cs); } }
    }
    want.forEach(function (q) { if (!next.has(q)) { var el = old.get(q); if (el && el.dataset.code === st.b[q]) { next.set(q, el); old.delete(q); } } });
    want.forEach(function (q) {
      if (next.has(q)) return;
      var found = null, fk = null;
      old.forEach(function (el, k) { if (!found && el.dataset.code === st.b[q]) { found = el; fk = k; } });
      if (found) { old.delete(fk); next.set(q, found); }
      else { var ne = makePiece(st.b[q]); placeEl(ne, q); piecesEl.appendChild(ne); next.set(q, ne); }
    });
    old.forEach(function (el) { el.remove(); });
    next.forEach(function (el, q) { placeEl(el, q); el.style.transform = ''; });
    pieceEls = next;
  }
  function renderPromo() {
    var el = $('#promo'); if (!G.promo) { el.hidden = true; return; }
    var to = G.promo.to, d = sqToDisp(to), color = G.promo.st.turn, fromTop = d[1] === 0;
    el.hidden = false; el.style.left = d[0] * 12.5 + '%';
    el.style.top = fromTop ? '0' : 'auto'; el.style.bottom = fromTop ? 'auto' : '0';
    var order = ['q', 'n', 'r', 'b'], html = '';
    if (!fromTop) order = order.slice().reverse();
    order.forEach(function (t) { html += '<button data-p="' + t + '" title="' + A.NAMES[t] + '">' + A.pieceEl(color + t) + '</button>'; });
    html += '<button class="x" data-p="x" aria-label="Cancel">✕</button>';
    el.innerHTML = fromTop ? html : html;
    if (!fromTop) el.style.flexDirection = 'column';
  }
  function renderBoard(anim) {
    syncPieces(stV(), anim); paintSquares(); renderPromo(); drawArrows();
    var free = adminMode() === 'a';
    boardEl.classList.toggle('free', free);
    $('#frozenBadge').hidden = !G.frozen;
    var ob = $('#overBanner');
    if (G.over && G.route === 'game' && !G.overHidden) {
      ob.hidden = false;
      var canRev = G.frames.length > 1 && G.frames.some(function (f) { return f.mv; });
      ob.innerHTML = '<button class="om-x" data-act="hideOver" aria-label="Close">\u2715</button><div class="om-t">' + G.over.text + '</div><div class="om-s">' + G.over.sub + '</div>' +
        '<button class="btn-play om-rev" data-act="review"' + (canRev ? '' : ' disabled title="Play at least one move to review a game"') + '>' + IC.chart + 'Game Review</button>' +
        '<div class="om-row"><button class="btn" data-act="rematch">Rematch</button><button class="btn" data-act="newgame">New game</button></div>';
    } else ob.hidden = true;
  }

  /* ---- arrows ---- */
  var ARROW_COL = ['#3fb950', '#3b82f6', '#f59e0b', '#a78bfa', '#f472b6'];
  function center(s) { var d = sqToDisp(s); return [d[0] * 100 + 50, d[1] * 100 + 50]; }
  function arrowPath(f, t, col, w, isKnight) {
    var a = center(f), b = center(t), hl = w * 2.2, pts;
    if (isKnight) {
      var dx = b[0] - a[0], dy = b[1] - a[1], mid = Math.abs(dx) > Math.abs(dy) ? [b[0], a[1]] : [a[0], b[1]];
      pts = [a, mid, b];
    } else pts = [a, b];
    var last2 = pts[pts.length - 1], prev = pts[pts.length - 2], ang = Math.atan2(last2[1] - prev[1], last2[0] - prev[0]);
    var tip = last2, bx = tip[0] - Math.cos(ang) * hl * .9, by = tip[1] - Math.sin(ang) * hl * .9;
    var pl = pts.slice(0, -1).map(function (p) { return p[0] + ',' + p[1]; }); pl.push(bx + ',' + by);
    // start a little away from piece centre
    var s0 = pts[0], nx = pts[1], a0 = Math.atan2(nx[1] - s0[1], nx[0] - s0[0]);
    pl[0] = (s0[0] + Math.cos(a0) * 14) + ',' + (s0[1] + Math.sin(a0) * 14);
    var h1 = [bx + Math.cos(ang + Math.PI / 2) * hl * .62, by + Math.sin(ang + Math.PI / 2) * hl * .62], h2 = [bx - Math.cos(ang + Math.PI / 2) * hl * .62, by - Math.sin(ang + Math.PI / 2) * hl * .62];
    return '<polyline points="' + pl.join(' ') + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linejoin="round" stroke-linecap="butt" opacity=".82"/>' +
      '<polygon points="' + tip[0] + ',' + tip[1] + ' ' + h1.join(',') + ' ' + h2.join(',') + '" fill="' + col + '" opacity=".9"/>';
  }
  function drawArrows() {
    var arr = (G.route === 'review' && window.Review) ? window.Review.arrows() : (window.__admin ? window.__admin.arrows() : null), s = '';
    if (arr) arr.forEach(function (a, i) { s += arrowPath(a.f, a.t, a.col || ARROW_COL[i % 5], a.w || (i === 0 ? 17 : 11), a.knight); });
    arrowsEl.setAttribute('viewBox', '0 0 800 800'); arrowsEl.innerHTML = s;
  }

  /* ================= rendering: players, panel ================= */
  function material(color) { var t = 0; last().st.b.forEach(function (p) { if (p && p[0] === color) t += VAL[p[1]]; }); return t; }
  function capHTML(color) {
    var fr = G.frames[G.view], list = fr.cap[color].slice().sort(function (a, b) { return VAL[b[1]] - VAL[a[1]]; });
    var groups = {}; list.forEach(function (c) { (groups[c[1]] = groups[c[1]] || []).push(c); });
    var s = '';
    ['p', 'n', 'b', 'r', 'q'].forEach(function (t) { if (groups[t]) s += '<span class="grp">' + groups[t].map(function (c) { return A.pieceEl(c); }).join('') + '</span>'; });
    var diff = material(color) - material(C.opp(color));
    if (diff > 0) s += '<span>+' + diff + '</span>';
    return s;
  }
  function paintPlayers() {
    var showBot = inGame() || G.route === 'bots', bot = G.route === 'bots' ? botById(G.selBot) : G.bot;
    ['top', 'bot'].forEach(function (pos) {
      var row = $('#row-' + pos), color = rowColor(pos), isBot = (showBot && bot) ? (G.route === 'bots' ? pos === 'top' : color === botColor()) : false, html;
      var av, nm, cap = '';
      if (isBot) { av = A.portrait(bot.av); nm = '<b>' + bot.name + '</b> <small>(' + bot.rating + ')</small>' + (G.thinking && pos === 'top' ? '<span class="think" aria-label="Thinking"><i></i><i></i><i></i></span>' : ''); }
      else if (inGame() || G.route === 'bots' || pos === 'bot') { av = A.playerAvatar(); nm = '<b>' + PLAYER + '</b> ' + A.flagUS(); }
      else { av = A.playerAvatar(); nm = '<b>Opponent</b>'; }
      if (inGame() || G.route === 'home') cap = '<div class="cap">' + capHTML(color) + '</div>';
      html = '<div class="pav">' + av + '</div><div class="info"><div class="nm">' + nm + '</div>' + cap + '</div><div class="clock" id="clk-' + pos + '"></div>';
      row.innerHTML = html;
    });
    paintClocks();
  }
  function movesHTML() {
    var rows = [], cur = null, i, fr;
    for (i = 1; i < G.frames.length; i++) {
      fr = G.frames[i];
      if (fr.admin) { cur = null; rows.push({ edit: fr.label, i: i }); continue; }
      var m = fr.mv;
      if (m.mover === 'w' || !cur || cur.b) { cur = { n: G.frames[i - 1].st.full, w: null, b: null }; rows.push(cur); }
      if (m.mover === 'w') cur.w = { san: m.san, i: i }; else cur.b = { san: m.san, i: i };
      if (m.mover === 'w') { /* keep row open for black */ } else cur = null;
    }
    if (!rows.length) return '<div class="mempty">' + (G.bot ? 'Make your first move.' : 'No moves yet.') + '</div>';
    return rows.map(function (r) {
      if (r.edit) return '<div class="erow"><span>⚙</span><button data-i="' + r.i + '">' + r.edit + '</button></div>';
      var latest = G.frames.length - 1;
      var cell = function (c) { return c ? '<button data-i="' + c.i + '" class="' + (G.view === c.i ? 'cur' : '') + (c.i === latest ? ' lat' : '') + '">' + c.san + '</button>' : '<span></span>'; };
      return '<div class="mrow"><span class="n">' + r.n + '.</span>' + cell(r.w) + cell(r.b) + '</div>';
    }).join('');
  }
  function resultHTML() {
    var o = G.over; if (!o) return '';
    var canRev = G.frames.some(function (f) { return f.mv; });
    return '<div class="result"><h3>' + o.text + '</h3><p>' + o.sub + '</p><button class="btn-play sm-play" data-act="review"' + (canRev ? '' : ' disabled') + '>' + IC.chart + 'Game Review</button><div class="ctl-row"><button class="btn" data-act="rematch">Rematch</button><button class="btn" data-act="newgame">New game</button></div></div>';
  }
  function renderPanel() {
    var p = $('#panel'), h = '';
    var snd = '<button class="snd" data-act="sound" aria-label="' + (S.sound ? 'Mute sound' : 'Unmute sound') + '" title="Sound">' + (S.sound ? IC.vol : IC.mute) + '</button>';
    if (G.route === 'home') {
      h += '<div class="ph"><span style="width:36px;height:36px;display:block">' + IC.play + '</span>Play Chess</div><div class="menu">';
      var cards = [['bolt', 'Play Online', 'Play vs a person of similar skill'], ['BOTS'], ['coach', 'Play Coach', 'Learn as you play a game with Coach'], ['friend', 'Play a Friend', 'Invite a friend to a game of chess'], ['medal', 'Tournaments', 'Join an Arena where anyone can win'], ['dice', 'Chess Variants', 'Find fun new ways to play chess']];
      cards.forEach(function (x) {
        if (x[0] === 'BOTS') h += '<button class="mcard" data-act="toBots"><div class="ic">' + IC.bot + '</div><div><b>Play Bots</b><span>Challenge a bot from Easy to Master</span></div></button>';
        else h += '<div class="mcard off" aria-disabled="true"><div class="ic">' + IC[x[0]] + '</div><div><b>' + x[1] + '</b><span>' + x[2] + '</span></div><span class="tag">Soon</span></div>';
      });
      h += '</div><div style="padding:6px 22px 14px;color:var(--dim);font-size:13px;line-height:1.5">The board on this page is a free sandbox: move both sides, or press <b style="color:#e0a43a">F5</b> to open the admin menu.</div>';
    } else if (G.route === 'bots') {
      var b = botById(G.selBot);
      h += '<div class="ph sm"><span style="width:24px;height:24px;display:block">' + IC.bot.replace('viewBox', 'viewBox') + '</span>Play Bots' + snd + '</div><div class="pbody">';
      h += '<div class="bot-hero"><div class="big">' + A.portrait(b.av) + '</div><div class="bubble" id="botBubble"><span id="botSay">' + rnd(b.say.start) + '</span></div></div>';
      h += '<div class="bot-id"><span>' + b.name + '</span><small>' + b.rating + '</small><span style="margin-left:auto;display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted)">' + b.tier + ' ' + pips(b.level) + '</span></div>';
      h += '<div class="blist">' + BOTS.map(function (x) {
        return '<button class="brow ' + (x.id === G.selBot ? 'sel' : '') + '" data-bot="' + x.id + '" style="--accent:' + x.accent + '"><div class="t">' + A.portrait(x.av) + '</div><div class="m"><b>' + x.name + '</b><span>' + x.blurb + '</span></div><div class="rt"><b>' + x.rating + '</b>' + pips(x.level) + '</div></button>';
      }).join('') + '</div>';
      h += '<div class="optrow"><div class="opt-sel"><span class="l">' + IC.clock + '</span><select id="tcSel" aria-label="Time control">' + TCS.map(function (t) { return '<option value="' + t.id + '"' + (t.id === G.selTc ? ' selected' : '') + '>' + t.label + '</option>'; }).join('') + '</select><span class="r">' + IC.chev + '</span></div>';
      h += '<div class="colors" role="group" aria-label="Play as">' + [['w', IC.kingW, 'White'], ['r', IC.kingH, 'Random'], ['b', IC.kingB, 'Black']].map(function (c) { return '<button data-color="' + c[0] + '" class="' + (G.selColor === c[0] ? 'on' : '') + '" title="Play as ' + c[2] + '" aria-label="' + c[2] + '">' + c[1] + '</button>'; }).join('') + '</div></div>';
      h += '<button class="btn-play" data-act="play">Play</button></div>';
    } else if (G.route === 'review' && window.Review) {
      h += window.Review.panelHTML();
    } else {
      var bt = G.bot;
      h += '<div class="ph sm"><span style="width:24px;height:24px;display:block">' + IC.bot + '</span>Play Bots' + snd + '</div><div class="pbody">';
      h += '<div class="mini-bot"><div class="big">' + A.portrait(bt.av) + '</div><div class="bubble" id="botBubble" style="' + (G.say ? '' : 'visibility:hidden') + '"><span id="botSay">' + G.say + '</span></div></div>';
      h += '<div class="moves" id="moves">' + movesHTML() + '</div>';
      h += G.over ? resultHTML() : '';
      h += '<div class="nav-row"><button data-nav="first" title="First move (Home)" aria-label="First move">' + IC.first + '</button><button data-nav="prev" title="Previous move (Left arrow)" aria-label="Previous move">' + IC.prev + '</button><button data-nav="next" title="Next move (Right arrow)" aria-label="Next move">' + IC.next + '</button><button data-nav="last" title="Latest move (End)" aria-label="Latest move" class="' + (G.unseen ? 'ping' : '') + '">' + IC.last + (G.unseen ? '<i class="pingdot">' + G.unseen + '</i>' : '') + '</button></div>';
      if (!live()) h += '<div class="viewing">Viewing move ' + G.view + ' of ' + (G.frames.length - 1) + '. The game is still being played. <button data-nav="last">Back to live</button></div>';
      var ic = function (svg) { return '<span class="bi">' + svg + '</span>'; };
      h += '<div class="ctl-row">' + (G.over ? '' : '<button class="btn r" data-act="resign">' + ic(IC.flag) + (G.confirmResign ? 'Confirm?' : 'Resign') + '</button><button class="btn" data-act="draw"' + (G.drawBusy ? ' disabled' : '') + '>' + ic(IC.draw) + (G.drawBusy ? 'Offered\u2026' : 'Draw') + '</button>') + '<button class="btn g" data-act="newgame">' + ic(IC.plus) + (G.confirmNew ? 'Confirm?' : 'New game') + '</button></div>';
      h += '<div class="ctl-row"><button class="btn sm" data-act="flip" title="Flip board">' + ic(IC.flip) + 'Flip</button><button class="btn sm" data-act="takeback"' + (G.frames.length < 2 ? ' disabled' : '') + '>' + ic(IC.undo) + 'Takeback</button></div>';
      h += '<div style="font-size:11.5px;color:var(--dim);text-align:center" id="engBadge"></div></div>';
    }
    p.innerHTML = h;
    scrollMoves();
    if (G.route === 'review' && window.Review) window.Review.afterPanel(p);
    updateEngineBadge();
    var navs = $$('[data-nav]', p); if (navs.length) {
      navs[0].disabled = navs[1].disabled = G.view === 0; navs[2].disabled = navs[3].disabled = live();
    }
  }
  // keep the viewed move in sight (the latest move when live)
  function scrollMoves() {
    var mv = $('#moves'); if (!mv) return;
    var cur = mv.querySelector('.cur');
    if (!cur || G.view === G.frames.length - 1) { mv.scrollTop = mv.scrollHeight; return; }
    var top = cur.offsetTop - mv.offsetTop, bot = top + cur.offsetHeight;
    if (top < mv.scrollTop + 8) mv.scrollTop = Math.max(0, top - 40); else if (bot > mv.scrollTop + mv.clientHeight - 8) mv.scrollTop = bot - mv.clientHeight + 40;
  }
  function navTo(i) {
    i = Math.max(0, Math.min(G.frames.length - 1, i));
    G.view = i; if (i === G.frames.length - 1) G.unseen = 0;
    G.sel = -1; G.targets = []; G.promo = null;
    renderBoard(); paintPlayers(); renderPanel();
  }
  function renderRail() {
    $$('.nav [data-route]').forEach(function (b) { b.classList.toggle('on', (b.dataset.route === 'home' && G.route === 'home') || (b.dataset.route === 'bots' && G.route !== 'home')); });
  }
  function renderMainBg() {
    var m = $('.main');
    if (G.route === 'bots' || (inGame() && G.bot)) {
      var a = (G.route === 'bots' ? botById(G.selBot) : G.bot).accent;
      m.style.background = 'radial-gradient(1000px 700px at 78% 18%, ' + a + '55, transparent 62%), linear-gradient(#262a24, #2a2c27)';
    } else m.style.background = '';
  }
  function renderAll(anim) {
    renderBoard(anim); paintPlayers(); renderPanel(); renderRail(); renderMainBg();
  }

  /* ================= toasts ================= */
  var toastT = 0;
  function toast(msg) {
    var t = $('.toast'); if (t) t.remove();
    t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status'); document.body.appendChild(t);
    clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, 2200);
  }

  /* ================= wiring ================= */
  function doAction(act, el) {
    if (act === 'toBots') { if (G.route === 'review' && window.Review) window.Review.close(true); if (G.route === 'game') { engines.bot.cancel(); G.thinking = false; } G.route = 'bots'; G.over = null; G.userFlip = false; G.frozen = false; G.ignoreTurn = false; G.bot = null; resetFrames(); G.epoch++; renderAll(); if (window.__admin) window.__admin.onChange(); }
    else if (act === 'play') startGame();
    else if (act === 'rematch') { if (G.route === 'review' && window.Review) window.Review.close(true); G.selBot = G.bot.id; startGame(); }
    else if (act === 'sound') { S.sound = !S.sound; saveS(); renderPanel(); if (S.sound) sound('move'); }
    else if (act === 'flip') { G.userFlip = !G.userFlip; renderAll(); }
    else if (act === 'resign') {
      if (!G.confirmResign) { G.confirmResign = true; renderPanel(); setTimeout(function () { if (G.confirmResign) { G.confirmResign = false; renderPanel(); } }, 3000); return; }
      engines.bot.cancel(); G.thinking = false; G.epoch++;
      endGame({ kind: 'resign', winner: C.opp(G.playerColor), sticky: true }); G.confirmResign = false; renderAll();
    }
    else if (act === 'takeback') takeback();
    else if (act === 'newgame') {
      var inProgress = G.route === 'game' && !G.over && G.frames.length > 2;
      if (inProgress && !G.confirmNew) { G.confirmNew = true; renderPanel(); setTimeout(function () { if (G.confirmNew) { G.confirmNew = false; renderPanel(); } }, 3000); return; }
      G.confirmNew = false; doAction('toBots');
    }
    else if (act === 'draw') offerDraw();
    else if (act === 'hideOver') { G.overHidden = true; renderBoard(); }
    else if (act === 'review') { if (window.Review) window.Review.open(); }
  }
  /* ---- draw offers: the bot decides from a real Stockfish evaluation ---- */
  var DRAW = {
    martin: { thr: 250, yes: ['A draw? Okay, sure!'], no: ["No way! I'm about to win. Probably."] },
    nelson: { thr: 120, yes: ["Fair enough. I'll take the draw."], no: ["I think I have more here. Let's play on."] },
    wally: { thr: 80, yes: ["Draw accepted. Good scrap!"], no: ['Nope, I smell a tactic coming.'] },
    li: { thr: 40, yes: ['Agreed. The position is balanced.'], no: ['I decline. I see more potential here.'] },
    antonio: { thr: 10, yes: ['Accepted. The position does not favour me.'], no: ['Declined. Play on.'] }
  };
  engines.draw = new Engine();
  function sayNow(text) { G.say = text; clearTimeout(G.sayT); var e1 = $('#botSay'), bb = $('#botBubble'); if (e1) e1.textContent = text; if (bb) bb.style.visibility = 'visible'; }
  function offerDraw() {
    if (!G.bot || G.over || G.route !== 'game' || G.drawBusy) return;
    if (G.frames.length < 3) { toast('Play a few moves before offering a draw'); return; }
    var bot = G.bot, d = DRAW[bot.id], st = last().st, ep = G.epoch;
    G.drawBusy = true; sayNow('Let me think about that draw offer\u2026'); renderPanel();
    var p = engines.ok && C.engineSafe(st) ? engines.draw.search({ fen: C.toFEN(st), skill: 20, depth: 12, movetime: 900, multipv: 1 }).then(function (ls) { return ls && ls.length ? { cp: ls[0].cp, mate: ls[0].mate } : null; }) : Promise.resolve(null);
    p.then(function (r) {
      if (!r) { var rs = C.searchRoot(st, { depth: 3, ms: 500 }); if (rs.length) r = { cp: rs[0].cp, mate: rs[0].mate }; }
      G.drawBusy = false;
      if (G.over || G.route !== 'game' || ep !== G.epoch) { renderPanel(); return; }
      var side = r ? (r.mate != null ? (r.mate > 0 ? 100000 : -100000) : r.cp) : 0;
      var botEval = st.turn === botColor() ? side : -side;
      if (botEval <= d.thr) { sayNow(d.yes[0]); endGame({ kind: 'agreed', winner: null, text: 'Draw', sub: 'by agreement', sticky: true }); renderAll(); }
      else { sayNow(d.no[0]); renderPanel(); }
    });
  }
  function takeback() {
    if (G.frames.length < 2) return;
    engines.bot.cancel(); G.thinking = false;
    var popped = 0;
    do {
      var fr = G.frames.pop(); if (!fr.admin) popped++;
      if (G.frames.length === 1) break;
    } while (!(popped >= 1 && last().st.turn === G.playerColor));
    G.view = G.frames.length - 1; G.redo = [];
    G.clock.w = last().clk.w; G.clock.b = last().clk.b; G.clock.last = performance.now();
    if (G.over && !G.over.sticky || (G.over && G.over.kind === 'resign')) G.over = null;
    G.over = null; G.botHold = false;
    afterChange({ sound: 'move' });
  }
  function init() {
    document.body.insertAdjacentHTML('afterbegin', A.sprite);
    applySettings(); buildBoard();
    // rail
    $('.nav').innerHTML = '<button data-route="home" class="on"><span style="width:24px;height:24px;display:block">' + IC.play + '</span>Play</button>' +
      '<div class="soon" aria-disabled="true"><span style="width:24px;height:24px;display:block">' + IC.puzzle + '</span>Puzzles<em>Soon</em></div>' +
      '<div class="soon" aria-disabled="true"><span style="width:24px;height:24px;display:block">' + IC.learn + '</span>Learn<em>Soon</em></div>';
    $('.logo').innerHTML = IC.pawn + '<span>Chess<small>.c0m</small></span>';
    $('.who').innerHTML = '<div class="av"><span style="width:20px;height:20px;display:block">' + A.icons.pawn.replace('#81b64c', '#d6d3cf').replace('#45753c', '#8a8784') + '</span></div>' + PLAYER;
    $('#gearBtn').innerHTML = IC.gear; $('#sndBtn').innerHTML = S.sound ? IC.vol : IC.mute;
    resetFrames(); renderAll();
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act],[data-bot],[data-color],[data-nav],[data-route],[data-i],[data-p]');
      if (!t) { var pop = $('#settings'); if (pop && !pop.hidden && !e.target.closest('#settings') && !e.target.closest('#gearBtn')) pop.hidden = true; return; }
      if (t.dataset.act) doAction(t.dataset.act, t);
      else if (t.dataset.bot) { G.selBot = t.dataset.bot; renderPanel(); renderMainBg(); paintPlayers(); }
      else if (t.dataset.color) { G.selColor = t.dataset.color; renderPanel(); renderBoard(); paintPlayers(); }
      else if (t.dataset.nav) {
        var n = t.dataset.nav; navTo(n === 'first' ? 0 : n === 'last' ? G.frames.length - 1 : n === 'prev' ? G.view - 1 : G.view + 1);
      }
      else if (t.dataset.route) { if (t.dataset.route === 'home') { if (G.route === 'review' && window.Review) window.Review.close(true); if (G.route === 'game') engines.bot.cancel(); G.route = 'home'; G.bot = null; G.over = null; G.frozen = false; G.ignoreTurn = false; G.userFlip = false; G.thinking = false; resetFrames(); G.epoch++; renderAll(); if (window.__admin) window.__admin.onChange(); } }
      else if (t.dataset.i && t.closest('#moves')) { navTo(+t.dataset.i); }
      else if (t.dataset.p && t.closest('#promo')) {
        var pr = G.promo; if (!pr) return;
        if (t.dataset.p === 'x') { G.promo = null; renderBoard(); return; }
        var mm = pr.moves.filter(function (m) { return m.p === t.dataset.p; })[0]; G.promo = null; commitMove(pr.st, mm);
      }
    });
    document.addEventListener('change', function (e) { if (e.target.id === 'tcSel') G.selTc = e.target.value; });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'F5' || e.code === 'F5') { e.preventDefault(); if (window.__admin) window.__admin.toggle(); return; }
      if (!inGame() || e.altKey || e.ctrlKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''))) return;
      var k = e.key, idx = null;
      if (k === 'ArrowLeft') idx = G.view - 1; else if (k === 'ArrowRight') idx = G.view + 1; else if (k === 'Home') idx = 0; else if (k === 'End') idx = G.frames.length - 1;
      if (idx !== null) { e.preventDefault(); navTo(idx); }
    });
    $('#gearBtn').addEventListener('click', function () { var pop = $('#settings'); pop.hidden = !pop.hidden; renderSettings(); });
    $('#sndBtn').addEventListener('click', function () { S.sound = !S.sound; saveS(); $('#sndBtn').innerHTML = S.sound ? IC.vol : IC.mute; renderPanel(); if (S.sound) sound('move'); });
    $('#f8Btn').addEventListener('click', function () { window.__admin.toggle(); });
    // warm up the engine so the first bot move is quick
    sfURL().catch(function () { engines.ok = false; engines.why = 'sf.js missing'; updateEngineBadge(); });
  }
  function renderSettings() {
    var pop = $('#settings'); if (pop.hidden) return;
    var th = [['green', '#ebecd0', '#739552'], ['brown', '#f0d9b5', '#b58863'], ['blue', '#dee3e6', '#8ca2ad'], ['slate', '#c9ccd1', '#6b7a8f']];
    pop.innerHTML = '<h4>Board</h4><div class="swatches" style="margin-bottom:8px">' + th.map(function (t) { return '<button data-th="' + t[0] + '" class="' + (S.theme === t[0] ? 'on' : '') + '" aria-label="' + t[0] + ' board"><i style="background:' + t[1] + '"></i><i style="background:' + t[2] + '"></i></button>'; }).join('') + '</div>' +
      '<div class="row">Legal-move dots<label class="sw"><input type="checkbox" data-set="hints" ' + (S.hints ? 'checked' : '') + '><i></i></label></div>' +
      '<div class="row">Piece animation<label class="sw"><input type="checkbox" data-set="anim" ' + (S.anim ? 'checked' : '') + '><i></i></label></div>' +
      '<div class="row">Sound<label class="sw"><input type="checkbox" data-set="sound" ' + (S.sound ? 'checked' : '') + '><i></i></label></div>';
    $$('[data-th]', pop).forEach(function (b) { b.onclick = function () { S.theme = b.dataset.th; saveS(); applySettings(); renderSettings(); }; });
    $$('[data-set]', pop).forEach(function (b) { b.onchange = function () { S[b.dataset.set] = b.checked; saveS(); applySettings(); paintSquares(); renderPanel(); $('#sndBtn').innerHTML = S.sound ? IC.vol : IC.mute; }; });
  }

  window.App = {
    G: G, C: C, S: S, init: init, last: last, live: live, commitMove: commitMove, commitEdit: commitEdit, afterChange: afterChange, resetPosition: resetPosition,
    renderAll: renderAll, renderBoard: renderBoard, paintSquares: paintSquares, paintPlayers: paintPlayers, renderPanel: renderPanel, toast: toast, sqAt: sqAt, engines: engines,
    sqToDisp: sqToDisp, startGame: startGame, scheduleBot: scheduleBot, sound: sound, botColor: botColor, flipped: flipped, stateFor: stateFor, recomputeOver: recomputeOver,
    pieceEls: function () { return pieceEls; }, sfURL: sfURL, navTo: navTo, inGame: inGame, Engine: Engine, BOTS: BOTS, lineScore: lineScore, syncPieces: syncPieces, drawArrows: drawArrows, takeback: takeback, tcs: TCS, botById: botById, endGame: endGame
  };
})();
