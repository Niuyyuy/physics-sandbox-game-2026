// Gravity Yard — the physics: circles and boxes that rotate, with gravity,
// impulse collisions and a few solver passes so stacks settle instead of
// jittering. Boxes are full rigid bodies (a sideways hit tips a crate off
// its stack, which is what makes a tower actually topple); circles stay
// point masses and only spin visually as they roll. Everything is plain
// numbers, no library, so the same steps always give the same yard.

import { MATERIALS } from './config.js';

let nextId = 1;

/**
 * A body: a circle (radius set) or a box (width and height set). Static
 * bodies never move and have infinite mass. `tower` marks a block the
 * Topple Challenge counts when it leaves its pedestal.
 */
export function createBody(shape, x, y, options = {}) {
  const material = MATERIALS[options.material ?? 'wood'];
  const body = {
    id: nextId,
    shape,
    x,
    y,
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
    angle: options.angle ?? 0,
    av: 0,
    radius: shape === 'circle' ? (options.radius ?? 20) : 0,
    width: shape === 'box' ? (options.width ?? 50) : 0,
    height: shape === 'box' ? (options.height ?? 50) : 0,
    spin: 0,
    material: options.material ?? 'wood',
    density: material.density,
    restitution: material.restitution,
    mass: 0,
    inertia: 0,
    static: options.static ?? false,
    tower: options.tower ?? false,
    scored: false,
    dead: false,
  };
  nextId += 1;
  const area = shape === 'circle'
    ? Math.PI * body.radius * body.radius
    : body.width * body.height;
  body.mass = body.static ? Infinity : Math.max(0.05, area * body.density / 1000);
  // A box spins around its centre: I = m (w^2 + h^2) / 12. Circles do not
  // spin physically (they roll visually instead), so theirs stays zero.
  body.inertia = body.static || shape !== 'box'
    ? 0
    : body.mass * (body.width * body.width + body.height * body.height) / 12;
  return body;
}

/** A static box: floor, wall, pedestal or shelf, from the config's statics. */
export function createStatic(def) {
  return createBody('box', def.x + def.width / 2, def.y + def.height / 2, {
    width: def.width,
    height: def.height,
    static: true,
  });
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** The 2-D cross product of two vectors, a single number. */
function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

/** A box's four corners, in world space, from its centre and angle. */
function corners(body) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const hw = body.width / 2;
  const hh = body.height / 2;
  const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return local.map(([lx, ly]) => ({
    x: body.x + lx * cos - ly * sin,
    y: body.y + lx * sin + ly * cos,
  }));
}

/** A box's two local axes (unit vectors) in world space. */
function axes(body) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return [
    { x: cos, y: sin },
    { x: -sin, y: cos },
  ];
}

/** Project a set of points onto an axis: the min and max along it. */
function project(points, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const point of points) {
    const dot = point.x * axis.x + point.y * axis.y;
    if (dot < min) min = dot;
    if (dot > max) max = dot;
  }
  return { min, max };
}

/** Whether a point lies inside a rotated box. */
function pointInBox(box, point) {
  const cos = Math.cos(-box.angle);
  const sin = Math.sin(-box.angle);
  const dx = point.x - box.x;
  const dy = point.y - box.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return Math.abs(lx) <= box.width / 2 && Math.abs(ly) <= box.height / 2;
}

/**
 * The average of the corners of each box that lie inside the other: a fair
 * contact point for the torque arm. Falls back to the midpoint of the two
 * centres when the boxes only touch face to face.
 */
function boxContactPoint(a, b) {
  const points = [];
  for (const corner of corners(a)) if (pointInBox(b, corner)) points.push(corner);
  for (const corner of corners(b)) if (pointInBox(a, corner)) points.push(corner);
  if (points.length === 0) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  let x = 0;
  let y = 0;
  for (const point of points) {
    x += point.x;
    y += point.y;
  }
  return { x: x / points.length, y: y / points.length };
}

/**
 * One collision test between two bodies. Returns null when they do not
 * touch, else the contact normal (from `a` to `b`), how deep they overlap,
 * and the contact point the impulse acts through.
 */
