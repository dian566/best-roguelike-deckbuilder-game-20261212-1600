// PYREDECK — a roguelike deckbuilder with one bent rule:
// played cards BURN FOREVER. No discard pile, no reshuffle. Your 27-card
// deck is a finite fire: every card you play is gone for the run, reward
// cards are the only new fuel, and if the deck burns out mid-fight, so do
// you. Cross 8 rooms of the Ashen Road and kill The Unburnt King.
import { CARDS, START_DECK, REWARD_POOL, ENEMIES, FIGHTS } from './cards.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 7) >>> 0;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

// --- tiny WebAudio synth: no audio files, no network ---
let AC = null;
function tone(freq, dur, type = 'triangle', vol = 0.12, slide = 0) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), AC.currentTime + dur);
    g.gain.setValueAtTime(vol, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch (e) { /* sound is optional */ }
}
const sfx = {
  play: () => tone(520, 0.14, 'triangle', 0.1, 260),
  burn: () => tone(900, 0.3, 'sawtooth', 0.05, -720),
  hit: () => tone(160, 0.16, 'square', 0.1, -70),
  block: () => tone(300, 0.12, 'sine', 0.12, 90),
  hurt: () => tone(110, 0.25, 'sawtooth', 0.12, -40),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.12), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 170)),
};

// --- run state ---
const S = {
  phase: 'title', hp: 70, maxHp: 70, gold: 0,
  deck: [], hand: [], ash: [], energy: 3, maxEnergy: 3,
  block: 0, strength: 0, enemies: [], selected: -1, busy: false,
  floor: 0, map: [], here: null, kills: 0, turns: 0,
};
const MAP_TYPES = [
  ['battle', 'battle'], ['battle', 'event'], ['elite', 'battle'], ['rest', 'battle'],
  ['battle', 'elite'], ['event', 'rest'], ['battle', 'rest'], ['boss'],
];
const NODE_ICON = { battle: '⚔️', elite: '💀', rest: '🛏️', event: '❓', boss: '👑' };
const NODE_NAME = { battle: 'Battle', elite: 'Elite', rest: 'Rest', event: 'Event', boss: 'BOSS' };

function buildMap() {
  S.map = MAP_TYPES.map((row, f) => row.map((type, i) => ({
    type, floor: f, x: row.length === 1 ? 50 : (i === 0 ? 27 : 73), y: 94 - f * 12.6, done: false,
  })));
}
function newRun() {
  S.hp = S.maxHp = 70; S.gold = 0; S.ash = []; S.hand = [];
  S.deck = shuffle([...START_DECK]); S.floor = 0; S.here = null;
  S.kills = 0; S.turns = 0; buildMap();
}
function cardsLeft() { return S.deck.length + S.hand.length; }
function msg(t) { $('msg').textContent = t; $('status').textContent = t; }

