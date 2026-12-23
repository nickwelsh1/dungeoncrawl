/* Draws the first-person view, map and portraits into a small 1-bit buffer, then
   enlarges it by a whole number so every dot stays sharp. */
(function (root) {
  var AV = root.AV = root.AV || {};
  var T = AV.T, DX = AV.DX, DY = AV.DY;
  /* set from the surface size, so the view can fit any screen */
  var W, H, MID;
  var FX;             /* pixels per square of sideways distance, one square away */
  var FY;             /* half a wall's height, one square away */
  function measure(sf) { W = sf.w; H = sf.h; MID = H / 2; FX = W * 0.79; FY = H * 0.44; }
  var BACK = 0.4;     /* the eye sits this far behind the middle of its square */
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function Surface(w, h) {
    var i;
    this.w = w; this.h = h; this.px = []; this.z = null; this.depth = 0;
    for (i = 0; i < w * h; i++) this.px.push(1);
  }
  Surface.prototype.set = function (x, y, v) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    if (this.z && this.z[x] < this.depth) return;
    this.px[y * this.w + x] = v;
  };
  Surface.prototype.shade = function (x, y, s) {
    this.set(x, y, s * 16 > BAYER[(y & 3) * 4 + (x & 3)] + 0.5 ? 1 : 0);
  };
  Surface.prototype.clear = function (v) {
    for (var i = 0; i < this.px.length; i++) this.px[i] = v;
  };
  Surface.prototype.line = function (x0, y0, x1, y1, w, v) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), i, a, b, x, y, o = Math.floor((w - 1) / 2);
    n = Math.ceil(n);
    for (i = 0; i <= n; i++) {
      x = Math.round(x0 + (x1 - x0) * i / n) - o;
      y = Math.round(y0 + (y1 - y0) * i / n) - o;
      for (b = 0; b < w; b++) for (a = 0; a < w; a++) this.set(x + a, y + b, v);
    }
  };
  Surface.prototype.fill = function (p, s) {
    var lo = 1e9, hi = -1e9, i, j, y, xs, x, k;
    for (i = 1; i < p.length; i += 2) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); }
    lo = Math.max(0, Math.floor(lo)); hi = Math.min(this.h - 1, Math.ceil(hi));
    for (y = lo; y <= hi; y++) {
      xs = [];
      for (i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if ((p[i + 1] <= y) !== (p[j + 1] <= y)) {
          xs.push(p[i] + (y - p[i + 1]) * (p[j] - p[i]) / (p[j + 1] - p[i + 1]));
        }
      }
      xs.sort(function (a, b) { return a - b; });
      for (k = 0; k + 1 < xs.length; k += 2) {
        for (x = Math.max(0, Math.round(xs[k])); x <= xs[k + 1] && x < this.w; x++) this.shade(x, y, s);
      }
    }
  };
  /* art is drawn size pixels wide, centred on cx, standing on y = base */
  Surface.prototype.art = function (name, cx, base, size) {
    var list = AV.ART[name], k = size / 100, pass, i, j, o, p, w, last;
    for (pass = 0; pass < 2; pass++) {
      for (i = 0; i < list.length; i++) {
        o = list[i]; p = [];
        for (j = 0; j < o.p.length; j += 2) p.push(cx + (o.p[j] - 50) * k, base + (o.p[j + 1] - 100) * k);
        w = o.w ? Math.max(1, Math.round(o.w * k)) : Math.max(1, Math.round(1.6 * k));
        if (pass === 1 && !o.w) this.fill(p, o.s);
        last = o.w ? p.length - 2 : p.length;
        for (j = 0; j < last; j += 2) {
          var n = (j + 2) % p.length;
          /* first pass: a white rim that lifts the figure off the dark background */
          if (pass === 0) this.line(p[j], p[j + 1], p[n], p[n + 1], w + 2 + (size > 60 ? 2 : 0), 1);
          else this.line(p[j], p[j + 1], p[n], p[n + 1], w, o.w ? o.c : 0);
        }
      }
    }
  };
  AV.Surface = Surface;

  /* follow one line of sight until it meets something solid */
  function cast(S, ex, ey, rx, ry) {
    var mx = Math.floor(ex), my = Math.floor(ey);
    var ax = rx ? Math.abs(1 / rx) : 1e9, ay = ry ? Math.abs(1 / ry) : 1e9;
    var sx = rx < 0 ? -1 : 1, sy = ry < 0 ? -1 : 1;
    var tx = (rx < 0 ? ex - mx : mx + 1 - ex) * ax, ty = (ry < 0 ? ey - my : my + 1 - ey) * ay;
    var z, side, t, u, lintel = 0, n;
    for (n = 0; n < 24; n++) {
      if (tx < ty) { z = tx; tx += ax; mx += sx; side = 0; } else { z = ty; ty += ay; my += sy; side = 1; }
      t = AV.tile(S, mx, my);
      u = side ? ex + z * rx : ey + z * ry;
      u -= Math.floor(u);
      if (t === T.WALL || t === T.DOOR || t === T.SEALED) return { z: z, side: side, t: t, u: u, mx: mx, my: my, lintel: lintel };
      if (t === T.OPEN) {
        if (u < 0.13 || u > 0.87) return { z: z, side: side, t: t, u: u, mx: mx, my: my, lintel: lintel };
        if (!lintel) lintel = z;
      }
    }
    return { z: 20, side: 0, t: T.WALL, u: 0, mx: mx, my: my, lintel: lintel };
  }

  AV.drawView = function (sf, S) {
    var fx = DX[S.d], fy = DY[S.d], r = (S.d + 1) % 4, qx = DX[r], qy = DY[r];
    var ex = S.x + 0.5 - BACK * fx, ey = S.y + 0.5 - BACK * fy;
    var zbuf = [], px = sf.px, c, y, k, h, top, bot, front, hh, v, s, prev = null, uIndex, uPrev = 0, z, lat;
    sf.z = null;
    measure(sf);

    function put(x, yy, sh) { px[yy * W + x] = sh * 16 > BAYER[(yy & 3) * 4 + (x & 3)] + 0.5 ? 1 : 0; }

    for (c = 0; c < W; c++) {
      k = (c + 0.5 - W / 2) / FX;
      h = cast(S, ex, ey, fx + qx * k, fy + qy * k);
      zbuf.push(h.z);
      front = (h.side === 0) === (fx !== 0);
      hh = FY / h.z;
      top = Math.round(MID - hh); bot = Math.round(MID + hh);
      var door = front && (h.t === T.DOOR || h.t === T.SEALED);
      var inner = door && h.u > 0.13 && h.u < 0.87;
      var plane = h.side ? 'y' + h.my : 'x' + h.mx;
      var edge = prev !== null && plane !== prev.plane;
      var jamb = prev !== null && inner !== prev.inner;
      var base = (front ? 1.1 : 0.88) - h.z * 0.14;
      if (h.t === T.OPEN) base += 0.12;
      if (base < 0.05) base = 0.05;
      var brick = -99;
      var near = h.z < 3.6;

      for (y = 0; y < H; y++) {
        if (y < top) {                                   /* ceiling */
          z = FY / (MID - y);
          put(c, y, 0.5 - z * 0.16);
        } else if (y > bot) {                            /* floor */
          z = FY / (y - MID);
          lat = k * z;
          var wx = ex + fx * z + qx * lat, wy = ey + fy * z + qy * lat;
          s = 1.02 - z * 0.2 - ((Math.floor(wx) + Math.floor(wy)) & 1 ? 0.16 : 0);
          put(c, y, s);
        } else if (y === top || y === bot || edge || jamb) {
          px[y * W + c] = 0;
        } else {
          v = (y - top) / (bot - top);
          if (inner && v > 0.1) {
            if (h.t === T.SEALED) {                      /* sealed: dark slab with a keyhole */
              var du = h.u - 0.5, dv = v - 0.52, rr = du * du + dv * dv * 0.7;
              s = rr < 0.045 ? 1 : 0.18;
              if (rr > 0.028 && rr < 0.045) s = 0;
              if ((du * du + (dv + 0.05) * (dv + 0.05) < 0.002) || (Math.abs(du) < 0.02 && dv > -0.05 && dv < 0.09)) s = 0;
              put(c, y, s);
            } else {                                     /* wooden door: planks, bands, ring */
              uIndex = Math.floor(h.u * 6.75 + 0.12);
              s = Math.max(0.3, 0.85 - h.z * 0.13);
              if ((v > 0.24 && v < 0.29) || (v > 0.76 && v < 0.81)) s = 0;
              if (uIndex !== uPrev) s = 0;
              var a = h.u - 0.74, b = v - 0.54, q = a * a + b * b * 0.7;
              if (q < 0.0035) s = q > 0.0013 ? 0 : 1;
              put(c, y, s);
            }
          } else {                                       /* bricks */
            var row = Math.floor(v * 6);
            uIndex = Math.floor(h.u * 2.5 + (row & 1 ? 0.5 : 0));
            if (near && row !== brick && brick !== -99) px[y * W + c] = 0;
            else if (near && prev !== null && !edge && prev.mx === h.mx && prev.my === h.my &&
                     uIndex !== Math.floor(prev.u * 2.5 + (row & 1 ? 0.5 : 0))) px[y * W + c] = 0;
            else put(c, y, base);
            brick = row;
          }
        }
      }
      if (h.lintel) {                                    /* top of an open doorway */
        hh = FY / h.lintel;
        top = Math.max(0, Math.round(MID - hh));
        bot = Math.round(MID - hh * 0.8);
        for (y = top; y <= bot; y++) {
          if (y === bot || y === top) px[y * W + c] = 0; else put(c, y, 1.1 - h.lintel * 0.17);
        }
      }
      if (inner) uPrev = Math.floor(h.u * 6.75 + 0.12);
      prev = { plane: plane, inner: inner, u: h.u, mx: h.mx, my: h.my };
    }

    /* monsters, items and fixtures, farthest first */
    var list = [], i, m;
    function add(name, x, yy, scale) {
      var f = (x - S.x) * fx + (yy - S.y) * fy, l = (x - S.x) * qx + (yy - S.y) * qy;
      if (f < 1 || f > 6) return;
      list.push({ n: name, z: f + BACK, l: l, k: scale });
    }
    for (i = 0; i < S.t.length; i++) {
      if (S.t[i] === T.STAIRS) add('stairs', i % S.w, Math.floor(i / S.w), 1);
      if (S.t[i] === T.SHRINE) add('shrine', i % S.w, Math.floor(i / S.w), 0.85);
    }
    if (S.hero === 'rogue') for (i = 0; i < S.traps.length; i++) add('trap', S.traps[i].x, S.traps[i].y, 0.8);
    for (i = 0; i < S.items.length; i++) add(S.items[i].k, S.items[i].x, S.items[i].y, 0.7);
    for (i = 0; i < S.mons.length; i++) {
      m = S.mons[i];
      add(m.k, m.x, m.y, { rat: 0.62, goblin: 0.78, bones: 0.9, shambler: 0.95, warden: 1 }[m.k]);
    }
    list.sort(function (p, q) { return q.z - p.z; });
    sf.z = zbuf;
    for (i = 0; i < list.length; i++) {
      m = list[i];
      sf.depth = m.z;
      sf.art(m.n, W / 2 + m.l * FX / m.z, Math.round(MID + FY * 0.97 / m.z), 2 * FY / m.z * m.k);
    }
    sf.z = null;
  };

  /* the map fills the same picture, white on black; only explored squares are drawn */
  AV.drawMap = function (sf, S) {
    var C, ox, oy, x, y, i, a, b, t, X, Y;
    measure(sf);
    C = Math.max(7, Math.floor(H / S.h));
    if (C % 2 === 0) C--;
    var mid = (C - 1) / 2, off = Math.floor(C / 4);
    ox = Math.floor((W - S.w * C) / 2); oy = Math.floor((H - S.h * C) / 2);
    sf.z = null;
    sf.clear(1);
    function box(bx, by, w, h, v) {
      for (var j = 0; j < h; j++) for (var n = 0; n < w; n++) sf.set(bx + n, by + j, v);
    }
    for (y = 0; y < S.h; y++) {
      for (x = 0; x < S.w; x++) {
        i = y * S.w + x;
        if (!S.seen[i]) continue;
        t = S.t[i]; X = ox + x * C; Y = oy + y * C;
        if (t === T.WALL) for (b = 0; b < C; b++) for (a = 0; a < C; a++) sf.shade(X + a, Y + b, 0.3);
        else if (t === T.DOOR) { box(X, Y, C, C, 0); box(X + 1, Y + 1, C - 2, C - 2, 1); box(X + mid, Y + mid, 1, 1, 0); }
        else if (t === T.SEALED) { box(X, Y, C, C, 0); box(X + 2, Y + 2, C - 4, C - 4, 1); }
        else if (t === T.STAIRS) { box(X, Y + 5, 7, 2, 0); box(X + 2, Y + 3, 5, 2, 0); box(X + 4, Y + 1, 3, 2, 0); }
        else if (t === T.SHRINE) { box(X + 3, Y, 1, 7, 0); box(X + 1, Y + 2, 5, 1, 0); }
        else box(X + mid, Y + mid, 1, 1, 0);
      }
    }
    for (i = 0; i < S.items.length; i++) {
      t = S.items[i];
      if (S.seen[t.y * S.w + t.x]) box(ox + t.x * C + 2, oy + t.y * C + 2, C - 4, C - 4, 0);
    }
    /* the hero: an arrow pointing the way they face */
    X = ox + S.x * C; Y = oy + S.y * C;
    box(X, Y, C, C, 1);
    for (b = 0; b <= mid; b++) {
      for (a = -b; a <= b; a++) {
        if (S.d === 0) box(X + mid + a, Y + b + off, 1, 1, 0);
        if (S.d === 2) box(X + mid + a, Y + C - 1 - b - off, 1, 1, 0);
        if (S.d === 1) box(X + C - 1 - b - off, Y + mid + a, 1, 1, 0);
        if (S.d === 3) box(X + b + off, Y + mid + a, 1, 1, 0);
      }
    }
    /* drawn black on white above, then flipped */
    for (i = 0; i < sf.px.length; i++) sf.px[i] = 1 - sf.px[i];
  };

  /* copy a surface to a canvas, each dot becoming scale x scale pixels */
  AV.show = function (sf, canvas, scale, ratio) {
    var w = sf.w * scale, h = sf.h * scale, g = canvas.getContext('2d'), im, d, x, y, a, i, v, row, words = null;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    canvas.style.width = (w / ratio) + 'px';
    canvas.style.height = (h / ratio) + 'px';
    im = g.createImageData(w, h);
    d = im.data;
    try {
      if (d.buffer && typeof Uint32Array !== 'undefined') words = new Uint32Array(d.buffer);
    } catch (e) { words = null; }
    i = 0;
    for (y = 0; y < sf.h; y++) {
      row = i;
      for (x = 0; x < sf.w; x++) {
        v = sf.px[y * sf.w + x];
        for (a = 0; a < scale; a++, i++) {
          if (words) words[i] = v ? 0xffffffff : 0xff000000;
          else { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v ? 255 : 0; d[i * 4 + 3] = 255; }
        }
      }
      for (a = 1; a < scale; a++) {
        if (words) { words.set(words.subarray(row, row + w), i); i += w; }
        else for (x = 0; x < w * 4; x++) d[i * 4 + x] = d[row * 4 + x];
        if (!words) i += w;
      }
    }
    g.putImageData(im, 0, 0);
  };
})(typeof window !== 'undefined' ? window : global);
