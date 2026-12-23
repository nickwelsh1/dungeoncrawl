/* Seeded random numbers. The state is a plain object {s: n}, so it can be saved. */
(function (root) {
  var AV = root.AV = root.AV || {};
  var M = 2147483647;

  function next(o) {
    o.s = (o.s * 16807) % M;
    return (o.s - 1) / (M - 1);
  }
  AV.rng = {
    make: function (seed) {
      var o = { s: (Math.abs(seed) * 48271 + 11) % M || 1 };
      next(o); next(o); next(o);
      return o;
    },
    next: next,
    /* whole number from a to b, inclusive */
    int: function (o, a, b) { return a + Math.floor(next(o) * (b - a + 1) * 0.9999999); },
    chance: function (o, p) { return next(o) < p; },
    pick: function (o, arr) { return arr[AV.rng.int(o, 0, arr.length - 1)]; },
    shuffle: function (o, arr) {
      var i, j, t;
      for (i = arr.length - 1; i > 0; i--) {
        j = AV.rng.int(o, 0, i);
        t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }
  };
})(typeof window !== 'undefined' ? window : global);
