// Emberfall Duels — rendering. Builds the table DOM from engine state:
// heroes with life totals, both boards, the player's fanned hand, embers,
// deck counts and the battle log. Interaction state (what is selected,
// what can be targeted) comes in from main.js as `ui`.

import { CARDS } from './cards.js';
import { playRequirement, attackTargets, BOARD_LIMIT, MAX_EMBERS } from './engine.js';

const $ = (id) => document.getElementById(id);

export function cardElement(cardId, instance = null) {
  const card = CARDS[cardId];
  const el = document.createElement('div');
  el.className = `card ${card.kind}`;
  const atk = instance ? instance.atk : card.atk;
  const hp = instance ? instance.hp : card.hp;
  const damaged = instance && instance.hp < instance.maxHp;
  el.innerHTML = `
    <div class="cost" title="${card.cost} embers">${card.cost}</div>
    <div class="cname">${card.name}</div>
    <div class="art" style="background:${card.hue}">${card.art}</div>
    <div class="ctype">${card.kind === 'creature' ? card.tribe : card.tribe}</div>
    <div class="ctext">${card.text}</div>
    ${card.kind === 'creature' ? `
    <div class="stats">
      <span class="stat atk" title="Attack">${atk}</span>
      <span class="stat hp${damaged ? ' damaged' : ''}" title="Health">${hp}</span>
    </div>` : '<div class="stats"><span></span><span class="ctype">✦ spell ✦</span><span></span></div>'}
  `;
  if (instance?.warded) el.classList.add('warded');
  return el;
}

function renderBoardRow(el, state, who, ui) {
  el.innerHTML = '';
  const side = state[who];
  const myTurn = state.turn === 'you' && state.phase === 'playing' && !ui.busy;
  for (const creature of side.board) {
    const cardEl = cardElement(creature.cardId, creature);
    cardEl.dataset.uid = creature.uid;
    cardEl.dataset.owner = who;
    if (ui.justPlayedUid === creature.uid) cardEl.classList.add('just-played');
    if (who === 'you' && myTurn && creature.ready && !ui.pending) cardEl.classList.add('ready');
    if (who === 'you' && creature.justPlayed && !creature.ready) cardEl.classList.add('sleeping');
    if (ui.selectedAttacker === creature.uid) cardEl.classList.add('selected');
    if (ui.targetUids?.includes(creature.uid)) cardEl.classList.add('targetable');
    el.appendChild(cardEl);
  }
  for (let i = side.board.length; i < BOARD_LIMIT; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.textContent = '✦';
    el.appendChild(slot);
  }
}

function renderHand(state, ui) {
  const hand = $('hand');
  hand.innerHTML = '';
  const n = state.you.hand.length;
  state.you.hand.forEach((cardId, index) => {
    const card = CARDS[cardId];
    const el = cardElement(cardId);
    el.dataset.handIndex = index;
    const playable = state.turn === 'you' && state.phase === 'playing' && !ui.busy &&
      playRequirement(state, 'you', cardId) !== null;
    el.classList.add(playable ? 'playable' : 'unaffordable');
    if (ui.pending?.handIndex === index) el.classList.add('selected');
    const spread = n > 1 ? (index - (n - 1) / 2) : 0;
    el.style.transform = `rotate(${spread * 3.2}deg) translateY(${Math.abs(spread) * 7}px)`;
    el.style.zIndex = ui.pending?.handIndex === index ? 9 : index + 1;
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = index + 1;
    el.appendChild(key);
    el.title = `${card.name} — ${card.cost} embers (key ${index + 1})`;
    hand.appendChild(el);
  });
  if (n === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'color:var(--ink-dim);font-style:italic;font-size:18px;padding-bottom:70px';
    empty.textContent = 'Your hand is empty — end the turn to draw.';
    hand.appendChild(empty);
  }
}

function renderFoeHand(state) {
  const el = $('foe-hand');
  el.innerHTML = '';
  const n = state.foe.hand.length;
  for (let i = 0; i < n; i++) {
    const back = document.createElement('div');
    back.className = 'card-back';
    const spread = n > 1 ? (i - (n - 1) / 2) : 0;
    back.style.transform = `rotate(${spread * 4}deg) translateY(${Math.abs(spread) * 3}px)`;
    el.appendChild(back);
  }
}

