// The screenshot scenes behind ?shot=start|build|collapse|end. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, with scripted spawns and explosions at fixed steps, so the frame
// is what a real game looks like and the same seed always gives the same
// frame. No autopilot steering is needed: the sandbox's drama comes from
// what is dropped where, and when.

import { STEP } from './config.js';
import {
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  explode,
  spawnPiece,
  spawnTemplate,
  updateWorld,
} from './world.js';

const START_SECONDS = 5;
const BUILD_SECONDS = 12;
const COLLAPSE_SECONDS = 5;
const END_LIMIT_SECONDS = 75;

/** Drop a ball of the current tool at (x, y) for a scripted scene. */
function drop(world, tool, x, y) {
  world.tool = tool;
  spawnPiece(world, x, y);
}

/**
 * Set `world` to the named scene (start, build, collapse or end; any other
 * name is start) and return the screen to draw over it and the best score
 * to show.
 */
export function stageShot(name, world) {
  world.screen = SCREEN_PLAY;
  const idle = { pointer: { down: false, x: 0, y: 0 }, grab: null };
  if (name !== 'build' && name !== 'collapse' && name !== 'end') {
    // Title: the tower stands, a few balls rest on the shelf, nothing moves.
    spawnTemplate(world, 'pyramid');
    drop(world, '1', 200, 380);
    drop(world, '3', 260, 380);
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(world, idle);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'build') {
    // Mid-build: a bridge and a pyramid stand, balls rain onto the tower.
    spawnTemplate(world, 'bridge');
    spawnTemplate(world, 'pyramid');
    for (let step = 0; step < BUILD_SECONDS / STEP; step += 1) {
      if (step === 90) drop(world, '2', 995, 120);
      if (step === 150) drop(world, '1', 900, 100);
      if (step === 210) drop(world, '3', 1080, 90);
      if (step === 300) drop(world, '2', 700, 80);
      if (step === 420) drop(world, '1', 995, 60);
      if (step === 540) drop(world, '3', 850, 70);
      stepWorld(world, idle);
    }
    return { screen: SCREEN_PLAY, best: world.score };
  }
  if (name === 'collapse') {
    // Mid-collapse: bombs at the tower's foot go off, crates fly.
    for (let step = 0; step < COLLAPSE_SECONDS / STEP; step += 1) {
      if (step === 60) explode(world, 940, 540);
      if (step === 90) drop(world, '2', 995, 100);
      if (step === 150) drop(world, '1', 900, 80);
      if (step === 180) explode(world, 1060, 520);
      stepWorld(world, idle);
    }
    return { screen: SCREEN_PLAY, best: world.score };
  }
  // End: the challenge runs out — bombs level the tower, the clock hits zero.
  for (let step = 0; step < END_LIMIT_SECONDS / STEP; step += 1) {
    if (step === 60) explode(world, 940, 540);
    if (step === 120) explode(world, 1050, 500);
    if (step === 180) drop(world, '2', 995, 90);
    if (step === 240) explode(world, 995, 470);
    if (step === 300) drop(world, '1', 880, 80);
    const event = stepWorld(world, idle);
    if (event !== 0) break;
  }
  world.screen = SCREEN_OVER;
  world.best = Math.max(world.best, world.score);
  return { screen: SCREEN_OVER, best: world.best };
}

/** One fixed step of the world with no player input. */
function stepWorld(world, input) {
  return updateWorld(world, input, STEP);
}
