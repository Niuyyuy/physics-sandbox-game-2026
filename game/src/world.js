// Gravity Yard — the world: what is in the yard, how the player builds in
// it, and what scores. The physics lives in physics.js; this file is the
// rules on top of it: spawn pieces, raise towers and bridges, blow things
// up, and count what falls off the pedestal.

import {
  CHALLENGE_SECONDS,
  COMBO_WINDOW,
  FIELD,
  MAX_BODIES,
  PIECES,
  SCORE_BLAST,
  SCORE_TOPPLE,
  STATICS,
  TOWER,
} from './config.js';
import { createBody, createStatic, stepPhysics } from './physics.js';
import { createRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const EVENT_OVER = 1;

/** The whole game state, fresh from a seed. */
export function createWorld(seed) {
  const world = {
    seed,
    random: createRandom(seed),
    bodies: [],
    statics: STATICS.map((def) => createStatic(def)),
    particles: [],
    screen: SCREEN_TITLE,
    freeBuild: false,
    tool: '1',
    gravityUp: false,
    score: 0,
    combo: 1,
    comboTimer: 0,
    toppled: 0,
    towerTotal: 0,
    blasted: 0,
    time: 0,
    timeLeft: CHALLENGE_SECONDS,
    best: 0,
    lastImpact: 0,
    shake: 0,
    message: '',
    messageTimer: 0,
  };
  buildTower(world);
  return world;
}

/** The pedestal the tower stands on, from the config's statics, for scoring topples. */
function pedestal() {
  return STATICS.find((def) => def.kind === 'pedestal');
}

/** Raise the starter tower: five crates stacked on the pedestal. */
export function buildTower(world) {
  const { x, baseY, crates, crate, gap } = TOWER;
  for (let level = 0; level < crates; level += 1) {
    const body = createBody('box', x, baseY - crate / 2 - level * (crate + gap), {
      width: crate,
      height: crate,
      material: 'wood',
      tower: true,
    });
    world.bodies.push(body);
  }
  world.towerTotal = crates;
}

/** A bridge of planks across two low stacks, on the left of the yard. */
export function buildBridge(world) {
  const baseY = 672;
  for (const stackX of [300, 520]) {
    for (let level = 0; level < 3; level += 1) {
      world.bodies.push(createBody('box', stackX, baseY - 26 - level * 54, {
        width: 52,
        height: 52,
        material: 'wood',
      }));
    }
  }
  for (let index = 0; index < 3; index += 1) {
    world.bodies.push(createBody('box', 355 + index * 55, baseY - 172, {
      width: 110,
      height: 18,
      material: 'wood',
    }));
  }
}

/** A pyramid of crates on the floor, left of centre. */
export function buildPyramid(world) {
  const baseY = 672;
  const rows = [4, 3, 2, 1];
  rows.forEach((count, row) => {
    for (let index = 0; index < count; index += 1) {
      const x = 430 + (index - (count - 1) / 2) * 56 + (rows.length - 1 - row) * 4;
      world.bodies.push(createBody('box', x, baseY - 26 - row * 54, {
        width: 52,
        height: 52,
        material: 'wood',
      }));
    }
  });
}

/** A row of domino planks, ready for one push. */
export function buildDominoes(world) {
  for (let index = 0; index < 9; index += 1) {
    world.bodies.push(createBody('box', 180 + index * 62, 672 - 45, {
      width: 16,
      height: 90,
      material: 'wood',
    }));
  }
}

/** Raise a named template: tower, bridge, pyramid or dominoes. */
export function spawnTemplate(world, name) {
  if (name === 'tower') buildTower(world);
  else if (name === 'bridge') buildBridge(world);
  else if (name === 'pyramid') buildPyramid(world);
  else if (name === 'dominoes') buildDominoes(world);
  trimBodies(world);
}

/** Drop the yard's body count back under the cap, oldest first. */
function trimBodies(world) {
  while (world.bodies.length > MAX_BODIES) {
    const oldest = world.bodies.find((body) => !body.tower);
    if (oldest === undefined) break;
    oldest.dead = true;
    world.bodies = world.bodies.filter((body) => !body.dead);
  }
}

/** Spawn one piece of the current tool at (x, y), with a little seeded wobble. */
export function spawnPiece(world, x, y) {
  const piece = PIECES.find((entry) => entry.key === world.tool);
  if (piece === undefined) return null;
  if (world.bodies.length >= MAX_BODIES) return null;
  const wobble = range(world.random, -6, 6);
  const body = piece.kind === 'circle'
    ? createBody('circle', x + wobble, y, { radius: piece.radius, material: piece.material })
    : createBody('box', x + wobble, y, { width: piece.width, height: piece.height, material: piece.material });
  body.vx = range(world.random, -30, 30);
  world.bodies.push(body);
  return body;
}

/** Remove every body whose centre falls inside a small radius of (x, y). */
export function eraseAt(world, x, y) {
  const before = world.bodies.length;
  world.bodies = world.bodies.filter((body) => {
    const dx = body.x - x;
    const dy = body.y - y;
    return dx * dx + dy * dy > 50 * 50;
  });
  return before - world.bodies.length;
}

/** The body under (x, y), if any — the topmost one wins. */
export function bodyAt(world, x, y) {
  for (let index = world.bodies.length - 1; index >= 0; index -= 1) {
    const body = world.bodies[index];
    if (body.shape === 'circle') {
      const dx = x - body.x;
      const dy = y - body.y;
      if (dx * dx + dy * dy <= body.radius * body.radius) return body;
    } else if (Math.abs(x - body.x) <= body.width / 2 && Math.abs(y - body.y) <= body.height / 2) {
      return body;
    }
  }
  return null;
}

/** Blow up at (x, y): bodies in the blast fly outward, near ones are destroyed. */
export function explode(world, x, y) {
  const radius = 150;
  let destroyed = 0;
  for (const body of world.bodies) {
    if (body.dead) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) continue;
    if (dist < 70) {
      body.dead = true;
      destroyed += 1;
      burst(world, body.x, body.y, body.material === 'bomb' ? '#2b2b33' : '#c98f4e', 10);
    } else {
      const push = (1 - dist / radius) * 900;
      const nx = dist === 0 ? 0 : dx / dist;
      const ny = dist === 0 ? -1 : dy / dist;
      body.vx += nx * push;
      body.vy += ny * push - 200;
    }
  }
  burst(world, x, y, '#ffb703', 22);
  burst(world, x, y, '#ef476f', 12);
  world.bodies = world.bodies.filter((body) => !body.dead);
  world.shake = 14;
  if (destroyed > 0) {
    world.blasted += destroyed;
    addScore(world, destroyed * SCORE_BLAST);
  }
  return destroyed;
}

