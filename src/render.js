// Gravity Yard — everything the player sees: the sky and yard, every body,
// the toolbar and HUD, and the title, pause and results screens. The
// renderer never changes the world; it draws the state main.js hands it.

import { FIELD, MATERIALS, PALETTE, PIECES, TOOLS } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const TOOLBAR_HEIGHT = 56;

/** Fit the 1280x720 field into the canvas, letterboxed, and return the scale. */
export function fitCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth * dpr;
  const height = canvas.clientHeight * dpr;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d');
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const offsetX = (canvas.width - FIELD.width * scale) / 2;
  const offsetY = (canvas.height - FIELD.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  return ctx;
}

/** Draw the whole frame for `world` on `ctx` (already fitted to the field). */
export function drawWorld(ctx, world) {
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(ctx, world);
  drawStatics(ctx, world);
  drawBodies(ctx, world);
  drawParticles(ctx, world);
  drawToolbar(ctx, world);
  drawHud(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_PAUSED) drawPaused(ctx);
  else if (world.screen === SCREEN_OVER) drawOver(ctx, world);
  if (world.messageTimer > 0) drawMessage(ctx, world);
  ctx.restore();
}

/** The sky: gradient, sun, drifting clouds and distant hills. */
function drawSky(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun, high on the left.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(150, 110, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
  ctx.beginPath();
  ctx.arc(150, 110, 62, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift slowly with the clock.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (let index = 0; index < 4; index += 1) {
    const x = ((index * 340 + world.time * 12) % 1400) - 60;
    const y = 70 + index * 46;
    cloud(ctx, x, y, 1 + (index % 2) * 0.4);
  }
  // Distant hills along the horizon.
  ctx.fillStyle = '#2c4a63';
  ctx.beginPath();
  ctx.moveTo(0, 672);
  for (let x = 0; x <= FIELD.width; x += 80) {
    ctx.lineTo(x, 640 - Math.sin(x * 0.008 + 1.2) * 26);
  }
  ctx.lineTo(FIELD.width, 672);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, size) {
  ctx.beginPath();
  ctx.ellipse(x, y, 46 * size, 18 * size, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 30 * size, y + 4, 34 * size, 14 * size, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 32 * size, y + 5, 30 * size, 12 * size, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Floor, walls, pedestal and shelf. */
function drawStatics(ctx, world) {
  for (const body of world.statics) {
    const left = body.x - body.width / 2;
    const top = body.y - body.height / 2;
    if (body.width === 1280) {
      ctx.fillStyle = PALETTE.ground;
      ctx.fillRect(left, top, body.width, body.height);
      ctx.fillStyle = PALETTE.groundTop;
      ctx.fillRect(left, top, body.width, 8);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      for (let x = 30; x < FIELD.width; x += 90) {
        ctx.fillRect(x, top + 16, 34, 4);
      }
    } else if (body.height === 720) {
      ctx.fillStyle = '#31435c';
      ctx.fillRect(left, top, body.width, body.height);
    } else {
      ctx.fillStyle = body.width === 330 ? PALETTE.pedestal : PALETTE.shelf;
      ctx.fillRect(left, top, body.width, body.height);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(left, top, body.width, 4);
    }
  }
}

/** Every dynamic body, by shape and material. Boxes spin, so each is drawn in its own rotated frame. */
function drawBodies(ctx, world) {
  for (const body of world.bodies) {
    if (body.dead) continue;
    if (body.shape === 'circle') {
      drawBall(ctx, body);
    } else {
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.rotate(body.angle);
      drawCrate(ctx, body);
      ctx.restore();
    }
  }
}

function drawBall(ctx, body) {
  const material = MATERIALS[body.material];
  ctx.fillStyle = material.fill;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = material.edge;
  ctx.lineWidth = 3;
  ctx.stroke();
  if (body.material === 'bomb') {
    ctx.strokeStyle = '#f4f1e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(body.x, body.y - body.radius);
    ctx.quadraticCurveTo(body.x + 8, body.y - body.radius - 12, body.x + 14, body.y - body.radius - 8);
    ctx.stroke();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(body.x + 14, body.y - body.radius - 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.material === 'balloon') {
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(body.x, body.y + body.radius);
    ctx.lineTo(body.x, body.y + body.radius + 34);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(body.x - body.radius * 0.35, body.y - body.radius * 0.4, body.radius * 0.28, body.radius * 0.18, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // A spoke that turns with the roll, so motion reads at a glance.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(body.x, body.y);
    ctx.lineTo(body.x + Math.cos(body.spin) * body.radius, body.y + Math.sin(body.spin) * body.radius);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.beginPath();
    ctx.arc(body.x - body.radius * 0.3, body.y - body.radius * 0.35, body.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrate(ctx, body) {
  // Drawn in the body's own frame (translated and rotated by drawBodies),
  // so the crate is centred on the origin here.
  const material = MATERIALS[body.material];
  const left = -body.width / 2;
  const top = -body.height / 2;
  ctx.fillStyle = material.fill;
  ctx.fillRect(left, top, body.width, body.height);
  ctx.strokeStyle = material.edge;
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, body.width, body.height);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 2;
  if (body.height <= 20) {
    // A plank reads as boards: two lines along its length.
    ctx.beginPath();
    ctx.moveTo(left + 6, top + body.height / 2);
    ctx.lineTo(left + body.width - 6, top + body.height / 2);
    ctx.stroke();
  } else {
    // A crate reads as wood: a cross and a grain line.
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left + body.width, top + body.height);
    ctx.moveTo(left + body.width, top);
    ctx.lineTo(left, top + body.height);
    ctx.stroke();
  }
  if (body.tower && !body.scored) {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', 0, 5);
  }
}

/** Explosion and impact particles. */
function drawParticles(ctx, world) {
  for (const particle of world.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
}

/** The top bar: title, tool buttons, template buttons. */
function drawToolbar(ctx, world) {
  ctx.fillStyle = PALETTE.toolbar;
  ctx.fillRect(0, 0, FIELD.width, TOOLBAR_HEIGHT);
  ctx.strokeStyle = PALETTE.toolbarEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, TOOLBAR_HEIGHT);
  ctx.lineTo(FIELD.width, TOOLBAR_HEIGHT);
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GRAVITY YARD', 14, 36);
  let x = 218;
  for (const piece of PIECES) {
    drawToolButton(ctx, world, x, piece.key, piece.name, piece.material, piece.kind);
    x += 62;
  }
  for (const tool of TOOLS) {
    drawToolButton(ctx, world, x, tool.key, tool.name, null, null);
    x += 62;
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BUILD:', x + 6, 35);
  x += 66;
  for (const [index, name] of ['Tower', 'Bridge', 'Pyramid', 'Domino'].entries()) {
    const key = ['T', 'B', 'P', 'D'][index];
    drawTemplateButton(ctx, x, key, name);
    x += 76;
  }
}

function drawToolButton(ctx, world, x, key, name, material, kind) {
  const selected = world.tool === key;
  ctx.fillStyle = selected ? PALETTE.accent : 'rgba(255, 255, 255, 0.12)';
  roundRect(ctx, x, 8, 54, 40, 7);
  ctx.fill();
  if (material !== null) {
    const fill = MATERIALS[material].fill;
    ctx.fillStyle = fill;
    if (kind === 'circle') {
      ctx.beginPath();
      ctx.arc(x + 27, 24, 11, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(x + 16, 14, 22, 20);
    }
  } else {
    ctx.fillStyle = '#f4f1e6';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name === 'Grab' ? '✋' : '⌫', x + 27, 30);
  }
  ctx.fillStyle = selected ? '#1c2b4a' : '#c8d2de';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(key, x + 27, 45);
}

function drawTemplateButton(ctx, x, key, name) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  roundRect(ctx, x, 8, 68, 40, 7);
  ctx.fill();
  ctx.fillStyle = '#f4f1e6';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, x + 34, 27);
  ctx.fillStyle = '#c8d2de';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText(key, x + 34, 43);
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

/** Score, combo, objects, timer and gravity, under the toolbar. */
function drawHud(ctx, world) {
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`SCORE ${world.score}`, 16, 88);
  if (world.combo > 1) {
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`COMBO x${world.combo}`, 170, 88);
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Objects ${world.bodies.length}`, 16, 112);
  ctx.fillText(`Toppled ${world.toppled}/${world.towerTotal}`, 16, 134);
  ctx.textAlign = 'right';
  if (world.freeBuild) {
    ctx.fillText('FREE BUILD — no clock', FIELD.width - 16, 88);
  } else {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = world.timeLeft <= 10 ? PALETTE.danger : PALETTE.hudText;
    ctx.fillText(`TIME ${Math.ceil(world.timeLeft)}s`, FIELD.width - 16, 90);
  }
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(world.gravityUp ? 'Gravity: UP (G)' : 'Gravity: DOWN (G)', FIELD.width - 16, 114);
  const piece = PIECES.find((entry) => entry.key === world.tool);
  const tool = TOOLS.find((entry) => entry.key === world.tool);
  ctx.fillText(`Tool: ${piece !== undefined ? piece.name : tool !== undefined ? tool.name : ''}`, FIELD.width - 16, 136);
}

/** The title screen over a settled yard. */
function drawTitle(ctx, world) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('GRAVITY YARD', FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('A physics sandbox: build it up, knock it down, blow it up.', FIELD.width / 2, 296);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Click to spawn • Drag to grab • 1–9 tools • T/B/P/D templates • G flips gravity', FIELD.width / 2, 340);
  ctx.fillText('Topple the tower in 60 seconds — every block off the pedestal scores. F: free build.', FIELD.width / 2, 368);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Click anywhere to play', FIELD.width / 2, 440);
  ctx.fillStyle = 'rgba(244, 241, 230, 0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Best score this session: ' + world.best, FIELD.width / 2, 480);
}

function drawPaused(ctx) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, 350);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Space to resume', FIELD.width / 2, 392);
}

/** The results screen: score, blocks toppled, best. */
function drawOver(ctx, world) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(world.toppled >= world.towerTotal ? 'TOWER DOWN!' : "TIME'S UP!", FIELD.width / 2, 280);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`Score ${world.score}`, FIELD.width / 2, 340);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`Toppled ${world.toppled} of ${world.towerTotal} tower blocks • ${world.blasted} bodies blasted`, FIELD.width / 2, 382);
  ctx.fillText(`Best this session: ${world.best}`, FIELD.width / 2, 416);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press R or click to play again', FIELD.width / 2, 470);
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function drawMessage(ctx, world) {
  ctx.textAlign = 'center';
  ctx.globalAlpha = Math.min(1, world.messageTimer);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(world.message, FIELD.width / 2, 180);
  ctx.globalAlpha = 1;
}