function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const min = a.radius + b.radius;
    if (dist >= min || dist === 0) return null;
    return {
      nx: dx / dist,
      ny: dy / dist,
      depth: min - dist,
      px: (a.x + b.x) / 2,
      py: (a.y + b.y) / 2,
    };
  }
  if (a.shape === 'box' && b.shape === 'box') {
    const cornersA = corners(a);
    const cornersB = corners(b);
    let best = null;
    for (const axis of [...axes(a), ...axes(b)]) {
      const pa = project(cornersA, axis);
      const pb = project(cornersB, axis);
      const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
      if (overlap <= 0) return null;
      if (best === null || overlap < best.depth) {
        // Face the normal from `a` toward `b`.
        const sign = (b.x - a.x) * axis.x + (b.y - a.y) * axis.y >= 0 ? 1 : -1;
        best = { nx: axis.x * sign, ny: axis.y * sign, depth: overlap };
      }
    }
    const point = boxContactPoint(a, b);
    return { ...best, px: point.x, py: point.y };
  }
  // Circle against a (possibly rotated) box, either way round.
  const circle = a.shape === 'circle' ? a : b;
  const box = a.shape === 'circle' ? b : a;
  const cos = Math.cos(-box.angle);
  const sin = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const closestLocal = {
    x: clamp(lx, -box.width / 2, box.width / 2),
    y: clamp(ly, -box.height / 2, box.height / 2),
  };
  const cos2 = Math.cos(box.angle);
  const sin2 = Math.sin(box.angle);
  const closest = {
    x: box.x + closestLocal.x * cos2 - closestLocal.y * sin2,
    y: box.y + closestLocal.x * sin2 + closestLocal.y * cos2,
  };
  let nx = circle.x - closest.x;
  let ny = circle.y - closest.y;
  let dist = Math.hypot(nx, ny);
  if (dist >= circle.radius) return null;
  if (dist === 0) {
    // The circle's centre is inside the box: leave along the shallowest
    // local side, pushed out by the radius plus the distance to that side.
    const left = lx + box.width / 2;
    const right = box.width / 2 - lx;
    const top = ly + box.height / 2;
    const bottom = box.height / 2 - ly;
    const shallow = Math.min(left, right, top, bottom);
    let local = { x: -1, y: 0 };
    if (shallow === right) local = { x: 1, y: 0 };
    else if (shallow === top) local = { x: 0, y: -1 };
    else if (shallow === bottom) local = { x: 0, y: 1 };
    nx = local.x * cos2 - local.y * sin2;
    ny = local.x * sin2 + local.y * cos2;
    const flip = a.shape === 'circle' ? 1 : -1;
    return {
      nx: nx * flip,
      ny: ny * flip,
      depth: circle.radius + shallow,
      px: circle.x,
      py: circle.y,
    };
  }
  nx /= dist;
  ny /= dist;
  // The normal runs circle to box; flip it when `a` is the box.
  const flip = a.shape === 'circle' ? -1 : 1;
  return {
    nx: nx * flip,
    ny: ny * flip,
    depth: circle.radius - dist,
    px: closest.x,
    py: closest.y,
  };
}

/** The velocity of a body at a world point, including its spin. */
function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return {
    x: body.vx - body.av * ry,
    y: body.vy + body.av * rx,
  };
}

/**
 * Apply an impulse at a world point: it changes the body's velocity and,
 * for a box, its spin through the torque arm.
 */
function applyImpulse(body, ix, iy, px, py) {
  if (body.static) return;
  body.vx += ix / body.mass;
  body.vy += iy / body.mass;
  if (body.inertia > 0) {
    const rx = px - body.x;
    const ry = py - body.y;
    body.av += cross(rx, ry, ix, iy) / body.inertia;
  }
}

/**
 * Push two overlapping bodies apart and trade velocity at the contact
 * point, with spin from the torque arm and a little friction. Returns the
 * impact speed, so the world can play a sound from it.
 */
