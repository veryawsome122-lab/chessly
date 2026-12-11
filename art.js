/* Original vector art: pieces, bot portraits, icons. */
window.Art = (function () {
  var G = 'style="fill:var(--pf);stroke:var(--ps);stroke-width:2.4;stroke-linejoin:round"';
  var D = 'style="fill:none;stroke:var(--pd);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round"';
  var E = 'style="fill:var(--ps);stroke:none"';
  var base = '<rect x="27" y="78" width="46" height="9.5" rx="4.5"/>';
  var sym = {
    p: '<circle cx="50" cy="29" r="11.5"/><path d="M36 47 H64 L62 53 H38 Z"/><path d="M39 53 C39 63 35 71 32 78 H68 C65 71 61 63 61 53 Z"/>' + base,
    r: '<path d="M30 18 h11 v8 h4 v-8 h10 v8 h4 v-8 h11 v22 H30 Z"/><path d="M34 40 H66 L63 47 H37 Z"/><path d="M37 47 H63 L66 78 H34 Z"/>' + base + '<path d="M42 54 V70" ' + D + '/>',
    b: '<circle cx="50" cy="14" r="5"/><path d="M50 21 C65 31 69 43 60 53 C58 55 57 57 57 60 H43 C43 57 42 55 40 53 C31 43 35 31 50 21 Z"/><path d="M46 36 L55 45" ' + D + '/><rect x="37" y="60" width="26" height="7" rx="3.5"/><path d="M42 67 H58 L63 78 H37 Z"/>' + base,
    n: '<path d="M29 78 C29 67 33 60 41 54 C45 51 47 49 45 45 C40 47 35 50 31 54 C27 57 21 55 21 50 C21 44 27 34 35 27 C39 24 41 20 41 13 L49 19 C51 16 53 13 56 11 C57 17 59 20 63 22 C75 29 80 46 78 62 C77 70 76 74 76 78 Z"/><circle cx="47.5" cy="31" r="3" ' + E + '/><circle cx="26" cy="49.5" r="1.8" ' + E + '/><path d="M57 25 C66 32 69 44 67 58" ' + D + '/>' + base,
    q: '<path d="M25 33 L33 55 L38 30 L45 53 L50 25 L55 53 L62 30 L67 55 L75 33 L71 66 H29 Z"/><circle cx="25" cy="31" r="4.2"/><circle cx="38" cy="27" r="4.2"/><circle cx="50" cy="22" r="4.2"/><circle cx="62" cy="27" r="4.2"/><circle cx="75" cy="31" r="4.2"/><rect x="31" y="66" width="38" height="7" rx="3.5"/><path d="M36 73 H64 L68 78 H32 Z"/>' + base + '<path d="M40 52 L45 40 M60 52 L55 40" ' + D + '/>',
    k: '<path d="M47 6 H53 V12 H59 V18 H53 V24 H47 V18 H41 V12 H47 Z"/><path d="M25 46 C25 35 36 29 50 31 C64 29 75 35 75 46 C75 54 69 59 65 64 H35 C31 59 25 54 25 46 Z"/><path d="M50 32 V62" ' + D + '/><rect x="31" y="64" width="38" height="7" rx="3.5"/><path d="M36 71 H64 L68 78 H32 Z"/>' + base
  };
  var sprite = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>';
  Object.keys(sym).forEach(function (k) { sprite += '<symbol id="pc-' + k + '" viewBox="0 0 100 100"><g ' + G + '>' + sym[k] + '</g></symbol>'; });
  sprite += '</defs></svg>';
  var NAMES = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
  // Pieces are loaded from <PIECE_PATH>{color}{Piece}.svg, for example assets/pieces/wK.svg and bQ.svg.
  // Drop in any open-license set with those file names. Set window.PIECE_PATH before this script to change the folder.
  var PIECE_PATH = window.PIECE_PATH || 'assets/pieces/';
  function pieceFile(code) { return code[0] + code[1].toUpperCase() + '.svg'; }
  function pieceImg(code) {
    return '<img class="pimg" src="' + PIECE_PATH + pieceFile(code) + '" alt="" draggable="false" data-fb="' + code[1] + '">';
  }
  function pieceEl(code, extra) {
    return '<div class="pc ' + code[0] + (extra ? ' ' + extra : '') + '" data-code="' + code + '">' + pieceImg(code) + '</div>';
  }
  // Retarget an existing piece element to another piece (type or colour change).
  function setPiece(el, code) {
    el.className = 'pc ' + code[0]; el.dataset.code = code;
    var img = el.querySelector('img');
    if (img) { img.dataset.fb = code[1]; img.src = PIECE_PATH + pieceFile(code); }
    else { var u = el.querySelector('use'); if (u) u.setAttribute('href', '#pc-' + code[1]); }
  }
  // If a piece file is missing, swap in the built-in drawing so the board never shows a hole.
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && t.classList.contains('pimg')) {
      var wrap = document.createElement('div');
      wrap.innerHTML = '<svg viewBox="0 0 100 100"><use href="#pc-' + t.dataset.fb + '"/></svg>';
      t.replaceWith(wrap.firstChild);
    }
  }, true);
  // Standalone SVG text for one piece (used to generate the default files in assets/pieces).
  function standalone(code) {
    var w = code[0] === 'w', pf = w ? '#f7f7f5' : '#4e4b49', ps = w ? '#2f2d2b' : '#151413', pd = w ? '#7a7773' : '#a29e99';
    var body = ('<g ' + G + '>' + sym[code[1]] + '</g>').replace(/var\(--pf\)/g, pf).replace(/var\(--ps\)/g, ps).replace(/var\(--pd\)/g, pd);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">' + body + '</svg>\n';
  }

  // ---- bot portraits ----
  function portrait(a) {
    var s = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="' + a.bg + '"/>';
    s += '<circle cx="78" cy="22" r="26" fill="#fff" opacity=".08"/>';
    // shoulders
    s += '<path d="M8 100 C10 78 28 71 50 71 C72 71 90 78 92 100 Z" fill="' + a.shirt + '"/>';
    if (a.suit) s += '<path d="M42 72 L50 90 L58 72 Z" fill="#f3f3f3"/><path d="M48 76 H52 L54 98 H46 Z" fill="' + a.tie + '"/>';
    else if (a.hood) s += '<path d="M34 72 C38 82 62 82 66 72" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="3"/>';
    s += '<rect x="43" y="60" width="14" height="16" rx="5" fill="' + a.skinD + '"/>';
    // back hair (long styles)
    if (a.hair === 'bun') s += '<path d="M27 50 C24 70 30 78 34 80 L34 52 Z M73 50 C76 70 70 78 66 80 L66 52 Z" fill="' + a.hairC + '"/>';
    // ears + head
    s += '<circle cx="31" cy="49" r="4.5" fill="' + a.skinD + '"/><circle cx="69" cy="49" r="4.5" fill="' + a.skinD + '"/>';
    s += '<ellipse cx="50" cy="46" rx="19.5" ry="22" fill="' + a.skin + '"/>';
    // hair
    var hc = a.hairC;
    if (a.hair === 'messy') s += '<path d="M29 46 C23 24 38 13 52 15 C68 13 78 26 71 46 C70 36 64 28 52 28 C40 28 32 35 29 46 Z" fill="' + hc + '"/><path d="M33 22 L28 12 L40 18 Z M48 16 L52 6 L58 16 Z M64 20 L74 12 L72 24 Z" fill="' + hc + '"/>';
    if (a.hair === 'short') s += '<path d="M30 45 C27 25 40 19 50 19 C62 19 73 25 70 45 C67 33 59 29 50 29 C41 29 33 33 30 45 Z" fill="' + hc + '"/>';
    if (a.hair === 'curly') { [[33, 33], [43, 25], [55, 24], [66, 32], [29, 44], [71, 44], [50, 28]].forEach(function (p) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="10" fill="' + hc + '"/>'; }); }
    if (a.hair === 'bun') s += '<circle cx="50" cy="12" r="8.5" fill="' + hc + '"/><path d="M29 50 C26 24 40 17 50 17 C61 17 74 24 71 50 C70 37 62 30 50 30 C38 30 30 37 29 50 Z" fill="' + hc + '"/>';
    if (a.hair === 'slick') s += '<path d="M30 46 C26 22 42 15 53 16 C66 16 74 26 70 46 C67 34 58 26 46 26 C38 26 32 34 30 46 Z" fill="' + hc + '"/>';
    // eyes
    s += '<ellipse cx="42" cy="47" rx="3.6" ry="3.3" fill="#fff"/><ellipse cx="58" cy="47" rx="3.6" ry="3.3" fill="#fff"/>';
    s += '<circle cx="42.6" cy="47.4" r="2" fill="' + (a.eye || '#2a1f1a') + '"/><circle cx="58.6" cy="47.4" r="2" fill="' + (a.eye || '#2a1f1a') + '"/>';
    // brows
    var bw = a.brow === 'up' ? ['M37 40 Q42 37 47 40', 'M53 40 Q58 37 63 40'] : a.brow === 'stern' ? ['M37 39 L47 42', 'M63 39 L53 42'] : ['M37 41 Q42 39 47 41', 'M53 41 Q58 39 63 41'];
    s += '<path d="' + bw[0] + '" stroke="' + hc + '" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="' + bw[1] + '" stroke="' + hc + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    s += '<path d="M50 49 Q47 56 51 57" stroke="' + a.skinD + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
    if (a.freckles) { [[39, 54], [43, 56], [36, 56], [57, 56], [61, 54], [64, 56]].forEach(function (p) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1" fill="#b5602b"/>'; }); }
    // mouth
    if (a.mouth === 'grin') s += '<path d="M40 60 Q50 71 60 60 Z" fill="#fff" stroke="#7a2f2f" stroke-width="1.8" stroke-linejoin="round"/>';
    else if (a.mouth === 'smirk') s += '<path d="M42 62 Q50 65 59 59" stroke="#7a2f2f" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    else if (a.mouth === 'flat') s += '<path d="M43 62 H57" stroke="#7a2f2f" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    else s += '<path d="M42 60 Q50 67 58 60" stroke="#7a2f2f" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    if (a.beard) s += '<path d="M31 53 C32 75 68 75 69 53 C65 63 58 64 50 64 C42 64 35 63 31 53 Z" fill="' + hc + '" opacity=".95"/><path d="M42 61 Q50 58 58 61" stroke="' + hc + '" stroke-width="3" fill="none"/>';
    if (a.glasses) s += '<g fill="rgba(255,255,255,.12)" stroke="' + a.glasses + '" stroke-width="2.2"><circle cx="42" cy="47" r="6.4"/><circle cx="58" cy="47" r="6.4"/></g><path d="M48.4 46.5 H51.6" stroke="' + a.glasses + '" stroke-width="2.2"/>';
    s += '</svg>';
    return s;
  }
  function playerAvatar() {
    return '<svg viewBox="0 0 40 40"><rect width="40" height="40" fill="#5d5a57"/><g transform="translate(6 4) scale(.28)" class="pc w" style="--pf:#cfcdca;--ps:#8a8784"><g ' + G + '>' + sym.p + '</g></g></svg>';
  }
  function flagUS() {
    var s = '<svg viewBox="0 0 20 14" width="18" height="12" style="border-radius:2px"><rect width="20" height="14" fill="#fff"/>';
    for (var i = 0; i < 7; i++) s += '<rect y="' + (i * 2) + '" width="20" height="1.08" fill="#b22234"/>';
    return s + '<rect width="9" height="7.6" fill="#3c3b6e"/></svg>';
  }

  // ---- icons ----
  var I = {
    pawn: '<svg viewBox="0 0 100 100"><g class="pc w" style="--pf:#81b64c;--ps:#45753c"><g ' + G + '>' + sym.p + '</g></g></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M12 2.5c-2 0-3.5 1.5-3.5 3.4 0 1 .4 1.8 1.1 2.4C8.6 9 8 10.2 8 11.600c0 1.200.600 2.200 1.500 2.800L8 21.500h8l-1.500-7.100c.9-.6 1.500-1.600 1.500-2.800 0-1.400-.6-2.600-1.600-3.300.7-.6 1.100-1.400 1.100-2.400C15.500 4 14 2.500 12 2.500z" fill="#e0dcd6"/></svg>',
    puzzle: '<svg viewBox="0 0 24 24"><path d="M10 3h4v3a2 2 0 1 0 4 0h3v4h-3a2 2 0 1 0 0 4h3v7h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V3z" fill="#e8743b" transform="translate(-1 0) scale(1.02)"/></svg>',
    learn: '<svg viewBox="0 0 24 24"><path d="M12 4L1.500 9 12 14l8-3.800V16h2V9z" fill="#3d9be9"/><path d="M5 12.500V17c0 1.500 3.100 3 7 3s7-1.500 7-3v-4.500L12 16z" fill="#2a78bd"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.400 15a1.700 1.700 0 0 0 .3 1.800l.1.100a2 2 0 1 1-2.800 2.800l-.1-.1a1.700 1.700 0 0 0-1.800-.3 1.700 1.700 0 0 0-1 1.500V21a2 2 0 1 1-4 0v-.1a1.700 1.700 0 0 0-1.100-1.500 1.700 1.700 0 0 0-1.800.3l-.1.100a2 2 0 1 1-2.800-2.800l.1-.1a1.700 1.700 0 0 0 .3-1.800 1.700 1.700 0 0 0-1.500-1H3a2 2 0 1 1 0-4h.1a1.700 1.700 0 0 0 1.500-1.100 1.700 1.700 0 0 0-.3-1.800l-.1-.1a2 2 0 1 1 2.800-2.800l.1.100a1.700 1.700 0 0 0 1.800.3H9a1.700 1.700 0 0 0 1-1.500V3a2 2 0 1 1 4 0v.1a1.700 1.700 0 0 0 1 1.500 1.700 1.700 0 0 0 1.800-.3l.1-.1a2 2 0 1 1 2.800 2.800l-.1.100a1.700 1.700 0 0 0-.3 1.800V9a1.700 1.700 0 0 0 1.500 1H21a2 2 0 1 1 0 4h-.1a1.700 1.700 0 0 0-1.500 1z"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor"/><path d="M15.500 8.500a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    bolt: '<svg viewBox="0 0 48 48"><path d="M27 3L9 27h12l-4 18 22-26H26z" fill="#f4b73a" stroke="#c98a14" stroke-width="2" stroke-linejoin="round"/></svg>',
    bot: '<svg viewBox="0 0 48 48"><rect x="6" y="8" width="36" height="26" rx="4" fill="#c8d3de"/><rect x="10" y="12" width="28" height="18" rx="2" fill="#5fa7e8"/><circle cx="19" cy="19" r="2.500" fill="#14344f"/><circle cx="29" cy="19" r="2.500" fill="#14344f"/><path d="M17 25 Q24 30 31 25" stroke="#14344f" stroke-width="2.200" fill="none" stroke-linecap="round"/><rect x="18" y="35" width="12" height="4" fill="#9aa8b6"/><rect x="12" y="39" width="24" height="3.500" rx="1.700" fill="#c8d3de"/></svg>',
    coach: '<svg viewBox="0 0 48 48"><circle cx="24" cy="25" r="16" fill="#e0b28a"/><path d="M9 22 C9 8 39 8 39 22 C36 14 12 14 9 22Z" fill="#5a3b2a"/><path d="M12 30 C14 44 34 44 36 30 C32 36 16 36 12 30Z" fill="#6b4630"/><circle cx="18" cy="24" r="2" fill="#2a1f1a"/><circle cx="30" cy="24" r="2" fill="#2a1f1a"/><path d="M20 32 Q24 34 28 32" stroke="#7a3a2a" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    friend: '<svg viewBox="0 0 48 48"><circle cx="17" cy="16" r="7" fill="#e5b890"/><path d="M4 40 C4 28 30 28 30 40Z" fill="#81b64c"/><circle cx="33" cy="19" r="6" fill="#d4a47c"/><path d="M22 42 C22 31 46 31 46 42Z" fill="#3d9be9"/></svg>',
    medal: '<svg viewBox="0 0 48 48"><path d="M13 3h8l5 14h-8zM35 3h-8l-5 14h8z" fill="#5aa05a"/><circle cx="24" cy="30" r="13" fill="#f3b72f" stroke="#c78a10" stroke-width="2.500"/><path d="M24 22l2.500 5 5.500.8-4 3.900.9 5.500-4.900-2.600-4.900 2.600.9-5.500-4-3.900 5.500-.8z" fill="#fff3c4"/></svg>',
    dice: '<svg viewBox="0 0 48 48"><path d="M24 4l17 9v22l-17 9-17-9V13z" fill="#6aa83c"/><path d="M24 4l17 9-17 9-17-9z" fill="#8fcd58"/><path d="M24 22v22l-17-9V13z" fill="#4a8a2a"/><circle cx="24" cy="13" r="2" fill="#fff"/><circle cx="15" cy="30" r="2" fill="#fff"/><circle cx="31" cy="28" r="2" fill="#fff"/></svg>',
    chev: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 4l4 4 4-4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    first: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2.500v14H6zM19 5v14l-9.500-7z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 5v14L7 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l10-7z"/></svg>',
    last: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.500 5H18v14h-2.500zM5 5l9.500 7L5 19z"/></svg>',
    flip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v14M3 14l4 4 4-4M17 20V6M13 10l4-4 4 4"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h12l-2.500 4L17 12H5"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    draw: '<svg viewBox="0 0 24 24"><text x="12" y="18" text-anchor="middle" font-size="18" font-weight="800" fill="currentColor" font-family="Nunito Sans,Segoe UI,sans-serif">\u00bd</text></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    kingW: '<svg viewBox="0 0 100 100"><g class="pc w" style="--pf:#f7f7f5;--ps:#2f2d2b;--pd:#7a7773"><g ' + G + '>' + sym.k + '</g></g></svg>',
    kingB: '<svg viewBox="0 0 100 100"><g class="pc b" style="--pf:#4e4b49;--ps:#151413;--pd:#a29e99"><g ' + G + '>' + sym.k + '</g></g></svg>',
    kingH: '<svg viewBox="0 0 100 100"><defs><clipPath id="hc"><rect width="50" height="100"/></clipPath></defs><g class="pc w" style="--pf:#f7f7f5;--ps:#2f2d2b;--pd:#7a7773" clip-path="url(#hc)"><g ' + G + '>' + sym.k + '</g></g><g class="pc b" style="--pf:#4e4b49;--ps:#151413;--pd:#a29e99"><g ' + G + ' clip-path="url(#hc2)">' + sym.k + '</g></g></svg>'
  };
  // Half/half king for "random"
  I.kingH = '<svg viewBox="0 0 100 100"><defs><clipPath id="hcL"><rect x="0" y="0" width="50" height="100"/></clipPath><clipPath id="hcR"><rect x="50" y="0" width="50" height="100"/></clipPath></defs>' +
    '<g clip-path="url(#hcL)" style="--pf:#f7f7f5;--ps:#2f2d2b;--pd:#7a7773"><g ' + G + '>' + sym.k + '</g></g>' +
    '<g clip-path="url(#hcR)" style="--pf:#4e4b49;--ps:#151413;--pd:#a29e99"><g ' + G + '>' + sym.k + '</g></g></svg>';

  return { sprite: sprite, pieceEl: pieceEl, setPiece: setPiece, standalone: standalone, pieceFile: pieceFile, portrait: portrait, playerAvatar: playerAvatar, flagUS: flagUS, icons: I, NAMES: NAMES };
})();
