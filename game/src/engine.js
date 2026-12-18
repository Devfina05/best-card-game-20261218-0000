// Emberfall Duels — the rules engine. Pure state transitions, no DOM:
// main.js renders whatever this produces, ai.js decides the foe's moves,
// and the same code can be simulated headlessly to check balance.
//
// A side is { hero, hp, maxHp, deck[], hand[], board[], embers, maxEmbers,
// fatigue }. Board creatures are instances: { uid, cardId, atk, hp, maxHp,
// keywords:Set-like array, warded, ready, justPlayed }.

import { CARDS, DECK_RECIPE, HEROES, DIFFICULTIES } from './cards.js';

export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 8;
export const MAX_EMBERS = 7;

let uidCounter = 1;

// Small deterministic RNG (mulberry32) so ?seed= replays a match exactly.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function makeSide(who, hp, rng) {
  return {
    who,
    hero: HEROES[who],
    hp,
    maxHp: hp,
    deck: shuffled(DECK_RECIPE, rng),
    hand: [],
    board: [],
    embers: 0,
    maxEmbers: 0,
    fatigue: 0,
  };
}

export function newMatch({ seed = 1, difficulty = 'standard' } = {}) {
  const rng = makeRng(seed);
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.standard;
  const state = {
    seed,
    difficulty,
    rng,
    round: 1,
    turn: 'you', // 'you' | 'foe'
    phase: 'playing', // 'playing' | 'won' | 'lost'
    you: makeSide('you', HEROES.you.hp, rng),
    foe: makeSide('foe', diff.foeHp, rng),
    log: [],
    stats: { cardsPlayed: 0, damageDealt: 0, creaturesSlain: 0 },
  };
  drawCards(state, 'you', 5, []);
  drawCards(state, 'foe', diff.foeHand, []);
  beginTurn(state, 'you', []);
  logLine(state, `The duel begins. <b>Wren</b> faces <b>Malach</b> — first hero to fall loses.`);
  return state;
}

