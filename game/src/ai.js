// Emberfall Duels — Malach's brain. He plays one action at a time so the
// table can animate each step: lethal first, then good trades, then the
// most valuable card he can afford, then attacks. He is beatable on
// Standard and genuinely dangerous on Ashen (more health, bigger hand).

import { CARDS } from './cards.js';
import {
  playRequirement, playCard, attack, attackTargets, other,
} from './engine.js';

const creatureValue = (c) =>
  c.atk * 1.15 + c.hp + (c.keywords.includes('guard') ? 1.6 : 0) +
  (c.keywords.includes('ward') && c.warded ? 1.4 : 0) +
  (c.keywords.includes('drain') ? 1.2 : 0);

const cardValue = (card) => {
  if (card.kind === 'creature') {
    return card.cost * 2.1 + card.atk + card.hp * 0.8 +
      (card.spark ?? 0) * 1.3 + (card.draw ?? 0) * 1.6 +
      card.keywords.length * 0.9;
  }
  const s = card.spell;
  if (s.type === 'damage') return s.amount * 1.7;
  if (s.type === 'heal') return 4.5;
  if (s.type === 'rally') return 3;
  if (s.type === 'sweep') return 6;
  return 3;
};

// Best target for `amount` damage dealt by `who`: a kill on the most
// valuable creature, else the hero (especially for lethal).
function bestDamageTarget(state, who, amount, requirement) {
  const enemy = state[other(who)];
  if (enemy.hp <= amount) return requirement === 'any' ? `hero:${other(who)}` : 'hero';
  const kills = enemy.board
    .filter((c) => !c.warded && c.hp <= amount)
    .sort((a, b) => creatureValue(b) - creatureValue(a));
  if (kills.length > 0) return kills[0].uid;
  const warded = enemy.board.filter((c) => c.warded).sort((a, b) => creatureValue(b) - creatureValue(a));
  if (warded.length > 0 && amount >= 3) return warded[0].uid; // pop a big ward
  return requirement === 'any' ? `hero:${other(who)}` : 'hero';
}

// One AI action. Returns a short description, or null when he is done.
export function aiTakeOneAction(state, who, events) {
  if (state.phase !== 'playing' || state.turn !== who) return null;
  const side = state[who];
  const enemy = state[other(who)];

  // 1. Lethal on board? Swing everything at the hero.
  const ready = side.board.filter((c) => c.ready && c.atk > 0);
  const targets = attackTargets(state, who);
  const faceDamage = ready.reduce((sum, c) => sum + c.atk, 0);
  if (targets.includes('hero') && faceDamage >= enemy.hp && ready.length > 0) {
    const attacker = ready.sort((a, b) => b.atk - a.atk)[0];
    attack(state, who, attacker.uid, 'hero', events);
    return 'attack';
  }

  // 2. Play cards: highest value first, but hold sweep/heal for value.
  const playable = side.hand
    .map((cardId, index) => ({ cardId, index, card: CARDS[cardId], req: playRequirement(state, who, cardId) }))
    .filter((p) => p.req !== null)
    .filter((p) => {
      if (p.card.spell?.type === 'sweep') return enemy.board.length >= 2;
      if (p.card.spell?.type === 'heal') return side.hp <= side.maxHp - 4 || side.hand.length <= 2;
      if (p.card.spell?.type === 'rally') return side.board.length >= 2;
      return true;
    })
    .sort((a, b) => cardValue(b.card) - cardValue(a.card));

  if (playable.length > 0) {
    const pick = playable[0];
    let target = null;
    if (pick.req === 'enemy') {
      target = bestDamageTarget(state, who, pick.card.spark, 'enemy');
    } else if (pick.req === 'any') {
      target = bestDamageTarget(state, who, pick.card.spell.amount, 'any');
      // Don't waste a big burn spell on the hero early with no kill in sight.
      if (typeof target === 'string' && target.startsWith('hero') && enemy.hp > pick.card.spell.amount + 6 &&
          enemy.board.length > 0 && side.embers > pick.card.cost) {
        const chip = enemy.board.slice().sort((a, b) => creatureValue(b) - creatureValue(a))[0];
        if (chip) target = chip.uid;
      }
    }
    if (playCard(state, who, pick.index, target, events)) return 'play';
  }

  // 3. Attacks: take winning trades, clear guards, otherwise go face —
  //    unless the enemy board threatens lethal next turn, then trade down.
  if (ready.length > 0) {
    const enemyThreat = enemy.board.reduce((sum, c) => sum + c.atk, 0);
    const mustDefend = enemyThreat >= side.hp - 2;
    const attacker = ready.sort((a, b) => creatureValue(a) - creatureValue(b))[0];
    const legal = attackTargets(state, who);
    const legalCreatures = enemy.board.filter((c) => legal.includes(c.uid));

    const winningTrade = legalCreatures
      .filter((c) => !c.warded && c.hp <= attacker.atk && creatureValue(c) >= creatureValue(attacker) - 0.5)
      .sort((a, b) => creatureValue(b) - creatureValue(a))[0];
    const guard = legalCreatures.find((c) => c.keywords.includes('guard'));

    let target = null;
    if (winningTrade) target = winningTrade.uid;
    else if (guard) target = guard.uid;
    else if (mustDefend && legalCreatures.length > 0) {
      target = legalCreatures.sort((a, b) => b.atk - a.atk)[0].uid;
    } else if (legal.includes('hero')) target = 'hero';
    else if (legalCreatures.length > 0) target = legalCreatures[0].uid;

    if (target !== null && attack(state, who, attacker.uid, target, events)) return 'attack';
    // Attacker could not move (shouldn't happen) — mark spent to avoid a loop.
    attacker.ready = false;
    return 'pass';
  }

  return null;
}
