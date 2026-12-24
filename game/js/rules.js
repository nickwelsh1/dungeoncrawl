/* Game rules. The whole game is one plain object S, so saving is just JSON. */
(function (root) {
  var AV = root.AV = root.AV || {};
  var R = AV.rng, T = AV.T, DX = AV.DX, DY = AV.DY;

  function tile(S, x, y) {
    if (x < 0 || y < 0 || x >= S.w || y >= S.h) return T.WALL;
    return S.t[y * S.w + x];
  }
  function walkable(t) { return t === T.FLOOR || t === T.OPEN; }
  function monAt(S, x, y) {
    for (var i = 0; i < S.mons.length; i++) if (S.mons[i].x === x && S.mons[i].y === y) return S.mons[i];
    return null;
  }
  function say(S, m) { S.msgs.push(m); }

  AV.newGame = function (seed, heroId) {
    var h = AV.HEROES[heroId], rng = R.make(seed), D = AV.generate(rng), S, i;
    S = {
      v: 1, seed: seed, rng: rng, hero: heroId,
      hp: h.hp, max: h.hp, atk: h.atk.slice(0), def: h.def, uses: h.uses, maxUses: h.uses,
      pot: 1, gold: 0, kills: 0, turn: 0, vanish: 0, vanishHit: 0,
      key: false, crown: false, weapon: false, armour: false, prayed: false,
      x: D.start.x, y: D.start.y, d: D.start.d, over: '',
      w: D.w, h: D.h, t: D.t, roomAt: D.roomAt, rooms: D.rooms,
      mons: D.mons, items: D.items, traps: D.traps, corpses: [], seen: [],
      msgs: ['You enter the Ashen Vault.', 'Find the key, slay the Warden,', 'and bring back the Ember Crown.']
    };
    for (i = 0; i < S.w * S.h; i++) S.seen.push(0);
    look(S);
    return S;
  };

  /* mark what the hero can see, for the map */
  function mark(S, x, y) {
    if (x >= 0 && y >= 0 && x < S.w && y < S.h) S.seen[y * S.w + x] = 1;
  }
  function look(S) {
    var x, y, i, r = S.roomAt[S.y * S.w + S.x], rm, side = (S.d + 1) % 4;
    for (y = -1; y <= 1; y++) for (x = -1; x <= 1; x++) mark(S, S.x + x, S.y + y);
    if (r >= 0) {
      rm = S.rooms[r];
      for (y = rm.y - 1; y <= rm.y + rm.h; y++) for (x = rm.x - 1; x <= rm.x + rm.w; x++) mark(S, x, y);
    }
    x = S.x; y = S.y;
    for (i = 0; i < 5; i++) {
      x += DX[S.d]; y += DY[S.d];
      mark(S, x, y); mark(S, x + DX[side], y + DY[side]); mark(S, x - DX[side], y - DY[side]);
      var t = tile(S, x, y);
      if (t === T.WALL || t === T.DOOR || t === T.SEALED) break;
    }
  }

  /* walking distance from the hero to every square; -1 where there is no way */
  function distMap(S, tx, ty, doors) {
    var d = [], q = [ty * S.w + tx], i, c, n, head = 0;
    for (i = 0; i < S.w * S.h; i++) d.push(-1);
    d[q[0]] = 0;
    while (head < q.length) {
      c = q[head++];
      for (i = 0; i < 4; i++) {
        n = c + DX[i] + DY[i] * S.w;
        if (d[n] < 0 && (walkable(S.t[n]) || (doors && S.t[n] === T.DOOR))) { d[n] = d[c] + 1; q.push(n); }
      }
    }
    return d;
  }
  AV.distMap = distMap;

  function hurtMonster(S, m, dmg, verb) {
    var M = AV.MONSTERS[m.k];
    m.hp -= dmg;
    m.awake = true;
    say(S, verb + ' the ' + M.name + ' for ' + dmg + '.');
    if (m.hp > 0) return;
    S.mons.splice(S.mons.indexOf(m), 1);
    S.kills++;
    if (!S.corpses) S.corpses = [];   /* games saved before corpses existed */
    S.corpses.push({ k: m.k, x: m.x, y: m.y });
    if (m.k === 'warden') {
      say(S, 'The Warden falls! A crown gleams.');
      S.items.push({ k: 'crown', x: m.x, y: m.y });
    } else {
      say(S, 'The ' + M.name + ' is destroyed.');
      if (S.uses < S.maxUses && S.kills % 2 === 0) {
        S.uses++;
        say(S, 'You regain a use of ' + AV.HEROES[S.hero].skill + '.');
      }
    }
  }

  function strike(S, m, mult, sure) {
    var h = AV.HEROES[S.hero], dmg = R.int(S.rng, S.atk[0], S.atk[1]) + (S.weapon ? 2 : 0);
    if (S.vanishHit) {
      S.vanish = 0; S.vanishHit = 0;
      hurtMonster(S, m, dmg * 3, 'You backstab');
    } else if (!sure && R.chance(S.rng, 0.1)) {
      m.awake = true;
      say(S, 'You miss the ' + AV.MONSTERS[m.k].name + '.');
    } else if (mult === 1 && R.chance(S.rng, h.crit)) {
      hurtMonster(S, m, dmg * 2, 'Critical! You hit');
    } else {
      hurtMonster(S, m, dmg * mult, mult > 1 ? 'You cleave' : 'You hit');
    }
  }

  function hurtHero(S, dmg, cause) {
    S.hp -= dmg;
    if (S.hp <= 0) {
      S.hp = 0;
      S.over = 'dead';
      S.cause = cause;
    }
  }

  function pickUp(S) {
    var i, it, h = AV.HEROES[S.hero], g;
    for (i = S.items.length - 1; i >= 0; i--) {
      it = S.items[i];
      if (it.x !== S.x || it.y !== S.y) continue;
      S.items.splice(i, 1);
      if (it.k === 'potion') { S.pot++; say(S, 'You find a healing potion.'); }
      if (it.k === 'gold') { g = R.int(S.rng, 12, 40); S.gold += g; say(S, 'You find ' + g + ' gold.'); }
      if (it.k === 'key') { S.key = true; say(S, 'You take the Warden\'s key!'); }
      if (it.k === 'weapon') { S.weapon = true; say(S, 'You wield the ' + h.weapon + ' (+2 damage).'); }
      if (it.k === 'armour') { S.armour = true; S.def++; say(S, 'You don the ' + h.armour + ' (+1 armour).'); }
      if (it.k === 'crown') {
        S.crown = true;
        say(S, 'You take the Ember Crown!');
        say(S, 'The dead stir. Return to the stairs!');
        rouse(S);
      }
    }
  }

  /* two sentries rise in random rooms once the crown is taken */
  function rouse(S) {
    var opts = [], i, r, x, y, n;
    for (i = 0; i < S.rooms.length; i++) {
      if (S.rooms[i].kind === 'mixed' || S.rooms[i].kind === 'key') opts.push(S.rooms[i]);
    }
    R.shuffle(S.rng, opts);
    for (i = 0; i < 2; i++) {
      r = opts[i];
      for (n = 0; n < 30; n++) {
        x = R.int(S.rng, r.x, r.x + r.w - 1); y = R.int(S.rng, r.y, r.y + r.h - 1);
        if (walkable(tile(S, x, y)) && !monAt(S, x, y) && !(x === S.x && y === S.y)) {
          S.mons.push({ k: 'bones', x: x, y: y, hp: AV.MONSTERS.bones.hp, awake: true, wait: 0, wind: 0 });
          break;
        }
      }
    }
  }

  /* removes the trap on a square, if there is one; each goes off only once */
  function spring(S, x, y) {
    for (var i = 0; i < S.traps.length; i++) {
      if (S.traps[i].x !== x || S.traps[i].y !== y) continue;
      S.traps.splice(i, 1);
      return true;
    }
    return false;
  }

  function enter(S) {
    if (spring(S, S.x, S.y)) {
      if (S.hero === 'rogue') {
        say(S, 'You disarm a dart trap.');
      } else {
        var dmg = R.int(S.rng, 2, 5);
        say(S, 'A dart trap! You take ' + dmg + ' damage.');
        hurtHero(S, dmg, 'a dart trap');
      }
    }
  }

  /* returns true if the move used a turn */
  function move(S, dir, forward) {
    var x = S.x + DX[dir], y = S.y + DY[dir], t = tile(S, x, y), m = monAt(S, x, y);
    if (m) {
      if (forward) { strike(S, m, 1); return true; }
      say(S, 'The ' + AV.MONSTERS[m.k].name + ' blocks the way.');
      return false;
    }
    if (walkable(t)) { S.x = x; S.y = y; enter(S); return true; }
    if (forward && t !== T.WALL) return interact(S);
    say(S, t === T.WALL ? 'A stone wall.' : 'Something blocks the way.');
    return false;
  }

  /* Use takes what is underfoot first (no turn passes), else acts on the square ahead */
  function use(S) {
    if (AV.itemsHere(S)) { pickUp(S); return false; }
    return interact(S);
  }

  function interact(S) {
    var x = S.x + DX[S.d], y = S.y + DY[S.d], t = tile(S, x, y), i = y * S.w + x;
    if (monAt(S, x, y)) { say(S, 'A foe stands there!'); return false; }
    if (t === T.DOOR) { S.t[i] = T.OPEN; say(S, 'The door creaks open.'); return true; }
    if (t === T.SEALED) {
      if (!S.key) { say(S, 'Sealed. It needs a key.'); return false; }
      S.t[i] = T.OPEN;
      S.iron = i;
      say(S, 'The key turns. Heat rolls out.');
      return true;
    }
    if (t === T.OPEN) {
      if (i === S.iron) { say(S, 'The iron door is too heavy to move.'); return false; }
      if (S.items.some(function (it) { return it.x === x && it.y === y; })) { say(S, 'Something lies in the doorway.'); return false; }
      S.t[i] = T.DOOR;
      say(S, 'You close the door.');
      return true;
    }
    if (t === T.SHRINE) {
      if (S.prayed) { say(S, 'The shrine is silent now.'); return false; }
      S.prayed = true;
      S.hp = S.max; S.uses = S.maxUses;
      say(S, 'You pray. Health and skill are restored.');
      return true;
    }
    if (t === T.STAIRS) {
      if (!S.crown) { say(S, 'The way out. Not without the Crown!'); return false; }
      S.over = 'win';
      return false;
    }
    say(S, 'You wait and listen.');
    return true;
  }

  function skill(S) {
    var x, y, i, m, hp;
    if (S.uses < 1) { say(S, 'No uses left. Defeat foes or find the shrine.'); return false; }
    if (S.hero === 'warrior') {
      m = monAt(S, S.x + DX[S.d], S.y + DY[S.d]);
      if (!m) { say(S, 'No foe in front of you.'); return false; }
      S.uses--;
      strike(S, m, 2, true);
      return true;
    }
    if (S.hero === 'rogue') {
      if (S.vanish) { say(S, 'You are already hidden.'); return false; }
      S.uses--;
      S.vanish = 5; S.vanishHit = 1;
      say(S, 'You melt into the shadows.');
      return true;
    }
    if (S.hero === 'wizard') {
      x = S.x; y = S.y;
      for (i = 0; i < 4; i++) {
        x += DX[S.d]; y += DY[S.d];
        if (!walkable(tile(S, x, y))) break;
        m = monAt(S, x, y);
        if (m) {
          S.uses--;
          hurtMonster(S, m, R.int(S.rng, 8, 12) + (S.weapon ? 2 : 0), 'Fire sears');
          return true;
        }
      }
      say(S, 'No target ahead.');
      return false;
    }
    if (S.hp >= S.max) { say(S, 'You are unhurt.'); return false; }
    S.uses--;
    hp = Math.min(12, S.max - S.hp);
    S.hp += hp;
    say(S, 'Light mends you for ' + hp + '.');
    return true;
  }

  function potion(S) {
    if (!S.pot) { say(S, 'You have no potions.'); return false; }
    if (S.hp >= S.max) { say(S, 'You are unhurt.'); return false; }
    var hp = Math.min(AV.POTION_HEAL, S.max - S.hp);
    S.pot--;
    S.hp += hp;
    say(S, 'The potion heals ' + hp + '.');
    return true;
  }

  function attack(S) {
    var m = monAt(S, S.x + DX[S.d], S.y + DY[S.d]);
    if (!m) { say(S, 'Nothing there to hit.'); return false; }
    strike(S, m, 1);
    return true;
  }

  function sees(S, m) {
    var r = S.roomAt[S.y * S.w + S.x], x, y, sx, sy;
    if (r >= 0 && r === S.roomAt[m.y * S.w + m.x]) return true;
    if (m.x !== S.x && m.y !== S.y) return false;
    if (Math.abs(m.x - S.x) + Math.abs(m.y - S.y) > 4) return false;
    sx = m.x < S.x ? 1 : m.x > S.x ? -1 : 0;
    sy = m.y < S.y ? 1 : m.y > S.y ? -1 : 0;
    x = m.x + sx; y = m.y + sy;
    while (x !== S.x || y !== S.y) {
      if (!walkable(tile(S, x, y))) return false;
      x += sx; y += sy;
    }
    return true;
  }

  function where(S, m) {
    var i, rel;
    for (i = 0; i < 4; i++) if (S.x + DX[i] === m.x && S.y + DY[i] === m.y) break;
    rel = (i - S.d + 4) % 4;
    return ['', ' from the right', ' from behind', ' from the left'][rel];
  }

  function monsterTurn(S, m, dist) {
    var M = AV.MONSTERS[m.k], here = dist[m.y * S.w + m.x], i, n, best, bx, by, dmg;
    if (!m.awake) {
      if (S.vanish || !sees(S, m)) return;
      m.awake = true;
      if (M.boss) say(S, 'The Cinder Warden wakes!');
      return;
    }
    if (S.vanish) { m.wind = 0; return; }
    if (M.slow) { m.wait = m.wait ? 0 : 1; if (m.wait) return; }

    if (m.wind) {
      m.wind = 0;
      if (here === 1) {
        dmg = Math.max(1, R.int(S.rng, 10, 14) - S.def);
        say(S, 'The hammer crushes you for ' + dmg + '!');
        hurtHero(S, dmg, 'the ' + M.name);
      } else {
        say(S, 'The hammer smashes the floor.');
      }
      return;
    }
    if (here === 1) {
      if (M.boss && R.chance(S.rng, 0.3)) {
        m.wind = 1;
        say(S, 'The Warden raises its hammer! Step away!');
        return;
      }
      if (!R.chance(S.rng, M.hit)) { say(S, 'The ' + M.name + ' misses' + where(S, m) + '.'); return; }
      if (R.chance(S.rng, AV.HEROES[S.hero].dodge)) { say(S, 'You dodge the ' + M.name + '.'); return; }
      dmg = Math.max(1, R.int(S.rng, M.dmg[0], M.dmg[1]) - S.def);
      say(S, M.name + ' hits you' + where(S, m) + ' for ' + dmg + '.');
      hurtHero(S, dmg, (M.boss ? 'the ' : 'a ') + M.name);
      return;
    }
    if (here < 0) return;
    best = here;
    for (i = 0; i < 4; i++) {
      n = (m.y + DY[i]) * S.w + m.x + DX[i];
      if (dist[n] > 0 && dist[n] < best && !monAt(S, m.x + DX[i], m.y + DY[i])) {
        best = dist[n]; bx = m.x + DX[i]; by = m.y + DY[i];
      }
    }
    if (best < here && tile(S, bx, by) === T.DOOR) {
      S.t[by * S.w + bx] = T.OPEN;   /* opening takes the foe's turn */
      say(S, 'A door creaks open.');
    } else if (best < here) {
      m.x = bx; m.y = by;
      if (spring(S, bx, by)) hurtMonster(S, m, R.int(S.rng, 2, 5), 'A dart trap hits');
    }
  }

  function side(S, x, y) {
    var r = (S.d + 1) % 4, f = (x - S.x) * DX[S.d] + (y - S.y) * DY[S.d], l = (x - S.x) * DX[r] + (y - S.y) * DY[r];
    if (Math.abs(f) >= Math.abs(l)) return f > 0 ? 'ahead' : 'behind you';
    return l > 0 ? 'to your right' : 'to your left';
  }

  /* now and then, a sound from something within 6 squares: atmosphere and a hint */
  function listen(S) {
    var i, m, n, x, y, near = null, best = 7;
    if (S.msgs.length > 2) return;   /* never crowd out the fighting */
    for (i = 0; i < S.mons.length; i++) {
      m = S.mons[i];
      n = Math.abs(m.x - S.x) + Math.abs(m.y - S.y);
      if (n < 2 || n >= best || (side(S, m.x, m.y) === 'ahead' && sees(S, m))) continue;
      near = m; best = n;
    }
    if (near && (S.heard === undefined || S.turn - S.heard >= 3) && R.chance(S.rng, 0.7)) {
      S.heard = S.turn;
      say(S, AV.MONSTERS[near.k].sound + ' ' + side(S, near.x, near.y) + '.');
      return;
    }
    i = S.t.indexOf(T.SHRINE);
    if (i < 0 || (S.dripped !== undefined && S.turn - S.dripped < 8)) return;
    x = i % S.w; y = Math.floor(i / S.w);
    n = Math.abs(x - S.x) + Math.abs(y - S.y);
    if (n > 1 && n <= 6 && R.chance(S.rng, 0.7)) {
      S.dripped = S.turn;
      say(S, 'Water trickles ' + side(S, x, y) + '.');
    }
  }

  /* cmd: left right fwd back sl sr attack skill potion use. Turning is free. */
  AV.act = function (S, cmd) {
    var spent = false, dist, doorDist, list, i;
    if (S.over) return;
    S.msgs = [];
    if (cmd === 'left') S.d = (S.d + 3) % 4;
    else if (cmd === 'right') S.d = (S.d + 1) % 4;
    else if (cmd === 'fwd') spent = move(S, S.d, true);
    else if (cmd === 'back') spent = move(S, (S.d + 2) % 4);
    else if (cmd === 'sl') spent = move(S, (S.d + 3) % 4);
    else if (cmd === 'sr') spent = move(S, (S.d + 1) % 4);
    else if (cmd === 'attack') spent = attack(S);
    else if (cmd === 'skill') spent = skill(S);
    else if (cmd === 'potion') spent = potion(S);
    else if (cmd === 'use') spent = use(S);
    if (spent && !S.over) {
      S.turn++;
      dist = distMap(S, S.x, S.y);
      doorDist = distMap(S, S.x, S.y, true);
      list = S.mons.slice(0);
      for (i = 0; i < list.length && !S.over; i++) monsterTurn(S, list[i], AV.MONSTERS[list[i].k].noHands ? dist : doorDist);
      if (S.vanish) {
        S.vanish--;
        if (!S.vanish) { S.vanishHit = 0; say(S, 'You step out of the shadows.'); }
      }
      if (!S.over) listen(S);
    }
    look(S);
  };

  AV.tile = tile;
  AV.itemsHere = function (S) {
    var out = [], i;
    for (i = 0; i < S.items.length; i++) if (S.items[i].x === S.x && S.items[i].y === S.y) out.push(S.items[i].k);
    return out.length ? out.join(', ') : '';
  };
  AV.monAt = monAt;

  /* sides on which a foe stands next to the hero */
  AV.threats = function (S) {
    var out = [], i, d;
    for (i = 1; i < 4; i++) {
      d = (S.d + i) % 4;
      if (monAt(S, S.x + DX[d], S.y + DY[d])) out.push(['', 'right', 'behind', 'left'][i]);
    }
    return out;
  };
})(typeof window !== 'undefined' ? window : global);
