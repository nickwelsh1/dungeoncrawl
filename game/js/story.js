/* All the story text. Edit freely: each page has a title, paragraphs and, if wanted,
   a picture (the name of any drawing in art.js). Keep pages short for small screens. */
(function (root) {
  var AV = root.AV = root.AV || {};

  AV.STORY = {
    /* shown before choosing a hero */
    intro: [
      { art: 'stairs', title: "The Grey Winter", text: [
        "Three years ago the sun over Harrowmere turned pale, and it has not warmed since.",
        "Crops fail. Wells taste of soot. A coughing sickness takes the old and the very young."
      ] },
      { art: 'crown', title: "The Ember Crown", text: [
        "The first queen wore a crown with a living coal in it, and no winter lasted long while she reigned.",
        "It lies in the Ashen Vault, where the Cinder Warden has guarded her tomb for four hundred years.",
        "If it is not brought up before midwinter, nobody expects to see another spring."
      ] }
    ],

    heroes: {
      warrior: {
        start: { art: 'warrior', title: "The Warrior", text: [
          "You are Brannoc of the Stonefoot tribe. Your people are eating their seed grain.",
          "Your daughter asked if you would be home for the thaw. You promised her there would be one."
        ] },
        win: { art: 'warrior', title: "The Thaw", text: [
          "You carried the crown into daylight and the snow ran off the hills like milk.",
          "You came home to your daughter, and in time you trained the next generation of Stonefoot warriors."
        ] }
      },
      rogue: {
        start: { art: 'rogue', title: "The Rogue", text: [
          "You are Sable. You were caught with your hand in the reeve's strongbox.",
          "The choice was the rope or the Vault. Your brother's cough made it easy: you would have come anyway."
        ] },
        win: { art: 'gold', title: "An Honest Living", text: [
          "Your brother breathed freely by spring. The reeve tore up your warrant in front of the whole town.",
          "You opened a locksmith's shop, and only now and then check that you've still got the touch."
        ] }
      },
      wizard: {
        start: { art: 'wizard', title: "The Wizard", text: [
          "You are Ysolde, last student of a master who went down these stairs and never came back.",
          "His notes end mid-sentence: \"The Warden is not guarding the crown from us. He is...\""
        ] },
        win: { art: 'crown', title: "The Finished Sentence", text: [
          "\"...keeping it warm for an heir.\" The crown fitted you, as your master had guessed it might.",
          "You took your place on the old throne and ruled for long years of peace, uniting the peoples of the land."
        ] }
      },
      cleric: {
        start: { art: 'cleric', title: "The Cleric", text: [
          "You are Brother Aldous. You have buried forty-one of your parish since harvest.",
          "You prayed for an answer and dreamed of a crown in the dark. You are fairly sure it was not the cheese."
        ] },
        win: { art: 'shrine', title: "The Last Burial", text: [
          "You set the crown on the chapel altar and the sickness left Harrowmere within a week.",
          "The bell rang for a wedding, and then for another. You have never been so glad to be kept busy."
        ] }
      }
    },

    /* one is picked for the score table, by what killed the hero */
    deaths: {
      'a Gloom Rat': ["Nibbled to a conclusion", "Lost an argument with a rat", "Became cheese"],
      'a Mire Goblin': ["Shanked by a giggling goblin", "Robbed, then more than robbed", "Out-grinned in the dark"],
      'a Bone Sentry': ["Bonked by a bag of bones", "Joined the night shift", "Had a bone picked with them"],
      'a Spore Shambler': ["Composted", "Hugged by a mushroom", "Now a fine place to grow fungi"],
      'the Cinder Warden': ["Flattened by a very large hammer", "Served well done", "Did not step away"],
      'a dart trap': ["Found the trap the hard way", "Turned into a pincushion", "Did not look down"],
      other: ["Met a sticky end"]
    }
  };
})(typeof window !== 'undefined' ? window : global);
