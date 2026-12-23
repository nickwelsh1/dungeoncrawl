/* Screens, buttons, layout and saving. */
(function () {
  var AV = window.AV, KEY = 'ashenvault1';
  var S = null, screenName = 'title', helpFrom = 'title', mapOn = false, seed = 0, typed = '', memory = null;
  var sf = null;
  var ratio = 1, viewScale = 1;
  var SCREENS = ['title', 'heroes', 'seed', 'help', 'play', 'menu', 'end'];
  var PAD = [
    ['left', '', 'Turn left'], ['fwd', '', 'Forward'], ['right', '', 'Turn right'], ['attack', 'Attack'],
    ['sl', '', 'Step left'], ['back', '', 'Step back'], ['sr', '', 'Step right'], ['skill', 'Skill'],
    ['use', 'Use'], ['potion', 'Potion'], ['map', 'Map'], ['menu', 'Menu']
  ];
  var padButtons = {};

  function $(id) { return document.getElementById(id); }
  function on(id, fn) { $(id).onclick = fn; }

  /* screen dots per CSS pixel. Kobo's browser enlarges pages but still reports 1,
     which would blur the pictures, so work it out from the screen width there. */
  function pixelRatio() {
    var r = window.devicePixelRatio || 1;
    var ww = document.documentElement.clientWidth || window.innerWidth;
    if (r === 1 && /Kobo/.test(navigator.userAgent) && screen.width > ww) return screen.width / ww;
    return r;
  }

  /* saving: falls back to memory where the browser blocks storage */
  function save() {
    memory = S && !S.over ? JSON.stringify(S) : null;
    try {
      if (memory) localStorage.setItem(KEY, memory); else localStorage.removeItem(KEY);
    } catch (e) { /* storage unavailable */ }
  }
  function load() {
    var text = null, data;
    try { text = localStorage.getItem(KEY); } catch (e) { /* storage unavailable */ }
    try {
      data = JSON.parse(text || memory);
      return data && data.v === 1 && AV.HEROES[data.hero] ? data : null;
    } catch (e2) { return null; }
  }

  /* pick a dot size and dot count that fill the space with a 4:3 picture */
  function fit(cssW, cssH) {
    var px = Math.min(cssW, cssH * 4 / 3) * ratio, w;
    viewScale = Math.max(1, Math.round(px / 260));
    w = Math.floor(px / viewScale / 4) * 4;
    if (!sf || sf.w !== w) sf = new AV.Surface(w, w * 3 / 4);
  }

  /* layout: view above the buttons on tall screens, beside them on wide ones */
  function layout() {
    var ww = document.documentElement.clientWidth || window.innerWidth;
    var wh = window.innerHeight || document.documentElement.clientHeight;
    var wide = ww > wh * 1.1, w, h = wh, em, i, vw, vh, left, top, pw, bh, bw, stat, log, st, icon;
    ratio = pixelRatio();
    w = wide ? Math.min(ww, wh * 2) : Math.min(ww, wh);
    em = wide ? Math.min(w / 42, h / 20) : Math.min(w / 21, h / 32);
    em = Math.max(11, Math.floor(em));
    document.body.style.fontSize = em + 'px';
    document.body.className = wide ? 'wide' : '';
    $('app').style.width = Math.floor(w) + 'px';
    $('play').style.height = h + 'px';

    stat = Math.round(em * 3.1);
    log = Math.round(em * 5.5);
    vw = wide ? w * 0.55 : w;
    vh = wide ? h - stat - log : Math.min(h * 0.46, h - stat - log - em * 9);
    fit(vw, vh);
    vh = sf.h * viewScale / ratio;

    function place(id, x, y, cw, ch) {
      st = $(id).style;
      st.left = Math.round(x) + 'px'; st.top = Math.round(y) + 'px';
      if (cw) { st.width = Math.floor(cw) + 'px'; st.height = Math.floor(ch) + 'px'; }
    }
    place('status', 0, 0, vw, stat);
    place('view', (vw - sf.w * viewScale / ratio) / 2, stat);
    place('log', 0, stat + vh + em * 0.2, vw, log);
    left = wide ? vw : 0;
    top = wide ? 0 : stat + vh + log;
    pw = w - left;
    var gap = Math.round(em * 0.25);
    bh = Math.min((h - top) / 3, em * (wide ? 6 : 5));
    bw = pw / 4;
    place('pad', left, wide ? (h - bh * 3) / 2 : h - bh * 3, pw, bh * 3);
    for (i = 0; i < PAD.length; i++) {
      st = padButtons[PAD[i][0]].style;
      st.left = Math.round((i % 4) * bw + gap) + 'px';
      st.top = Math.round(Math.floor(i / 4) * bh + gap / 2) + 'px';
      st.width = Math.floor(bw - gap * 2) + 'px';
      st.height = Math.floor(bh - gap) + 'px';
      if (PAD[i][2]) {
        icon = padButtons[PAD[i][0]].firstChild;
        var k = Math.max(1, Math.round(ratio)), n = Math.round(Math.min(bw, bh) * 0.5 * ratio / k);
        var ic = new AV.Surface(n, n);
        ic.art(PAD[i][0], n / 2, n, n);
        AV.show(ic, icon, k, ratio);
      }
    }
  }

  function show(name) {
    screenName = name;
    for (var i = 0; i < SCREENS.length; i++) $(SCREENS[i]).style.display = SCREENS[i] === name ? 'block' : 'none';
    window.scrollTo(0, 0);
    if (name === 'title') drawTitle();
    if (name === 'play') { layout(); draw(); }
  }

  /* a staged scene, using the real dungeon renderer */
  function drawTitle() {
    var W = 9, t = [], i, scene, em = parseFloat(document.body.style.fontSize);
    for (i = 0; i < W * W; i++) t.push(1);
    for (i = 1; i < 8; i++) t[i * W + 4] = 0;
    t[5 * W + 3] = t[5 * W + 5] = 0;
    t[3 * W + 3] = t[3 * W + 5] = 0;
    scene = {
      w: W, h: W, t: t, x: 4, y: 7, d: 0, hero: '', traps: [],
      items: [], mons: [{ k: 'warden', x: 4, y: 5 }]
    };
    if (document.body.className) fit($('app').clientWidth * 0.52, window.innerHeight - em * 7);
    else fit($('app').clientWidth - em, window.innerHeight * 0.42);
    AV.drawView(sf, scene);
    AV.show(sf, $('titleArt'), viewScale, ratio);
    $('bContinue').style.display = load() ? 'block' : 'none';
  }

  function portrait(canvas, name, cssSize) {
    var p = new AV.Surface(100, 100), k = Math.max(1, Math.round(cssSize * ratio / 100));
    p.art(name, 50, 98, 92);
    AV.show(p, canvas, k, ratio);
  }

  function buildHeroes() {
    var box = $('heroList'), i, b, h, c, em = parseFloat(document.body.style.fontSize);
    box.innerHTML = '';
    for (i = 0; i < AV.HERO_IDS.length; i++) {
      h = AV.HEROES[AV.HERO_IDS[i]];
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'hero';
      b.innerHTML = '<b>' + h.name + '</b><small>Health ' + h.hp + ' &nbsp; Damage ' + h.atk[0] + '-' + h.atk[1] +
        '</small><small>' + h.blurb + '</small><small>' + h.skillText + ' (' + h.uses + ' uses)</small>';
      c = document.createElement('canvas');
      b.insertBefore(c, b.firstChild);
      portrait(c, AV.HERO_IDS[i], em * 5.5);
      b.onclick = (function (id) { return function () { begin(id); }; })(AV.HERO_IDS[i]);
      box.appendChild(b);
    }
    show('heroes');
  }

  function begin(id) {
    S = AV.newGame(seed, id);
    mapOn = false;
    save();
    show('play');
  }
  function randomSeed() { return 1 + Math.floor(Math.random() * 999999); }

  function draw() {
    var h = AV.HEROES[S.hero], m, i, x = S.x, y = S.y, html = '', t, foe = null, M, here = AV.itemsHere(S), used;
    if (mapOn) AV.drawMap(sf, S); else AV.drawView(sf, S);
    AV.show(sf, $('view'), viewScale, ratio);

    $('status').innerHTML = '<table><tr><td>' + h.name + ' <span class="bar"><span style="width:' +
      Math.round(100 * S.hp / S.max) + '%"></span></span> ' + S.hp + '/' + S.max +
      '</td><td class="r">Facing ' + ['North', 'East', 'South', 'West'][S.d] + '</td></tr><tr><td>Gold ' + S.gold +
      (S.key ? ' &middot; Key' : '') + (S.crown ? ' &middot; Crown' : '') +
      (S.weapon ? ' &middot; +2 dmg' : '') + '</td><td class="r">Armour ' + S.def + '</td></tr></table>';

    if (mapOn) {
      html = '<div>Arrow: you &middot; Boxes: doors &middot; Thick box: sealed</div><div>Small squares: items &middot; Steps: way out</div>';
    } else {
      for (i = 0; i < 4 && !foe; i++) {
        x += AV.DX[S.d]; y += AV.DY[S.d];
        t = AV.tile(S, x, y);
        if (t !== AV.T.FLOOR && t !== AV.T.OPEN) break;
        foe = AV.monAt(S, x, y);
      }
      if (foe) {
        M = AV.MONSTERS[foe.k];
        html += '<div class="foe">' + M.name + ' ' + foe.hp + '/' + M.hp + (foe.awake ? '' : ' (asleep)') + '</div>';
      }
      m = AV.threats(S);
      if (m.length) html += '<div class="foe">Foe ' + m.join(', ') + '!</div>';
      used = (foe ? 1 : 0) + (m.length ? 1 : 0) + (here ? 1 : 0);
      if (here) html += '<div class="foe">Here: ' + here + '</div>';
      for (i = Math.max(0, S.msgs.length - (4 - used)); i < S.msgs.length; i++) {
        html += '<div>' + S.msgs[i] + '</div>';
      }
    }
    $('log').innerHTML = html;
    padButtons.use.innerHTML = here ? 'Take' : 'Use';
    padButtons.skill.innerHTML = h.skill + ' ' + S.uses;
    padButtons.skill.className = S.uses ? '' : 'off';
    padButtons.potion.innerHTML = 'Potion ' + S.pot;
    padButtons.potion.className = S.pot ? '' : 'off';
    padButtons.map.innerHTML = mapOn ? 'Close' : 'Map';
  }

  function finish() {
    var h = AV.HEROES[S.hero], won = S.over === 'win';
    $('endTitle').innerHTML = won ? 'The Crown is yours' : 'You have fallen';
    $('endText').innerHTML = (won ? 'The ' + h.name + ' climbs into daylight.' : 'The ' + h.name + ' was slain by ' + S.cause + '.') +
      '<br>Gold ' + S.gold + ' &middot; Foes slain ' + S.kills + ' &middot; Turns ' + S.turn + '<br>Dungeon number ' + S.seed;
    show('end');
    portrait($('endArt'), won ? 'crown' : 'bones', parseFloat(document.body.style.fontSize) * 11);
  }

  function command(cmd) {
    if (screenName !== 'play') return;
    if (cmd === 'menu') {
      $('menuInfo').innerHTML = 'Dungeon number ' + S.seed + ' &middot; Turn ' + S.turn;
      show('menu');
      return;
    }
    if (cmd === 'map') { mapOn = !mapOn; draw(); return; }
    mapOn = false;
    AV.act(S, cmd);
    save();
    if (S.over) finish(); else draw();
  }

  function flash() {
    var f = $('flash');
    f.style.background = '#000';
    f.style.display = 'block';
    setTimeout(function () { f.style.background = '#fff'; }, 500);
    setTimeout(function () { f.style.display = 'none'; }, 1000);
  }

  function drawSeed() { $('seedValue').innerHTML = typed || '&nbsp;'; }

  (function build() {
    var i, b, keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Del'];
    for (i = 0; i < PAD.length; i++) {
      b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = PAD[i][1] || '';
      if (PAD[i][2]) { b.appendChild(document.createElement('canvas')); b.setAttribute('aria-label', PAD[i][2]); }
      b.onclick = (function (c) { return function () { command(c); }; })(PAD[i][0]);
      padButtons[PAD[i][0]] = b;
      $('pad').appendChild(b);
    }
    for (i = 0; i < keys.length; i++) {
      b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = keys[i];
      b.onclick = (function (k) {
        return function () {
          if (k === 'Clear') typed = '';
          else if (k === 'Del') typed = typed.slice(0, -1);
          else if (typed.length < 6) typed += k;
          drawSeed();
        };
      })(keys[i]);
      $('seedKeys').appendChild(b);
    }
  })();

  on('bContinue', function () { S = load(); mapOn = false; show(S ? 'play' : 'title'); });
  on('bNew', function () { seed = randomSeed(); buildHeroes(); });
  on('bSeed', function () { typed = ''; drawSeed(); show('seed'); });
  on('bSeedOk', function () { seed = parseInt(typed, 10) || randomSeed(); buildHeroes(); });
  on('bSeedBack', function () { show('title'); });
  on('bHeroBack', function () { show('title'); });
  on('bHelp', function () { helpFrom = 'title'; show('help'); });
  on('bMenuHelp', function () { helpFrom = 'menu'; show('help'); });
  on('bHelpBack', function () { show(helpFrom); });
  on('bResume', function () { show('play'); });
  on('bRefresh', function () { show('play'); flash(); });
  on('bQuit', function () { show('title'); });
  on('bAgain', function () { seed = randomSeed(); buildHeroes(); });
  on('bSame', function () { seed = S.seed; buildHeroes(); });
  on('bEndTitle', function () { show('title'); });

  document.onkeydown = function (e) {
    var k, map = {
      38: 'fwd', 87: 'fwd', 40: 'back', 83: 'back', 37: 'left', 81: 'left', 39: 'right', 69: 'right',
      65: 'sl', 68: 'sr', 32: 'attack', 70: 'skill', 80: 'potion', 85: 'use', 77: 'map', 27: 'menu'
    };
    e = e || window.event;
    if (e.ctrlKey || e.altKey || e.metaKey || screenName !== 'play') return true;
    k = map[e.keyCode];
    if (!k) return true;
    command(k);
    return false;
  };

  window.onresize = function () {
    layout();
    if (screenName === 'heroes') buildHeroes();
    else if (screenName === 'play') draw();
    else if (screenName === 'title') drawTitle();
  };

  layout();
  show('title');
})();
