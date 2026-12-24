/* Run with: node tests/test.js */
var assert = require('assert');
['rng', 'data', 'dungeon', 'rules', 'art', 'view'].forEach(function (f) { require('../game/js/' + f + '.js'); });
var AV = global.AV, T = AV.T;

/* squares reachable from the start; the sealed door opens only if withKey is set */
function reach(S, withKey) {
  var seen = {}, q = [S.y * S.w + S.x], c, i, n, t;
  seen[q[0]] = true;
  while (q.length) {
    c = q.pop();
    for (i = 0; i < 4; i++) {
      n = c + AV.DX[i] + AV.DY[i] * S.w;
      t = S.t[n];
      if (seen[n] || t === T.WALL || t === T.STAIRS || t === T.SHRINE || (t === T.SEALED && !withKey)) continue;
      seen[n] = true;
      q.push(n);
    }
  }
  return seen;
}

function testDungeons() {
  for (var seed = 1; seed <= 1000; seed++) {
    var S = AV.newGame(seed, 'warrior'), before = reach(S, false), after = reach(S, true), i, x;
    assert.strictEqual(S.rooms.length, 10, 'rooms, seed ' + seed);
    assert.strictEqual(S.t.filter(function (t) { return t === T.SEALED; }).length, 1);
    S.t.forEach(function (t, c) { if (t === T.FLOOR || t === T.DOOR) assert(after[c], 'unreachable, seed ' + seed); });
    for (i = 0; i < S.w; i++) assert(S.t[i] === T.WALL && S.t[(S.h - 1) * S.w + i] === T.WALL);
    for (i = 0; i < S.h; i++) assert(S.t[i * S.w] === T.WALL && S.t[i * S.w + S.w - 1] === T.WALL);
    S.items.forEach(function (it) { assert(before[it.y * S.w + it.x], it.k + ' locked away, seed ' + seed); });
    assert.strictEqual(S.items.filter(function (it) { return it.k === 'key'; }).length, 1);
    x = S.mons.filter(function (m) { return m.k === 'warden'; });
    assert.strictEqual(x.length, 1);
    assert(!before[x[0].y * S.w + x[0].x], 'warden not sealed, seed ' + seed);
    assert.strictEqual(JSON.stringify(S), JSON.stringify(AV.newGame(seed, 'warrior')), 'same seed, same dungeon');
  }
  console.log('ok  1000 dungeons: 10 rooms, all reachable, key before sealed door');
}

/* A simple player: loots everything, then key, Warden, crown, stairs. */
function step(S, goal) { /* first direction of a shortest path to goal(square) */
  var from = {}, q = [S.y * S.w + S.x], c, i, n, t, head = 0;
  from[q[0]] = -1;
  while (head < q.length) {
    c = q[head++];
    for (i = 0; i < 4; i++) {
      n = c + AV.DX[i] + AV.DY[i] * S.w;
      t = S.t[n];
      if (from[n] !== undefined || t === T.WALL || (t === T.SEALED && !S.key)) continue;
      from[n] = from[c] < 0 ? i : from[c];
      if (goal(n)) return from[n];
      if (t !== T.STAIRS && t !== T.SHRINE) q.push(n);
    }
  }
  return -1;
}
function face(S, d) { while (S.d !== d) AV.act(S, 'right'); }
function play(seed, hero) {
  var S = AV.newGame(seed, hero), n = 0, i, m, d, foe, foeDir;
  while (!S.over && n++ < 3000) {
    if (AV.itemsHere(S)) { AV.act(S, 'use'); continue; }
    foe = null;
    for (i = 0; i < 4; i++) {
      m = AV.monAt(S, S.x + AV.DX[i], S.y + AV.DY[i]);
      if (m && (!foe || m.hp < foe.hp)) { foe = m; foeDir = i; }
    }
    if (foe && foe.wind) {
      face(S, foeDir);
      var b = (foeDir + 2) % 4, t = AV.tile(S, S.x + AV.DX[b], S.y + AV.DY[b]);
      if ((t === T.FLOOR || t === T.OPEN) && !AV.monAt(S, S.x + AV.DX[b], S.y + AV.DY[b])) { AV.act(S, 'back'); continue; }
    }
    if (S.hp < S.max * 0.45) {
      if (hero === 'cleric' && S.uses) { AV.act(S, 'skill'); continue; }
      if (S.pot) { AV.act(S, 'potion'); continue; }
      if (!S.prayed && !foe) {
        d = step(S, function (c) { return S.t[c] === T.SHRINE; });
        if (d >= 0) { face(S, d); AV.act(S, 'fwd'); continue; }
      }
    }
    if (foe) {
      face(S, foeDir);
      if (hero === 'rogue' && S.uses && !S.vanish && foe.hp > 10) AV.act(S, 'skill');
      else if ((hero === 'warrior' || hero === 'wizard') && S.uses && foe.hp > 6) AV.act(S, 'skill');
      else AV.act(S, 'attack');
      continue;
    }
    if (hero === 'wizard' && S.uses > 2) {
      var shot = false;
      for (d = 0; d < 4 && !shot; d++) {
        for (i = 1; i <= 4; i++) {
          var c = AV.tile(S, S.x + AV.DX[d] * i, S.y + AV.DY[d] * i);
          if (c !== T.FLOOR && c !== T.OPEN) break;
          if (AV.monAt(S, S.x + AV.DX[d] * i, S.y + AV.DY[d] * i)) { shot = true; face(S, d); AV.act(S, 'skill'); break; }
        }
      }
      if (shot) continue;
    }
    if (S.crown) d = step(S, function (c) { return S.t[c] === T.STAIRS; });
    else {
      d = step(S, function (c) { return S.items.some(function (it) { return it.y * S.w + it.x === c; }); });
      if (d < 0 && !S.prayed && S.hp < S.max * 0.8) d = step(S, function (c) { return S.t[c] === T.SHRINE; });
      if (d < 0) d = step(S, function (c) { return S.mons.some(function (m) { return m.k === 'warden' && m.y * S.w + m.x === c; }); });
    }
    assert(d >= 0, 'stuck: seed ' + seed + ' ' + hero);
    face(S, d);
    AV.act(S, 'fwd');
    assert(S.hp >= 0 && S.hp <= S.max && S.uses >= 0 && S.uses <= S.maxUses && S.pot >= 0);
  }
  assert(S.over, 'never ended: seed ' + seed + ' ' + hero);
  return S;
}

