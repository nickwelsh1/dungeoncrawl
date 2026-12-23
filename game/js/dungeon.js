/* Random 10-room dungeon.
   Rooms sit in a 3 x 4 grid of 6 x 6 cells (two cells stay empty). Each room is 3-5
   squares wide and always inside squares 1-5 of its cell, so two neighbouring rooms
   always share a row or column and a straight corridor can join them. */
(function (root) {
  var AV = root.AV = root.AV || {};
  var R = AV.rng, T = AV.T;
  var COLS = 3, ROWS = 4, CELL = 6, W = COLS * CELL + 1, H = ROWS * CELL + 1;

  function neighbours(c) {
    var x = c % COLS, y = Math.floor(c / COLS), out = [];
    if (x > 0) out.push(c - 1);
    if (x < COLS - 1) out.push(c + 1);
    if (y > 0) out.push(c - COLS);
    if (y < ROWS - 1) out.push(c + COLS);
    return out;
  }

  /* links[c] = list of linked cells; returns steps from the start cell */
  function distances(links, start) {
    var d = {}, q = [start], c, i, n;
    d[start] = 0;
    while (q.length) {
      c = q.shift();
      for (i = 0; i < links[c].length; i++) {
        n = links[c][i];
        if (d[n] === undefined) { d[n] = d[c] + 1; q.push(n); }
      }
    }
    return d;
  }

  function layout(rng) {
    var cells = [], used = {}, links = {}, i, j, k, n, order = [];
    for (i = 0; i < COLS * ROWS; i++) order.push(i);
    R.shuffle(rng, order);
    for (i = 0; i < 10; i++) used[order[i]] = true;
    for (i = 0; i < COLS * ROWS; i++) if (used[i]) { cells.push(i); links[i] = []; }

    /* grow a random tree over the used cells */
    var inTree = {}, count = 1, edges = [], opts;
    inTree[cells[0]] = true;
    while (count < 10) {
      opts = [];
      for (i = 0; i < cells.length; i++) {
        if (!inTree[cells[i]]) continue;
        n = neighbours(cells[i]);
        for (j = 0; j < n.length; j++) if (used[n[j]] && !inTree[n[j]]) opts.push([cells[i], n[j]]);
      }
      if (!opts.length) return null; /* the used cells are not connected */
      k = R.pick(rng, opts);
      edges.push(k);
      links[k[0]].push(k[1]); links[k[1]].push(k[0]);
      inTree[k[1]] = true;
      count++;
    }

    /* the guardian sits in a dead end, far from the entrance */
    var leaves = [], d, far = 0, starts = [];
    for (i = 0; i < 10; i++) if (links[cells[i]].length === 1) leaves.push(cells[i]);
    var guardian = R.pick(rng, leaves);
    d = distances(links, guardian);
    for (i = 0; i < 10; i++) if (d[cells[i]] > far) far = d[cells[i]];
    if (far < 4) return null;
    for (i = 0; i < 10; i++) if (d[cells[i]] >= far - 1) starts.push(cells[i]);
    var entrance = R.pick(rng, starts);

    /* up to two loops, never into the guardian room */
    opts = [];
    for (i = 0; i < 10; i++) {
      n = neighbours(cells[i]);
      for (j = 0; j < n.length; j++) {
        if (n[j] > cells[i] && used[n[j]] && cells[i] !== guardian && n[j] !== guardian &&
            links[cells[i]].indexOf(n[j]) < 0) opts.push([cells[i], n[j]]);
      }
    }
    R.shuffle(rng, opts);
    for (i = 0; i < opts.length && i < 2; i++) {
      edges.push(opts[i]);
      links[opts[i][0]].push(opts[i][1]); links[opts[i][1]].push(opts[i][0]);
    }

    /* the key is as far from the entrance as possible */
    d = distances(links, entrance);
    var rest = [], best = -1, key = -1;
    R.shuffle(rng, cells);
    for (i = 0; i < 10; i++) {
      if (cells[i] === guardian || cells[i] === entrance) continue;
      if (d[cells[i]] > best) { best = d[cells[i]]; key = cells[i]; }
    }
    for (i = 0; i < 10; i++) {
      if (cells[i] !== guardian && cells[i] !== entrance && cells[i] !== key) rest.push(cells[i]);
    }
    var kinds = {};
    kinds[entrance] = 'entrance'; kinds[guardian] = 'guardian'; kinds[key] = 'key';
    kinds[rest[0]] = 'treasure'; kinds[rest[1]] = 'shrine';
    for (i = 2; i < rest.length; i++) kinds[rest[i]] = 'mixed';
    return { cells: cells, edges: edges, kinds: kinds, dist: d, guardian: guardian };
  }

  AV.generate = function (rng) {
    var L = null, i, j, x, y;
    while (!L) L = layout(rng);

    var t = [], roomAt = [], rooms = [], byCell = {};
    for (i = 0; i < W * H; i++) { t.push(T.WALL); roomAt.push(-1); }
    function idx(px, py) { return py * W + px; }

    for (i = 0; i < 10; i++) {
      var c = L.cells[i], kind = L.kinds[c];
      var low = kind === 'guardian' ? 4 : 3;
      var w = R.int(rng, low, 5), h = R.int(rng, low, 5);
      var r = {
        kind: kind, w: w, h: h, dist: L.dist[c],
        x: (c % COLS) * CELL + R.int(rng, 1, 6 - w),
        y: Math.floor(c / COLS) * CELL + R.int(rng, 1, 6 - h)
      };
      rooms.push(r);
      byCell[c] = r;
      for (y = r.y; y < r.y + h; y++) {
        for (x = r.x; x < r.x + w; x++) { t[idx(x, y)] = T.FLOOR; roomAt[idx(x, y)] = i; }
      }
      if (w === 5 && h === 5 && kind === 'mixed') {
        t[idx(r.x + 2, r.y + 2)] = T.WALL; /* pillar */
        roomAt[idx(r.x + 2, r.y + 2)] = -1;
      }
    }

    for (i = 0; i < L.edges.length; i++) {
      var e = L.edges[i], a = Math.min(e[0], e[1]), b = Math.max(e[0], e[1]);
      var A = byCell[a], B = byCell[b], door = T.FLOOR, p, at;
      if (a === L.guardian || b === L.guardian) door = T.SEALED;
      else if (R.chance(rng, 0.6)) door = T.DOOR;
      if (b === a + 1) {
        p = R.int(rng, Math.max(A.y, B.y), Math.min(A.y + A.h, B.y + B.h) - 1);
        for (x = A.x + A.w; x < B.x; x++) t[idx(x, p)] = T.FLOOR;
        at = idx((b % COLS) * CELL, p);
      } else {
        p = R.int(rng, Math.max(A.x, B.x), Math.min(A.x + A.w, B.x + B.w) - 1);
        for (y = A.y + A.h; y < B.y; y++) t[idx(p, y)] = T.FLOOR;
        at = idx(p, Math.floor(b / COLS) * CELL);
      }
      t[at] = door;
    }

    /* contents */
    var taken = {}, mons = [], items = [], traps = [], start = null, mixed = [];
    function inner(rm) {
      return { x: R.int(rng, rm.x + 1, rm.x + rm.w - 2), y: R.int(rng, rm.y + 1, rm.y + rm.h - 2) };
    }
    function spot(rm) {
      var free = [], sx, sy;
      for (sy = rm.y; sy < rm.y + rm.h; sy++) {
        for (sx = rm.x; sx < rm.x + rm.w; sx++) {
          if (t[idx(sx, sy)] === T.FLOOR && !taken[idx(sx, sy)]) free.push([sx, sy]);
        }
      }
      var f = R.pick(rng, free);
      taken[idx(f[0], f[1])] = true;
      return f;
    }
    function item(rm, k) { var s = spot(rm); items.push({ k: k, x: s[0], y: s[1] }); }
    function monster(rm, k) {
      var s = spot(rm);
      mons.push({ k: k, x: s[0], y: s[1], hp: AV.MONSTERS[k].hp, awake: false, wait: 0, wind: 0 });
    }
    function trap(rm) { var s = spot(rm); traps.push({ x: s[0], y: s[1] }); }
    function byDepth(dist) {
      if (dist <= 1) return R.pick(rng, ['rat', 'rat', 'goblin']);
      if (dist <= 3) return R.pick(rng, ['rat', 'goblin', 'goblin', 'bones']);
      return R.pick(rng, ['goblin', 'bones', 'bones', 'shambler']);
    }

    for (i = 0; i < 10; i++) {
      var rm = rooms[i], f;
      if (rm.kind === 'entrance') {
        f = inner(rm);
        t[idx(f.x, f.y)] = T.STAIRS;
        /* begin beside the stairs, facing the longest view */
        var bestLen = -1;
        for (j = 0; j < 4; j++) {
          var n = 0, vx = f.x + AV.DX[j], vy = f.y + AV.DY[j];
          while (t[idx(vx, vy)] !== T.WALL && n < 9) { n++; vx += AV.DX[j]; vy += AV.DY[j]; }
          if (n > bestLen) { bestLen = n; start = { x: f.x + AV.DX[j], y: f.y + AV.DY[j], d: j }; }
        }
      } else if (rm.kind === 'shrine') {
        f = inner(rm);
        t[idx(f.x, f.y)] = T.SHRINE;
        item(rm, 'potion');
      } else if (rm.kind === 'key') {
        item(rm, 'key'); monster(rm, 'bones'); trap(rm);
      } else if (rm.kind === 'treasure') {
        item(rm, 'gold'); item(rm, 'gold'); item(rm, 'armour');
        monster(rm, byDepth(rm.dist + 1));
      } else if (rm.kind === 'guardian') {
        monster(rm, 'warden');
      } else {
        mixed.push(rm);
      }
    }
    R.shuffle(rng, mixed);
    for (i = 0; i < mixed.length; i++) {
      monster(mixed[i], byDepth(mixed[i].dist));
      if (i === 0) item(mixed[i], 'weapon');
      if (i === 1 || i === 2) item(mixed[i], 'potion');
      if (i >= 3) monster(mixed[i], 'rat');
      if (i >= 3) trap(mixed[i]);
      item(mixed[i], 'gold');
    }
    return { w: W, h: H, t: t, roomAt: roomAt, rooms: rooms, mons: mons, items: items, traps: traps, start: start };
  };
})(typeof window !== 'undefined' ? window : global);
