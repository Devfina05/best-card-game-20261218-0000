// Emberfall Duels — game wiring: input (mouse + keyboard), the foe's
// animated turn, overlays (title / help / victory / defeat), floating
// combat numbers, sound cues and the drifting-ember backdrop.

import { CARDS, DIFFICULTIES } from './cards.js';
import {
  newMatch, playCard, playRequirement, legalTargets, attack, endTurn,
  hasAnyPlay, logLine,
} from './engine.js';
import { aiTakeOneAction } from './ai.js';
import { render, cardElement, floatText, anchorFor } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { shotState } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const shot = params.get('shot');

let state = shot ? shotState(shot, seed) : newMatch({ seed });
let difficulty = 'standard';
const ui = {
  busy: false,          // foe is acting / animations running
  pending: null,        // { handIndex, requirement } awaiting a target
  selectedAttacker: null,
  targetUids: [],
  targetHeroes: [],
  hint: '',
  justPlayedUid: null,
  nothingLeft: false,
};

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function refresh() {
  ui.nothingLeft = state.turn === 'you' && state.phase === 'playing' && !hasAnyPlay(state, 'you');
  render(state, ui);
}

function clearSelection() {
  ui.pending = null;
  ui.selectedAttacker = null;
  ui.targetUids = [];
  ui.targetHeroes = [];
  ui.hint = '';
}

// Turn engine events into sound + floating numbers.
function presentEvents(events) {
  for (const ev of events) {
    if (ev.type === 'play') {
      const card = CARDS[ev.cardId];
      if (card.kind === 'spell') sfx.spell(); else sfx.play();
    } else if (ev.type === 'summon') {
      ui.justPlayedUid = ev.uid;
    } else if (ev.type === 'attack') {
      sfx.attack();
    } else if (ev.type === 'hero-damage') {
      sfx.hurt();
      floatText(anchorFor(state, ev.who), `-${ev.amount} ❤`, 'dmg');
      const portrait = $(ev.who === 'you' ? 'my-portrait' : 'foe-portrait');
      portrait.classList.remove('hurt'); void portrait.offsetWidth; portrait.classList.add('hurt');
    } else if (ev.type === 'hero-heal') {
      sfx.heal();
      floatText(anchorFor(state, ev.who), `+${ev.amount} ❤`, 'heal');
    } else if (ev.type === 'creature-damage') {
      floatText(anchorFor(state, ev.who, ev.uid), `-${ev.amount}`, 'dmg');
    } else if (ev.type === 'creature-dies') {
      sfx.die();
    } else if (ev.type === 'ward-pop') {
      sfx.ward();
      floatText(anchorFor(state, ev.who, ev.uid), '◈ ward!', 'info');
    } else if (ev.type === 'buff') {
      floatText(anchorFor(state, ev.who, ev.uid), `+${ev.amount}/+${ev.amount}`, 'heal');
    } else if (ev.type === 'draw' && ev.who === 'you') {
      sfx.draw();
    }
  }
}

function afterAction(events) {
  presentEvents(events);
  refresh();
  if (state.phase !== 'playing') {
    ui.busy = false;
    clearSelection();
    refresh();
    setTimeout(() => showEnd(), 900);
    if (state.phase === 'won') sfx.win(); else sfx.lose();
  }
}

// ---- player actions -------------------------------------------------------

