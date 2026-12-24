/* Heroes, monsters and items. Tune the numbers here, then run tests/test.js. */
(function (root) {
  var AV = root.AV = root.AV || {};

  /* tile codes */
  AV.T = { FLOOR: 0, WALL: 1, DOOR: 2, OPEN: 3, SEALED: 4, STAIRS: 5, SHRINE: 6 };
  /* directions: 0 north, 1 east, 2 south, 3 west */
  AV.DX = [0, 1, 0, -1];
  AV.DY = [-1, 0, 1, 0];

  AV.HEROES = {
    warrior: {
      name: 'Warrior', hp: 30, atk: [4, 7], def: 1, dodge: 0, crit: 0.05, uses: 3,
      skill: 'Cleave', blurb: 'Tough and strong.',
      skillText: 'Cleave: a sure hit for double damage.',
      weapon: 'Runed Axe', armour: 'Tower Shield'
    },
    rogue: {
      name: 'Rogue', hp: 24, atk: [3, 6], def: 0, dodge: 0.2, crit: 0.2, uses: 3,
      skill: 'Vanish', blurb: 'Dodges, lands critical hits, sees traps.',
      skillText: 'Vanish: foes lose you; your next hit is triple.',
      weapon: 'Moon Dagger', armour: 'Shadow Cloak'
    },
    wizard: {
      name: 'Wizard', hp: 25, atk: [3, 5], def: 0, dodge: 0.05, crit: 0.05, uses: 8,
      skill: 'Firebolt', blurb: 'Frail, but kills from afar.',
      skillText: 'Firebolt: heavy damage up to 4 squares ahead.',
      weapon: 'Storm Wand', armour: 'Warded Robe'
    },
    cleric: {
      name: 'Cleric', hp: 25, atk: [2, 6], def: 1, dodge: 0, crit: 0.05, uses: 3,
      skill: 'Mend', blurb: 'Steady, and heals wounds.',
      skillText: 'Mend: restores 12 health.',
      weapon: 'Dawn Mace', armour: 'Blessed Mail'
    }
  };
  AV.HERO_IDS = ['warrior', 'rogue', 'wizard', 'cleric'];

  AV.MONSTERS = {
    rat: { name: 'Gloom Rat', sound: 'Tiny claws skitter', noHands: true, hp: 9, dmg: [2, 5], hit: 0.8 },
    goblin: { name: 'Mire Goblin', sound: 'Something snickers', hp: 14, dmg: [3, 6], hit: 0.8 },
    bones: { name: 'Bone Sentry', sound: 'Dry bones clack', hp: 18, dmg: [4, 7], hit: 0.75 },
    shambler: { name: 'Spore Shambler', sound: 'Something heavy squelches', hp: 24, dmg: [6, 10], hit: 0.8, slow: true },
    warden: { name: 'Cinder Warden', sound: 'Iron scrapes on stone', hp: 60, dmg: [5, 8], hit: 0.8, boss: true }
  };

  AV.POTION_HEAL = 14;
})(typeof window !== 'undefined' ? window : global);