export function logLine(state, html, cls = '') {
  state.log.push({ html, cls });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

export const other = (who) => (who === 'you' ? 'foe' : 'you');
export const sideOf = (state, who) => state[who];

export function drawCards(state, who, count, events) {
  const side = state[who];
  for (let i = 0; i < count; i++) {
    if (side.deck.length === 0) {
      side.fatigue += 1;
      damageHero(state, who, side.fatigue, events, 'the empty deck');
      logLine(state, `<b>${side.hero.name}</b> reaches for a card that is not there — <b>${side.fatigue} fatigue</b>.`, who === 'you' ? 'bad' : 'good');
      continue;
    }
    const cardId = side.deck.pop();
    if (side.hand.length >= HAND_LIMIT) {
      logLine(state, `<b>${side.hero.name}</b>'s hand is full — ${CARDS[cardId].name} burns away.`);
      continue;
    }
    side.hand.push(cardId);
    events.push({ type: 'draw', who, cardId });
  }
}

export function beginTurn(state, who, events) {
  const side = state[who];
  state.turn = who;
  side.maxEmbers = Math.min(MAX_EMBERS, side.maxEmbers + 1);
  side.embers = side.maxEmbers;
  for (const c of side.board) { c.ready = true; c.justPlayed = false; }
  if (!(who === 'you' && state.round === 1 && side.maxEmbers === 1)) {
    drawCards(state, who, 1, events);
  }
  events.push({ type: 'turn', who });
}

export function endTurn(state, events) {
  if (state.phase !== 'playing') return;
  const next = other(state.turn);
  if (next === 'you') state.round += 1;
  beginTurn(state, next, events);
  checkEnd(state, events);
}

// ---- damage / healing ---------------------------------------------------

export function damageHero(state, who, amount, events, source = '') {
  const side = state[who];
  side.hp -= amount;
  events.push({ type: 'hero-damage', who, amount, source });
  if (who === 'foe') state.stats.damageDealt += amount;
  checkEnd(state, events);
}

export function healHero(state, who, amount, events) {
  const side = state[who];
  const healed = Math.min(amount, side.maxHp - side.hp);
  side.hp += healed;
  if (healed > 0) events.push({ type: 'hero-heal', who, amount: healed });
  return healed;
}

// Returns true if the creature died.
export function damageCreature(state, ownerWho, creature, amount, events) {
  if (amount <= 0) return false;
  if (creature.warded) {
    creature.warded = false;
    events.push({ type: 'ward-pop', who: ownerWho, uid: creature.uid });
    logLine(state, `<b>${CARDS[creature.cardId].name}</b>'s ward shatters — no damage.`);
    return false;
  }
  creature.hp -= amount;
  events.push({ type: 'creature-damage', who: ownerWho, uid: creature.uid, amount });
  if (creature.hp <= 0) {
    const side = state[ownerWho];
    side.board = side.board.filter((c) => c.uid !== creature.uid);
    events.push({ type: 'creature-dies', who: ownerWho, uid: creature.uid, cardId: creature.cardId });
    if (ownerWho === 'foe') state.stats.creaturesSlain += 1;
    logLine(state, `<b>${CARDS[creature.cardId].name}</b> crumbles to ash.`);
    return true;
  }
  return false;
}

export function checkEnd(state, events) {
  if (state.phase !== 'playing') return;
  if (state.foe.hp <= 0 && state.you.hp <= 0) {
    state.phase = 'lost';
    logLine(state, 'Both heroes fall. The ash keeps what it is owed.', 'bad');
  } else if (state.foe.hp <= 0) {
    state.phase = 'won';
    logLine(state, '<b>Malach</b> kneels in the ash. The court is yours.', 'good');
  } else if (state.you.hp <= 0) {
    state.phase = 'lost';
    logLine(state, '<b>Wren</b> falls. The embers go dark.', 'bad');
  }
  if (state.phase !== 'playing') events.push({ type: 'game-end', phase: state.phase });
}

// ---- playing cards --------------------------------------------------------

// What a hand card needs before it can resolve:
//   null          — cannot be played at all right now
//   'none'        — plays immediately
//   'enemy'       — needs a target: enemy creature uid, or 'hero'
//   'any'         — needs a target on either side (uid or 'hero:you'/'hero:foe')
export function playRequirement(state, who, cardId) {
  const side = state[who];
  const card = CARDS[cardId];
  if (!card || side.embers < card.cost) return null;
  if (card.kind === 'creature') {
    if (side.board.length >= BOARD_LIMIT) return null;
    return card.spark ? 'enemy' : 'none';
  }
  if (card.spell.type === 'damage') return 'any';
  return 'none';
}

export function legalTargets(state, who, requirement) {
  const foe = state[other(who)];
  const mine = state[who];
  if (requirement === 'enemy') {
    return [...foe.board.map((c) => c.uid), 'hero'];
  }
  if (requirement === 'any') {
    return [
      ...foe.board.map((c) => c.uid), 'hero:foe',
      ...mine.board.map((c) => c.uid), 'hero:you',
    ];
  }
  return [];
}

function findCreature(state, uid) {
  for (const who of ['you', 'foe']) {
    const c = state[who].board.find((x) => x.uid === uid);
    if (c) return { who, creature: c };
  }
  return null;
}

// Play hand[index] for `who`. target: uid | 'hero' | 'hero:you' | 'hero:foe' | null
export function playCard(state, who, handIndex, target, events) {
  const side = state[who];
  const cardId = side.hand[handIndex];
  if (!cardId) return false;
  const card = CARDS[cardId];
  const req = playRequirement(state, who, cardId);
  if (req === null) return false;
  if (req !== 'none' && target == null) return false;

  side.hand.splice(handIndex, 1);
  side.embers -= card.cost;
  if (who === 'you') state.stats.cardsPlayed += 1;
  events.push({ type: 'play', who, cardId });
  logLine(state, `<b>${side.hero.name}</b> plays <b>${card.name}</b> (${card.cost}◆).`);

  if (card.kind === 'creature') {
    const creature = {
      uid: uidCounter++,
      cardId,
      atk: card.atk,
      hp: card.hp,
      maxHp: card.hp,
      keywords: card.keywords.slice(),
      warded: card.keywords.includes('ward'),
      ready: card.keywords.includes('rush'),
      justPlayed: true,
    };
    side.board.push(creature);
    events.push({ type: 'summon', who, uid: creature.uid, cardId });
    if (card.draw) drawCards(state, who, card.draw, events);
    if (card.spark) applyTargetDamage(state, who, target, card.spark, events, card.name);
  } else {
    resolveSpell(state, who, card, target, events);
  }
  checkEnd(state, events);
  return true;
}

function applyTargetDamage(state, who, target, amount, events, sourceName) {
  if (target === 'hero') {
    damageHero(state, other(who), amount, events, sourceName);
    logLine(state, `${sourceName} scorches <b>${state[other(who)].hero.name}</b> for <b>${amount}</b>.`, who === 'you' ? 'good' : 'bad');
    return;
  }
  if (target === 'hero:you' || target === 'hero:foe') {
    const victim = target.slice(5);
    damageHero(state, victim, amount, events, sourceName);
    logLine(state, `${sourceName} scorches <b>${state[victim].hero.name}</b> for <b>${amount}</b>.`, victim === 'foe' ? 'good' : 'bad');
    return;
  }
  const found = findCreature(state, target);
  if (found) {
    logLine(state, `${sourceName} hits <b>${CARDS[found.creature.cardId].name}</b> for <b>${amount}</b>.`);
    damageCreature(state, found.who, found.creature, amount, events);
  }
}

function resolveSpell(state, who, card, target, events) {
  const spell = card.spell;
  if (spell.type === 'damage') {
    applyTargetDamage(state, who, target, spell.amount, events, card.name);
  } else if (spell.type === 'heal') {
    const healed = healHero(state, who, spell.amount, events);
    logLine(state, `<b>${state[who].hero.name}</b> mends for <b>${healed}</b>.`, who === 'you' ? 'good' : 'bad');
  } else if (spell.type === 'rally') {
    for (const c of state[who].board) {
      c.atk += spell.amount; c.hp += spell.amount; c.maxHp += spell.amount;
      events.push({ type: 'buff', who, uid: c.uid, amount: spell.amount });
    }
    logLine(state, `The court rallies — every creature grows <b>+${spell.amount}/+${spell.amount}</b>.`);
  } else if (spell.type === 'sweep') {
    const victims = state[other(who)].board.slice();
    logLine(state, `<b>Wildfire</b> rolls over ${victims.length} creature${victims.length === 1 ? '' : 's'}.`);
    for (const c of victims) damageCreature(state, other(who), c, spell.amount, events);
  }
  if (spell.draw) drawCards(state, who, spell.draw, events);
}

// ---- attacking ------------------------------------------------------------

// Enemy uids a ready creature may attack, plus 'hero' when no Guard blocks.
export function attackTargets(state, who) {
  const foe = state[other(who)];
  const guards = foe.board.filter((c) => c.keywords.includes('guard'));
  if (guards.length > 0) return guards.map((c) => c.uid);
  return [...foe.board.map((c) => c.uid), 'hero'];
}

export function attack(state, who, attackerUid, target, events) {
  const side = state[who];
  const attacker = side.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready || state.phase !== 'playing') return false;
  if (!attackTargets(state, who).includes(target)) return false;
  attacker.ready = false;
  const atkName = CARDS[attacker.cardId].name;
  events.push({ type: 'attack', who, uid: attackerUid, target });

  if (target === 'hero') {
    damageHero(state, other(who), attacker.atk, events, atkName);
    logLine(state, `<b>${atkName}</b> strikes <b>${state[other(who)].hero.name}</b> for <b>${attacker.atk}</b>.`, who === 'you' ? 'good' : 'bad');
    if (attacker.keywords.includes('drain')) healHero(state, who, attacker.atk, events);
  } else {
    const found = findCreature(state, target);
    if (!found) return false;
    const defender = found.creature;
    const defName = CARDS[defender.cardId].name;
    logLine(state, `<b>${atkName}</b> (${attacker.atk}/${attacker.hp}) clashes with <b>${defName}</b> (${defender.atk}/${defender.hp}).`);
    const dealt = attacker.atk;
    damageCreature(state, found.who, defender, dealt, events);
    if (attacker.keywords.includes('drain') && dealt > 0) healHero(state, who, dealt, events);
    // The defender strikes back, even as it falls.
    if (side.board.some((c) => c.uid === attackerUid)) {
      damageCreature(state, who, attacker, defender.atk, events);
    }
  }
  checkEnd(state, events);
  return true;
}

export function hasAnyPlay(state, who) {
  const side = state[who];
  const canPlay = side.hand.some((id) => playRequirement(state, who, id) !== null);
  const canAttack = side.board.some((c) => c.ready && c.atk > 0);
  return canPlay || canAttack;
}