function tryPlayHandCard(handIndex) {
  if (ui.busy || state.turn !== 'you' || state.phase !== 'playing') return;
  const cardId = state.you.hand[handIndex];
  if (!cardId) return;
  const card = CARDS[cardId];
  const req = playRequirement(state, 'you', cardId);
  if (req === null) {
    ui.hint = state.you.embers < card.cost
      ? `Not enough embers — ${card.name} costs ${card.cost}◆, you have ${state.you.embers}.`
      : 'Your board is full (5 creatures).';
    sfx.select();
    refresh();
    return;
  }
  if (req === 'none') {
    clearSelection();
    const events = [];
    if (playCard(state, 'you', handIndex, null, events)) afterAction(events);
    return;
  }
  // Needs a target: highlight everything legal.
  ui.selectedAttacker = null;
  ui.pending = { handIndex, requirement: req };
  const targets = legalTargets(state, 'you', req);
  ui.targetUids = targets.filter((t) => typeof t === 'number');
  ui.targetHeroes = targets
    .filter((t) => typeof t === 'string')
    .map((t) => (t === 'hero' ? 'foe' : t.slice(5)));
  ui.hint = req === 'enemy'
    ? `${card.name}: choose an enemy creature or Malach himself (Esc to cancel)`
    : `${card.name}: choose any creature or hero (Esc to cancel)`;
  sfx.select();
  refresh();
}

function resolvePendingTarget(target) {
  const { handIndex } = ui.pending;
  clearSelection();
  const events = [];
  if (playCard(state, 'you', handIndex, target, events)) afterAction(events);
  else refresh();
}

function trySelectAttacker(uid) {
  const creature = state.you.board.find((c) => c.uid === uid);
  if (!creature || ui.busy || state.turn !== 'you' || state.phase !== 'playing') return;
  if (!creature.ready) {
    ui.hint = creature.justPlayed
      ? `${CARDS[creature.cardId].name} just arrived — it attacks next turn (Rush creatures attack at once).`
      : `${CARDS[creature.cardId].name} has already attacked this turn.`;
    refresh();
    return;
  }
  if (ui.selectedAttacker === uid) { clearSelection(); refresh(); return; }
  ui.pending = null;
  ui.selectedAttacker = uid;
  ui.targetUids = [];
  ui.targetHeroes = [];
  const guards = state.foe.board.filter((c) => c.keywords.includes('guard'));
  ui.hint = guards.length > 0
    ? `${CARDS[creature.cardId].name} must strike a Guard first — click the highlighted foe.`
    : `${CARDS[creature.cardId].name} ready — click an enemy creature, or Malach himself.`;
  // Highlight legal creature targets.
  ui.targetUids = (guards.length > 0 ? guards : state.foe.board).map((c) => c.uid);
  sfx.select();
  refresh();
}

function resolveAttack(target) {
  const attackerUid = ui.selectedAttacker;
  clearSelection();
  const events = [];
  if (attack(state, 'you', attackerUid, target, events)) afterAction(events);
  else refresh();
}

async function playerEndTurn() {
  if (ui.busy || state.turn !== 'you' || state.phase !== 'playing') return;
  clearSelection();
  ui.busy = true;
  const events = [];
  endTurn(state, events);
  logLine(state, '— <b>Malach</b>’s turn —');
  presentEvents(events);
  refresh();
  await wait(650);

  // Malach acts one step at a time so every play is readable.
  let guard = 0;
  while (state.phase === 'playing' && guard++ < 40) {
    const stepEvents = [];
    const action = aiTakeOneAction(state, 'foe', stepEvents);
    if (!action) break;
    afterAction(stepEvents);
    if (state.phase !== 'playing') return;
    await wait(action === 'attack' ? 720 : 820);
  }
  if (state.phase !== 'playing') return;

  const backEvents = [];
  endTurn(state, backEvents);
  logLine(state, `— Round ${state.round}: your turn, <b>${state.you.embers} embers</b> —`);
  ui.busy = false;
  presentEvents(backEvents);
  sfx.turn();
  refresh();
}

// ---- overlays ---------------------------------------------------------------

function showOverlay(html) {
  $('panel').innerHTML = html;
  $('overlay').classList.remove('hidden');
}
function hideOverlay() { $('overlay').classList.add('hidden'); }

