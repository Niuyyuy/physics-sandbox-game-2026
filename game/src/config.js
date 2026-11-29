// Gravity Yard — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Downward acceleration, pixels per second squared. Gravity flips sign with the G key. */
export const GRAVITY = 1500;

/** The most dynamic bodies the yard holds at once; older spawned ones stop appearing past it. */
export const MAX_BODIES = 140;

/** Seconds on the clock when a Topple Challenge starts. */
export const CHALLENGE_SECONDS = 60;

/** Points for a tower block knocked off its pedestal, and for a body a bomb destroys. */
export const SCORE_TOPPLE = 10;
export const SCORE_BLAST = 25;

/** A chain of scoring events inside this many seconds steps the combo multiplier up. */
export const COMBO_WINDOW = 2.5;

/** Materials: how heavy a body is, how much it bounces, and how it looks. */
export const MATERIALS = {
  wood: { density: 1.0, restitution: 0.28, fill: '#c98f4e', edge: '#8a5a24', label: 'Wood' },
  steel: { density: 3.0, restitution: 0.12, fill: '#9aa7b5', edge: '#5d6b7a', label: 'Steel' },
  rubber: { density: 0.8, restitution: 0.86, fill: '#e4572e', edge: '#8f2f12', label: 'Rubber' },
  bomb: { density: 1.0, restitution: 0.2, fill: '#2b2b33', edge: '#000000', label: 'Bomb' },
  balloon: { density: -0.35, restitution: 0.45, fill: '#f2c94c', edge: '#a8842a', label: 'Balloon' },
};

/** Spawnable pieces, in toolbar order: the key, the shape, the material, the size. */
export const PIECES = [
  { key: '1', kind: 'ball', material: 'wood', radius: 22, name: 'Wood ball' },
  { key: '2', kind: 'ball', material: 'steel', radius: 20, name: 'Steel ball' },
  { key: '3', kind: 'ball', material: 'rubber', radius: 24, name: 'Rubber ball' },
  { key: '4', kind: 'box', material: 'wood', width: 52, height: 52, name: 'Crate' },
  { key: '5', kind: 'box', material: 'wood', width: 110, height: 18, name: 'Plank' },
  { key: '6', kind: 'ball', material: 'bomb', radius: 18, name: 'Bomb' },
  { key: '7', kind: 'ball', material: 'balloon', radius: 26, name: 'Balloon' },
];

/** Tools that are not pieces: grab to drag a body, eraser to remove one. */
export const TOOLS = [
  { key: '8', name: 'Grab', verb: 'drag bodies' },
  { key: '9', name: 'Erase', verb: 'remove bodies' },
];

/** The yard's static scenery: floor, walls and the two platforms. */
export const STATICS = [
  { x: 0, y: 672, width: 1280, height: 48, kind: 'floor' },
  { x: -20, y: 0, width: 20, height: 720, kind: 'wall' },
  { x: 1280, y: 0, width: 20, height: 720, kind: 'wall' },
  { x: 830, y: 560, width: 330, height: 22, kind: 'pedestal' },
  { x: 90, y: 470, width: 220, height: 20, kind: 'shelf' },
];

/** Where the tower template stands: centred on the pedestal, one crate wide. */
export const TOWER = { x: 995, baseY: 560, crates: 5, crate: 52, gap: 2 };

/** The palette for the sky, ground, toolbar and overlays. */
export const PALETTE = {
  skyTop: '#1c2b4a',
  skyMid: '#3a5a80',
  skyBottom: '#7fa3c4',
  ground: '#4a3b2c',
  groundTop: '#6b563e',
  pedestal: '#8a7a5f',
  shelf: '#7a6a4f',
  toolbar: 'rgba(12, 18, 32, 0.88)',
  toolbarEdge: '#4d6a8a',
  hudText: '#f4f1e6',
  accent: '#ffd166',
  danger: '#ef476f',
};
