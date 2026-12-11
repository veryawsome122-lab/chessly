(function () {
  'use strict';
  var App = window.App, C = window.Chess, Art = window.Art, G = App.G;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var TYPES = ['k', 'q', 'r', 'b', 'n', 'p'];
  var TNAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

  var DEF = { tab: 'a', multi: false, swapDrop: true, paint: true, erase: false, inclKings: true, forcePass: true, side: 'turn', nLines: 3, time: 1500, auto: true, keepArrows: false, forceFrom: '', forceTo: '', moveTo: '', spawnList: '', fillRank: '1', fillFile: 'a', scatterN: 4 };
  var X = {
    open: false, tab: DEF.tab, sel: new Set(), multi: DEF.multi, armDest: false, swapDrop: DEF.swapDrop,
    brush: { t: 'q', c: 'w' }, pick: { t: 'q', c: 'keep' }, erase: DEF.erase, paint: DEF.paint, adv: {}, help: false,
    inclKings: DEF.inclKings, forceFrom: '', forceTo: '', forcePass: DEF.forcePass, moveTo: '', spawnList: '', fillRank: DEF.fillRank, fillFile: DEF.fillFile, scatterN: DEF.scatterN,
    side: DEF.side, nLines: DEF.nLines, time: DEF.time, auto: DEF.auto, keepArrows: DEF.keepArrows, res: {}, busy: false, src: '', err: '',
    drag: null, paintLast: -1, stroke: 0, ctl: { ignoreTurn: false, frozen: false, botPause: false }, pos: null
  };
  var anaTok = 0, anaT = 0;
  var root = $('#admin'), body, headEl, hud;

  /* ---------- saved settings (localStorage) ---------- */
  var KEY = 'chessAdmin.v1', SIMPLE = Object.keys(DEF);
  function save() {
    try {
      var o = {}; SIMPLE.forEach(function (k) { o[k] = X[k]; });
      o.brush = { t: X.brush.t, c: X.brush.c }; o.pick = { t: X.pick.t, c: X.pick.c }; o.adv = X.adv; o.ctl = X.ctl; o.pos = X.pos;
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch (e) { /* storage blocked: the panel still works, it just forgets */ }
  }
  function load() {
    var o = null; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') return;
    ['multi', 'swapDrop', 'paint', 'erase', 'inclKings', 'forcePass', 'auto', 'keepArrows'].forEach(function (k) { if (typeof o[k] === 'boolean') X[k] = o[k]; });
    if (typeof o.tab === 'string' && /^[abcd]$/.test(o.tab)) X.tab = o.tab;
    if (['turn', 'w', 'b', 'both'].indexOf(o.side) >= 0) X.side = o.side;
    if ([1, 2, 3, 4, 5].indexOf(+o.nLines) >= 0) X.nLines = +o.nLines;
    if ([700, 1500, 4000, 9000].indexOf(+o.time) >= 0) X.time = +o.time;
    ['forceFrom', 'forceTo', 'moveTo', 'spawnList', 'fillRank', 'fillFile'].forEach(function (k) { if (typeof o[k] === 'string') X[k] = o[k].slice(0, 80); });
    if (isFinite(+o.scatterN) && +o.scatterN >= 1 && +o.scatterN <= 64) X.scatterN = +o.scatterN;
    if (o.brush && TYPES.indexOf(o.brush.t) >= 0 && /^[wb]$/.test(o.brush.c)) X.brush = { t: o.brush.t, c: o.brush.c };
    if (o.pick && TYPES.indexOf(o.pick.t) >= 0 && /^(keep|w|b)$/.test(o.pick.c)) X.pick = { t: o.pick.t, c: o.pick.c };
    if (o.adv && typeof o.adv === 'object') Object.keys(o.adv).forEach(function (k) { if (o.adv[k] === true) X.adv[k] = true; });
    if (o.ctl && typeof o.ctl === 'object') X.ctl = { ignoreTurn: o.ctl.ignoreTurn === true, frozen: o.ctl.frozen === true, botPause: o.ctl.botPause === true };
    if (o.pos && isFinite(+o.pos.left) && isFinite(+o.pos.top)) X.pos = { left: +o.pos.left, top: +o.pos.top };
  }
  // push the saved Controls switches into the game flags (the game itself clears them on a new match, so this is re-applied then)
  function applyCtl(c, live) {
    var was = { f: G.frozen, p: G.botPause };
    X.ctl = { ignoreTurn: !!c.ignoreTurn, frozen: !!c.frozen, botPause: !!c.botPause };
    G.ignoreTurn = X.ctl.ignoreTurn; G.frozen = X.ctl.frozen; G.botPause = X.ctl.botPause;
    if (!G.ignoreTurn) { G.sel = -1; G.targets = []; }
    G.clock.last = performance.now();
    if (live && ((was.f && !G.frozen) || (was.p && !G.botPause))) App.scheduleBot();
  }

  /* ---------- helpers ---------- */
  function cur() { return App.last().st; }
  function ensureLive() { if (!App.live()) { G.view = G.frames.length - 1; } }
  function sqn(s) { return C.sqName(s); }
  function parseSq(t) { t = String(t || '').trim().toLowerCase(); return /^[a-h][1-8]$/.test(t) ? C.nameSq(t) : -1; }
  function pname(code) { return (code[0] === 'w' ? 'White ' : 'Black ') + TNAME[code[1]]; }
  function clone() { return C.cloneState(cur()); }
  function selList() { return Array.from(X.sel).filter(function (s) { return cur().b[s]; }).sort(function (a, b) { return a - b; }); }
  // apply an edit: fn(st) mutates a cloned state; returns {label, hl, anim} or label string
  function edit(fn, opts) {
    opts = opts || {};
    if (G.route === 'review') { App.toast('Leave Game Review to edit the board'); return false; }
    ensureLive();
    var st = clone(), r = fn(st);
    if (r === false) return false;
    if (typeof r === 'string') r = { label: r };
    r = r || {};
    App.commitEdit(st, r.label || opts.label || 'Admin edit', r.hl || null, r.anim || null, r.capAdd || null, opts.merge || false);
    if (!opts.quiet) App.toast(r.label || opts.label || 'Board edited');
    return true;
  }
  function nearestEmpty(b, from, taken) {
    var f0 = from & 7, r0 = from >> 3, best = -1, bd = 1e9;
    for (var s = 0; s < 64; s++) {
      if (b[s] || (taken && taken[s])) continue;
      var d = Math.pow((s & 7) - f0, 2) + Math.pow((s >> 3) - r0, 2) + (s / 1000);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  /* ---------- shell ---------- */
  var ICON = {
    a: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l14 8-6 2-2 6z"/></svg>',
    b: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v8M8 12h8"/></svg>',
    c: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
    d: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>'
  };
  var TABS = [['a', 'Pieces', 'Select, edit and move the pieces on the board'], ['b', 'Placement', 'Place or remove pieces with a brush, or fill squares in bulk'], ['c', 'Best move', 'See what Stockfish would play'], ['d', 'Controls', 'Turns, rules, history and match controls']];
  function build() {
    root.innerHTML = '<div class="ad-scan" aria-hidden="true"></div>' +
      '<div class="ad-head" id="aHead"><div class="ad-title"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/></svg><b>ADMIN // SANDBOX<i class="ad-cur">_</i></b><kbd title="Press F5 to open or close this panel">F5</kbd><span class="sp"></span><button id="aHelpBtn" class="ad-ib" title="Cheat-sheet: every shortcut and tool (?)" aria-label="Help">?</button><button id="aClose" class="ad-ib" title="Close (F5)" aria-label="Close admin menu">✕</button></div><div class="ad-status" id="aStat"></div></div>' +
      '<div class="ad-tabs" role="tablist">' + TABS.map(function (t) { return '<button role="tab" data-tab="' + t[0] + '" title="' + t[2] + ' (press ' + t[0].toUpperCase() + ')">' + ICON[t[0]] + '<span>' + t[1] + '</span><kbd>' + t[0].toUpperCase() + '</kbd></button>'; }).join('') + '</div>' +
      '<div class="ad-body" id="aBody"></div><div class="ad-help" id="aHelp" hidden></div>';
    body = $('#aBody'); headEl = $('#aHead');
    $('#aClose').onclick = function () { X.toggle(); };
    $('#aHelpBtn').onclick = function () { setHelp(!X.help); };
    $$('[data-tab]', root).forEach(function (b) { b.onclick = function () { setTab(b.dataset.tab); }; });
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange_);
    root.addEventListener('input', onInput);
    root.addEventListener('toggle', function (e) { var d = e.target; if (d && d.dataset && d.dataset.d) { if (d.open) X.adv[d.dataset.d] = true; else delete X.adv[d.dataset.d]; save(); } }, true);
    // draggable header (position is remembered)
    var d = null;
    headEl.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; var r = root.getBoundingClientRect(); d = { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId }; headEl.setPointerCapture(e.pointerId); });
    headEl.addEventListener('pointermove', function (e) { if (!d) return; root.style.left = Math.max(0, Math.min(innerWidth - 120, e.clientX - d.x)) + 'px'; root.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - d.y)) + 'px'; root.style.right = 'auto'; root.style.bottom = 'auto'; });
    headEl.addEventListener('pointerup', function () { if (d) { d = null; X.pos = { left: parseInt(root.style.left, 10) || 0, top: parseInt(root.style.top, 10) || 0 }; save(); } });
    if (X.pos && innerWidth > 760) { root.style.left = Math.max(0, Math.min(innerWidth - 120, X.pos.left)) + 'px'; root.style.top = Math.max(0, Math.min(innerHeight - 60, X.pos.top)) + 'px'; root.style.right = 'auto'; root.style.bottom = 'auto'; }
  }
  function setTab(t) { X.tab = t; X.armDest = false; setHelp(false, true); render(); fullRepaint(); if (t === 'c') analyse(true); save(); }
  function setHelp(on, quiet) { X.help = on; var h = $('#aHelp'); if (!h) return; if (on) h.innerHTML = helpHTML(); h.hidden = !on; if (!quiet) { var b = $('#aHelpBtn'); if (b) b.classList.toggle('on', on); } }
  function helpHTML() {
    var row = function (k, t) { return '<div class="ad-hrow"><kbd>' + k + '</kbd><span>' + t + '</span></div>'; };
    return '<div class="ad-hh"><b>CHEAT-SHEET</b><button class="ad-ib" data-a="helpClose" title="Close the cheat-sheet (Esc)">✕</button></div><div class="ad-hbody">' +
      '<h6>Shortcuts</h6>' + row('F5', 'Open or close this panel') + row('A B C D', 'Jump to Pieces, Placement, Best move, Controls') + row('?', 'Show or hide this sheet') + row('Esc', 'Close this sheet') +
      row('Shift / Ctrl + click', 'Add or remove a piece from the selection') + row('Delete', 'Delete the selected pieces (Pieces tab)') + row('Drag', 'Move a piece, any colour, to any square. A selection moves together') +
      row('Right-click / Alt + click', 'Remove a piece (Placement tab)') + row('← → Home End', 'Step through the move history (outside the panel)') +
      '<h6>Tabs</h6>' + row('Pieces', 'Select pieces, turn them into something else, swap sides, copy, delete or move them') + row('Placement', 'Pick a brush, then click or paint squares. Bulk fill, scatter, clear the board') +
      row('Best move', 'Stockfish’s top move with arrows and an evaluation bar. Turn on “Keep arrows” to leave them on the board') + row('Controls', 'Undo and redo, switch turns, break the rules, force a move, mass edits, restart') +
      '<h6>Good to know</h6><p>Every setting here is saved in this browser and comes back next time. Use “Reset admin settings” in Controls to wipe them.</p></div>';
  }
  function paintStatus() {
    var el = $('#aStat'); if (!el) return;
    var eng = App.engines.ok === false ? ['built-in', 'warn'] : X.busy ? ['thinking', 'warn'] : ['ready', 'ok'];
    var flags = []; if (G.frozen) flags.push('FROZEN'); if (G.botPause) flags.push('BOT PAUSED'); if (G.ignoreTurn) flags.push('ANY TURN');
    el.innerHTML = '<span title="State of the chess engine">ENGINE: <b class="' + eng[1] + '">' + eng[0] + '</b></span><span title="Pieces selected on the Pieces tab">SELECTED: <b>' + (G.frames.length ? selList().length : 0) + '</b></span><span title="Whose turn it is on the board">TURN: <b>' + (G.frames.length ? (cur().turn === 'w' ? 'WHITE' : 'BLACK') : '-') + '</b></span>' + flags.map(function (f) { return '<span class="flag">' + f + '</span>'; }).join('');
  }
  function updateHud() {
    if (!hud) { hud = document.createElement('div'); hud.id = 'bmHud'; hud.className = 'ad-hud'; hud.hidden = true; document.body.appendChild(hud); }
    var show = X.keepArrows && !(X.open && X.tab === 'c') && G.route !== 'review' && G.frames.length;
    var r = show ? X.res[primarySide()] : null;
    if (!r || !r.lines.length) { hud.hidden = true; return; }
    var l = r.lines[0];
    hud.hidden = false;
    hud.innerHTML = '<span class="k">BEST MOVE</span><b>' + l.san + '</b><span class="ev">' + evText(l) + '</span><div class="ad-evbar"><i style="width:' + whiteShare(l).toFixed(1) + '%"></i></div>';
  }

  X.toggle = function () {
    X.open = !X.open; root.hidden = !X.open;
    if (X.open) { render(); if (X.tab === 'c') analyse(true); App.toast('Admin menu opened'); }
    else { if (!X.keepArrows) { anaTok++; App.engines.ana.cancel(); X.busy = false; } X.armDest = false; X.drag = null; setHelp(false, true); App.toast('Admin menu closed'); }
    fullRepaint(); updateHud();
  };
  function fullRepaint() { App.paintSquares(); App.drawArrows(); App.renderBoard(); }
  // the game calls this when a new match starts: its flags were just cleared, so bring the saved switches back
  X.render = function () { applyCtl(X.ctl, false); if (X.open) render(); paintStatus(); };
  X.selSet = function () { return X.tab === 'a' ? X.sel : null; };
  function showBm() { return (X.open && X.tab === 'c') || X.keepArrows; }
  X.bmSquares = function () {
    if (!showBm()) return null;
    var side = primarySide(), r = X.res[side]; if (!r || !r.lines.length) return null;
    return { from: r.lines[0].move.f, to: r.lines[0].move.t };
  };
  X.arrows = function () {
    if (!showBm()) return null;
    var out = [], cols = { w: ['#3fb950', '#3b82f6', '#a78bfa', '#f472b6', '#94a3b8'], b: ['#f59e0b', '#ef4444', '#eab308', '#fb923c', '#94a3b8'] };
    var sides = Object.keys(X.res);
    var both = sides.length > 1;
    sides.forEach(function (c) {
      var r = X.res[c]; if (!r) return;
      r.lines.slice(0, both ? 2 : X.nLines).forEach(function (l, i) {
        var piece = r.st.b[l.move.f];
        out.push({ f: l.move.f, t: l.move.t, knight: piece && piece[1] === 'n', col: both ? cols[c][i] : cols.w[i], w: i === 0 ? 17 : 11 });
      });
    });
    return out.length ? out : null;
  };

  /* ---------- board interaction (tabs A and B) ---------- */
  X.boardDown = function (e, sq) {
    var st = cur();
    if (X.tab === 'b') {
      X.stroke++; X.paintLast = -1;
      var erase = X.erase || e.button === 2 || e.altKey;
      X.painting = { erase: erase, n: 0 };
      paintAt(sq);
      if (X.paint) { try { $('#board').setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } }
      return;
    }
    // tab A
    if (X.armDest && X.sel.size) { moveSelectionTo(sq); X.armDest = false; render(); return; }
    var mod = X.multi || e.shiftKey || e.ctrlKey || e.metaKey;
    var piece = st.b[sq];
    if (!piece) { if (!mod) { X.sel.clear(); render(); fullRepaintLite(); } return; }
    var was = X.sel.has(sq);
    if (mod) { if (was) X.sel.delete(sq); else X.sel.add(sq); }
    else if (!was) { X.sel.clear(); X.sel.add(sq); }
    var els = new Map(), pe = App.pieceEls();
    X.sel.forEach(function (s) { if (pe.get(s)) els.set(s, pe.get(s)); });
    X.drag = { sq: sq, x0: e.clientX, y0: e.clientY, moved: false, els: els, id: e.pointerId, toggledOff: mod && was };
    try { $('#board').setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    render(); fullRepaintLite();
  };
  X.boardMove = function (e) {
    if (X.tab === 'b' && X.painting && X.paint && (e.buttons & 3)) { var s = App.sqAt(e); if (s >= 0 && s !== X.paintLast) paintAt(s); return; }
    var d = X.drag; if (!d) return;
    var dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    d.els.forEach(function (el) { el.classList.add('drag'); el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; });
  };
  X.boardUp = function (e) {
    try { $('#board').releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    if (X.tab === 'b') { X.painting = null; X.paintLast = -1; return; }
    var d = X.drag; if (!d) return; X.drag = null;
    d.els.forEach(function (el) { el.classList.remove('drag'); });
    if (!d.moved) { d.els.forEach(function (el) { el.style.transform = ''; }); return; }
    var to = App.sqAt(e);
    if (to < 0 || to === d.sq) { d.els.forEach(function (el) { el.style.transform = ''; }); return; }
    var dfile = (to & 7) - (d.sq & 7), drank = (to >> 3) - (d.sq >> 3);
    if (!moveSelectionBy(dfile, drank, d)) d.els.forEach(function (el) { el.style.transform = ''; });
  };
  function fullRepaintLite() { App.paintSquares(); }
  function paintAt(sq) {
    var pt = X.painting; if (!pt) return; X.paintLast = sq;
    var b = cur().b;
    if (pt.erase) { if (!b[sq]) return; edit(function (st) { var p = st.b[sq]; st.b[sq] = null; return { label: 'Removed ' + pname(p) + ' at ' + sqn(sq) }; }, { merge: pt.n > 0, quiet: true }); }
    else {
      var code = X.brush.c + X.brush.t;
      if (b[sq] === code) return;
      edit(function (st) { st.b[sq] = code; return { label: 'Placed ' + pname(code) + ' at ' + sqn(sq), hl: [sq, sq] }; }, { merge: pt.n > 0, quiet: true });
    }
    pt.n++;
  }
  function moveSelectionBy(df, dr, drag) {
    var list = selList(), st0 = cur(), maps = [];
    for (var i = 0; i < list.length; i++) {
      var f = (list[i] & 7) + df, r = (list[i] >> 3) + dr;
      if (f < 0 || f > 7 || r < 0 || r > 7) { App.toast('Part of the selection would leave the board'); return false; }
      maps.push([list[i], r * 8 + f]);
    }
    return applyMoves(maps, drag);
  }
  function moveSelectionTo(sq) {
    var list = selList(); if (!list.length) return false;
    return moveSelectionBy((sq & 7) - (list[0] & 7), (sq >> 3) - (list[0] >> 3));
  }
  function applyMoves(maps, drag) {
    var sources = {}; maps.forEach(function (m) { sources[m[0]] = 1; });
    var swapOne = X.swapDrop && maps.length === 1 && cur().b[maps[0][1]] && !sources[maps[0][1]];
    var ok = edit(function (st) {
      var lifted = maps.map(function (m) { return [m[0], m[1], st.b[m[0]]]; });
      var swapped = swapOne ? st.b[maps[0][1]] : null;
      lifted.forEach(function (m) { st.b[m[0]] = null; });
      lifted.forEach(function (m) { st.b[m[1]] = m[2]; });
      if (swapOne) st.b[maps[0][0]] = swapped;
      var label = maps.length === 1 ? (swapOne ? 'Swapped ' + sqn(maps[0][0]) + ' and ' + sqn(maps[0][1]) : 'Moved ' + pname(lifted[0][2]) + ' ' + sqn(maps[0][0]) + '→' + sqn(maps[0][1])) : 'Moved ' + maps.length + ' pieces';
      return { label: label, hl: maps.length === 1 ? [maps[0][0], maps[0][1]] : null, anim: swapOne ? null : { moves: maps } };
    });
    if (ok) { X.sel = new Set(maps.map(function (m) { return m[1]; })); if (swapOne) X.sel = new Set([maps[0][1]]); render(); }
    return ok;
  }

  /* ---------- tab content ---------- */
  function B(act, label, tip, o) { o = o || {}; return '<button class="ad-btn' + (o.cls ? ' ' + o.cls : '') + (o.on ? ' on' : '') + '" data-a="' + act + '" title="' + tip + '"' + (o.dis ? ' disabled' : '') + '>' + label + '</button>'; }
  function TG(k, title, sub, on, tip) { return '<label class="ad-tg" title="' + tip + '"><span class="ad-tgt">' + title + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="sw"><input type="checkbox" data-k="' + k + '"' + (on ? ' checked' : '') + '><i></i></span></label>'; }
  function CARD(title, desc, inner, cls) { return '<section class="ad-card' + (cls ? ' ' + cls : '') + '"><h5>' + title + '</h5><p class="ad-desc">' + desc + '</p>' + inner + '</section>'; }
  function ADV(id, label, inner) { return '<details class="ad-adv" data-d="' + id + '"' + (X.adv[id] ? ' open' : '') + '><summary>' + label + '</summary><div class="ad-advin">' + inner + '</div></details>'; }
  function SEG(items, curv, prefix, tip) { return '<div class="ad-seg" role="group">' + items.map(function (o) { return '<button data-a="' + prefix + ':' + o[0] + '" class="' + (curv === o[0] ? 'on' : '') + '" title="' + (o[2] || tip || '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
  function PAL(code, act, curT, tipPre) { return '<div class="ad-pal" role="group">' + TYPES.map(function (t) { return '<button data-a="' + act + ':' + t + '" class="' + (curT === t ? 'on' : '') + '" title="' + tipPre + TNAME[t] + '" aria-label="' + TNAME[t] + '">' + Art.pieceEl(code + t) + '</button>'; }).join('') + '</div>'; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  function tabA() {
    var list = selList(), n = list.length, dis = !n;
    var chips = n ? list.map(function (s) { return '<span class="ad-chip">' + Art.pieceEl(cur().b[s]) + sqn(s) + '</span>'; }).join('') : '<span class="ad-empty">Nothing selected. Click a piece on the board.</span>';
    var c1 = CARD('1 · Select', 'Choose which pieces the tools below will change.',
      '<div class="ad-chips">' + chips + '</div><div class="ad-row">' + B('selAll:w', 'All white', 'Select every white piece') + B('selAll:b', 'All black', 'Select every black piece') + B('selAll:x', 'Everything', 'Select every piece on the board') + B('selNone', 'Clear', 'Deselect everything') + '</div>' +
      TG('multi', 'Multi-select', 'Clicks add to the selection (or hold Shift / Ctrl)', X.multi, 'When on, clicking a piece adds it to the selection instead of replacing it'));
    var tgt = (X.pick.c === 'keep' ? '' : (X.pick.c === 'w' ? 'white ' : 'black ')) + TNAME[X.pick.t];
    var pcol = X.pick.c === 'b' ? 'b' : 'w';
    var c2 = CARD('2 · Edit selected', 'Turn pieces into another kind, flip their side, copy or delete them.',
      '<div class="ad-k">Turn into</div>' + PAL(pcol, 'pickT', X.pick.t, 'Turn into a ') +
      '<div class="ad-row"><span class="ad-k">Colour</span>' + SEG([['keep', 'Keep', 'Each piece keeps its own colour'], ['w', 'White', 'Make the pieces white'], ['b', 'Black', 'Make the pieces black']], X.pick.c, 'pickC') + '</div>' +
      '<div class="ad-row">' + B('apply', 'Turn ' + (n ? n + ' ' : '') + 'selected into ' + tgt, 'Change every selected piece into this', { cls: 'pri', dis: dis }) + '</div>' +
      '<div class="ad-row">' + B('col:flip', 'Swap sides', 'Make white pieces black and black pieces white', { dis: dis }) + B('dup', 'Duplicate', 'Put a copy of each selected piece on the nearest empty square', { dis: dis }) + B('del', 'Delete', 'Remove the selected pieces (Delete key)', { cls: 'bad', dis: dis }) + '</div>');
    var c3 = CARD('3 · Move selected', 'Send the selection somewhere. Dragging a piece on the board works too.',
      '<div class="ad-row"><label class="ad-fld">To square <input type="text" id="moveTo" maxlength="2" value="' + X.moveTo + '" placeholder="e4" autocomplete="off" spellcheck="false" title="A square such as e4"></label>' + B('moveTo', 'Move', 'Move the selection so the first piece lands here', { cls: 'pri', dis: dis }) + B('arm', X.armDest ? 'Click a square…' : 'Pick on board', 'Click a square on the board to send the selection there', { on: X.armDest, dis: dis }) + '</div>' +
      TG('swapDrop', 'Dropping on a piece swaps', 'Off: the piece underneath is replaced', X.swapDrop, 'On: dropping one piece onto another trades their squares. Off: the one underneath is removed'));
    var adv = ADV('a', 'Advanced', '<div class="ad-row">' + B('col:w', 'Make white', 'Recolour the selected pieces white, keeping their type', { dis: dis }) + B('col:b', 'Make black', 'Recolour the selected pieces black, keeping their type', { dis: dis }) + B('swap', 'Swap the pair', 'Trade the squares of exactly two selected pieces', { dis: n !== 2 }) + '</div>');
    return c1 + c2 + c3 + adv;
  }
  function tabB() {
    var code = X.brush.c + X.brush.t;
    var c1 = CARD('1 · Brush', 'The piece you will place. Currently: <b>' + pname(code) + '</b>.',
      '<div class="ad-row"><span class="ad-k">Colour</span>' + SEG([['w', 'White', 'Place white pieces'], ['b', 'Black', 'Place black pieces']], X.brush.c, 'brushC') + '</div>' + PAL(X.brush.c, 'brushT', X.brush.t, 'Brush: '));
    var c2 = CARD('2 · Mode', 'What a click on the board does. Right-click always removes.',
      '<div class="ad-row">' + SEG([['place', 'Place', 'Clicks put the brush piece on the square'], ['erase', 'Remove', 'Clicks remove the piece on the square']], X.erase ? 'erase' : 'place', 'mode') + '</div>' +
      TG('paint', 'Paint by dragging', 'Hold the button and sweep across squares', X.paint, 'Place or remove on every square you drag over'));
    var c3 = CARD('3 · Bulk tools', 'Fill many squares at once with the brush piece. Existing pieces are replaced.',
      '<div class="ad-row"><label class="ad-fld">Squares <input type="text" id="spawnList" class="wide" value="' + X.spawnList + '" placeholder="e4 e5 d4 d5" autocomplete="off" spellcheck="false" title="Squares separated by spaces"></label>' + B('spawnList', 'Spawn', 'Put the brush piece on each listed square', { cls: 'pri' }) + '</div>' +
      '<div class="ad-row"><label class="ad-fld">Rank <input type="number" id="fillRank" min="1" max="8" value="' + X.fillRank + '" title="Row number 1 to 8"></label>' + B('fillRank', 'Fill rank', 'Fill that whole row with the brush piece') +
      '<label class="ad-fld">File <input type="text" id="fillFile" maxlength="1" value="' + X.fillFile + '" title="Column letter a to h"></label>' + B('fillFile', 'Fill file', 'Fill that whole column with the brush piece') + '</div>' +
      '<div class="ad-row"><label class="ad-fld">Copies <input type="number" id="scatterN" min="1" max="64" value="' + X.scatterN + '" title="How many pieces to drop"></label>' + B('scatter', 'Scatter', 'Drop that many brush pieces on random empty squares') + '</div>');
    var c4 = CARD('4 · Danger zone', 'Big changes. “Restore previous” undoes the last one, and pressing it again toggles back.',
      '<div class="ad-row">' + B('clear', 'Clear board', 'Remove every piece from the board', { cls: 'bad' }) + B('restore', 'Restore previous', 'Bring back the position from before the latest change', { cls: 'bad', dis: G.frames.length < 2 }) + '</div>', 'danger');
    return c1 + c2 + c3 + c4;
  }
  function tabC() {
    var set = '<div class="ad-row"><span class="ad-k">Analyse for</span>' + SEG([['turn', 'Side to move', 'Best move for whoever is to move'], ['w', 'White', 'Best move for White'], ['b', 'Black', 'Best move for Black'], ['both', 'Both', 'Show both sides']], X.side, 'side') + '</div>' +
      '<div class="ad-row"><label class="ad-fld">Alternatives <select id="nLines" title="How many moves to list">' + [1, 2, 3, 4, 5].map(function (n) { return '<option' + (n === X.nLines ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
      '<label class="ad-fld">Effort <select id="aTime" title="Longer thinking gives stronger answers">' + [[700, 'Quick'], [1500, 'Normal'], [4000, 'Deep'], [9000, 'Maximum']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === X.time ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>' +
      TG('auto', 'Update when the board changes', '', X.auto, 'Re-run the analysis after every move or edit') +
      TG('keepArrows', 'Keep arrows when the menu is closed', 'Also shows a small eval readout on the board', X.keepArrows, 'Leave the best-move arrows and evaluation visible, and keep them updating, after the panel is closed');
    return '<div id="cres"></div><details class="ad-adv ad-set" data-d="set"' + (X.adv.set ? ' open' : '') + '><summary>Settings</summary><div class="ad-advin">' + set + '</div></details>';
  }
  function tabD() {
    var st = cur(), turn = st.turn === 'w' ? 'White' : 'Black', ex = G.extra || { w: 0, b: 0 };
    var c1 = CARD('History', 'Step the board backwards or forwards, including admin edits.',
      '<div class="ad-row">' + B('undo', 'Undo', 'Take back the last step', { dis: G.frames.length < 2 }) + B('redo', 'Redo', 'Put back a step you undid', { dis: !G.redo.length }) + '<span class="ad-k">' + plural(G.frames.length - 1, 'step') + ' played · ' + G.redo.length + ' to redo</span></div>');
    var c2 = CARD('Whose turn', 'Now: <b>' + turn + ' to move</b>. Change who moves next.',
      '<div class="ad-row">' + B('switch', 'Switch to ' + (st.turn === 'w' ? 'Black' : 'White'), 'Hand the move to the other side', { cls: 'pri' }) + '</div>' +
      '<div class="ad-row">' + B('extra:w', 'White moves twice' + (ex.w ? ' (+' + ex.w + ')' : ''), 'White gets a second move right after their next one') + B('extra:b', 'Black moves twice' + (ex.b ? ' (+' + ex.b + ')' : ''), 'Black gets a second move right after their next one') + ((ex.w || ex.b) ? B('extraClear', 'Clear', 'Cancel the extra turns') : '') + '</div>');
    var c3 = CARD('Rules', 'Switch off parts of the game. These apply to the current match.',
      TG('ignoreTurn', 'Ignore turn order', 'Move any piece at any time, even the bot’s', G.ignoreTurn, 'Lets you move either colour whenever you like') +
      TG('frozen', 'Freeze position', 'Stops moves, the bot and the clocks. Edits still work', G.frozen, 'Pauses the game completely; admin edits still work') +
      TG('botPause', 'Pause bot', 'The bot waits until you turn this off', G.botPause, 'The bot will not reply while this is on'));
    var c4 = CARD('Force a move', 'Move a piece with no rules at all. It captures anything on the target.',
      '<div class="ad-row"><label class="ad-fld">From <input type="text" id="forceFrom" maxlength="2" value="' + X.forceFrom + '" placeholder="e2" title="Square the piece is on"></label><label class="ad-fld">To <input type="text" id="forceTo" maxlength="2" value="' + X.forceTo + '" placeholder="e5" title="Square it should land on"></label>' + B('force', 'Force', 'Make this move happen', { cls: 'pri' }) + '</div>' +
      TG('forcePass', 'Pass the turn afterwards', 'Off: the same side moves again', X.forcePass, 'On: the other side moves next. Off: the mover keeps the turn'));
    var c5 = CARD('Mass edits', 'Change a whole side at once.',
      TG('inclKings', 'Include kings', 'Applies to the buttons below', X.inclKings, 'When off, kings are left alone by remove-all and all-queens') +
      '<div class="ad-row">' + B('rmall:w', 'Remove all white', 'Delete every white piece', { cls: 'bad' }) + B('rmall:b', 'Remove all black', 'Delete every black piece', { cls: 'bad' }) + '</div>' +
      '<div class="ad-row">' + B('queens:w', 'White → queens', 'Turn every white piece into a queen') + B('queens:b', 'Black → queens', 'Turn every black piece into a queen') + B('dupall', 'Duplicate all', 'Copy every piece onto the nearest empty square') + '</div>');
    var c6 = CARD('Match', 'Start over without leaving the page.',
      '<div class="ad-row">' + B('reset', 'Reset pieces', 'Put the pieces back to the starting position and keep the history', { cls: 'bad' }) + B('restart', 'Restart match', 'Begin a fresh match against the same opponent', { cls: 'bad' }) + '</div>', 'danger');
    var c7 = CARD('Admin panel', 'Your settings are saved in this browser.',
      '<div class="ad-row">' + B('resetAdmin', 'Reset admin settings', 'Forget every saved setting and go back to the defaults', { cls: 'warn' }) + '</div>');
    return c1 + c2 + c3 + c4 + c5 + c6 + c7;
  }
  function render() {
    if (!X.open) return;
    $$('[data-tab]', root).forEach(function (b) { b.classList.toggle('on', b.dataset.tab === X.tab); b.setAttribute('aria-selected', b.dataset.tab === X.tab); });
    var keep = body.scrollTop;
    body.innerHTML = X.tab === 'a' ? tabA() : X.tab === 'b' ? tabB() : X.tab === 'c' ? tabC() : tabD();
    body.scrollTop = keep;
    if (X.tab === 'c') renderC();
    paintStatus();
  }

  /* ---------- Best move ---------- */
  function primarySide() { return X.side === 'turn' || X.side === 'both' ? cur().turn : X.side; }
  function sidesToRun() { var t = cur().turn; return X.side === 'turn' ? [t] : X.side === 'both' ? [t, C.opp(t)] : [X.side]; }
  function pvSan(st, pv, n) {
    var out = [], s = st;
    for (var i = 0; i < pv.length && i < n; i++) {
      var lg = C.legal(s), m = C.findUci(s, pv[i], lg); if (!m) break;
      out.push(C.san(s, m, lg)); s = C.make(s, m);
    }
    return out;
  }
  function pack(st, lg, ls, src) {
    var sign = st.turn === 'w' ? 1 : -1, inChk = C.inCheck(st);
    var lines = ls.map(function (l) {
      var m = C.findUci(st, l.pv[0], lg); if (!m) return null;
      return { move: m, san: C.san(st, m, lg), cp: l.cp, mate: l.mate, depth: l.depth, pv: pvSan(st, l.pv, 7), sign: sign };
    }).filter(Boolean);
    lines.sort(function (a, b) { return score(b) - score(a); });
    return { st: st, lines: lines, src: src, inCheck: inChk, nLegal: lg.length };
  }
  function score(l) { return l.mate != null ? (l.mate > 0 ? 100000 - l.mate : -100000 - l.mate) : l.cp; }
  function evText(l) {
    if (l.mate != null) { var w = l.mate * l.sign; return (w > 0 ? '+' : '−') + 'M' + Math.abs(l.mate); }
    var v = l.cp * l.sign / 100; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
  }
  function whiteShare(l) {
    if (l.mate != null) return (l.mate * l.sign) > 0 ? 100 : 0;
    return 100 / (1 + Math.exp(-(l.cp * l.sign) / 260));
  }
  function tagsFor(r, l, i) {
    var t = [];
    if (l.mate != null && l.mate > 0) t.push(['mate', 'Forced mate in ' + l.mate]);
    else if (l.mate != null && l.mate < 0) t.push(['bad', 'Mated in ' + Math.abs(l.mate) + ' whatever you play']);
    else if (l.cp >= 300) t.push(['win', 'Winning']);
    else if (l.cp >= 100) t.push(['win', 'Clearly better']);
    else if (l.cp <= -300) t.push(['bad', 'Losing']);
    else if (l.cp <= -100) t.push(['bad', 'Worse']);
    else t.push(['', 'Equal']);
    if (i === 0) {
      var top = r.lines[0], second = r.lines[1];
      if (r.inCheck) t.push(['def', 'Escapes check']);
      if (!r.inCheck && l.mate == null && l.cp <= -80) t.push(['def', 'Defensive']);
      if (r.nLegal === 1) t.push(['only', 'Only legal move']);
      else if (second && score(top) - score(second) >= 150 && score(top) > -90000) t.push(['only', 'Only good move']);
    }
    if (l.move.c || l.move.e === 2) t.push(['', 'Captures']);
    if (l.move.p) t.push(['', 'Promotes']);
    if (/\+$/.test(l.san)) t.push(['', 'Check']);
    if (/#$/.test(l.san)) t.push(['mate', 'Checkmate']);
    return t;
  }
  function renderC() {
    var box = $('#cres'); if (!box || X.tab !== 'c') return;
    var sides = sidesToRun(), h = '', wl = null, first = true;
    sides.forEach(function (c) {
      var r = X.res[c], nm = c === 'w' ? 'White' : 'Black', isTurn = cur().turn === c;
      var ttl = nm + (isTurn ? ' · to move' : ' · if it were their turn');
      if (!r) { h += CARD('Best move for ' + ttl, X.busy ? '<span class="spin"></span> Thinking…' : 'No result yet.', ''); first = false; return; }
      if (!r.lines.length) { h += CARD('Best move for ' + nm, nm + ' has no legal move here.', ''); first = false; return; }
      var top = r.lines[0]; if (!wl) wl = top;
      var sq = function (s) { return sqn(s); };
      h += '<section class="ad-card ad-best"><h5>Best move for ' + ttl + '</h5><div class="ad-bigmv"><span class="mv">' + top.san + '</span><span class="ad-sq">' + sq(top.move.f) + ' → ' + sq(top.move.t) + '</span><span class="ev">' + evText(top) + '</span></div>' +
        '<div class="ad-tags">' + tagsFor(r, top, 0).map(function (t) { return '<span class="ad-tag ' + t[0] + '">' + t[1] + '</span>'; }).join('') + '</div>' +
        (top.pv.length ? '<p class="ad-desc">Likely line: ' + top.pv.join(' ') + '</p>' : '') +
        '<div class="ad-row">' + B('play:' + c + ':0', 'Play ' + top.san, 'Make this move on the board', { cls: 'pri' }) + '<span class="ad-k">depth ' + top.depth + ' · ' + (r.src === 'sf' ? 'Stockfish' : 'built-in engine') + '</span></div></section>';
      if (first && wl) {
        var share = whiteShare(wl);
        h += '<section class="ad-card"><h5>Evaluation' + (X.busy ? ' <span class="spin"></span>' : '') + '</h5><p class="ad-desc">From White’s point of view. A fuller bar is better for White.</p><div class="ad-ev" role="img" aria-label="Evaluation ' + evText(wl) + '"><div class="ad-evbar"><i style="width:' + share.toFixed(1) + '%"></i></div><span>' + evText(wl) + '</span></div></section>';
      }
      first = false;
      if (r.lines.length > 1 && X.nLines > 1) {
        var cols = c === 'w' ? ['#3fb950', '#3b82f6', '#a78bfa', '#f472b6', '#94a3b8'] : ['#f59e0b', '#ef4444', '#eab308', '#fb923c', '#94a3b8'];
        h += '<section class="ad-card"><h5>Alternatives' + (sides.length > 1 ? ' for ' + nm : '') + '</h5><p class="ad-desc">Other good moves, best first. Each has a coloured arrow on the board.</p><div class="ad-lines">' + r.lines.slice(1, X.nLines).map(function (l, k) {
          var i = k + 1, tg = tagsFor(r, l, i).slice(0, 2).map(function (t) { return '<span class="ad-tag ' + t[0] + '">' + t[1] + '</span>'; }).join('');
          return '<div class="ad-line"><span class="dot" style="background:' + cols[i] + '"></span><div class="ad-l1"><div><b>' + l.san + '</b><span class="ad-sq">' + sq(l.move.f) + ' → ' + sq(l.move.t) + '</span><span class="ev">' + evText(l) + '</span>' + tg + '</div><div class="pv">' + l.pv.join(' ') + '</div></div>' + B('play:' + c + ':' + i, 'Play', 'Make this move on the board') + '</div>';
        }).join('') + '</div></section>';
      }
    });
    if (X.src === 'builtin') h += '<p class="ad-desc ad-warnp">This position breaks normal chess (for example a missing king or extra pieces), so the built-in engine is analysing it. It looks only a few moves ahead, so treat the numbers as rough.</p>';
    box.innerHTML = h;
  }
  function wantAna() { return G.frames.length > 0 && ((X.open && X.tab === 'c') || X.keepArrows); }
  function analyse(now) {
    if (!wantAna()) return;
    clearTimeout(anaT); anaT = setTimeout(runAna, now ? 30 : 280);
  }
  function runAna() {
    if (!wantAna()) return;
    var my = ++anaTok, sides = sidesToRun(); X.res = {}; X.busy = true; X.src = '';
    renderC(); paintStatus(); App.paintSquares(); App.drawArrows(); updateHud();
    var chain = Promise.resolve();
    sides.forEach(function (c) {
      chain = chain.then(function () {
        if (my !== anaTok) return;
        var st = App.stateFor(c), lg = C.legal(st);
        if (!lg.length) { X.res[c] = { st: st, lines: [], src: 'none', inCheck: C.inCheck(st), nLegal: 0 }; return; }
        var safe = C.engineSafe(st) && App.engines.ok;
        function builtin() {
          X.src = 'builtin';
          var rs = C.searchRoot(st, { depth: 4, ms: Math.min(X.time, 2500) });
          X.res[c] = pack(st, lg, rs.slice(0, 6).map(function (x) { return { pv: [C.uci(x.move)], cp: x.cp, mate: x.mate, depth: x.depth }; }), 'bi');
        }
        if (!safe) { builtin(); push(); return; }
        return App.engines.ana.search({
          fen: C.toFEN(st), skill: 20, movetime: X.time, multipv: Math.max(X.nLines, 2),
          onInfo: function (ls) { if (my !== anaTok) return; X.res[c] = pack(st, lg, ls, 'sf'); push(); }
        }).then(function (ls) {
          if (my !== anaTok) return;
          if (!ls) { builtin(); push(); return; }
          X.res[c] = pack(st, lg, ls, 'sf'); push();
        });
      });
    });
    chain.then(function () { if (my !== anaTok) return; X.busy = false; renderC(); paintStatus(); App.paintSquares(); App.drawArrows(); updateHud(); });
    function push() { if (my !== anaTok) return; renderC(); paintStatus(); App.paintSquares(); App.drawArrows(); updateHud(); }
  }
  function playLine(c, i) {
    var r = X.res[c]; if (!r || !r.lines[i]) return;
    ensureLive();
    var st = App.stateFor(c), m = r.lines[i].move;
    App.commitMove(st, m, {});
    App.toast('Played ' + r.lines[i].san);
  }

  /* ---------- actions ---------- */
  function setSel(a) { X.sel = new Set(a); }
  var ACT = {
    selAll: function (v) { var o = []; cur().b.forEach(function (p, s) { if (p && (v === 'x' || p[0] === v)) o.push(s); }); setSel(o); },
    selNone: function () { X.sel.clear(); },
    pickT: function (t) { X.pick.t = t; }, pickC: function (c) { X.pick.c = c; }, helpClose: function () { setHelp(false); },
    apply: function () { var l = selList(), t = X.pick.t, c = X.pick.c, nm = (c === 'keep' ? '' : (c === 'w' ? 'white ' : 'black ')) + TNAME[t] + (l.length > 1 ? 's' : ''); edit(function (st) { l.forEach(function (s) { st.b[s] = (c === 'keep' ? st.b[s][0] : c) + t; }); return 'Turned ' + plural(l.length, 'piece') + ' into ' + nm; }); },
    resetAdmin: function () {
      SIMPLE.forEach(function (k) { X[k] = DEF[k]; }); X.brush = { t: 'q', c: 'w' }; X.pick = { t: 'q', c: 'keep' }; X.adv = {}; X.sel.clear(); X.armDest = false; X.pos = null;
      applyCtl({ ignoreTurn: false, frozen: false, botPause: false }, true);
      root.style.left = root.style.top = root.style.right = root.style.bottom = '';
      if (!wantAna()) { anaTok++; App.engines.ana.cancel(); X.busy = false; }
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      App.toast('Admin settings reset'); analyse(true); App.drawArrows(); fullRepaint(); updateHud();
    },
    col: function (v) { var l = selList(); edit(function (st) { l.forEach(function (s) { var p = st.b[s]; st.b[s] = (v === 'flip' ? C.opp(p[0]) : v) + p[1]; }); return v === 'flip' ? 'Swapped sides of ' + l.length + ' piece' + (l.length > 1 ? 's' : '') : 'Made ' + l.length + ' piece' + (l.length > 1 ? 's' : '') + (v === 'w' ? ' white' : ' black'); }); },
    dup: function () {
      var l = selList(), made = [];
      var ok = edit(function (st) {
        var taken = {};
        l.forEach(function (s) { var t = nearestEmpty(st.b, s, taken); if (t >= 0) { st.b[t] = st.b[s]; taken[t] = 1; made.push(t); } });
        if (!made.length) return false;
        return 'Duplicated ' + made.length + ' piece' + (made.length > 1 ? 's' : '');
      });
      if (!ok) App.toast('No empty squares left'); else { setSel(l.concat(made)); }
    },
    del: function () { var l = selList(); edit(function (st) { l.forEach(function (s) { st.b[s] = null; }); return 'Deleted ' + plural(l.length, 'piece'); }); X.sel.clear(); },
    swap: function () {
      var l = selList(); if (l.length !== 2) return;
      edit(function (st) { var t = st.b[l[0]]; st.b[l[0]] = st.b[l[1]]; st.b[l[1]] = t; return { label: 'Swapped ' + sqn(l[0]) + ' and ' + sqn(l[1]), hl: [l[0], l[1]] }; });
    },
    moveTo: function () {
      var sq = parseSq(X.moveTo); if (sq < 0) { App.toast('Type a square such as e4'); return; }
      moveSelectionTo(sq);
    },
    arm: function () { X.armDest = !X.armDest; },
    brushC: function (v) { X.brush.c = v; }, brushT: function (v) { X.brush.t = v; },
    mode: function (v) { X.erase = v === 'erase'; },
    spawnList: function () {
      var parts = X.spawnList.split(/[\s,;]+/).filter(Boolean), sqs = parts.map(parseSq).filter(function (s) { return s >= 0; });
      if (!sqs.length) { App.toast('List squares like e4 e5 d4'); return; }
      var code = X.brush.c + X.brush.t;
      edit(function (st) { sqs.forEach(function (s) { st.b[s] = code; }); return 'Spawned ' + plural(sqs.length, 'piece'); });
    },
    fillRank: function () {
      var r = parseInt(X.fillRank, 10); if (!(r >= 1 && r <= 8)) { App.toast('Rank must be 1 to 8'); return; }
      var code = X.brush.c + X.brush.t;
      edit(function (st) { for (var f = 0; f < 8; f++) st.b[(r - 1) * 8 + f] = code; return 'Filled rank ' + r + ' with ' + pname(code) + 's'; });
    },
    fillFile: function () {
      var f = 'abcdefgh'.indexOf(String(X.fillFile).toLowerCase()); if (f < 0) { App.toast('File must be a to h'); return; }
      var code = X.brush.c + X.brush.t;
      edit(function (st) { for (var r = 0; r < 8; r++) st.b[r * 8 + f] = code; return 'Filled file ' + 'abcdefgh'[f] + ' with ' + pname(code) + 's'; });
    },
    scatter: function () {
      var n = Math.max(1, Math.min(64, parseInt(X.scatterN, 10) || 1)), code = X.brush.c + X.brush.t, placed = 0;
      var ok = edit(function (st) {
        var empty = []; st.b.forEach(function (p, s) { if (!p) empty.push(s); });
        for (var i = empty.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = empty[i]; empty[i] = empty[j]; empty[j] = t; }
        empty.slice(0, n).forEach(function (s) { st.b[s] = code; placed++; });
        if (!placed) return false; return 'Scattered ' + plural(placed, 'piece');
      });
      if (!ok) App.toast('No empty squares left');
    },
    clear: function () { edit(function (st) { for (var i = 0; i < 64; i++) st.b[i] = null; return 'Board cleared'; }); X.sel.clear(); },
    restore: function () {
      if (G.frames.length < 2) return;
      var prev = G.frames[G.frames.length - 2].st;
      edit(function (st) { st.b = prev.b.slice(); st.turn = prev.turn; st.cr = prev.cr; return 'Previous position restored'; });
    },
    side: function (v) { X.side = v; X.res = {}; analyse(true); },
    play: function (v) { var p = v.split(':'); playLine(p[0], +p[1]); },
    undo: function () {
      if (G.frames.length < 2) return;
      var fr = G.frames.pop(); G.redo.push(fr); G.view = G.frames.length - 1;
      G.over = null; G.botHold = true; restoreClocks(); App.afterChange({ sound: 'move' });
    },
    redo: function () {
      if (!G.redo.length) return;
      var fr = G.redo.pop(); G.frames.push(fr); G.view = G.frames.length - 1;
      G.over = null; G.botHold = true; restoreClocks(); App.afterChange({ sound: 'move' });
    },
    switch: function () { edit(function (st) { st.turn = C.opp(st.turn); return (st.turn === 'w' ? 'White' : 'Black') + ' to move'; }); },
    extra: function (c) { G.extra = G.extra || { w: 0, b: 0 }; G.extra[c]++; App.toast((c === 'w' ? 'White' : 'Black') + ' will move twice after their next move'); },
    extraClear: function () { G.extra = { w: 0, b: 0 }; },
    force: function () {
      var f = parseSq(X.forceFrom), t = parseSq(X.forceTo);
      if (f < 0 || t < 0) { App.toast('Type both squares, like e2 and e5'); return; }
      if (f === t) { App.toast('Pick two different squares'); return; }
      if (!cur().b[f]) { App.toast('There is no piece on ' + sqn(f)); return; }
      var pass = X.forcePass;
      edit(function (st) {
        var p = st.b[f], cap = st.b[t]; st.b[f] = null; st.b[t] = p;
        if (p[1] === 'p' && ((t >> 3) === 7 || (t >> 3) === 0)) st.b[t] = p[0] + 'q';
        if (pass) st.turn = C.opp(p[0]); else st.turn = p[0];
        return { label: 'Forced ' + pname(p) + ' ' + sqn(f) + '→' + sqn(t), hl: [f, t], anim: { moves: [[f, t]] }, capAdd: cap ? { color: p[0], code: cap } : null };
      });
    },
    reset: function () { edit(function (st) { var s0 = C.startState(); st.b = s0.b; st.turn = 'w'; st.cr = 'KQkq'; st.half = 0; st.full = 1; return 'Reset to the starting position'; }); X.sel.clear(); G.extra = { w: 0, b: 0 }; },
    restart: function () {
      if (G.bot) { G.selBot = G.bot.id; G.selColor = G.playerColor; App.startGame(); }
      else { App.resetPosition(); }
      X.sel.clear(); G.extra = { w: 0, b: 0 };
    },
    rmall: function (c) {
      var n = 0;
      edit(function (st) { st.b.forEach(function (p, s) { if (p && p[0] === c && (X.inclKings || p[1] !== 'k')) { st.b[s] = null; n++; } }); if (!n) return false; return 'Removed all ' + (c === 'w' ? 'White' : 'Black') + ' pieces (' + n + ')'; }) || App.toast('Nothing to remove');
      X.sel.clear();
    },
    queens: function (c) {
      var n = 0;
      edit(function (st) { st.b.forEach(function (p, s) { if (p && p[0] === c && p[1] !== 'q' && (X.inclKings || p[1] !== 'k')) { st.b[s] = c + 'q'; n++; } }); if (!n) return false; return 'All ' + (c === 'w' ? 'White' : 'Black') + ' pieces became queens (' + n + ')'; }) || App.toast('Already all queens');
    },
    dupall: function () {
      var made = 0;
      var ok = edit(function (st) {
        var taken = {}, src = []; st.b.forEach(function (p, s) { if (p) src.push(s); });
        var orig = st.b.slice();
        src.forEach(function (s) { var t = nearestEmpty(st.b, s, taken); if (t >= 0) { st.b[t] = orig[s]; taken[t] = 1; made++; } });
        if (!made) return false;
        return 'Duplicated every piece (' + made + (made < src.length ? ' of ' + src.length : '') + ')';
      });
      if (!ok) App.toast('No empty squares left'); else if (made) App.toast(made < cur().b.filter(Boolean).length / 2 ? 'Board is full, some copies did not fit' : 'Duplicated ' + made + ' pieces');
    }
  };
  function restoreClocks() { var f = App.last(); G.clock.w = f.clk.w; G.clock.b = f.clk.b; G.clock.last = performance.now(); }
  var NOTE_AFTER = {
    selAll: function () { return 'Selected ' + plural(selList().length, 'piece'); }, selNone: 'Selection cleared',
    undo: 'Undid the last step', redo: 'Redid a step', extraClear: 'Extra turns cleared', restart: 'Match restarted'
  };
  function onClick(e) {
    var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    var parts = b.dataset.a.split(':'), name = parts.shift(), arg = parts.join(':');
    if (G.route === 'review' && /^(apply|col|dup|del|swap|moveTo|spawnList|fillRank|fillFile|scatter|clear|restore|play|undo|redo|switch|force|reset|restart|rmall|queens|dupall)$/.test(name)) { App.toast('Leave Game Review to edit the board'); return; }
    if (ACT[name]) {
      ACT[name](arg);
      var nt = NOTE_AFTER[name]; if (nt) App.toast(typeof nt === 'function' ? nt() : nt);
      render();
      App.paintSquares(); save(); updateHud();
    }
  }
  function onChange_(e) {
    var t = e.target;
    if (t.dataset.k) {
      var k = t.dataset.k, v = t.checked;
      if (k === 'ignoreTurn') { G.ignoreTurn = v; X.ctl.ignoreTurn = v; App.toast(v ? 'Turn order ignored' : 'Turn order enforced'); if (!v) G.sel = -1, G.targets = []; }
      else if (k === 'frozen') { G.frozen = v; X.ctl.frozen = v; G.clock.last = performance.now(); App.toast(v ? 'Position frozen' : 'Position unfrozen'); if (!v) App.scheduleBot(); App.renderBoard(); }
      else if (k === 'botPause') { G.botPause = v; X.ctl.botPause = v; App.toast(v ? 'Bot paused' : 'Bot resumed'); if (!v) App.scheduleBot(); }
      else if (k === 'auto') { X.auto = v; if (v) analyse(true); }
      else if (k === 'keepArrows') {
        X.keepArrows = v; App.toast(v ? 'Arrows will stay on the board' : 'Arrows hidden when the menu closes');
        if (v) analyse(true); else if (!wantAna()) { anaTok++; App.engines.ana.cancel(); X.busy = false; }
        App.drawArrows(); App.paintSquares(); updateHud();
      }
      else { X[k] = v; if (k === 'multi') App.toast(v ? 'Multi-select on' : 'Multi-select off'); }
      render(); save();
    } else if (t.id === 'nLines') { X.nLines = +t.value; analyse(true); save(); }
    else if (t.id === 'aTime') { X.time = +t.value; analyse(true); save(); }
  }
  function onInput(e) {
    var t = e.target, m = { moveTo: 'moveTo', spawnList: 'spawnList', fillRank: 'fillRank', fillFile: 'fillFile', scatterN: 'scatterN', forceFrom: 'forceFrom', forceTo: 'forceTo' };
    if (m[t.id]) { X[m[t.id]] = t.value; save(); }
  }

  // called by app after any position change
  X.onChange = function () {
    var ok = new Set(); X.sel.forEach(function (s) { if (cur().b[s]) ok.add(s); }); X.sel = ok;
    X.res = {};
    if (X.open) {
      if (X.tab === 'c') { if (X.auto) analyse(); else renderC(); } else render();
    }
    if (X.keepArrows && !(X.open && X.tab === 'c')) { if (X.auto) analyse(); }
    paintStatus(); updateHud();
  };
  window.addEventListener('keydown', function (e) {
    if (!X.open) return;
    if (e.key === 'Escape' && X.help) { setHelp(false); return; }
    var typing = /INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''));
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = String(e.key).toLowerCase();
    if (k === '?') { e.preventDefault(); setHelp(!X.help); }
    else if (/^[abcd]$/.test(k)) { e.preventDefault(); setTab(k); }
    else if (X.tab === 'a' && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); if (selList().length) { ACT.del(); render(); App.toast('Deleted the selection'); save(); } }
  });
  Object.defineProperty(X, 'erase', { get: function () { return this._erase; }, set: function (v) { this._erase = v; } });
  X._erase = false;

  load(); X.erase = X.erase === true || X._erase === true; 
  applyCtl(X.ctl, false);
  build(); root.hidden = true; paintStatus(); updateHud();
  window.__admin = X;

})();
