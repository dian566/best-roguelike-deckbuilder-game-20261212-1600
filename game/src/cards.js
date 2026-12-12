// PYREDECK card pool. Every card, once played, burns forever: it leaves the
// run and lands in the ash pile. There is no discard pile and no reshuffle,
// so a card's cost is not just energy — it is one card of your remaining
// life. Reward cards are the only way the deck grows back.
//
// Fields: cost (energy), type, rarity, art (one glyph), text (shown, with
// <b> numbers), and the effect numbers the engine reads: dmg, hits, block,
// draw, energy, heal, weak, vuln, strength, all (hits every enemy),
// ashDmg / ashBlock (scale with the ash pile), reclaim (pull burned cards
// back into the draw pile), self (damage to yourself), gold.

export const CARDS = {
  // --- starting deck ---
  spark:      { name: 'Spark Jab',    cost: 1, type: 'attack', rarity: 'common', art: '✨', dmg: 8,
                text: 'Deal <b>8</b> damage.' },
  guard:      { name: 'Cinder Guard', cost: 1, type: 'skill',  rarity: 'common', art: '🛡️', block: 9,
                text: 'Gain <b>9</b> Block.' },
  kindle:     { name: 'Kindle',       cost: 0, type: 'skill',  rarity: 'common', art: '🪵', draw: 2,
                text: 'Draw <b>2</b> cards.' },
  heavy:      { name: 'Slag Hammer',  cost: 2, type: 'attack', rarity: 'common', art: '🔨', dmg: 18,
                text: 'Deal <b>18</b> damage.' },
  // --- reward pool ---
  twin:       { name: 'Twin Embers',  cost: 1, type: 'attack', rarity: 'common', art: '🔥', dmg: 5, hits: 2,
                text: 'Deal <b>5</b> damage <b>twice</b>.' },
  wall:       { name: 'Basalt Wall',  cost: 2, type: 'skill',  rarity: 'common', art: '🧱', block: 18,
                text: 'Gain <b>18</b> Block.' },
  ashshield:  { name: 'Ashen Aegis',  cost: 1, type: 'skill',  rarity: 'uncommon', art: '🌫️', block: 4, ashBlock: 1,
                text: 'Gain <b>4</b> Block, +<b>1</b> per burned card.' },
  pyre:       { name: 'Feed the Pyre', cost: 2, type: 'attack', rarity: 'uncommon', art: '🏮', dmg: 7, ashDmg: 1,
                text: 'Deal <b>7</b> damage, +<b>1</b> per burned card.' },
  reclaim:    { name: 'Second Wind',  cost: 1, type: 'skill',  rarity: 'uncommon', art: '🍃', reclaim: 4, draw: 1,
                text: 'Reclaim <b>4</b> burned cards into your deck. Draw <b>1</b>.' },
  soot:       { name: 'Soot in Eyes', cost: 1, type: 'skill',  rarity: 'common', art: '👁️', weak: 2,
                text: 'Enemy deals <b>30%</b> less damage for <b>2</b> turns.' },
  crack:      { name: 'Crack the Shell', cost: 1, type: 'skill', rarity: 'common', art: '🥚', vuln: 2, dmg: 3,
                text: 'Deal <b>3</b>. Enemy takes <b>50%</b> more damage for <b>2</b> turns.' },
  flare:      { name: 'Flare Up',     cost: 0, type: 'skill',  rarity: 'uncommon', art: '☀️', energy: 2,
                text: 'Gain <b>2</b> Energy.' },
  mend:       { name: 'Warmth',       cost: 1, type: 'skill',  rarity: 'common', art: '🍵', heal: 9,
                text: 'Heal <b>9</b> HP.' },
  rain:       { name: 'Ember Rain',   cost: 2, type: 'attack', rarity: 'uncommon', art: '🌋', dmg: 11, all: true,
                text: 'Deal <b>11</b> damage to <b>ALL</b> enemies.' },
  gamble:     { name: 'Burn Bright',  cost: 0, type: 'skill',  rarity: 'uncommon', art: '🎲', draw: 3, self: 3,
                text: 'Draw <b>3</b> cards. Take <b>3</b> damage.' },
  anvil:      { name: 'Anvil Drop',   cost: 3, type: 'attack', rarity: 'rare', art: '⚒️', dmg: 32,
                text: 'Deal <b>32</b> damage.' },
  phoenix:    { name: 'Phoenix Heart', cost: 2, type: 'skill', rarity: 'rare', art: '🦚', reclaim: 6, heal: 8,
                text: 'Reclaim <b>6</b> burned cards. Heal <b>8</b> HP.' },
  furnace:    { name: 'Living Furnace', cost: 2, type: 'power', rarity: 'rare', art: '♨️', strength: 2, block: 6,
                text: 'Gain <b>6</b> Block and <b>+2</b> Strength this fight.' },
  mirror:     { name: 'Mirror Shard', cost: 1, type: 'attack', rarity: 'uncommon', art: '🪞', mirror: true,
                text: "Deal damage equal to the enemy's <b>intent</b>." },
  toll:       { name: 'Ash Toll',     cost: 1, type: 'attack', rarity: 'uncommon', art: '🔔', dmg: 12, gold: 12,
                text: 'Deal <b>12</b> damage. Gain <b>12</b> gold.' },
  // --- curses (events can add these; they clog the hand until played) ---
  sootlung:   { name: 'Soot Lung',    cost: 1, type: 'curse',  rarity: 'curse', art: '🫁', self: 2,
                text: 'Curse. Take <b>2</b> damage. (At least it burns.)' },
};

