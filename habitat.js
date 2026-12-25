"use strict";

// A continuous centerline in model units. These knots and tangents are
// schematic, not patient anatomy. Each unit of s is one transport region.
const Habitat = (() => {
  const flow = typeof module === "undefined" ? Currents : require("./currents.js");
  const digesta = typeof module === "undefined" ? Digesta : require("./digesta.js");
  const motor = typeof module === "undefined" ? Motility : require("./motility.js");
  const chamber = typeof module === "undefined" ? Haustra : require("./haustra.js");
  const tau = Math.PI * 2, {W} = motor, {sectors} = chamber;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const mix = (a, b, f) => a + (b - a) * f;
  const knots = [
    [-0.65, -0.39, -0.22, 0.86], [-0.72, 0.06, 0.04, 0.92],
    [-0.46, 0.47, 0.88, 0.05], [0, 0.35, 0.94, -0.01],
    [0.46, 0.45, 0.88, -0.06], [0.72, 0.07, -0.02, -0.92],
    [0.69, -0.35, -0.25, -0.86], [0.30, -0.52, -0.9, 0.25],
    [-0.07, -0.78, 0, -0.81]
  ];
  function axis(s) {
    const i = clamp(Math.floor(2 * s), 0, knots.length - 2);
    const a = knots[i], b = knots[i + 1], t = clamp(2 * s - i, 0, 1);
    const f = t * t * (3 - 2 * t), g = t * (1 - t) ** 2 / 2, h = t * t * (t - 1) / 2;
    const pos = k => mix(a[k], b[k], f) + a[k + 2] * g + b[k + 2] * h;
    const tangent = k => (b[k] - a[k]) * 12 * t * (1 - t) +
      a[k + 2] * (1 - t) * (1 - 3 * t) + b[k + 2] * t * (3 * t - 2);
    const dx = tangent(0), dy = tangent(1), length = Math.hypot(dx, dy);
    return {s, x: pos(0), y: pos(1), nx: -dy / length, ny: dx / length, angle: -Math.atan2(dy, dx)};
  }

  // Roll rotates the line of sight around the local tangent, never the
  // underlying wall coordinates. +z is toward the observer.
  function xyz(a, r, turn, roll = 0) {
    const theta = tau * (turn - roll), side = r * Math.sin(theta);
    return {x: a.x + side * a.nx, y: a.y + side * a.ny, z: -r * Math.cos(theta), s: a.s, side};
  }
  function nearest(x, y) {
    let best = Infinity, s = 0;
    for (let i = 0; i <= 128; i++) {
      const a = axis(i / 32), d = (a.x - x) ** 2 + (a.y - y) ** 2;
      if (d < best) { best = d; s = a.s; }
    }
    for (let step = 1 / 64; step > 1e-6; step /= 2) {
      const a = axis(s);
      s = clamp(s + Math.sign((x - a.x) * a.ny - (y - a.y) * a.nx) * step, 0, 4);
    }
    const a = axis(s);
    return {s, side: (x - a.x) * a.nx + (y - a.y) * a.ny, region: Math.min(3, Math.floor(s))};
  }

  class Camera {
    constructor() { this.home(); }
    home() {
      this.x = 0; this.y = -0.14; this.zoom = 1; this.roll = 0;
      this.lock = null;
    }
    resize(w, h, inset = 0) {
      this.w = w; this.h = h;
      this.fit = Math.max(1, Math.min((w - 30) / 1.88, (h - 26 - inset) / 1.67));
    }
    get scale() { return this.fit * this.zoom; }
    project(p) {
      return {x: this.w / 2 + (p.x - this.x) * this.scale, y: this.h / 2 - (p.y - this.y) * this.scale, z: p.z};
    }
    unproject(x, y) {
      return {x: this.x + (x - this.w / 2) / this.scale, y: this.y - (y - this.h / 2) / this.scale};
    }
    zoomAt(zoom, x = this.w / 2, y = this.h / 2) {
      const anchor = this.unproject(x, y);
      this.zoom = clamp(zoom, 1, 180);
      const moved = this.unproject(x, y);
      this.x += anchor.x - moved.x;
      this.y += anchor.y - moved.y;
      this.bound();
    }
    bound() {
      const limit = Math.min(1, (this.zoom - 1) * 0.8);
      this.x = clamp(this.x, -0.94 * limit, 0.94 * limit);
      this.y = clamp(this.y, -0.14 - 0.86 * limit, -0.14 + 0.86 * limit);
    }
  }

  class Frame {
    constructor(model, phase, recording = null) {
      this.model = model;
      this.phase = phase;
      this.t = phase === 1 ? 1 : flow.wrap(phase * flow.steps);
      this.solids = new Map();
      if (recording) {
        this.parts = recording.map(node => ({node, ...motor.at(node.frames, phase)}));
        return;
      }
      this.parts = model.system.patches.map((patch, region) => {
        const node = model.colon.nodes[region], frame = motor.at(patch.frames, phase);
        const {solids, t} = digesta.scene(patch, phase);
        for (const p of solids) {
          if (!this.solids.has(p.id)) this.solids.set(p.id, {...p, x: region + p.x + p.dx * t,
            span: digesta.spanAt(p, t), depth: digesta.depthAt(p, t), dx: 0});
        }
        return {patch, node, frame, start: frame?.start || node.space, end: frame?.end || node.space};
      });
    }
    // Interpolate across segment boundaries, and wrap only around the wall.
    field(key, s, turn) {
      const u = clamp(s * W - 0.5, 0, 4 * W - 1), i = Math.floor(u);
      const v = flow.wrap(turn) * sectors, j = Math.floor(v);
      const sample = n => {
        const {start, end} = this.parts[Math.floor(n / W)], k = (n % W) * sectors;
        const value = m => mix(start[key][k + m], end[key][k + m], this.t);
        return mix(value(j), value((j + 1) % sectors), v - j);
      };
      return mix(sample(i), sample(Math.min(4 * W - 1, i + 1)), u - i);
    }
    mucus(s) {
      const n = this.parts[0].node.patch.length;
      const get = i => this.parts[Math.floor(i / n)].node.patch[i % n];
      const x = clamp(s * n - 0.5, 0, n * 4 - 1), i = Math.floor(x);
      const a = get(i), b = get(Math.min(n * 4 - 1, i + 1));
      return {outer: 0.015 * mix(a.outer, b.outer, x - i), inner: 0.009 * mix(a.inner, b.inner, x - i)};
    }
    radius(s, turn) { return flow.radius * this.field("radius", s, turn); }
    point(s, radial, turn, roll = 0, embedded = 0) {
      const r = this.radius(s, turn) * radial + (embedded ? this.mucus(s).outer * embedded : 0);
      return xyz(axis(s), r, turn, roll);
    }
    cell(c, roll = 0) {
      if (c.portion != null) {
        const portion = this.solids.get(c.portion);
        if (!portion) return null;
        const s = portion.x + c.fraction * portion.span;
        if (s <= 0 || s >= 4) return null;
        const y = digesta.edge(portion, s, 0), region = Math.floor(s);
        return {...this.point(s, y, c.turn, roll),
          pose: {uid: c.uid, x: s - region, region, y, angle: c.angle, turn: c.turn}};
      }
      const p = flow.pose(c, this.phase), s = flow.axial(p);
      const gel = p.attached ? 0.35 : 0;
      return {...this.point(s, p.attached ? 1 : p.y, p.turn, roll, gel), pose: p};
    }
    state(c, pos) {
      const p = pos.pose;
      if (c.portion) return `Stool #${c.portion} surface`;
      if (p.attached) return "Anchored in mucus";
      if (p.carrier != null) return "Riding a food particle";
      for (const solid of this.solids.values()) {
        if (p.y < digesta.edge(solid, pos.s, 0)) return `In stool #${solid.id}`;
      }
      return c.life?.dormant ? "Drifting in liquid" : c.steering ? "Following a gradient" :
        c.motile ? "Swimming in liquid" : "Drifting in liquid";
    }
    // Front surface of the same ring used for the solid mesh. Intersect
    // the viewing ray in its normal plane, including the asymmetric folds.
    front(s, side, roll) {
      let best = null;
      for (const p of this.solids.values()) {
        const radial = digesta.edge(p, s, 0);
        if (!radial) continue;
        let r = radial * this.radius(s, roll + 0.5);
        for (let k = 0; k < 4; k++) {
          const a = Math.asin(clamp(side / r, -1, 1));
          r = radial * this.radius(s, roll + 0.5 - a / tau);
        }
        if (r < Math.abs(side)) continue;
        const z = Math.sqrt(Math.max(0, r * r - side * side));
        if (!best || z > best.z) best = {p, z};
      }
      return best;
    }
    occluded(pos, roll) {
      const front = this.front(pos.s, pos.side, roll);
      return !!front && front.z > pos.z + 0.0001;
    }
  }
  return {axis, xyz, nearest, Camera, Frame, clamp, mix, tau};
})();

if (typeof module !== "undefined") module.exports = Habitat;