// --- combat ---
function startFight(kind) {
  const group = pick(FIGHTS[kind]);
  const scale = 1 + S.floor * 0.07;
  S.enemies = group.map((key) => {
    const base = ENEMIES[key];
    const hp = Math.round(base.hp * scale);
    return { key, name: base.name, art: base.art, boss: !!base.boss, hp, maxHp: hp,
             block: 0, weak: 0, vuln: 0, buff: 0, moveIdx: Math.floor(rnd() * base.moves.length) };
  });
  // unplayed cards survive between rooms; shuffle hand back into the deck
  S.deck = shuffle([...S.deck, ...S.hand]); S.hand = [];
  S.block = 0; S.strength = 0; S.phase = 'combat';
  msg(kind === 'boss' ? 'The Unburnt King rises. Burn everything you have left.'
    : `${S.enemies.map((e) => e.name).join(' + ')} blocks the road!`);
  startTurn();
}
function intentOf(e) { return ENEMIES[e.key].moves[e.moveIdx % ENEMIES[e.key].moves.length]; }
function intentText(e) {
  const m = intentOf(e);
  if (m.kind === 'attack') {
    let n = m.n + e.buff; if (e.weak > 0) n = Math.floor(n * 0.7);
    return `⚔️ ${n}${m.hits ? '×' + m.hits : ''}`;
  }
  if (m.kind === 'defend') return `🛡️ ${m.n}`;
  return `⬆️ +${m.n} STR`;
}
function drawCards(n) {
  for (let i = 0; i < n && S.deck.length && S.hand.length < 7; i++) S.hand.push(S.deck.pop());
}
function startTurn() {
  S.energy = S.maxEnergy; S.block = 0; S.selected = -1; S.busy = false; S.turns++;
  drawCards(Math.max(0, 5 - S.hand.length));
  if (S.hand.length === 0 && S.enemies.some((e) => e.hp > 0)) return lose('Your deck burned out. The road keeps the ash.');
  render();
}
function damageEnemy(e, raw) {
  let n = raw; if (e.vuln > 0) n = Math.floor(n * 1.5);
  const blocked = Math.min(e.block, n); e.block -= blocked; n -= blocked;
  e.hp -= n; floatText(e, blocked && !n ? `🛡️${blocked}` : `-${n}`, blocked && !n ? 'block' : '');
  if (e.hp <= 0 && !e.dead) { e.dead = true; S.kills++; sfx.burn(); }
}
function damagePlayer(raw) {
  const blocked = Math.min(S.block, raw); S.block -= blocked;
  const n = raw - blocked; S.hp -= n;
  floatText(null, blocked && !n ? `🛡️${blocked}` : `-${n}`, n ? 'hurt' : 'block');
  if (n > 0) sfx.hurt();
  if (S.hp <= 0) { S.hp = 0; render(); lose('You fell on the Ashen Road.'); }
}
function playCard(handIdx, target) {
  if (S.phase !== 'combat' || S.busy) return;
  const id = S.hand[handIdx]; if (!id) return;
  const c = CARDS[id];
  if (c.cost > S.energy) { msg('Not enough energy!'); return; }
  const alive = S.enemies.filter((e) => e.hp > 0);
  const needsTarget = (c.dmg || c.mirror || c.weak || c.vuln) && !c.all;
  if (needsTarget && alive.length > 1 && !target) {
    S.selected = handIdx; msg(`Choose a target for ${c.name} — it burns either way.`); render(); return;
  }
  const tgt = target || alive[0];
  S.energy -= c.cost;
  S.hand.splice(handIdx, 1); S.selected = -1;
  // THE TWIST: the played card does not go to a discard pile. It burns.
  S.ash.push(id); sfx.play(); setTimeout(sfx.burn, 90);
  msg(`${c.name} burns away forever. ${cardsLeft()} cards left in your life.`);
  if (c.block) { S.block += c.block + (c.ashBlock ? S.ash.length * c.ashBlock : 0); sfx.block(); }
  if (c.strength) S.strength += c.strength;
  if (c.energy) S.energy += c.energy;
  if (c.heal) { S.hp = Math.min(S.maxHp, S.hp + c.heal); floatText(null, `+${c.heal}`, 'heal'); }
  if (c.gold) S.gold += c.gold;
  if (c.reclaim) {
    const back = shuffle(S.ash.splice(0, Math.min(c.reclaim, S.ash.length)));
    S.deck.push(...back); msg(`${c.name}: ${back.length} burned cards crawl back into your deck!`);
  }
  if (c.self) damagePlayer(c.self);
  const hitOne = (e) => {
    let dmg = (c.dmg || 0) + S.strength + (c.ashDmg ? S.ash.length * c.ashDmg : 0);
    if (c.mirror) { const m = intentOf(e); dmg = m.kind === 'attack' ? (m.n + e.buff) * (m.hits || 1) : 8; }
    for (let h = 0; h < (c.hits || 1); h++) if (e.hp > 0) damageEnemy(e, dmg);
    if (c.weak) e.weak = Math.max(e.weak, c.weak);
    if (c.vuln) e.vuln = Math.max(e.vuln, c.vuln);
    flashHit(e);
  };
  if (c.all) alive.forEach(hitOne); else if (needsTarget && tgt) hitOne(tgt);
  if (c.dmg || c.mirror) sfx.hit();
  if (c.draw) drawCards(c.draw);
  render();
  if (S.enemies.every((e) => e.hp <= 0)) setTimeout(fightWon, 650);
}
function endTurn() {
  if (S.phase !== 'combat' || S.busy) return;
  S.busy = true; S.selected = -1; render();
  const queue = S.enemies.filter((e) => e.hp > 0);
  const step = () => {
    const e = queue.shift();
    if (!e) { S.enemies.forEach((x) => { x.weak = Math.max(0, x.weak - 1); x.vuln = Math.max(0, x.vuln - 1); }); startTurn(); return; }
    const m = intentOf(e); e.moveIdx++;
    const el = document.querySelector(`[data-enemy="${S.enemies.indexOf(e)}"]`);
    if (el) el.classList.add('lunge');
    if (m.kind === 'attack') {
      let n = m.n + e.buff; if (e.weak > 0) n = Math.floor(n * 0.7);
      for (let h = 0; h < (m.hits || 1); h++) damagePlayer(n);
      msg(`${e.name} hits for ${n}${m.hits ? '×' + m.hits : ''}!`);
    } else if (m.kind === 'defend') { e.block += m.n; msg(`${e.name} braces behind ${m.n} Block.`); }
    else { e.buff += m.n; msg(`${e.name} stokes itself: +${m.n} Strength.`); }
    render();
    if (S.hp > 0) setTimeout(step, 620);
  };
  setTimeout(step, 420);
}
function fightWon() {
  if (S.phase !== 'combat') return;
  const wasBoss = S.enemies.some((e) => e.boss);
  S.gold += 14 + S.floor * 3; sfx.win();
  if (wasBoss) return win();
  S.phase = 'reward';
  const choices = shuffle([...REWARD_POOL]).slice(0, 3);
  showPanel(`<h2>🔥 Room cleared!</h2>
    <p>New fuel for the fire — choose <b>1 card</b> and gain <b>2 copies</b> in your deck
    (you have <b>${cardsLeft()} cards left</b>, ${S.ash.length} already ash),
    or skip it for <b>+25 gold</b>.</p>
    <div id="rewardrow">${choices.map((id) => cardHTML(id)).join('')}</div>
    <button class="bigbtn ghost" id="skipbtn">Skip · +25 gold</button>`);
  document.querySelectorAll('#rewardrow .card').forEach((el, i) => {
    el.onclick = () => { S.deck.push(choices[i], choices[i]); msg(`2× ${CARDS[choices[i]].name} join your deck. Fresh fuel.`); hidePanel(); toMap(); };
  });
  $('skipbtn').onclick = () => { S.gold += 25; hidePanel(); toMap(); };
  render();
}
function toMap() {
  S.phase = 'map'; S.enemies = [];
  msg(S.floor >= 7 ? 'One room left. The King is waiting.' : 'Choose the next room on the Ashen Road.');
  render();
}
function enterNode(node) {
  if (S.phase !== 'map' || node.floor !== S.floor) return;
  S.here = node; node.done = true;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startFight(node.type);
  else if (node.type === 'rest') restRoom();
  else eventRoom();
  S.floor++;
  render();
}
function restRoom() {
  S.phase = 'room';
  showPanel(`<h2>🛏️ Cold Hearth</h2>
    <p>A dead fire, still warm. Rest here — but the road does not wait.</p>
    <button class="bigbtn" id="healbtn">Sleep · heal ${Math.round(S.maxHp * 0.3)} HP</button>
    <button class="bigbtn" id="reclaimbtn">Sift the ash · reclaim 5 burned cards</button>`);
  $('healbtn').onclick = () => { S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * 0.3)); hidePanel(); toMap(); };
  $('reclaimbtn').onclick = () => {
    const back = shuffle(S.ash.splice(0, Math.min(5, S.ash.length)));
    S.deck.push(...back); msg(`${back.length} cards crawl out of the ash.`); hidePanel(); toMap();
  };
}
function eventRoom() {
  S.phase = 'room';
  const ev = pick(['shrine', 'peddler', 'well']);
  if (ev === 'shrine') {
    showPanel(`<h2>❓ Shrine of Cinders</h2>
      <p>An altar that only accepts burned things. Offer <b>8 HP</b> and it
      returns <b>4 of your burned cards</b> to your deck.</p>
      <button class="bigbtn" id="yes">Offer 8 HP</button>
      <button class="bigbtn ghost" id="no">Walk on</button>`);
    $('yes').onclick = () => { S.hp = Math.max(1, S.hp - 8); S.deck.push(...shuffle(S.ash.splice(0, 4))); hidePanel(); toMap(); };
  } else if (ev === 'peddler') {
    showPanel(`<h2>❓ The Ash Peddler</h2>
      <p>"Cards for gold, friend. Everything I sell burns beautifully."
      Buy a random strong card for <b>40 gold</b> (you have ${S.gold}).</p>
      <button class="bigbtn" id="yes">Buy · 40 gold</button>
      <button class="bigbtn ghost" id="no">Walk on</button>`);
    $('yes').onclick = () => {
      if (S.gold >= 40) { S.gold -= 40; const id = pick(REWARD_POOL); S.deck.push(id); msg(`Bought ${CARDS[id].name}.`); }
      else msg('Not enough gold. The peddler shrugs.');
      hidePanel(); toMap();
    };
  } else {
    showPanel(`<h2>❓ Black Well</h2>
      <p>The water is warm and smells of smoke. Drink deep:
      <b>+12 HP</b>, but a <b>Soot Lung</b> curse joins your deck.</p>
      <button class="bigbtn" id="yes">Drink</button>
      <button class="bigbtn ghost" id="no">Walk on</button>`);
    $('yes').onclick = () => { S.hp = Math.min(S.maxHp, S.hp + 12); S.deck.push('sootlung'); hidePanel(); toMap(); };
  }
  $('no').onclick = () => { hidePanel(); toMap(); };
}
function win() {
  S.phase = 'win'; sfx.win();
  showPanel(`<h1>👑</h1><h2>THE KING BURNS</h2>
    <p>You crossed the Ashen Road with <b>${cardsLeft()} cards left</b> and
    <b>${S.ash.length} in the ash pile</b> — every one of them spent on purpose.
    ${S.kills} kills, ${S.turns} turns, ${S.gold} gold, ${S.hp}/${S.maxHp} HP.</p>
    <button class="bigbtn" onclick="location.reload()">Burn another deck</button>`);
  render();
}
function lose(why) {
  if (S.phase === 'lose' || S.phase === 'win') return;
  S.phase = 'lose'; sfx.lose();
  showPanel(`<h1>🌑</h1><h2>ASHES TO ASHES</h2>
    <p>${why}</p>
    <p>You reached room <b>${Math.min(S.floor + 1, 8)} of 8</b>, burned
    <b>${S.ash.length} cards</b>, slew <b>${S.kills}</b> creatures.
    The deck remembers. Run it again.</p>
    <button class="bigbtn" onclick="location.reload()">New run</button>`);
  render();
}

