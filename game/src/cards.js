// Emberfall Duels — the card pool. Every card is original to this game:
// wardens, drakes and ember-spells of the Ashen Court. A card is either a
// creature (attack/health, keywords) or a spell (one-shot effect).
//
// Keywords:
//   Guard  — enemies must attack this creature before your hero.
//   Rush   — can attack the turn it is played.
//   Ward   — the first damage it would take is negated.
//   Drain  — damage it deals also heals your hero.
//   Spark n— when played, deal n damage to a chosen enemy (creature or hero).
//   Draw n — when played, draw n cards.

export const CARDS = {
  // ---- creatures -------------------------------------------------------
  cinder_imp: {
    id: 'cinder_imp', name: 'Cinder Imp', cost: 1, kind: 'creature',
    atk: 2, hp: 1, art: '👺', hue: 'linear-gradient(160deg,#8c2f16,#4a1408)',
    tribe: 'Imp', text: '<b>Rush.</b> It arrives already swinging.',
    keywords: ['rush'],
  },
  ash_squire: {
    id: 'ash_squire', name: 'Ash Squire', cost: 1, kind: 'creature',
    atk: 1, hp: 3, art: '🛡️', hue: 'linear-gradient(160deg,#6e5a33,#3a2c14)',
    tribe: 'Warden', text: '<b>Guard.</b> A small shield, held high.',
    keywords: ['guard'],
  },
  ember_fox: {
    id: 'ember_fox', name: 'Ember Fox', cost: 2, kind: 'creature',
    atk: 3, hp: 2, art: '🦊', hue: 'linear-gradient(160deg,#b85a1a,#5e2a08)',
    tribe: 'Beast', text: 'Quick paws, quicker teeth.',
    keywords: [],
  },
  lantern_moth: {
    id: 'lantern_moth', name: 'Lantern Moth', cost: 2, kind: 'creature',
    atk: 1, hp: 2, art: '🦋', hue: 'linear-gradient(160deg,#7a6a2a,#40360f)',
    tribe: 'Spirit', text: '<b>Draw 1</b> when played. It knows the way.',
    keywords: [], draw: 1,
  },
  soot_golem: {
    id: 'soot_golem', name: 'Soot Golem', cost: 3, kind: 'creature',
    atk: 2, hp: 6, art: '🗿', hue: 'linear-gradient(160deg,#4d4238,#241b12)',
    tribe: 'Golem', text: '<b>Guard.</b> The hearth, standing up.',
    keywords: ['guard'],
  },
  pyre_knight: {
    id: 'pyre_knight', name: 'Pyre Knight', cost: 3, kind: 'creature',
    atk: 4, hp: 3, art: '♞', hue: 'linear-gradient(160deg,#93351c,#4a1608)',
    tribe: 'Knight', text: '<b>Spark 1</b> when played.',
    keywords: [], spark: 1,
  },
  veil_serpent: {
    id: 'veil_serpent', name: 'Veil Serpent', cost: 3, kind: 'creature',
    atk: 3, hp: 4, art: '🐍', hue: 'linear-gradient(160deg,#2e5e4e,#12332a)',
    tribe: 'Serpent', text: '<b>Ward.</b> The first blow slides off.',
    keywords: ['ward'],
  },
  thorn_dryad: {
    id: 'thorn_dryad', name: 'Thorn Dryad', cost: 4, kind: 'creature',
    atk: 3, hp: 5, art: '🌿', hue: 'linear-gradient(160deg,#3f6b2e,#1c3612)',
    tribe: 'Dryad', text: '<b>Drain.</b> Her roots drink deep.',
    keywords: ['drain'],
  },
  storm_roc: {
    id: 'storm_roc', name: 'Storm Roc', cost: 4, kind: 'creature',
    atk: 5, hp: 4, art: '🦅', hue: 'linear-gradient(160deg,#3a5a7a,#16283e)',
    tribe: 'Bird', text: '<b>Rush.</b> Thunder, with talons.',
    keywords: ['rush'],
  },
  bell_warden: {
    id: 'bell_warden', name: 'Bell Warden', cost: 5, kind: 'creature',
    atk: 4, hp: 7, art: '🔔', hue: 'linear-gradient(160deg,#8a6a24,#46350e)',
    tribe: 'Warden', text: '<b>Guard. Ward.</b> The bell does not flinch.',
    keywords: ['guard', 'ward'],
  },
  ash_drake: {
    id: 'ash_drake', name: 'Ash Drake', cost: 6, kind: 'creature',
    atk: 7, hp: 6, art: '🐉', hue: 'linear-gradient(160deg,#7a2a3a,#3a0f18)',
    tribe: 'Drake', text: '<b>Spark 2</b> when played. The court holds its breath.',
    keywords: [], spark: 2,
  },
  emberfall_titan: {
    id: 'emberfall_titan', name: 'Emberfall Titan', cost: 7, kind: 'creature',
    atk: 8, hp: 9, art: '🌋', hue: 'linear-gradient(160deg,#a83a14,#4a1404)',
    tribe: 'Titan', text: '<b>Guard. Drain.</b> The mountain, come to collect.',
    keywords: ['guard', 'drain'],
  },
  // ---- spells ----------------------------------------------------------
  kindle: {
    id: 'kindle', name: 'Kindle', cost: 1, kind: 'spell',
    art: '🔥', hue: 'linear-gradient(160deg,#c05f1a,#5e2a08)',
    tribe: 'Ember spell', text: 'Deal <b>2 damage</b> to any creature or hero.',
    spell: { type: 'damage', amount: 2, target: 'any' },
  },
  mend_the_ash: {
    id: 'mend_the_ash', name: 'Mend the Ash', cost: 2, kind: 'spell',
    art: '✨', hue: 'linear-gradient(160deg,#3f7a5c,#173d2a)',
    tribe: 'Ember spell', text: 'Restore <b>5 health</b> to your hero. <b>Draw 1.</b>',
    spell: { type: 'heal', amount: 5, draw: 1 },
  },
  falling_star: {
    id: 'falling_star', name: 'Falling Star', cost: 3, kind: 'spell',
    art: '☄️', hue: 'linear-gradient(160deg,#4a3a7a,#1e163e)',
    tribe: 'Ember spell', text: 'Deal <b>4 damage</b> to any creature or hero.',
    spell: { type: 'damage', amount: 4, target: 'any' },
  },
  rally_the_court: {
    id: 'rally_the_court', name: 'Rally the Court', cost: 3, kind: 'spell',
    art: '📯', hue: 'linear-gradient(160deg,#8a6a24,#40300e)',
    tribe: 'Ember spell', text: 'Your creatures gain <b>+1/+1</b>. <b>Draw 1.</b>',
    spell: { type: 'rally', amount: 1, draw: 1 },
  },
  wildfire: {
    id: 'wildfire', name: 'Wildfire', cost: 5, kind: 'spell',
    art: '🌪️', hue: 'linear-gradient(160deg,#a83a14,#4a1404)',
    tribe: 'Ember spell', text: 'Deal <b>3 damage</b> to <b>all</b> enemy creatures.',
    spell: { type: 'sweep', amount: 3 },
  },
};

export const cardById = (id) => CARDS[id];

// Each duelist brings a 22-card deck built from the same pool, weighted so
// early turns always have a play and late turns have a finisher.
export const DECK_RECIPE = [
  'cinder_imp', 'cinder_imp', 'ash_squire', 'ash_squire',
  'ember_fox', 'ember_fox', 'lantern_moth', 'kindle', 'kindle',
  'soot_golem', 'pyre_knight', 'pyre_knight', 'veil_serpent',
  'mend_the_ash', 'falling_star', 'thorn_dryad', 'storm_roc',
  'rally_the_court', 'bell_warden', 'wildfire', 'ash_drake',
  'emberfall_titan',
];

export const HEROES = {
  you: { name: 'Wren', title: 'Ember Warden', face: '♜', hp: 26 },
  foe: { name: 'Malach', title: 'the Ashen Herald', face: '♞', hp: 26 },
};

export const DIFFICULTIES = {
  story: { label: 'Story', foeHp: 22, foeHand: 4, blurb: 'A gentler herald' },
  standard: { label: 'Standard', foeHp: 26, foeHand: 5, blurb: 'The true duel' },
  ashen: { label: 'Ashen', foeHp: 32, foeHand: 6, blurb: 'He does not blink' },
};