/** A spray of short-lived particles at (x, y), in one colour. */
export function burst(world, x, y, color, count) {
  for (let index = 0; index < count; index += 1) {
    const angle = world.random() * Math.PI * 2;
    const speed = range(world.random, 60, 420);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      life: range(world.random, 0.4, 0.9),
      maxLife: 0.9,
      size: range(world.random, 3, 8),
      color,
    });
  }
}

/** Add points, stepping the combo up when scoring events come in a chain. */
export function addScore(world, points) {
  world.score += points * world.combo;
  if (world.comboTimer > 0) {
    world.combo = Math.min(5, world.combo + 1);
  } else {
    world.combo = 1;
  }
  world.comboTimer = COMBO_WINDOW;
}

/** A tower block counts when it leaves the tower: tipped over, shoved off the pedestal's line, or down on the floor. */
function scoreTopples(world) {
  for (const body of world.bodies) {
    if (!body.tower || body.scored || body.dead) continue;
    const tipped = Math.abs(body.angle) > 0.5;
    const shoved = Math.abs(body.x - TOWER.x) > 45;
    const floored = body.y + body.height / 2 > 668;
    if (tipped || shoved || floored) {
      body.scored = true;
      world.toppled += 1;
      addScore(world, SCORE_TOPPLE);
      burst(world, body.x, body.y - 20, '#ffd166', 8);
    }
  }
}

/** A short note over the yard, fading after a couple of seconds. */
export function say(world, message) {
  world.message = message;
  world.messageTimer = 2.5;
}

/** Back to a fresh yard: new tower, score and clock reset, same seed. */
export function resetWorld(world) {
  const keepSeed = world.seed;
  const fresh = createWorld(keepSeed);
  fresh.best = Math.max(world.best, world.score);
  fresh.freeBuild = world.freeBuild;
  Object.assign(world, fresh);
  world.screen = SCREEN_PLAY;
}

/** One fixed step of the rules: physics, scoring, the clock, particles. */
export function updateWorld(world, input, dt) {
  world.time += dt;
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 1;
  }
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  const gravity = world.gravityUp ? -1500 : 1500;
  const hardest = stepPhysics(world.bodies, world.statics, dt, gravity);
  world.lastImpact = hardest;
  for (const particle of world.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 900 * dt;
    particle.life -= dt;
  }
  world.particles = world.particles.filter((particle) => particle.life > 0);
  scoreTopples(world);
  if (!world.freeBuild && world.screen === SCREEN_PLAY) {
    world.timeLeft -= dt;
    if (world.timeLeft <= 0) {
      world.timeLeft = 0;
      world.screen = SCREEN_OVER;
      world.best = Math.max(world.best, world.score);
      return EVENT_OVER;
    }
  }
  // A grab drags its body toward the pointer on a stiff spring.
  if (input.grab !== null && input.pointer.down) {
    const body = input.grab;
    body.vx += (input.pointer.x - body.x) * 18 * dt;
    body.vy += (input.pointer.y - body.y) * 18 * dt;
    body.vx *= 0.92;
    body.vy *= 0.92;
  }
  return 0;
}

/** The yard's field size, for the renderer and the input mapping. */
export function fieldSize() {
  return FIELD;
}
