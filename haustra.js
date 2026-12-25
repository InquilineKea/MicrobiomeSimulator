"use strict";

// Cross-sectional volumes per axial bin. Gas amounts use reference pressure;
// the wall stores a separate inventory in each circumferential recess.
const Haustra = (() => {
  const motor = typeof module === "undefined" ? Motility : require("./motility.js");
  const {W, steps} = motor;
  const sectors = 12, dt = 1 / steps, tau = Math.PI * 2;
  const line = () => new Float64Array(W);
  const surface = () => new Float64Array(W * sectors);
  const sum = a => a.reduce((n, v) => n + v, 0);
  const clamp = v => Math.min(1, Math.max(0, v));
  const bin = x => Math.min(W - 1, Math.max(0, Math.floor(x * W)));
  const angle = id => (0.37 + id * 0.61803399) % 1;
  const site = (x, turn) => bin(x) * sectors + Math.floor((turn - Math.floor(turn)) * sectors) % sectors;

  function folds(region) {
    const pocket = surface();
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / W, bulge = Math.sin(3 * Math.PI * x) ** 2;
      for (let j = 0; j < sectors; j++) {
        const lobe = 0.5 - 0.5 * Math.cos(3 * tau * j / sectors + 0.7 * Math.sin(tau * x + region));
        pocket[i * sectors + j] = bulge * (0.18 + 0.82 * lobe);
      }
    }
    return pocket;
  }

  // Integrate an ellipsoidal dry skeleton over the bin, not a mask at
  // its center. Compression changes its length but never its dry volume.
  function solids(index, portions) {
    const solid = line();
    const integral = z => (0.75 - 0.25 * z * z) * z;
    for (const p of portions) {
      const x = p.x - index;
      const first = Math.max(0, Math.floor((x - p.span) * W));
      const last = Math.min(W, Math.ceil((x + p.span) * W));
      for (let i = first; i < last; i++) {
        const a = Math.max(-1, (i / W - x) / p.span);
        const b = Math.min(1, ((i + 1) / W - x) / p.span);
        solid[i] += W * 0.16 * p.dry * (integral(b) - integral(a));
      }
    }
    return solid;
  }

  function geometry(s, shape, portions, frame) {
    const {pocket, free, trapped, strain, wake} = s.haustra;
    const solid = solids(s.index, portions), gas = line(), liquid = line(), wall = line(), hydraulic = line();
    const radius = surface(), previous = s.space;
    let area = 0, reserve = 0;
    for (let i = 0; i < W; i++) {
      let stored = 0;
      for (let j = i * sectors; j < (i + 1) * sectors; j++) stored += trapped[j];
      reserve += stored;
      const pressure = Math.max(-0.65, Math.min(2, frame?.pressure[i] || 0));
      const content = free[i] + stored;
      // Positive transmural pressure compresses gas; a receding load
      // leaves a brief contractile wake, attenuated as the wall relaxes.
      const volume = content / (1 + 0.24 * pressure);
      const old = previous?.solid[i] ?? solid[i];
      wake[i] = 0.76 * wake[i] + Math.max(0, old - solid[i]);
      const target = 0.81 * solid[i] + 0.36 * Math.min(volume, 0.4) - 0.59 * wake[i];
      strain[i] += (target - strain[i]) * (previous ? 0.42 : 1);
      const base = Math.max(0.5, shape[i] + strain[i]);
      let cross = 0;
      for (let j = i * sectors; j < (i + 1) * sectors; j++) {
        const local = base * (0.91 + 0.34 * pocket[j]) + Math.min(0.16, 2 * trapped[j]);
        radius[j] = Math.sqrt(local);
        cross += local / sectors;
      }
      // Compress a gas accumulation against a finite liquid film. The
      // reference gas inventory is untouched by this volume constraint.
      if (cross < solid[i] + 0.28) {
        const lift = Math.sqrt((solid[i] + 0.28) / cross);
        for (let j = i * sectors; j < (i + 1) * sectors; j++) radius[j] *= lift;
        cross = solid[i] + 0.28;
      }
      wall[i] = cross;
      gas[i] = Math.min(volume, 0.55 * (cross - solid[i]));
      liquid[i] = cross - solid[i] - gas[i];
      area += cross;
    }
    // The periodic hydraulic window represents *relative* liquid volume.
    // The nonperiodic regional budgets keep the actual phase amounts.
    const water = sum(liquid);
    for (let i = 0; i < W; i++) hydraulic[i] = W * liquid[i] / water;
    return {solid, gas, liquid, wall, hydraulic, radius, held: trapped.slice(),
      pocket, film: s.haustra.film, colony: s.haustra.colony, resting: s.haustra.resting,
      starch: s.haustra.starch.slice(), free: free.slice(),
      water: water / area, solids: sum(solid) / area, bubbles: sum(gas) / area, retained: reserve / W};
  }

  function anchors(s, cells, mass) {
    const field = s.haustra.anchors;
    field.fill(0);
    for (const c of cells) {
      if (c.departed || !c.attached || !mass[c.id]) continue;
      const i = site(c.x, c.turn ?? angle(c.id));
      field[i] += mass[c.id] / (0.5 + mass[c.id]);
    }
  }

  // Accumulate secretion in individual stores. A pulse releases the store,
  // not an extra dose on top of the continuous host input.
  function renew(s, f, tick) {
    const count = s.patch.length;
    f.bursts = [];
    f.shed = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      const p = s.patch[i], x = (i + 0.5) / count;
      const shear = Math.abs(f.stress[bin(x)]);
      p.release = 0;
      if ((tick + 5 * i + s.index) % 8 === 0 && p.store > 0) {
        p.release = Math.min(p.store, Math.max(0, 1.6 - p.inner));
        p.store -= p.release;
        if (p.release) f.bursts.push({x, amount: p.release});
      }
      p.shedding += dt * (0.039 + 0.021 * Math.min(2, shear));
      if (p.shedding < 0.16 && !(shear > 1.1 && p.shedding > 0.065)) continue;
      const fraction = Math.min(0.24, p.shedding);
      p.shedding = 0;
      f.shed[i] = fraction;
      const gel = fraction * p.outer;
      p.outer -= gel;
      if (gel < 0.001) continue;
      let load = 0;
      for (let g = 0; g < p.attached.length; g++) {
        const released = p.attached[g] * fraction * 0.28;
        p.attached[g] -= released;
        s.mobile[g] += released / count;
        s.resident[g] -= released / count;
        load += released;
      }
      s.flakes.push({x, y: 0.96, gel, load});
    }
  }

  // Flakes visualize the released occupancy. The mobile guild transfer above
  // is the only population transfer; the flake is not consumed a second time.
  function driftFlakes(nodes) {
    const moved = nodes.map(() => []);
    for (const s of nodes) {
      const frame = s.motion.at(-1);
      frame.flakes = [];
      for (const flake of s.flakes) {
        const d = motor.move(frame, flake.x, flake.y);
        const dx = 0.68 * d.x + 0.32 * dt * frame.discharge;
        const y = Math.max(0.08, Math.min(0.97, flake.y + d.y - 0.014));
        frame.flakes.push({...flake, dx, dy: y - flake.y});
        const x = Math.max(0, s.index + flake.x + dx);
        const next = Math.floor(x);
        flake.gel *= 0.91;
        if (next < nodes.length && flake.gel > 0.016) {
          flake.x = x - next;
          flake.y = y;
          moved[next].push(flake);
        }
      }
    }
    nodes.forEach((s, i) => { s.flakes = moved[i]; });
  }

  function recesses(s, f) {
    const {pocket, anchors, film, starch, colony, resting} = s.haustra;
    const next = surface(), daughters = surface(), dormant = surface();
    let exchange = 0;
    for (let i = 0; i < W; i++) {
      const column = Math.floor(i * s.patch.length / W), patch = s.patch[column];
      const bound = sum(patch.attached);
      const shear = Math.abs(f.stress[i]);
      for (let j = 0; j < sectors; j++) {
        const k = i * sectors + j;
        const shelter = pocket[k], stress = shear * (1 - 0.68 * shelter);
        // Store an actual fraction of the regional starch pool. Recesses
        // exchange with the passing lumen, but do not advect downstream.
        const flux = dt * (0.32 * s.pool.starch * shelter / (W * sectors * (1 + stress))
          - (0.045 + 0.16 * stress + 0.67 * f.push) * starch[k]);
        starch[k] += flux;
        exchange += flux;
        // EPS is a surface occupancy index, not another biomass inventory.
        // Circumferential neighbors wrap; axial ends have no lateral flux.
        const l = j ? k - 1 : k + sectors - 1, r = j === sectors - 1 ? k - sectors + 1 : k + 1;
        const u = i ? k - sectors : k, d = i === W - 1 ? k : k + sectors;
        const laplace = film[l] + film[r] + film[u] + film[d] - 4 * film[k];
        // Occupancy represents the attached population, not new taxon stock.
        // Only active neighbors seed adjacent sites; dense cores go quiet.
        const rim = (colony[l] + colony[r] + colony[u] + colony[d]
          - resting[l] - resting[r] - resting[u] - resting[d]) / 4;
        const food = clamp(0.52 * patch.outer + 260 * starch[k]) / (1 + 3 * colony[k] * (rim + colony[k]));
        const shedding = (f.shed?.[column] || 0) * (1.8 - shelter);
        const active = colony[k] - resting[k];
        const seeds = 0.48 * anchors[k] + 0.11 * bound * shelter ** 3;
        const growth = (seeds + 0.44 * rim + 0.21 * active) * food * (1 - colony[k]);
        daughters[k] = clamp(colony[k] + dt * (growth - (0.048 + 0.16 * stress ** 2) * colony[k])) * (1 - shedding);
        dormant[k] = Math.min(daughters[k], clamp(resting[k] + dt * (0.23 * active * (1 - food) ** 3
          - (0.56 * food + 0.06) * resting[k])) * (1 - shedding));
        const deposition = (0.17 * bound * (0.12 + shelter) + 0.7 * anchors[k] + 0.17 * active) * clamp(patch.outer);
        const erosion = 0.029 + 0.24 * stress * stress;
        next[k] = clamp(film[k] + dt * (deposition * (1 - film[k]) + 0.085 * laplace - erosion * film[k])) * (1 - shedding);
      }
    }
    s.haustra.film = next;
    s.haustra.colony = daughters;
    s.haustra.resting = dormant;
    s.pool.starch -= exchange;
    s.haustra.cover = sum(next) / next.length;
    s.haustra.retained = sum(starch);
  }

  function gasInventory(nodes) {
    return nodes.reduce((n, s) => n + (sum(s.haustra.free) + sum(s.haustra.trapped)) / W, 0);
  }

  function initialize(nodes, portions) {
    for (const s of nodes) {
      const pocket = folds(s.index);
      const film = pocket.map(p => 0.06 + 0.25 * p);
      const tracers = Float64Array.from({length: 23}, (_, i) => (0.23 + i * 0.618034) % 1);
      s.haustra = {pocket, strain: line(), wake: line(), free: line().fill(0.018),
        trapped: pocket.map(p => 0.002 * p), next: line(), starch: surface(), retained: 0,
        anchors: surface(), film, cover: sum(film) / film.length, tracers,
        colony: pocket.map(p => 0.21 * p ** 3), resting: surface()};
      s.space = geometry(s, motor.shape(0, s.index), portions);
    }
    return {initial: gasInventory(nodes), formed: 0, vented: 0, cleared: 0};
  }

  function gases(nodes, ledger) {
    for (const s of nodes) s.haustra.next.fill(0);
    const end = W * nodes.length;
    // A conservative forward remap allows gas to slip past liquid and
    // traverse several bins in either direction during a single surge.
    function deposit(i, amount) {
      if (i >= end) ledger.vented += amount / W;
      else nodes[Math.floor(i / W)].haustra.next[i % W] += amount;
    }
    for (const s of nodes) {
      const {pocket, free, trapped} = s.haustra;
      const f = s.motion.at(-1);
      const speed = i => 1.22 * (f.q[i] + f.q[i + 1]) / (2 * f.before[i]) + 0.014;
      // Display tracers repeat like the liquid tracers. Only the finite
      // volume remap below transfers gas across regions and the outlet.
      f.gasPath = s.haustra.tracers.slice();
      f.gasShift = f.gasPath.map(x => dt * speed(bin(x)));
      for (let i = 0; i < f.gasPath.length; i++) {
        const x = f.gasPath[i] + f.gasShift[i];
        s.haustra.tracers[i] = x - Math.floor(x);
      }
      let source = 0;
      for (const key of ["hydrogen", "co2", "methane"]) {
        const amount = dt * 0.046 * s.pool[key];
        s.pool[key] -= amount;
        source += amount;
      }
      ledger.formed += source;
      for (let i = 0; i < W; i++) {
        let gas = free[i] + source;
        const shear = Math.abs(f.stress[i]);
        const release = dt * Math.min(2.5, 0.065 + 0.2 * shear + 1.4 * f.push);
        const capture = dt * gas * 0.72 / (sectors * (1 + shear));
        for (let j = i * sectors; j < (i + 1) * sectors; j++) {
          const exchange = capture * pocket[j] - release * trapped[j];
          trapped[j] += exchange;
          gas -= exchange;
        }
        const cleared = gas * dt * 0.055;
        ledger.cleared += cleared / W;
        gas -= cleared;
        const pos = Math.max(0, s.index * W + i + dt * W * speed(i));
        const a = Math.floor(pos);
        deposit(a, gas * (1 - pos + a));
        deposit(a + 1, gas * (pos - a));
      }
    }
    for (const {haustra: h} of nodes) [h.free, h.next] = [h.next, h.free];
  }

  return {sectors, bin, site, angle, geometry, initialize, gases, gasInventory, solids, anchors, recesses,
    renew, driftFlakes};
})();

if (typeof module !== "undefined") module.exports = Haustra;