function resolve(a, b, contact) {
  const total = a.mass + b.mass;
  const aShare = a.static ? 0 : (b.static ? 1 : b.mass / total);
  const bShare = b.static ? 0 : (a.static ? 1 : a.mass / total);
  const push = contact.depth * 0.8 + 0.01;
  a.x -= contact.nx * push * aShare;
  a.y -= contact.ny * push * aShare;
  b.x += contact.nx * push * bShare;
  b.y += contact.ny * push * bShare;

  const va = pointVelocity(a, contact.px, contact.py);
  const vb = pointVelocity(b, contact.px, contact.py);
  const along = (vb.x - va.x) * contact.nx + (vb.y - va.y) * contact.ny;
  if (along >= 0) return 0;
  // Resting contacts do not bounce: below a gentle approach speed the
  // restitution is zero, so a stack settles instead of jittering forever.
  const bounce = -along > 80 ? Math.min(a.restitution, b.restitution) : 0;
  const ra = { x: contact.px - a.x, y: contact.py - a.y };
  const rb = { x: contact.px - b.x, y: contact.py - b.y };
  const raCrossN = cross(ra.x, ra.y, contact.nx, contact.ny);
  const rbCrossN = cross(rb.x, rb.y, contact.nx, contact.ny);
  const massSum = (a.static ? 0 : 1 / a.mass + (a.inertia > 0 ? (raCrossN * raCrossN) / a.inertia : 0))
    + (b.static ? 0 : 1 / b.mass + (b.inertia > 0 ? (rbCrossN * rbCrossN) / b.inertia : 0));
  if (massSum === 0) return 0;
  const impulse = (-(1 + bounce) * along) / massSum;
  applyImpulse(a, -impulse * contact.nx, -impulse * contact.ny, contact.px, contact.py);
  applyImpulse(b, impulse * contact.nx, impulse * contact.ny, contact.px, contact.py);

  // Friction: bleed a little of the sliding speed at the contact point.
  const va2 = pointVelocity(a, contact.px, contact.py);
  const vb2 = pointVelocity(b, contact.px, contact.py);
  const tx = -contact.ny;
  const ty = contact.nx;
  const slide = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  const raCrossT = cross(ra.x, ra.y, tx, ty);
  const rbCrossT = cross(rb.x, rb.y, tx, ty);
  const tangentMass = (a.static ? 0 : 1 / a.mass + (a.inertia > 0 ? (raCrossT * raCrossT) / a.inertia : 0))
    + (b.static ? 0 : 1 / b.mass + (b.inertia > 0 ? (rbCrossT * rbCrossT) / b.inertia : 0));
  if (tangentMass === 0) return -along;
  const friction = clamp(-slide / tangentMass, -0.25 * impulse, 0.25 * impulse);
  applyImpulse(a, -friction * tx, -friction * ty, contact.px, contact.py);
  applyImpulse(b, friction * tx, friction * ty, contact.px, contact.py);
  return -along;
}

/**
 * One fixed step: gravity, then integrate, then three passes of collision
 * solving so a stack of crates settles. Returns the hardest impact this
 * step, for sounds, and the world reads each body's state after it.
 */
export function stepPhysics(bodies, statics, dt, gravity) {
  const all = bodies.concat(statics);
  for (const body of bodies) {
    if (body.dead) continue;
    body.vy += gravity * dt;
    // Balloons rise: their lift is gravity working the other way, so the
    // same step pulls them up by almost twice gravity, netting upward.
    if (body.material === 'balloon') body.vy -= gravity * 1.9 * dt;
    body.vy = clamp(body.vy, -2400, 2400);
    body.vx = clamp(body.vx, -1600, 1600);
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.av * dt;
    // Spin and drift decay, and a nearly still body is put to rest so a
    // stack stops shivering on its last pixel.
    body.av *= 0.985;
    if (Math.abs(body.av) < 0.02) body.av = 0;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed < 5) {
      body.vx *= 0.8;
      body.vy *= 0.8;
    }
    if (body.shape === 'circle' && body.radius > 0) {
      body.spin += (body.vx / body.radius) * dt;
    }
    // A body that somehow leaves the yard is parked back on the floor.
    if (body.y > 1400) {
      body.y = 660;
      body.vy = Math.abs(body.vy) * -0.3;
      body.vx *= 0.5;
    }
  }
  let hardest = 0;
  // Ten solver passes: a tall stack drains its falling speed down to the
  // ground one contact at a time, and three passes leave the top crates
  // sinking at a steady 80 px/s. Ten costs little at these body counts.
  for (let pass = 0; pass < 10; pass += 1) {
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        const a = all[i];
        const b = all[j];
        if (a.dead || b.dead) continue;
        if (a.static && b.static) continue;
        const contact = collide(a, b);
        if (contact === null) continue;
        const impact = resolve(a, b, contact);
        if (impact > hardest) hardest = impact;
      }
    }
  }
  return hardest;
}
