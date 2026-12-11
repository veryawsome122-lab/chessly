/* Chess core: rules for arbitrary (sandbox) positions, SAN, FEN, built-in search. */
(function (root) {
  'use strict';
  var FILES = 'abcdefgh';
  function sqName(s) { return FILES[s & 7] + ((s >> 3) + 1); }
  function nameSq(n) { return (n.charCodeAt(0) - 97) + (n.charCodeAt(1) - 49) * 8; }
  var PV = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

  // ---- tables ----
  var KN = [], KG = [], RAY = [];
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  (function () {
    var kn = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
    for (var s = 0; s < 64; s++) {
      var f = s & 7, r = s >> 3, a = [], g = [], rays = [];
      kn.forEach(function (d) { var nf = f + d[0], nr = r + d[1]; if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) a.push(nr * 8 + nf); });
      DIRS.forEach(function (d) {
        var nf = f + d[0], nr = r + d[1];
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) g.push(nr * 8 + nf);
        var ray = [];
        while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { ray.push(nr * 8 + nf); nf += d[0]; nr += d[1]; }
        rays.push(ray);
      });
      KN.push(a); KG.push(g); RAY.push(rays);
    }
  })();

  function startState() {
    var b = new Array(64).fill(null);
    var back = 'rnbqkbnr';
    for (var i = 0; i < 8; i++) {
      b[i] = 'w' + back[i]; b[8 + i] = 'wp'; b[48 + i] = 'bp'; b[56 + i] = 'b' + back[i];
    }
    return { b: b, turn: 'w', cr: 'KQkq', ep: -1, half: 0, full: 1 };
  }
  function cloneState(st) { return { b: st.b.slice(), turn: st.turn, cr: st.cr, ep: st.ep, half: st.half, full: st.full }; }
  function opp(c) { return c === 'w' ? 'b' : 'w'; }

  function attacked(b, sq, by) {
    var f = sq & 7, r = sq >> 3, p;
    // pawns
    if (by === 'w') {
      if (r > 0) { if (f > 0 && b[sq - 9] === 'wp') return true; if (f < 7 && b[sq - 7] === 'wp') return true; }
    } else {
      if (r < 7) { if (f > 0 && b[sq + 7] === 'bp') return true; if (f < 7 && b[sq + 9] === 'bp') return true; }
    }
    var kn = KN[sq], i, j;
    for (i = 0; i < kn.length; i++) if (b[kn[i]] === by + 'n') return true;
    var kg = KG[sq];
    for (i = 0; i < kg.length; i++) if (b[kg[i]] === by + 'k') return true;
    for (var d = 0; d < 8; d++) {
      var ray = RAY[sq][d];
      for (j = 0; j < ray.length; j++) {
        p = b[ray[j]];
        if (p) {
          if (p[0] === by) {
            var t = p[1];
            if (t === 'q' || (d < 4 ? t === 'r' : t === 'b')) return true;
          }
          break;
        }
      }
    }
    return false;
  }
  function kingSquares(b, c) {
    var out = [], k = c + 'k';
    for (var i = 0; i < 64; i++) if (b[i] === k) out.push(i);
    return out;
  }
  function inCheck(st, c) {
    c = c || st.turn;
    var ks = kingSquares(st.b, c), o = opp(c);
    for (var i = 0; i < ks.length; i++) if (attacked(st.b, ks[i], o)) return true;
    return false;
  }

  function pseudo(st) {
    var b = st.b, us = st.turn, them = opp(us), out = [], s, p, t, i, j, f, r;
    function add(from, to, e, promo) {
      var cap = b[to] || null;
      out.push({ f: from, t: to, p: promo || null, c: cap, e: e || 0 });
    }
    for (s = 0; s < 64; s++) {
      p = b[s];
      if (!p || p[0] !== us) continue;
      t = p[1]; f = s & 7; r = s >> 3;
      if (t === 'p') {
        var dir = us === 'w' ? 1 : -1, startR = us === 'w' ? 1 : 6, lastR = us === 'w' ? 7 : 0;
        var one = s + dir * 8;
        if (r + dir >= 0 && r + dir < 8) {
          var promoRank = (r + dir) === lastR;
          if (!b[one]) {
            if (promoRank) { ['q', 'r', 'b', 'n'].forEach(function (pp) { add(s, one, 0, pp); }); }
            else {
              add(s, one, 0);
              if (r === startR && !b[one + dir * 8]) add(s, one + dir * 8, 1);
            }
          }
          for (var df = -1; df <= 1; df += 2) {
            var nf = f + df; if (nf < 0 || nf > 7) continue;
            var to = (r + dir) * 8 + nf, tp = b[to];
            if (tp && tp[0] === them) {
              if (promoRank) { ['q', 'r', 'b', 'n'].forEach(function (pp) { add(s, to, 0, pp); }); }
              else add(s, to, 0);
            } else if (!tp && to === st.ep) {
              var cs = r * 8 + nf;
              if (b[cs] === them + 'p') add(s, to, 2);
            }
          }
        }
      } else if (t === 'n') {
        var kn = KN[s];
        for (i = 0; i < kn.length; i++) { var q = b[kn[i]]; if (!q || q[0] === them) add(s, kn[i]); }
      } else if (t === 'k') {
        var kg = KG[s];
        for (i = 0; i < kg.length; i++) { var q2 = b[kg[i]]; if (!q2 || q2[0] === them) add(s, kg[i]); }
        // castling
        var home = us === 'w' ? 4 : 60;
        if (s === home) {
          var K = us === 'w' ? 'K' : 'k', Q = us === 'w' ? 'Q' : 'q', rk = us + 'r';
          if (st.cr.indexOf(K) >= 0 && b[home + 3] === rk && !b[home + 1] && !b[home + 2] &&
            !attacked(b, home, them) && !attacked(b, home + 1, them)) add(s, home + 2, 3);
          if (st.cr.indexOf(Q) >= 0 && b[home - 4] === rk && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
            !attacked(b, home, them) && !attacked(b, home - 1, them)) add(s, home - 2, 4);
        }
      } else {
        var d0 = t === 'r' ? 0 : t === 'b' ? 4 : 0, d1 = t === 'r' ? 4 : t === 'b' ? 8 : 8;
        for (var d = d0; d < d1; d++) {
          var ray = RAY[s][d];
          for (j = 0; j < ray.length; j++) {
            var q3 = b[ray[j]];
            if (!q3) add(s, ray[j]);
            else { if (q3[0] === them) add(s, ray[j]); break; }
          }
        }
      }
    }
    return out;
  }

  function applyBoard(b, m) {
    var nb = b.slice(), p = nb[m.f];
    nb[m.f] = null;
    if (m.e === 2) nb[m.t + (p[0] === 'w' ? -8 : 8)] = null;
    nb[m.t] = m.p ? p[0] + m.p : p;
    if (m.e === 3) { nb[m.t - 1] = nb[m.t + 1]; nb[m.t + 1] = null; }
    else if (m.e === 4) { nb[m.t + 1] = nb[m.t - 2]; nb[m.t - 2] = null; }
    return nb;
  }
  function legal(st) {
    var ps = pseudo(st), out = [], us = st.turn, them = opp(us);
    for (var i = 0; i < ps.length; i++) {
      var m = ps[i], nb = applyBoard(st.b, m), ok = true, k = us + 'k';
      for (var s = 0; s < 64; s++) {
        if (nb[s] === k && attacked(nb, s, them)) { ok = false; break; }
      }
      if (ok) {
        // castling: destination not attacked is covered above (king on dest)
        out.push(m);
      }
    }
    return out;
  }
  function make(st, m) {
    var p = st.b[m.f], us = st.turn, nb = applyBoard(st.b, m), cr = st.cr;
    function strip(chars) { for (var i = 0; i < chars.length; i++) cr = cr.replace(chars[i], ''); }
    if (m.f === 4 || m.t === 4) strip('KQ');
    if (m.f === 60 || m.t === 60) strip('kq');
    if (m.f === 0 || m.t === 0) strip('Q');
    if (m.f === 7 || m.t === 7) strip('K');
    if (m.f === 56 || m.t === 56) strip('q');
    if (m.f === 63 || m.t === 63) strip('k');
    return {
      b: nb, turn: opp(us), cr: cr,
      ep: m.e === 1 ? (m.f + m.t) / 2 : -1,
      half: (p[1] === 'p' || m.c || m.e === 2) ? 0 : st.half + 1,
      full: us === 'b' ? st.full + 1 : st.full
    };
  }
  function isCapture(m) { return !!m.c || m.e === 2; }

  function san(st, m, legalList) {
    var p = st.b[m.f], t = p[1], s = '';
    legalList = legalList || legal(st);
    if (m.e === 3) s = 'O-O';
    else if (m.e === 4) s = 'O-O-O';
    else if (t === 'p') {
      s = (isCapture(m) ? FILES[m.f & 7] + 'x' : '') + sqName(m.t) + (m.p ? '=' + m.p.toUpperCase() : '');
    } else {
      var others = legalList.filter(function (x) { return x.f !== m.f && x.t === m.t && st.b[x.f] === p; });
      var dis = '';
      if (others.length) {
        var sameFile = others.some(function (x) { return (x.f & 7) === (m.f & 7); });
        var sameRank = others.some(function (x) { return (x.f >> 3) === (m.f >> 3); });
        if (!sameFile) dis = FILES[m.f & 7];
        else if (!sameRank) dis = String((m.f >> 3) + 1);
        else dis = sqName(m.f);
      }
      s = t.toUpperCase() + dis + (isCapture(m) ? 'x' : '') + sqName(m.t);
    }
    var nx = make(st, m);
    if (inCheck(nx)) s += legal(nx).length === 0 ? '#' : '+';
    return s;
  }
  function uci(m) { return sqName(m.f) + sqName(m.t) + (m.p || ''); }
  function findUci(st, u, list) {
    list = list || legal(st);
    for (var i = 0; i < list.length; i++) if (uci(list[i]) === u) return list[i];
    return null;
  }

  // ---- FEN ----
  function crValid(st) {
    var s = '', b = st.b;
    if (st.cr.indexOf('K') >= 0 && b[4] === 'wk' && b[7] === 'wr') s += 'K';
    if (st.cr.indexOf('Q') >= 0 && b[4] === 'wk' && b[0] === 'wr') s += 'Q';
    if (st.cr.indexOf('k') >= 0 && b[60] === 'bk' && b[63] === 'br') s += 'k';
    if (st.cr.indexOf('q') >= 0 && b[60] === 'bk' && b[56] === 'br') s += 'q';
    return s;
  }
  function toFEN(st) {
    var rows = [];
    for (var r = 7; r >= 0; r--) {
      var row = '', e = 0;
      for (var f = 0; f < 8; f++) {
        var p = st.b[r * 8 + f];
        if (!p) e++;
        else { if (e) { row += e; e = 0; } row += p[0] === 'w' ? p[1].toUpperCase() : p[1]; }
      }
      if (e) row += e;
      rows.push(row);
    }
    var cr = crValid(st);
    return rows.join('/') + ' ' + st.turn + ' ' + (cr || '-') + ' ' + (st.ep >= 0 ? sqName(st.ep) : '-') + ' ' + st.half + ' ' + st.full;
  }
  function fromFEN(fen) {
    var parts = fen.trim().split(/\s+/), b = new Array(64).fill(null), rows = parts[0].split('/');
    for (var i = 0; i < 8; i++) {
      var r = 7 - i, f = 0;
      for (var ch of rows[i]) {
        if (/\d/.test(ch)) f += +ch;
        else { b[r * 8 + f] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toLowerCase(); f++; }
      }
    }
    return { b: b, turn: parts[1] || 'w', cr: parts[2] && parts[2] !== '-' ? parts[2] : '', ep: parts[3] && parts[3] !== '-' ? nameSq(parts[3]) : -1, half: +parts[4] || 0, full: +parts[5] || 1 };
  }
  function key(st) {
    return st.b.map(function (p) { return p || '.'; }).join('') + st.turn + crValid(st) + (st.ep >= 0 ? st.ep : '');
  }
  // Can the real Stockfish analyse this position without choking?
  function engineSafe(st) {
    var cnt = {}, tot = 0;
    for (var i = 0; i < 64; i++) {
      var p = st.b[i]; if (!p) continue;
      cnt[p] = (cnt[p] || 0) + 1; tot++;
      if (p[1] === 'p' && ((i >> 3) === 0 || (i >> 3) === 7)) return false;
    }
    if (cnt.wk !== 1 || cnt.bk !== 1) return false;
    if (tot > 32) return false;
    for (var k in cnt) { if (k[1] === 'p' ? cnt[k] > 8 : cnt[k] > 10) return false; }
    // side not to move must not be capturable (king en prise)
    var o = opp(st.turn), ks = kingSquares(st.b, o)[0];
    if (attacked(st.b, ks, st.turn)) return false;
    return true;
  }

  // ---- status ----
  function insufficient(b) {
    var minors = [], i, p;
    for (i = 0; i < 64; i++) {
      p = b[i]; if (!p) continue;
      var t = p[1];
      if (t === 'p' || t === 'r' || t === 'q') return false;
      if (t === 'n' || t === 'b') minors.push({ t: t, sq: i, c: p[0] });
    }
    if (minors.length <= 1) return true;
    if (minors.every(function (m) { return m.t === 'b'; })) {
      var col = ((minors[0].sq >> 3) + (minors[0].sq & 7)) & 1;
      return minors.every(function (m) { return ((m.sq >> 3) + (m.sq & 7)) % 2 === col; });
    }
    return false;
  }
  function status(st, legalList) {
    legalList = legalList || legal(st);
    if (!legalList.length) {
      if (inCheck(st)) return { over: true, kind: 'checkmate', winner: opp(st.turn) };
      return { over: true, kind: 'stalemate', winner: null };
    }
    if (insufficient(st.b)) return { over: true, kind: 'insufficient', winner: null };
    if (st.half >= 100) return { over: true, kind: 'fifty', winner: null };
    return { over: false };
  }

  // ---- built-in search (fallback for sandbox positions & when Stockfish is unavailable) ----
  var CEN = []; for (var cs = 0; cs < 64; cs++) { var cf = cs & 7, cr2 = cs >> 3; CEN.push(Math.round(6 - (Math.abs(cf - 3.5) + Math.abs(cr2 - 3.5)) * 1.5)); }
  function evalSt(st) {
    var sc = 0, b = st.b;
    for (var i = 0; i < 64; i++) {
      var p = b[i]; if (!p) continue;
      var t = p[1], v = PV[t], r = i >> 3, c = p[0];
      var pos = 0;
      if (t === 'p') pos = (c === 'w' ? r - 1 : 6 - r) * 6 + (CEN[i] > 3 ? 4 : 0);
      else if (t === 'n' || t === 'b') pos = CEN[i] * 3;
      else if (t === 'q') pos = CEN[i];
      else if (t === 'k') pos = 0;
      else pos = (c === 'w' ? r === 6 : r === 1) ? 10 : 0;
      var tot = v + pos + (t === 'k' ? 30000 : 0);
      sc += c === 'w' ? tot : -tot;
    }
    return st.turn === 'w' ? sc : -sc;
  }
  var MATE = 100000;
  function orderMoves(st, ms) {
    var b = st.b;
    ms.forEach(function (m) {
      var s = 0;
      if (m.c) s += 10 * (PV[m.c[1]] || 400) - (PV[b[m.f][1]] || 0) / 10 + 1000;
      if (m.e === 2) s += 1050;
      if (m.p) s += 800;
      m.o = s;
    });
    ms.sort(function (a, c) { return c.o - a.o; });
    return ms;
  }
  var deadline = 0, nodes = 0, aborted = false;
  function qsearch(st, alpha, beta, qd) {
    var stand = evalSt(st);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (qd <= 0) return alpha;
    var ms = legal(st).filter(function (m) { return isCapture(m) || m.p; });
    orderMoves(st, ms);
    for (var i = 0; i < ms.length; i++) {
      var sc = -qsearch(make(st, ms[i]), -beta, -alpha, qd - 1);
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }
  function negamax(st, depth, alpha, beta, ply) {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) aborted = true;
    if (aborted) return 0;
    if (depth <= 0) return qsearch(st, alpha, beta, 3);
    var ms = legal(st);
    if (!ms.length) return inCheck(st) ? -MATE + ply : 0;
    orderMoves(st, ms);
    for (var i = 0; i < ms.length; i++) {
      var sc = -negamax(make(st, ms[i]), depth - 1, -beta, -alpha, ply + 1);
      if (aborted) return 0;
      if (sc > alpha) { alpha = sc; if (alpha >= beta) break; }
    }
    return alpha;
  }
  // returns [{move, cp|mate, depth}] best first, from side-to-move perspective
  function searchRoot(st, opts) {
    opts = opts || {};
    var maxD = opts.depth || 3, ms = legal(st), res = [], d, i;
    if (!ms.length) return [];
    deadline = Date.now() + (opts.ms || 700); aborted = false; nodes = 0;
    orderMoves(st, ms);
    var scores = ms.map(function () { return 0; }), done = 0;
    for (d = 1; d <= maxD; d++) {
      var cur = [];
      for (i = 0; i < ms.length; i++) {
        var sc = -negamax(make(st, ms[i]), d - 1, -MATE * 2, MATE * 2, 1);
        if (aborted) break;
        cur.push(sc);
      }
      if (aborted && d > 1) break;
      if (aborted && d === 1) { cur = scores; }
      scores = cur; done = d;
      // reorder by this depth's scores for next iteration
      var idx = ms.map(function (_, k) { return k; }).sort(function (a, c) { return scores[c] - scores[a]; });
      ms = idx.map(function (k) { return ms[k]; }); scores = idx.map(function (k) { return scores[k]; });
      if (aborted) break;
    }
    for (i = 0; i < ms.length; i++) {
      var s = scores[i], o = { move: ms[i], depth: done || 1 };
      if (Math.abs(s) > MATE - 200) { var n = Math.ceil((MATE - Math.abs(s)) / 2); o.mate = s > 0 ? n : -n; o.cp = null; }
      else o.cp = Math.round(s * 0.9);
      res.push(o);
    }
    return res;
  }

  var api = {
    FILES: FILES, sqName: sqName, nameSq: nameSq, PV: PV, startState: startState, cloneState: cloneState, opp: opp,
    attacked: attacked, inCheck: inCheck, kingSquares: kingSquares, legal: legal, make: make, san: san, uci: uci, findUci: findUci,
    toFEN: toFEN, fromFEN: fromFEN, key: key, engineSafe: engineSafe, status: status, isCapture: isCapture,
    searchRoot: searchRoot, applyBoard: applyBoard, insufficient: insufficient, evalSt: evalSt
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Chess = api;
})(typeof window !== 'undefined' ? window : this);
