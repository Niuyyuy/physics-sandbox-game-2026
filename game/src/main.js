// Gravity Yard — boot and the game loop. A staged ?shot= scene renders one
// deterministic frame and stops; otherwise the game runs on a fixed-step
// accumulator (60 updates a second whatever the display's rate), reading
// the keyboard and mouse through input.js and drawing through render.js.

import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput, takePointerPressed, takePressed } from './input.js';
import { drawWorld, fitCanvas } from './render.js';
import { stageShot } from './shots.js';
import {
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  bodyAt,
  createWorld,
  eraseAt,
  explode,
  resetWorld,
  say,
  spawnPiece,
  spawnTemplate,
  updateWorld,
} from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shot = params.get('shot');

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();

/** Say the state out loud for screen readers, sparingly. */
function announce() {
  if (status === null) return;
  status.textContent = `Gravity Yard: ${world.screen}, score ${world.score}, ${world.bodies.length} objects, ${Math.ceil(world.timeLeft)} seconds left`;
}

if (shot !== null) {
  // A staged screenshot: play the scene forward, draw one frame, stop.
  const staged = stageShot(shot, world);
  world.best = staged.best;
  const ctx = fitCanvas(canvas);
  drawWorld(ctx, world);
  announce();
} else {
  // The interactive game.
  let last = performance.now();
  let accumulator = 0;
  let spawnTimer = 0;
  let lastScore = 0;

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      tick();
    }
    const ctx = fitCanvas(canvas);
    drawWorld(ctx, world);
    requestAnimationFrame(frame);
  }

  /** One fixed step: keys, pointer, then the world's own update. */
  function tick() {
    for (const key of takePressed(input)) handleKey(key);
    if (takePointerPressed(input)) handlePress();
    if (input.pointer.down && world.screen === SCREEN_PLAY) {
      spawnTimer -= STEP;
      if (spawnTimer <= 0 && ['1', '2', '3', '4', '5', '6', '7'].includes(world.tool)) {
        spawnPiece(world, input.pointer.x, input.pointer.y);
        audio.pop();
        spawnTimer = 0.12;
      }
    }
    if (world.screen === SCREEN_PLAY) {
      const event = updateWorld(world, input, STEP);
      if (world.score > lastScore) {
        audio.score(world.combo);
        lastScore = world.score;
      }
      if (world.lastImpact > 420) audio.thud(world.lastImpact);
      if (event !== 0) announce();
    }
  }

  function handleKey(key) {
    audio.wake();
    if (['1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(key)) {
      world.tool = key;
      audio.click();
      return;
    }
    if (key === 't') { spawnTemplate(world, 'tower'); say(world, 'Tower raised'); return; }
    if (key === 'b') { spawnTemplate(world, 'bridge'); say(world, 'Bridge built'); return; }
    if (key === 'p') { spawnTemplate(world, 'pyramid'); say(world, 'Pyramid built'); return; }
    if (key === 'd') { spawnTemplate(world, 'dominoes'); say(world, 'Dominoes set'); return; }
    if (key === 'g') {
      world.gravityUp = !world.gravityUp;
      say(world, world.gravityUp ? 'Gravity: UP!' : 'Gravity: DOWN');
      return;
    }
    if (key === 'f') {
      world.freeBuild = !world.freeBuild;
      say(world, world.freeBuild ? 'Free build — no clock' : 'Challenge clock back on');
      return;
    }
    if (key === 'c') {
      world.bodies = [];
      spawnTemplate(world, 'tower');
      say(world, 'Yard cleared');
      return;
    }
    if (key === ' ') {
      if (world.screen === SCREEN_PLAY) world.screen = SCREEN_PAUSED;
      else if (world.screen === SCREEN_PAUSED) world.screen = SCREEN_PLAY;
      return;
    }
    if (key === 'r') {
      resetWorld(world);
      lastScore = 0;
      say(world, 'Fresh yard — topple the tower!');
    }
  }

  function handlePress() {
    audio.wake();
    if (world.screen === SCREEN_TITLE) {
      world.screen = SCREEN_PLAY;
      announce();
      return;
    }
    if (world.screen === SCREEN_OVER) {
      resetWorld(world);
      lastScore = 0;
      announce();
      return;
    }
    if (world.screen !== SCREEN_PLAY) return;
    const at = { x: input.pointer.x, y: input.pointer.y };
    if (world.tool === '8') {
      input.grab = bodyAt(world, at.x, at.y);
    } else if (world.tool === '9') {
      const removed = eraseAt(world, at.x, at.y);
      if (removed > 0) audio.click();
    } else if (world.tool === '6') {
      explode(world, at.x, at.y);
      audio.boom();
    } else {
      spawnPiece(world, at.x, at.y);
      audio.pop();
      spawnTimer = 0.12;
    }
  }

  canvas.addEventListener('pointerdown', () => audio.wake(), { once: true });
  announce();
  requestAnimationFrame(frame);
}
