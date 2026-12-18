// Emberfall Duels — screenshot staging. ?shot=title|play|win|loss builds a
// real mid-duel position through the same engine state the game renders,
// so the screenshots are honest renders of the game's own code.

import { CARDS } from './cards.js';
import { newMatch, logLine } from './engine.js';

let shotUid = 9000;
function creature(cardId, { hp = null, ready = true, warded = null } = {}) {
  const card = CARDS[cardId];
  return {
    uid: shotUid++,
    cardId,
    atk: card.atk,
    hp: hp ?? card.hp,
    maxHp: card.hp,
    keywords: card.keywords.slice(),
    warded: warded ?? card.keywords.includes('ward'),
    ready,
    justPlayed: false,
  };
}

function midDuel(seed) {
  const state = newMatch({ seed, difficulty: 'standard' });
  state.round = 5;
  state.turn = 'you';
  state.you.hp = 19;
  state.foe.hp = 17;
  state.you.maxEmbers = 5; state.you.embers = 4;
  state.foe.maxEmbers = 5; state.foe.embers = 0;
  state.you.board = [
    creature('soot_golem', { hp: 4 }),
    creature('ember_fox'),
    creature('veil_serpent'),
  ];
  state.foe.board = [
    creature('pyre_knight', { hp: 2 }),
    creature('bell_warden'),
    creature('cinder_imp'),
  ];
  state.you.hand = ['storm_roc', 'falling_star', 'thorn_dryad', 'kindle', 'ash_drake'];
  state.foe.hand = ['wildfire', 'ash_squire', 'ember_fox', 'mend_the_ash'];
  state.you.deck = state.you.deck.slice(0, 11);
  state.foe.deck = state.foe.deck.slice(0, 12);
  state.log = [];
  logLine(state, '<b>Malach</b> plays <b>Bell Warden</b> (5◆).');
  logLine(state, '<b>Pyre Knight</b> (4/3) clashes with <b>Soot Golem</b> (2/6).');
  logLine(state, '<b>Soot Golem</b> crumbles… no — it holds at 4 health.', 'good');
  logLine(state, 'Your turn. <b>4 embers</b> burn bright.');
  state.stats = { cardsPlayed: 7, damageDealt: 9, creaturesSlain: 3 };
  return state;
}

export function shotState(kind, seed) {
  if (kind === 'play') return midDuel(seed);
  if (kind === 'win' || kind === 'loss') {
    const state = midDuel(seed);
    state.round = 9;
    if (kind === 'win') {
      state.foe.hp = 0;
      state.you.hp = 11;
      state.phase = 'won';
      state.foe.board = [creature('ash_squire', { hp: 1 })];
      state.you.board = [creature('ash_drake'), creature('thorn_dryad', { hp: 3 }), creature('ember_fox')];
      state.stats = { cardsPlayed: 13, damageDealt: 26, creaturesSlain: 8 };
      logLine(state, '<b>Ash Drake</b> strikes <b>Malach</b> for <b>7</b>.', 'good');
      logLine(state, '<b>Malach</b> kneels in the ash. The court is yours.', 'good');
    } else {
      state.you.hp = 0;
      state.foe.hp = 14;
      state.phase = 'lost';
      state.you.board = [creature('lantern_moth', { hp: 1 })];
      state.foe.board = [creature('emberfall_titan'), creature('storm_roc', { hp: 2 })];
      state.stats = { cardsPlayed: 11, damageDealt: 12, creaturesSlain: 5 };
      logLine(state, '<b>Emberfall Titan</b> strikes <b>Wren</b> for <b>8</b>.', 'bad');
      logLine(state, '<b>Wren</b> falls. The embers go dark.', 'bad');
    }
    return state;
  }
  // title: a fresh duel behind the title panel
  return newMatch({ seed, difficulty: 'standard' });
}
