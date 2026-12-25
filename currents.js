"use strict";

// Positions are in patch widths. The radial axis is shorter than the flow axis.
const Currents = (() => {
  const motor = typeof module === "undefined" ? Motility : require("./motility.js");
  const contents = typeof module === "undefined" ? Digesta : require("./digesta.js");
  const chamber = typeof module === "undefined" ? Haustra : require("./haustra.js");
  const depth = 0.35, steps = motor.steps;
  const wrap = x => x - Math.floor(x);
  const delta = x => wrap(x + 0.5) - 0.5;
  const wall = y => Math.max(0.025, Math.min(0.975, y));
  const radius = 0.125;
  const axial = c => (c.region ?? 0) + c.x;
  const offset = (a, b) => a.region == null ? delta(b.x - a.x) : axial(b) - axial(a);
  // Cylindrical coordinates in the moving tube. Only the isolated, periodic
  // patch fixture has no region. The connected model has a bounded inlet.
  function distance2(a, b) {
    const dx = offset(a, b);
    if (a.region == null) return dx * dx + (depth * (a.y - b.y)) ** 2;
    const chord = 2 * Math.sin(Math.PI * (a.turn - b.turn));
    return dx * dx + radius ** 2 * ((a.y - b.y) ** 2 + a.y * b.y * chord * chord);
  }

  function locate(c, count) {
    const s = Math.max(0, axial(c));
    const region = Math.min(count - 1, Math.floor(s));
    if (c.region !== region || s >= count) {
      c.wallSite = c.carrier = null;
      c.attached = false;
      c.crossings += Math.abs(region - c.region);
    }
    c.region = region;
    c.x = Math.min(1, s - region);
    c.departed = s >= count;
  }

  function position(c) {
    return {x: c.x, y: c.y, angle: c.angle ?? 0, carrier: c.carrier, attached: c.attached,
      region: c.region, turn: c.turn, departed: c.departed, uid: c.uid};
  }

  // A fixed noise stream per cell makes Brownian steps reproducible without
  // depending on playback speed, camera position or the order of other cells.
  function noise(c) {
    let n = c.seed ?? Math.imul(c.id + 1, 2654435761);
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    c.seed = n;
    return n / 2147483648;
  }

  function grains(region) {
    return Array.from({length: 6}, (_, i) => ({
      id: i, key: i % 2 ? "s" : "f", x: (i + 0.5) / 6,
      y: 0.19 + 0.49 * wrap(0.618 * i + region * 0.23), angle: 2.4 * i, radius: 0,
      turn: chamber.angle(i + region * 6)
    }));
  }

  // Passive dye points for all cameras. Keep only one hour of positions
  // unless a contact replay needs a reference to this neighborhood.
  function tracers(region, frames, previous) {
    let src = previous?.at(-1).slice();
    if (src) for (let i = 0; i < src.length; i += 2) src[i] = wrap(src[i]);
    if (!src) {
      src = new Float32Array(384);
      for (let i = 0; i < src.length; i += 2) {
        src[i] = wrap((i + 1) * 0.381966 + region * 0.25);
        src[i + 1] = wrap((i + 1) * 0.707107 + region * 0.37);
      }
    }
    const path = [src];
    for (const frame of frames) {
      const next = new Float32Array(src.length);
      for (let i = 0; i < src.length; i += 2) {
        const shift = motor.move(frame, src[i], src[i + 1]);
        next[i] = src[i] + shift.x;
        next[i + 1] = wall(src[i + 1] + shift.y);
      }
      path.push(next);
      src = next;
    }
    return path;
  }

  function resizeFood(food, stock) {
    for (const p of food) {
      // Carriers divide the existing regional stock. They are not an extra
      // inventory or a new source of calories for attached consumers.
      p.share = stock[p.key] / 3;
      p.radius = 0.041 * Math.sqrt(p.share / (0.55 + p.share));
    }
  }

  // Pore liquid still moves. A denser matrix carries more of an embedded
  // particle's motion with it, while the free liquid follows the solver.
  function entrain(move, p) {
    if (!p) return;
    const drag = Math.min(0.94, 0.48 + (0.9 - (p.pores ?? p.wet))) * (0.55 + 0.45 * (p.bound ?? 1));
    move.x += drag * (p.dx - move.x);
    move.y *= 1 - drag;
  }

  function carry(food, f) {
    for (const p of food) {
      const move = motor.move(f, p.x, p.y);
      entrain(move, contents.inside(f.solids, p.x, p.y, 0));
      const local = motor.local(f, p.x, p.y);
      // The local velocity gradient rotates a suspended fragment even when
      // its center barely moves. Elongated fibers linger along the stream.
      const shape = p.key === "f" ? 0.72 : 0.12;
      p.angle += local.rate * (1 - shape * Math.cos(2 * p.angle)) / (2 * depth * steps);
      p.travel = move.x;
      p.x = wrap(p.x + move.x);
      p.y = Math.max(p.radius / depth, Math.min(1 - p.radius / depth, p.y + move.y));
    }
    for (const a of food) for (const b of food) {
      if (a.id >= b.id) continue;
      const dx = delta(b.x - a.x), dy = depth * (b.y - a.y);
      const d = Math.hypot(dx, dy), gap = a.radius + b.radius - d;
      if (gap <= 0) continue;
      const x = (d ? dx / d : 1) * gap / 2, y = (d ? dy / d : 0) * gap / (2 * depth);
      a.x = wrap(a.x - x);
      b.x = wrap(b.x + x);
      a.y = wall(a.y - y);
      b.y = wall(b.y + y);
    }
    for (const p of food) p.path.push({x: p.x, y: p.y, angle: p.angle, travel: p.travel});
  }

  function start(cells, mass) {
    for (const c of cells) {
      c.radius = (c.sampleRadius ?? (c.region == null ? 0.038 : 0.021)) * Math.sqrt(mass[c.id] / (mass[c.id] + 0.5));
      c.angle ??= Math.sin(2.39 * c.id) * 0.93;
      c.path = [position(c)];
      c.motion = {passive: 0, brownian: 0, swimming: 0, adhesion: 0};
      if (!c.radius) {
        c.matrix = null;
        c.attached = false;
        c.carrier = null;
        c.wallSite = null;
      }
    }
  }

  function drift(cells, f, time, food = []) {
    for (const c of cells) {
      if (c.residence && f.changes) for (const e of f.changes) {
        const a = c.residence.get(e.front) || 0, b = c.residence.get(e.back) || 0;
        if (e.kind === "split") {
          if (a) c.residence.set(e.back, a);
        } else {
          if (a || b) c.residence.set(e.front, a + e.share * (b - a));
          c.residence.delete(e.back);
        }
      }
      if (!c.radius || c.departed) continue;
      const passive = motor.move(f, c.x, c.y);
      const matrix = !c.attached && contents.inside(f.solids, c.x, c.y, 0);
      if (matrix && !c.observer) {
        // Keep this taxon's residence evidence with the same material.
        c.residence ??= new Map();
        const duration = (c.carrier == null ? 1 : 1.35) / steps;
        c.residence.set(matrix.id, (c.residence.get(matrix.id) || 0) + duration);
      }
      entrain(passive, matrix);
      const {viscosity, shear, rate, wall: wallSpeed} = motor.local(f, c.x, c.y);
      const sector = chamber.site(c.x, c.turn ?? chamber.angle(c.id));
      c.film = f.start?.film[sector] ?? 0;
      const near = Math.max(0, (c.y - 0.68) / 0.32);
      const shelter = near * (f.start?.pocket[sector] || 0);
      const mobility = (matrix ? (matrix.pores ?? matrix.wet) * 0.65 : 1) * (1 - 0.65 * near * c.film);
      const brownian = mobility * 0.007 / Math.sqrt(steps * viscosity * (0.6 + 18 * c.radius));
      const bx = brownian * noise(c), by = brownian * noise(c);
      if (c.motile) {
        c.heading ??= c.angle;
        c.heading += noise(c) * (noise(c) > 0.75 ? 2.4 : 0.26);
      }
      const free = !c.attached && c.carrier == null;
      const connected = c.region != null;
      if (connected && !c.attached) {
        const angular = (0.003 * rate / steps + brownian * noise(c)) / (0.3 + c.y);
        c.turn = wrap(c.turn + angular);
      }
      const swim = c.motile && free && !c.life?.dormant ? (c.pace ?? 1) * mobility / (steps * Math.sqrt(viscosity)) : 0;
      const sx = swim * ((c.vx || 0) + 0.022 * Math.cos(c.heading || 0));
      const sy = swim * (depth * (c.vy || 0) + 0.022 * Math.sin(c.heading || 0));
      const x = c.x, y = c.y;
      let dx = passive.x * (1 - 0.75 * shelter) + bx + sx, dy = passive.y + (by + sy) / depth;
      if (c.attached) {
        c.wallSite ??= connected ? x : Math.round(x * 7) / 7;
        const shift = wallSpeed / steps;
        dx = 0.08 * dx + 0.92 * shift + 0.24 * delta(c.wallSite - x);
        c.wallSite = connected ? Math.max(0, Math.min(1, c.wallSite + shift)) : wrap(c.wallSite + shift);
        dy = 0.09 * dy + 0.18 * (0.91 - y);
        const peeling = f.shed?.[Math.floor(x * f.shed.length)] || 0;
        if (peeling > 0.14 + 0.12 * c.film || Math.abs(shear) > 1.32 + 0.58 * c.film + 0.3 * shelter) {
          c.attached = false;
          c.freeUntil = time + 1.5;
          if (peeling) dy -= 0.09;
        }
      } else {
        c.wallSite = null;
        if (c.mucus && c.carrier == null) dy += 0.026 / (steps * viscosity);
        const p = food[c.carrier];
        if (p) {
          const gap = p.radius + 0.8 * c.radius;
          const ax = (connected ? p.x - x : delta(p.x - x)) + gap * Math.cos(c.bearing + p.angle);
          const ay = p.y - y + gap * Math.sin(c.bearing + p.angle) / depth;
          const strain = Math.hypot(ax - dx, depth * (ay - dy));
          if (p.radius < 0.008 || strain * (1 + 1.5 * Math.abs(shear)) > 0.075) {
            c.carrier = null;
            c.freeUntil = time + 1;
          } else {
            if (connected) c.turn = wrap(c.turn + 0.6 * delta(p.turn - c.turn));
            dx += 0.82 * (ax - dx);
            dy += 0.82 * (ay - dy);
          }
        }
      }
      c.motion.passive += Math.hypot(passive.x, passive.y * depth);
      c.motion.brownian += Math.hypot(bx, by);
      c.motion.swimming += Math.hypot(sx, sy);
      c.motion.adhesion += Math.hypot(dx - passive.x - bx - sx, depth * (dy - passive.y) - by - sy);
      c.travel = dx;
      c.x = connected ? x + dx : wrap(x + dx);
      c.y = wall(y + dy);
      const tumble = rate * (1 - 0.76 * Math.cos(2 * c.angle)) / (2 * depth * steps);
      c.angle += (free ? tumble : 0.1 * tumble) + noise(c) * brownian * 11;
      if (swim) c.angle += Math.sin(Math.atan2(sy, sx) - c.angle) * 0.38;
      c.pushX = c.pushY = 0;
      for (const p of food) {
        if (p.radius < 0.008) continue;
        const rx = connected ? c.x - p.x : delta(c.x - p.x), ry = (c.y - p.y) * depth;
        const rz = connected ? 2 * radius * Math.sqrt(c.y * p.y) * Math.sin(Math.PI * (c.turn - p.turn)) : 0;
        const d = Math.hypot(rx, ry, rz), r = p.radius + c.radius * 0.8;
        if (d > r + 0.018) continue;
        if (!c.attached && c.carrier == null && !(time < c.freeUntil) && c.diet.includes(p.key)) {
          c.carrier = p.id;
          c.bearing = Math.atan2(ry, rx) - p.angle;
        }
        if (d < r) {
          c.pushX += (r - d) * (d ? rx / d : 1);
          c.pushY += (r - d) * (d ? ry / d : 0);
        }
      }
    }
  }

  // Sum displacements before applying them so a crowded group yields together
  // rather than the first cell in the catalog pushing a chain through the rest.
  function separate(cells, count) {
    for (let i = 0; i < cells.length; i++) {
      const a = cells[i];
      if (!a.radius || a.departed) continue;
      for (let j = i + 1; j < cells.length; j++) {
        const b = cells[j], reach = a.radius + b.radius;
        const dx = offset(a, b), dy = (count ? radius : depth) * (b.y - a.y);
        if (!b.radius || b.departed || Math.abs(dx) >= reach || Math.abs(dy) >= reach) continue;
        const d = Math.sqrt(distance2(a, b));
        if (d >= reach) continue;
        const push = (reach - d) + 0.07 * reach;
        const share = a.attached === b.attached ? 0.5 : a.attached ? 0.1 : 0.9;
        const x = d ? dx / d : 1, y = d ? dy / d : 0;
        if (count && d && a.turn !== b.turn) {
          const angle = 2 * Math.PI * (b.turn - a.turn);
          const turn = Math.min(0.055, push / (2 * Math.PI * d)) * Math.sin(angle);
          if (!a.attached) a.turn = wrap(a.turn - share * turn);
          if (!b.attached) b.turn = wrap(b.turn + (1 - share) * turn);
        }
        a.pushX -= push * x * share;
        a.pushY -= push * y * share;
        b.pushX += push * x * (1 - share);
        b.pushY += push * y * (1 - share);
      }
    }
    finish(cells, count);
  }

  function finish(cells, count) {
    for (const c of cells) {
      if (c.radius && !c.departed) {
        const limit = 0.45 * c.radius;
        const scale = limit / Math.max(limit, Math.hypot(c.pushX, c.pushY));
        c.x = count ? c.x + c.pushX * scale : wrap(c.x + c.pushX * scale);
        c.y = wall(c.y + c.pushY * scale / (count ? radius : depth));
        if (count) locate(c, count);
        c.angle += 6 * scale * (c.pushY * Math.cos(c.angle) - c.pushX * Math.sin(c.angle));
      }
      c.path.push({...position(c), travel: c.radius ? c.travel : 0});
    }
  }

  // The renderers sample the same recorded path, including turns at contacts.
  // A surge can move more than half a window. Unwrap only the residual
  // after drift, so a short collision correction cannot reverse a wave.
  function pose(c, phase) {
    if (!c.path) return position(c);
    const u = phase * steps, i = Math.min(steps - 1, Math.floor(u));
    const a = c.path[i], b = c.path[i + 1], f = u - i;
    const dx = b.travel + delta(b.x - a.x - b.travel);
    const connected = a.region != null;
    const s = connected ? axial(a) + (axial(b) - axial(a)) * f : 0;
    const region = connected ? Math.min(Math.floor(s), Math.max(a.region, b.region)) : undefined;
    return {
      x: connected ? s - region : wrap(a.x + dx * f), region, uid: a.uid,
      turn: connected ? wrap(a.turn + delta(b.turn - a.turn) * f) : c.turn,
      departed: f === 1 ? b.departed : a.departed,
      y: a.y + (b.y - a.y) * f,
      angle: a.angle + (b.angle - a.angle) * f,
      carrier: f < 0.5 ? a.carrier : b.carrier,
      attached: f < 0.5 ? a.attached : b.attached
    };
  }

  function visible(patch, phase) {
    return (patch.visitors || patch.cells).filter(c => {
      const p = pose(c, phase);
      return !p.departed && (p.region == null || p.region === patch.region);
    });
  }
  return {depth, radius, axial, offset, distance2, visible, steps, start, drift, separate, finish, pose, wrap, delta,
    grains, carry, resizeFood, tracers};
})();

if (typeof module !== "undefined") module.exports = Currents;