// --- rendering ---
function cardHTML(id, idx = -1) {
  const c = CARDS[id];
  const playable = idx >= 0 && S.phase === 'combat' && !S.busy && c.cost <= S.energy;
  return `<div class="card ${c.rarity}${idx >= 0 && !playable ? ' unplayable' : ''}${S.selected === idx ? ' sel' : ''}" data-hand="${idx}">
    <div class="cost">${c.cost}</div>
    <div class="cname">${c.name}</div>
    <div class="cart">${c.art}</div>
    <div class="ctype">${c.type} · ${c.rarity}</div>
    <div class="ctext">${c.text}</div>
    <div class="burntag">🔥 BURNS WHEN PLAYED</div>
  </div>`;
}
function floatText(enemy, text, cls = '') {
  const host = enemy ? document.querySelector(`[data-enemy="${S.enemies.indexOf(enemy)}"]`)
                     : document.querySelector('[data-player]');
  if (!host) return;
  const d = document.createElement('div');
  d.className = 'dmg ' + cls; d.textContent = text; host.appendChild(d);
  setTimeout(() => d.remove(), 1050);
}
function flashHit(e) {
  const el = document.querySelector(`[data-enemy="${S.enemies.indexOf(e)}"]`);
  if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
}
function render() {
  $('hpfill').style.width = `${Math.max(0, S.hp / S.maxHp * 100)}%`;
  $('hptext').textContent = `❤️ ${S.hp} / ${S.maxHp}${S.block ? `   🛡️ ${S.block}` : ''}${S.strength ? `   💪 +${S.strength}` : ''}`;
  $('energy').innerHTML = Array.from({ length: S.maxEnergy }, (_, i) =>
    `<div class="orb${i < S.energy ? ' on' : ''}"></div>`).join('');
  $('deckn').textContent = cardsLeft();
  $('ashn').textContent = S.ash.length; $('ashn2').textContent = S.ash.length;
  $('drawn').textContent = S.deck.length;
  $('goldn').textContent = S.gold;
  $('endturn').disabled = S.phase !== 'combat' || S.busy;
  // map
  const map = $('map'); map.innerHTML = '';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%');
  for (let f = 0; f < S.map.length - 1; f++)
    for (const a of S.map[f]) for (const b of S.map[f + 1])
      svg.innerHTML += `<line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%" stroke="rgba(255,170,90,.35)" stroke-width="2" stroke-dasharray="5 5"/>`;
  map.appendChild(svg);
  for (const row of S.map) for (const node of row) {
    const el = document.createElement('div');
    const isNext = S.phase === 'map' && node.floor === S.floor;
    el.className = `node${node.type === 'boss' ? ' boss' : ''}${node.done ? ' done' : ''}${S.here === node ? ' here' : ''}${isNext ? ' next' : ''}`;
    el.style.left = node.x + '%'; el.style.top = node.y + '%';
    el.textContent = NODE_ICON[node.type];
    el.title = `${NODE_NAME[node.type]} — room ${node.floor + 1} of 8`;
    if (isNext) el.onclick = () => enterNode(node);
    map.appendChild(el);
  }
  $('roomlabel').textContent = S.phase === 'combat'
    ? `— ROOM ${Math.min(S.floor + 1, 8)} OF 8 · ${S.here ? NODE_NAME[S.here.type] : 'BATTLE'} —`
    : S.phase === 'map' ? '— CHOOSE YOUR NEXT ROOM ON THE MAP —' : '';
  // actors
  const actors = $('actors'); actors.innerHTML = '';
  const hero = document.createElement('div');
  hero.className = 'actor'; hero.dataset.player = '1';
  hero.innerHTML = `<span class="art">🧙</span><div class="name">The Ashwalker</div>
    <div class="ehp"><i style="width:${S.hp / S.maxHp * 100}%"></i><span>${S.hp}/${S.maxHp}</span></div>
    <div class="tags">${S.block ? `<span class="tag">🛡️ ${S.block}</span>` : ''}${S.strength ? `<span class="tag">💪 +${S.strength}</span>` : ''}</div>`;
  actors.appendChild(hero);
  S.enemies.forEach((e, i) => {
    if (e.hp <= 0) return;
    const el = document.createElement('div');
    const m = intentOf(e);
    el.className = `actor${e.boss ? ' boss' : S.enemies.length > 1 ? ' small' : ''}${S.selected >= 0 ? ' targetable' : ''}`;
    el.dataset.enemy = i;
    el.innerHTML = `<div class="intent ${m.kind === 'defend' ? 'def' : m.kind === 'buff' ? 'buff' : ''}" title="Intent: what it does next turn">${intentText(e)}</div>
      <span class="art">${e.art}</span><div class="name">${e.name}</div>
      <div class="ehp"><i style="width:${Math.max(0, e.hp / e.maxHp * 100)}%"></i><span>${Math.max(0, e.hp)}/${e.maxHp}</span></div>
      <div class="tags">${e.block ? `<span class="tag">🛡️ ${e.block}</span>` : ''}${e.buff ? `<span class="tag">💪 +${e.buff}</span>` : ''}${e.weak ? `<span class="tag">🌫️ weak</span>` : ''}${e.vuln ? `<span class="tag">💥 vuln</span>` : ''}</div>`;
    el.onclick = () => { if (S.selected >= 0) playCard(S.selected, e); };
    actors.appendChild(el);
  });
  if (S.phase === 'map') {
    const hint = document.createElement('div');
    hint.className = 'actor';
    hint.innerHTML = `<span class="art">🗺️</span><div class="name">The road forks…</div>
      <div class="tags"><span class="tag">${cardsLeft()} cards left · ${S.ash.length} burned</span></div>`;
    actors.appendChild(hint);
  }
  // hand + ash
  $('hand').innerHTML = S.hand.map((id, i) => cardHTML(id, i)).join('')
    || '<div style="font-style:italic;color:#c9a37e;padding-bottom:70px">No cards in hand — the fire is dying…</div>';
  document.querySelectorAll('#hand .card').forEach((el) => {
    el.onclick = () => playCard(Number(el.dataset.hand));
  });
  $('ashlist').innerHTML = S.ash.slice(-9).reverse()
    .map((id) => `<div class="ashcard">🔥 ${CARDS[id].name}</div>`).join('')
    || '<div style="color:#97887b;font-style:italic;font-size:12px">nothing burned yet</div>';
}
function showPanel(html) { $('panel').innerHTML = html; $('overlay').classList.remove('hidden'); }
function hidePanel() { $('overlay').classList.add('hidden'); }