function renderHero(state, who, ui) {
  const side = state[who];
  $(`${who === 'you' ? 'my' : 'foe'}-hp`).textContent = Math.max(0, side.hp);
  $(`${who === 'you' ? 'my' : 'foe'}-hpfill`).style.width =
    `${Math.max(0, Math.min(100, (side.hp / side.maxHp) * 100))}%`;
  $(`${who === 'you' ? 'my' : 'foe'}-sub`).textContent =
    `❤ ${Math.max(0, side.hp)} / ${side.maxHp} · Deck ${side.deck.length} · Hand ${side.hand.length}`;
  $(`${who === 'you' ? 'my' : 'foe'}-deck-count`).textContent = side.deck.length;
  const portrait = $(`${who === 'you' ? 'my' : 'foe'}-portrait`);
  const targetable =
    (ui.pending && ui.targetHeroes?.includes(who)) ||
    (ui.selectedAttacker != null && who === 'foe' && attackTargets(state, 'you').includes('hero'));
  portrait.classList.toggle('targetable', Boolean(targetable));
}

function renderEmbers(state) {
  const pips = $('embers-pips');
  pips.innerHTML = '';
  for (let i = 0; i < MAX_EMBERS; i++) {
    const pip = document.createElement('span');
    pip.className = `pip${i < state.you.embers ? ' lit' : ''}`;
    pip.textContent = '◆';
    pip.style.opacity = i < state.you.maxEmbers ? '1' : '0.35';
    pips.appendChild(pip);
  }
  $('ember-label').textContent =
    `${state.you.embers} / ${state.you.maxEmbers} embers · Malach has ${state.foe.embers} / ${state.foe.maxEmbers}`;
}

function renderLog(state) {
  const log = $('log');
  const lines = state.log.slice(-7);
  log.innerHTML = '<div class="log-title">⚔ Battle log</div>' +
    lines.map((l) => `<div class="${l.cls}">${l.html}</div>`).join('');
}

export function render(state, ui) {
  renderHero(state, 'you', ui);
  renderHero(state, 'foe', ui);
  renderFoeHand(state);
  renderBoardRow($('foe-board'), state, 'foe', ui);
  renderBoardRow($('my-board'), state, 'you', ui);
  renderHand(state, ui);
  renderEmbers(state);
  renderLog(state);

  const banner = $('turn-banner');
  if (state.phase === 'won') banner.textContent = '🏆 Victory — the court is yours';
  else if (state.phase === 'lost') banner.textContent = '🌑 Defeat — the embers go dark';
  else if (state.turn === 'you') banner.textContent = ui.busy ? '…' : '⚔ Your turn';
  else banner.textContent = '♞ Malach is plotting…';
  $('round-label').textContent =
    `Round ${state.round} · ${state.difficulty[0].toUpperCase()}${state.difficulty.slice(1)}`;

  const endBtn = $('end-turn');
  const myTurn = state.turn === 'you' && state.phase === 'playing' && !ui.busy;
  endBtn.disabled = !myTurn;
  endBtn.textContent = state.turn === 'you' ? 'End Turn ⏎' : 'Malach’s turn…';
  endBtn.classList.toggle('glow', Boolean(myTurn && ui.nothingLeft));

  const hint = $('hint');
  hint.textContent = ui.hint ?? '';
  hint.classList.toggle('show', Boolean(ui.hint));

  $('sr-status').textContent =
    `Round ${state.round}. Wren ${Math.max(0, state.you.hp)} health, Malach ${Math.max(0, state.foe.hp)} health. ` +
    (state.phase === 'playing' ? (state.turn === 'you' ? 'Your turn.' : 'Malach’s turn.') : state.phase);
}

// Floating combat numbers anchored to a board card or hero portrait.
export function floatText(anchorEl, text, cls) {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height / 2}px`;
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

export function anchorFor(state, who, uid = null) {
  if (uid != null) {
    const el = document.querySelector(`.card[data-uid="${uid}"]`);
    if (el) return el;
  }
  return $(who === 'you' ? 'my-portrait' : 'foe-portrait');
}
