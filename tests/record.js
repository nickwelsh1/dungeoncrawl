/* Prints key-by-key runs of the test bot: node tests/record.js <hero> <win|dead> */
var bot = require('./test.js'), AV = global.AV, real = AV.act, rec, seed, S;
var K = { left: 'l', right: 'r', fwd: 'f', back: 'b', attack: 'a', skill: 'k', potion: 'p', use: 'u' };
AV.act = function (S, c) { rec.push(K[c]); real(S, c); };
for (seed = 1; seed < 400; seed++) {
  rec = [];
  S = bot.play(seed, process.argv[2]);
  if (S.over === process.argv[3]) {
    console.log(process.argv[2], S.over, 'seed', seed, 'turns', S.turn, 'gold', S.gold, rec.join(''));
    break;
  }
}