// backdrop ridge + ambient embers
const ridge = document.createElement('div');
ridge.className = 'ridge'; ridge.textContent = '⛰️🏰⛰️🌋⛰️';
$('field').appendChild(ridge);
for (let i = 0; i < 26; i++) {
  const e = document.createElement('div'); e.className = 'ember';
  const s = 3 + rnd() * 7;
  e.style.cssText = `left:${rnd() * 100}%;bottom:${rnd() * 18}%;width:${s}px;height:${s}px;animation-duration:${3.5 + rnd() * 5}s;animation-delay:${-rnd() * 6}s`;
  $('field').appendChild(e);
}

$('endturn').onclick = endTurn;
document.addEventListener('keydown', (ev) => {
  if (ev.key >= '1' && ev.key <= '7') playCard(Number(ev.key) - 1);
  else if (ev.key.toLowerCase() === 'e') endTurn();
});

// --- boot / screenshot staging (?shot=cover|map|reward|boss) ---
newRun();
const shot = params.get('shot');
function stageCombat(floor, kinds, hand, ash, hp, deckN = 11) {
  S.floor = floor; S.hp = hp; S.ash = ash; S.gold = 47;
  S.map.flat().forEach((n) => { n.done = n.floor < floor; });
  S.here = S.map[floor][0]; S.here.done = true;
  S.deck = shuffle([...START_DECK]).slice(0, deckN);
  S.enemies = kinds.map((key) => {
    const b = ENEMIES[key];
    return { key, name: b.name, art: b.art, boss: !!b.boss, hp: Math.round(b.hp * 0.78), maxHp: b.hp,
             block: key === 'golem' ? 8 : 0, weak: 0, vuln: key === 'moth' ? 1 : 0, buff: 0, moveIdx: 0 };
  });
  S.hand = hand; S.energy = 3; S.block = 7; S.phase = 'combat'; S.busy = false;
}
if (shot === 'cover') {
  stageCombat(2, ['golem', 'moth'], ['pyre', 'ashshield', 'twin', 'reclaim', 'heavy'],
    ['spark', 'guard', 'kindle', 'spark', 'guard', 'twin'], 54);
  msg('Feed the Pyre: +6 damage from your 6 burned cards. Every play burns forever.');
  render();
} else if (shot === 'boss') {
  stageCombat(7, ['king'], ['anvil', 'phoenix', 'mirror', 'flare', 'rain'],
    ['spark', 'guard', 'heavy', 'twin', 'kindle', 'soot', 'crack', 'spark', 'guard'], 41, 6);
  msg('Room 8 of 8. 11 cards left in your life. Make them count.');
  render();
} else if (shot === 'map') {
  S.floor = 4; S.hp = 52; S.gold = 83; S.ash = ['spark', 'guard', 'kindle', 'heavy', 'spark', 'twin', 'guard'];
  S.map.flat().forEach((n) => { n.done = n.floor < 4; });
  S.here = S.map[3][0]; S.deck = shuffle([...START_DECK]); S.hand = [];
  toMap();
} else if (shot === 'reward') {
  stageCombat(1, ['hound'], ['spark', 'guard', 'kindle'], ['spark', 'heavy', 'twin', 'guard'], 61);
  S.enemies = []; fightWon();
} else {
  S.phase = 'title'; render();
  showPanel(`<h1>PYREDECK</h1>
    <p>Every deckbuilder lets you reshuffle. <b>Not this one.</b></p>
    <p>Your <b>27 cards</b> are a finite fire. Every card you play
    <b>burns forever</b> — no discard pile, no reshuffle. Cross
    <b>8 rooms</b> of the Ashen Road, earn new cards as fuel, rest to sift
    the ash, and kill <b>The Unburnt King</b> before your deck — and you —
    burn out.</p>
    <p>⚔️ Click a card, then an enemy · enemies telegraph their
    <b>intent</b> · keys <b>1–7</b> play, <b>E</b> ends the turn.</p>
    <button class="bigbtn" id="startbtn">🔥 Light the deck</button>`);
  $('startbtn').onclick = () => { hidePanel(); S.phase = 'map'; msg('Choose your first room — battle is the only way in.'); render(); };
}

// greedy autopilot for verification (?auto=1): proves a full run completes
if (params.get('auto')) {
  hidePanel(); S.phase = 'map'; render();
  const tick = () => {
    if (S.phase === 'win' || S.phase === 'lose') {
      document.title = `AUTO ${S.phase} floor=${S.floor} hp=${S.hp} ash=${S.ash.length} left=${cardsLeft()}`;
      return;
    }
    if (S.phase === 'map') { const n = S.map[S.floor]?.[0]; if (n) enterNode(n); }
    else if (S.phase === 'reward') document.querySelector('#rewardrow .card')?.click();
    else if (S.phase === 'room') document.querySelector('#panel .bigbtn')?.click();
    else if (S.phase === 'combat' && !S.busy) {
      const i = S.hand.findIndex((id) => CARDS[id].cost <= S.energy && CARDS[id].type !== 'curse');
      if (i >= 0) { S.selected = -1; const t = S.enemies.find((e) => e.hp > 0); playCard(i, t); }
      else endTurn();
    }
    setTimeout(tick, 90);
  };
  setTimeout(tick, 300);
}
window.__pyredeck = S;