export const START_DECK = [
  'spark', 'spark', 'spark', 'spark', 'spark', 'spark',
  'guard', 'guard', 'guard', 'guard', 'guard',
  'kindle', 'kindle', 'kindle', 'kindle',
  'heavy', 'heavy', 'heavy',
  'twin', 'twin', 'twin',
  'mend', 'mend', 'soot', 'crack', 'flare', 'wall',
];

export const REWARD_POOL = [
  'twin', 'wall', 'ashshield', 'pyre', 'reclaim', 'soot', 'crack', 'flare',
  'mend', 'rain', 'gamble', 'anvil', 'phoenix', 'furnace', 'mirror', 'toll',
  'heavy', 'kindle',
];

// Enemy roster: original creatures of the Ashen Road. Each has a move cycle;
// intent is telegraphed one turn ahead, exactly as shown above its head.
export const ENEMIES = {
  imp:    { name: 'Cinder Imp',    art: '👺', hp: 22, moves: [
              { kind: 'attack', n: 7 }, { kind: 'attack', n: 9 }, { kind: 'buff', n: 2 } ] },
  hound:  { name: 'Ash Hound',     art: '🐺', hp: 28, moves: [
              { kind: 'attack', n: 6, hits: 2 }, { kind: 'attack', n: 11 }, { kind: 'defend', n: 10 } ] },
  moth:   { name: 'Gloom Moth',    art: '🦋', hp: 20, moves: [
              { kind: 'defend', n: 9 }, { kind: 'attack', n: 8 }, { kind: 'buff', n: 2 } ] },
  golem:  { name: 'Slag Golem',    art: '🗿', hp: 42, moves: [
              { kind: 'attack', n: 13 }, { kind: 'defend', n: 14 }, { kind: 'attack', n: 16 } ] },
  widow:  { name: 'Ember Widow',   art: '🕷️', hp: 34, moves: [
              { kind: 'attack', n: 5, hits: 3 }, { kind: 'buff', n: 3 }, { kind: 'attack', n: 14 } ] },
  knight: { name: 'Hollow Knight', art: '♞', hp: 50, moves: [
              { kind: 'attack', n: 15 }, { kind: 'attack', n: 8, hits: 2 }, { kind: 'defend', n: 16 } ] },
  king:   { name: 'The Unburnt King', art: '👑', hp: 92, boss: true, moves: [
              { kind: 'attack', n: 16 }, { kind: 'buff', n: 3 }, { kind: 'attack', n: 9, hits: 2 },
              { kind: 'defend', n: 20 }, { kind: 'attack', n: 22 } ] },
};

export const FIGHTS = {
  battle: [['imp'], ['hound'], ['moth', 'imp'], ['golem'], ['widow'], ['imp', 'imp'], ['hound', 'moth']],
  elite:  [['knight'], ['golem', 'moth'], ['widow', 'hound']],
  boss:   [['king']],
};