const RULES_HTML = `
  <div class="rules">
    <p>⚔️ You are <b>Wren, Ember Warden</b>. Across the table sits <b>Malach, the Ashen Herald</b>.
    Reduce his <b>❤ life</b> to zero before he does the same to you.</p>
    <p>◆ Each turn your <b>embers</b> grow by one (up to 7) and refill. Spend them on creatures and spells —
    the orange gem is a card's cost, the gold badge its <b>attack</b>, the red badge its <b>health</b>.</p>
    <p>🃏 Click a glowing card to play it. Click a glowing creature, then a target, to attack.
    Creatures strike back when attacked, so trade wisely.</p>
    <p>🛡️ <b>Guard</b> must be attacked first · <b>Rush</b> attacks at once · <b>Ward</b> negates one blow ·
    <b>Drain</b> heals your hero · <b>Spark</b> burns a chosen enemy as it arrives.</p>
  </div>`;

function showTitle() {
  const diffButtons = Object.entries(DIFFICULTIES).map(([key, d]) => `
    <button type="button" class="diff-btn${key === 'standard' ? ' primary' : ''}" data-diff="${key}">
      ${key === 'story' ? '🌱' : key === 'standard' ? '⚔️' : '🌋'} ${d.label}
      <small>${d.blurb} · Malach ❤ ${d.foeHp}</small>
    </button>`).join('');
  showOverlay(`
    <div class="kicker">A card game of the Ashen Court</div>
    <h1>Emberfall<br>Duels</h1>
    <p class="tagline">Spend your embers. Summon your court. Outwit the Herald.</p>
    <div class="sample-cards" id="sample-cards"></div>
    <div class="diff-row">${diffButtons}</div>
    <p class="keys"><kbd>1</kbd>–<kbd>8</kbd> play a card · <kbd>Enter</kbd> end turn ·
    <kbd>Esc</kbd> cancel · <kbd>H</kbd> help · <kbd>M</kbd> sound</p>
  `);
  const samples = $('sample-cards');
  for (const id of ['ash_drake', 'bell_warden', 'falling_star']) {
    samples.appendChild(cardElement(id));
  }
  $('panel').querySelectorAll('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => startMatch(btn.dataset.diff));
  });
}

function showHelp() {
  showOverlay(`
    <div class="kicker">How to play</div>
    <h2>Emberfall Duels</h2>
    ${RULES_HTML}
    <div class="diff-row">
      <button type="button" class="diff-btn primary" id="help-close">Back to the duel ⚔️</button>
      <button type="button" class="diff-btn" id="help-restart">New duel</button>
    </div>
    <p class="keys"><kbd>1</kbd>–<kbd>8</kbd> play · <kbd>Enter</kbd>/<kbd>Space</kbd> end turn ·
    <kbd>Esc</kbd> cancel · <kbd>M</kbd> sound</p>
  `);
  $('help-close').addEventListener('click', hideOverlay);
  $('help-restart').addEventListener('click', () => startMatch(difficulty));
}

function showEnd() {
  const won = state.phase === 'won';
  showOverlay(`
    <div class="trophy">${won ? '🏆' : '🌑'}</div>
    <div class="kicker">${won ? 'Victory' : 'Defeat'}</div>
    <h2>${won ? 'The court is yours, Wren' : 'The embers go dark'}</h2>
    <p class="tagline">${won
      ? 'Malach kneels in the ash and yields the Ashen Court.'
      : 'Malach gathers the last embers and walks into the smoke.'}</p>
    <div class="final-stats">
      <div><b>${state.round}</b>rounds</div>
      <div><b>${state.stats.cardsPlayed}</b>cards played</div>
      <div><b>${state.stats.damageDealt}</b>damage to Malach</div>
      <div><b>${state.stats.creaturesSlain}</b>creatures slain</div>
      <div><b>${Math.max(0, state.you.hp)} ❤</b>your life left</div>
    </div>
    <div class="diff-row">
      <button type="button" class="diff-btn primary" id="rematch">⚔️ Rematch (${DIFFICULTIES[difficulty].label})</button>
      <button type="button" class="diff-btn" id="to-title">Title screen</button>
    </div>
  `);
  $('rematch').addEventListener('click', () => startMatch(difficulty));
  $('to-title').addEventListener('click', showTitle);
}