function testRuns() {
  var bad = [];
  AV.HERO_IDS.forEach(function (hero) {
    var wins = 0, turns = 0, N = 400, seed, S;
    for (seed = 1; seed <= N; seed++) {
      S = play(seed, hero);
      if (S.over === 'win') { wins++; turns += S.turn; }
    }
    console.log('    ' + hero + ': wins ' + Math.round(100 * wins / N) + '%, about ' + Math.round(turns / Math.max(1, wins)) + ' turns');
    if (wins < N * 0.6 || wins > N * 0.95) bad.push(hero);
  });
  assert(!bad.length, 'out of balance: ' + bad.join(', '));
  console.log('ok  every hero can win, none always wins');
}

function testTraps() {
  var S = AV.newGame(5, 'warrior'), d, x, y, m;
  for (d = 0; d < 4; d++) {
    x = S.x + AV.DX[d]; y = S.y + AV.DY[d];
    if (AV.tile(S, x, y) === T.FLOOR && AV.tile(S, x + AV.DX[d], y + AV.DY[d]) === T.FLOOR) break;
  }
  assert(d < 4, 'no straight run from the start');
  m = { k: 'rat', x: x + AV.DX[d], y: y + AV.DY[d], hp: 1, awake: true, wait: 0, wind: 0 };
  S.mons = [m];
  S.traps = [{ x: x, y: y }];
  AV.act(S, 'use');
  assert.strictEqual(S.mons.length, 0, 'trap kills the foe');
  assert.strictEqual(S.traps.length, 0, 'trap is used up');
  assert.deepStrictEqual(S.corpses, [{ k: 'rat', x: x, y: y }]);
  console.log('ok  traps hurt foes, and the dead leave a corpse');
}

function testDoors() {
  ['rat', 'bones'].forEach(function (kind) {
    var S = AV.newGame(5, 'warrior'), i, door;
    /* a corridor: hero, door, one square, foe */
    for (i = 0; i < S.t.length; i++) S.t[i] = T.WALL;
    for (i = 1; i <= 4; i++) S.t[S.w + i] = T.FLOOR;
    door = S.w + 2;
    S.t[door] = T.OPEN; S.x = 1; S.y = 1; S.d = 1; S.items = []; S.traps = [];
    S.mons = [{ k: kind, x: 4, y: 1, hp: 9, awake: true, wait: 0, wind: 0 }];
    AV.act(S, 'use');
    assert.strictEqual(S.t[door], T.DOOR, 'the door closes');
    for (i = 0; i < 4; i++) { S.d = 0; AV.act(S, 'use'); }
    assert.strictEqual(S.t[door], kind === 'rat' ? T.DOOR : T.OPEN, kind + ' and the door');
  });
  console.log('ok  closed doors stop rats, not foes with hands');
}

function testSave() {
  var A = AV.newGame(77, 'cleric'), B, i, cmds = ['fwd', 'sl', 'fwd', 'right', 'fwd', 'use', 'sr', 'fwd', 'back'];
  for (i = 0; i < 40; i++) AV.act(A, cmds[i % 9]);
  B = JSON.parse(JSON.stringify(A));
  for (i = 0; i < 60; i++) { AV.act(A, cmds[i % 9]); AV.act(B, cmds[i % 9]); }
  assert.strictEqual(JSON.stringify(A), JSON.stringify(B));
  console.log('ok  a saved game continues identically');
}

function testDrawing() {
  var sizes = [[240, 180], [388, 291]], t0 = Date.now(), n = 0;
  sizes.forEach(function (z) {
    var sf = new AV.Surface(z[0], z[1]);
    for (var seed = 1; seed <= 15; seed++) {
      var S = AV.newGame(seed, 'rogue');
      for (S.d = 0; S.d < 4; S.d++) { AV.drawView(sf, S); AV.drawMap(sf, S); n += 2; }
      assert.strictEqual(sf.px.length, z[0] * z[1]);
      assert(sf.px.every(function (p) { return p === 0 || p === 1; }), 'only black and white');
    }
  });
  console.log('ok  ' + n + ' pictures drawn, ' + ((Date.now() - t0) / n).toFixed(1) + ' ms each');
}

if (require.main === module) {
  testDungeons();
  testDrawing();
  testTraps();
  testDoors();
  testSave();
  testRuns();
}
module.exports = { play: play };
