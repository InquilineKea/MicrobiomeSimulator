"use strict";

// A spatial projection of the paired turnover pools, not another inventory.
// Each grid sums to the corresponding segment stock after every update.
const Gradients = (() => {
  const motor = typeof module === "undefined" ? Motility : require("./motility.js");
  const {W, H} = motor, N = W * H;
  const keys = [..."fsgvpmxalurbet"];
  const clamp = (n, hi = 1) => Math.max(0, Math.min(hi, n));
  const sat = n => n / (1 + n);
  const field = () => new Float64Array(N);
  const pressureAt = (g, i, volume) => sat(N * (g.a[i] + g.b[i] + g.r[i] + g.u[i] + g.l[i]) /
    (4 * Math.max(1e-10, volume[i])));
  const index = (x, y) => Math.floor(clamp(y * H, H - 1)) * W + (Math.floor(x * W) + W) % W;
  const left = new Int16Array(N), right = new Int16Array(N);
  const up = new Int16Array(N), down = new Int16Array(N);
  const inlet = field(), wall = field(), background = field();
  for (let i = 0; i < N; i++) {
    const x = i % W, y = Math.floor(i / W);
    left[i] = x ? i - 1 : i + W - 1;
    right[i] = x === W - 1 ? i - W + 1 : i + 1;
    up[i] = y ? i - W : i;
    down[i] = y < H - 1 ? i + W : i;
    inlet[i] = 0.12 + Math.exp(-x / 3) * (1 + Math.sin(0.91 * y) ** 2);
    wall[i] = 0.012 + Math.exp((y - H + 1) / 1.4);
    background[i] = 1;
  }
  for (const source of [inlet, wall, background]) {
    const sum = source.reduce((s, x) => s + x, 0);
    for (let i = 0; i < N; i++) source[i] /= sum;
  }

  function exchange(grid, i, amount) {
    // A small footprint avoids a single pixel owning a whole population.
    const l = left[i], r = right[i];
    grid[i] += amount * 0.25;
    for (const j of [l, r, up[i], down[i]]) grid[j] += amount * 0.125;
    for (const j of [up[l], down[l], up[r], down[r]]) grid[j] += amount * 0.0625;
  }

  // Deposit each parcel into the four bins around its destination. The
  // weights sum to one even across the seam or beside a moving wall.
  function advection() {
    const target = new Uint16Array(N), fx = field(), fy = field();
    return {
      prepare(f) {
        for (let i = 0; i < N; i++) {
          const x = i % W, y = Math.floor(i / W);
          const d = motor.move(f, (x + 0.5) / W, (y + 0.5) / H);
          const u = x + d.x * W, v = clamp(y + d.y * H, H - 1);
          target[i] = Math.floor(v) * W + (Math.floor(u) + W) % W;
          fx[i] = u - Math.floor(u);
          fy[i] = v - Math.floor(v);
        }
      },
      apply(src, dest) {
        dest.fill(0);
        for (let i = 0; i < N; i++) {
          const a = target[i], b = right[a];
          const top = src[i] * (1 - fy[i]), bottom = src[i] * fy[i];
          dest[a] += top * (1 - fx[i]);
          dest[b] += top * fx[i];
          dest[down[a]] += bottom * (1 - fx[i]);
          dest[down[b]] += bottom * fx[i];
        }
      }
    };
  }

  // Display-only overlap: a single heavy feeder is not a competitive front.
  // Retain only the part of local demand shared with a second consumer.
  function competition(cells) {
    const overlap = field(), sum = field(), peak = field();
    for (const k of keys) {
      const users = cells.filter(c => c.taken[k] > 0);
      if (users.length < 2) continue;
      sum.fill(0);
      peak.fill(0);
      for (const c of users) {
        const cx = c.x * W, cy = c.y * H;
        for (let y = Math.max(0, Math.floor(cy) - 6); y <= Math.min(H - 1, Math.floor(cy) + 6); y++) {
          for (let x = Math.max(0, Math.floor(cx) - 6); x <= Math.min(W - 1, Math.floor(cx) + 6); x++) {
            const d2 = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
            const demand = c.taken[k] * clamp(1 - d2 / 36) ** 2;
            const i = y * W + x;
            sum[i] += demand;
            peak[i] = Math.max(peak[i], demand);
          }
        }
      }
      for (let i = 0; i < N; i++) overlap[i] += Math.min(peak[i], sum[i] - peak[i]);
    }
    for (let i = 0; i < N; i++) overlap[i] = sat(overlap[i] / 0.04);
    return overlap;
  }

  class Patch {
    // A branch needs fresh interpolation scratch, not copies of the live
    // grid's closures. Non-enumerable state is excluded by structuredClone.
    get advection() {
      const scratch = advection();
      Object.defineProperty(this, "advection", {value: scratch});
      return scratch;
    }

    constructor(cells, pool, lumen, mucus) {
      this.grids = {};
      this.totals = {};
      this.scratch = field();
      this.pressure = field();
      this.volume = field().fill(1);
      this.water = Array.from({length: motor.steps + 1}, field);
      this.samples = Array.from({length: motor.steps}, () =>
        Object.fromEntries(keys.map(k => [k, field()])));
      for (const key of keys) {
        const total = pool[key][lumen] + pool[key][mucus];
        const grid = this.grids[key] = field();
        this.totals[key] = total;
        const source = key === "m" ? wall : background;
        for (let i = 0; i < N; i++) grid[i] = source[i] * total;
      }
      for (const c of cells) {
        c.taken = {};
        c.made = {};
        c.growth = 0;
      }
      this.sense(cells);
    }

    // Mix laterally and advect with the fluid. Horizontal coordinates wrap
    // within the viewing window; the two radial boundaries reflect.
    advance(cells, pool, lumen, mucus, frames, food = [], hour = 0, sources = cells) {
      this.mixed = false;
      this.hour = hour;
      for (const key of keys) this.samples[0][key].set(this.grids[key]);
      // Transport a carrier-volume tracer alongside stocks. A squeeze can
      // move twice as much liquid into a bin without doubling concentration.
      this.water[0].set(this.volume);
      for (let j = 0; j < motor.steps; j++) {
        const src = this.samples[j], dest = this.samples[j + 1] || this.grids;
        this.advection.prepare(typeof frames === "number" ? frames : frames[j]);
        this.advection.apply(this.water[j], this.water[j + 1]);
        for (const key of keys) {
          if (key === "m" || !this.totals[key]) dest[key].set(src[key]);
          else this.advection.apply(src[key], dest[key]);
        }
      }
      const carried = this.water[motor.steps], volume = this.volume;
      const end = typeof frames === "number" ? null : frames.at(-1).after;
      for (let i = 0; i < N; i++) volume[i] = end ? end[i % W] : 1;
      for (const key of keys) {
        const total = pool[key][lumen] + pool[key][mucus];
        const grid = this.grids[key], tmp = this.scratch;
        const old = this.totals[key];
        this.totals[key] = total;
        if (!total) {
          if (old) grid.fill(0);
          continue;
        }
        const fixed = key === "m";
        const source = fixed ? wall : "fsgvp".includes(key) ? inlet : null;
        // Rebase onto the new geometric volumes before reconciliation.
        // Diffusive fluxes exchange concentration, not bin inventory.
        for (let i = 0; i < N; i++) tmp[i] = fixed ? grid[i] : grid[i] / Math.max(1e-10, carried[i]);
        for (let i = 0; i < N; i++) {
          const v = volume[i], l = left[i], r = right[i], u = up[i], d = down[i];
          if (fixed) grid[i] = tmp[i] * 0.52 + 0.12 * (tmp[l] + tmp[r] + tmp[u] + tmp[d]);
          else grid[i] = tmp[i] * v + 0.12 * (Math.min(v, volume[l]) * (tmp[l] - tmp[i])
            + Math.min(v, volume[r]) * (tmp[r] - tmp[i]) + v * (tmp[u] + tmp[d] - 2 * tmp[i]));
        }
        let net = 0;
        for (const c of sources) {
          const amount = (c.made[key] || 0) - (c.taken[key] || 0);
          if (!amount) continue;
          net += amount;
          const origin = c.path?.[0] || c;
          exchange(grid, index(origin.x, origin.y), amount);
        }
        // Unresolved transport, clearance and local shortages are reconciled
        // against the actual stock; a depleted pixel never goes negative.
        const incoming = Math.max(0, total - old - net);
        let sum = 0;
        for (let i = 0; i < N; i++) {
          grid[i] = Math.max(0, grid[i] + incoming * (source ? source[i] : volume[i] / N));
          sum += grid[i];
        }
        const uniform = key === "m" ? 0.24 : 0.055;
        const bound = food.length && (key === "s" || key === "f") ? 0.12 : 0;
        const scale = sum ? total * (1 - uniform - bound) / sum : 0;
        const spread = total * (sum ? uniform : 1 - bound);
        for (let i = 0; i < N; i++) grid[i] = grid[i] * scale + (source ? source[i] : volume[i] / N) * spread;
        if (bound) for (const p of food) {
          if (p.key === key) exchange(grid, index(p.x, p.y), bound * p.share);
        }
      }
      this.sense(cells);
    }

    mix(cells) {
      for (const key of keys) {
        if (key === "m") continue;
        for (let i = 0; i < N; i++) this.grids[key][i] = this.totals[key] * this.volume[i] / N;
      }
      this.mixed = true;
      this.sense(cells);
    }

    sense(cells) {
      const g = this.grids;
      this.meanPressure = 0;
      for (let i = 0; i < N; i++) {
        this.pressure[i] = pressureAt(g, this.mixed ? 0 : i, this.volume);
        this.meanPressure += this.pressure[i] * this.volume[i] / N;
      }
      this.guide(cells);
    }

    // Read the field without changing its concentrations or recomputing it.
    guide(cells) {
      const g = this.grids;
      for (const c of cells) {
        const i = index(c.x, c.y);
        c.site = i;
        c.stress = this.pressure[i];
        const film = c.film || 0;
        c.attached = !c.departed && !!(c.mucus || (film > 0.43 && c.y > 0.88)) && c.radius !== 0 &&
          c.carrier == null && !(this.hour < c.freeUntil) &&
          c.y > (c.attached ? 0.68 : 0.78) - 0.08 * film && g.m[i] * N > 0.15;
        const cue = j => {
          let food = 0;
          for (const key of c.diet) food += this.grids[key][j] * N / (key === "m" ? 1 : this.volume[j]);
          return sat(food) - this.pressure[j];
        };
        const dx = cue(right[i]) - cue(left[i]), dy = cue(down[i]) - cue(up[i]);
        const strength = Math.hypot(dx, dy);
        c.steering = c.motile && !c.attached && c.carrier == null && strength > 0.015;
        c.vx = c.steering ? 0.036 * dx / (0.1 + strength) : 0;
        c.vy = c.steering ? 0.095 * dy / (0.1 + strength) : 0;
      }
    }

    access(c, key) {
      const local = this.grids[key][c.site] * N / (key === "m" ? 1 : this.volume[c.site]), mean = this.totals[key];
      // The bulk solver already applies pH stress. Count only the local
      // excess, and retain access to food mixed in during the coming hour.
      const supply = mean ? 0.86 + 0.28 * local / (local + mean) : 1;
      return supply * (1 - 0.16 * Math.max(0, c.stress - this.meanPressure));
    }
  }
  return {Patch, W, H, N, keys, index, competition, advection, pressureAt};
})();

if (typeof module !== "undefined") module.exports = Gradients;