function startMatch(diff) {
  difficulty = diff;
  state = newMatch({ seed: Math.floor(Math.random() * 1e9), difficulty: diff });
  ui.busy = false;
  clearSelection();
  hideOverlay();
  sfx.play();
  refresh();
}

// ---- input ------------------------------------------------------------------

document.addEventListener('click', (event) => {
  const handCard = event.target.closest('#hand .card');
  if (handCard) { tryPlayHandCard(Number(handCard.dataset.handIndex)); return; }

  const boardCard = event.target.closest('#board .card');
  if (boardCard) {
    const uid = Number(boardCard.dataset.uid);
    const owner = boardCard.dataset.owner;
    if (ui.pending && ui.targetUids.includes(uid)) {
      resolvePendingTarget(uid);
    } else if (ui.selectedAttacker != null && owner === 'foe' && ui.targetUids.includes(uid)) {
      resolveAttack(uid);
    } else if (owner === 'you') {
      trySelectAttacker(uid);
    }
    return;
  }

  const portrait = event.target.closest('.hero-portrait');
  if (portrait) {
    const who = portrait.id === 'my-portrait' ? 'you' : 'foe';
    if (ui.pending && ui.targetHeroes.includes(who)) {
      resolvePendingTarget(ui.pending.requirement === 'enemy' ? 'hero' : `hero:${who}`);
    } else if (ui.selectedAttacker != null && who === 'foe') {
      resolveAttack('hero');
    }
  }
});

$('end-turn').addEventListener('click', playerEndTurn);
$('help-btn').addEventListener('click', showHelp);
$('sound-btn').addEventListener('click', () => {
  setMuted(!isMuted());
  $('sound-btn').textContent = isMuted() ? '♪ Off' : '♪ On';
  if (!isMuted()) sfx.select();
});

document.addEventListener('keydown', (event) => {
  if (!$('overlay').classList.contains('hidden')) {
    if (event.key === 'Escape' && state.phase === 'playing') hideOverlay();
    if (event.key === 'Enter' && shot !== 'title') {
      const primary = $('panel').querySelector('.diff-btn.primary');
      if (primary) primary.click();
    }
    return;
  }
  if (event.key >= '1' && event.key <= '8') tryPlayHandCard(Number(event.key) - 1);
  else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); playerEndTurn(); }
  else if (event.key === 'Escape') { clearSelection(); refresh(); }
  else if (event.key === 'h' || event.key === 'H') showHelp();
  else if (event.key === 'm' || event.key === 'M') $('sound-btn').click();
});

// ---- drifting embers backdrop ----------------------------------------------

function startEmberBackdrop() {
  const canvas = $('embers');
  const ctx = canvas.getContext('2d');
  let w = 0; let h = 0;
  const resize = () => { w = canvas.width = innerWidth; h = canvas.height = innerHeight; };
  resize();
  addEventListener('resize', resize);
  const motes = Array.from({ length: 70 }, () => ({
    x: Math.random(), y: Math.random(),
    r: 0.8 + Math.random() * 2.2,
    speed: 0.008 + Math.random() * 0.03,
    drift: (Math.random() - 0.5) * 0.012,
    phase: Math.random() * Math.PI * 2,
  }));
  let t = 0;
  (function frame() {
    t += 0.016;
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      m.y -= m.speed / 60;
      m.x += Math.sin(t * 1.4 + m.phase) * m.drift / 60;
      if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      const flicker = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.2 + m.phase));
      ctx.beginPath();
      ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, ${140 + Math.floor(60 * flicker)}, 60, ${0.5 * flicker})`;
      ctx.shadowColor = 'rgba(255,122,47,.9)';
      ctx.shadowBlur = 9;
      ctx.fill();
    }
    requestAnimationFrame(frame);
  })();
}

// ---- boot ---------------------------------------------------------------------

startEmberBackdrop();
refresh();
if (shot === 'win' || shot === 'loss') showEnd();
else if (shot === 'play') hideOverlay();
else showTitle();
