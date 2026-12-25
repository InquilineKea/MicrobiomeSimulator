"use strict";

// A reduced, wall-fitted channel. x is periodic within one representative
// window; y runs from the centerline to the mucus surface. Regional exchange
// uses the signed face discharges, not the number of sprites crossing a seam.
const Motility = (() => {
  const W = 36, H = 14, steps = 4;
  const tau = 2 * Math.PI;
  const wrap = x => x - Math.floor(x);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const pulse = (t, duration) => t < 0 || t > duration ? 0 : Math.sin(Math.PI * t / duration) ** 2;

  // Reproducible scenario clock, not measured manometry. Propulsive fronts
  // visit the regions in order; the shorter reverse front travels upstream.
  function rhythm(time, region) {
    const t = wrap(time / 24) * 24;
    const push = pulse(t - 8.25 - region * 0.65, 1.75) + pulse(t - 17.4 - region * 0.65, 1.5);
    const reverse = pulse(t - 4.6 - (3 - region) * 0.45, 1.65)
      + pulse(t - 12.4 - (3 - region) * 0.35, 1.4);
    const awake = 1 - Math.min(1, Math.max(0, Math.min((t - 0.5) * 2, (4.5 - t) * 2)));
    const mode = push > 0.12 ? "Propulsive wave" : reverse > 0.4 ? "Retrograde wave" :
      awake < 0.1 ? "Rest" : "Haustral mixing";
    return {push, reverse, awake, mode};
  }

  function shape(time, region) {
    const {push, reverse, awake} = rhythm(time, region);
    const heights = new Float64Array(W);
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5) / W;
      const haustra = Math.cos(3 * tau * x);
      const local = Math.cos(3 * tau * x - 2.1 * time + region);
      const front = (dir, speed) => ((1 + Math.cos(tau * (x - dir * speed * time) + region)) / 2) ** 3 - 5 / 16;
      heights[i] = 1 - 0.077 * haustra - 0.092 * awake * local
        - 0.33 * push * front(1, 0.59) - 0.23 * reverse * front(-1, 0.53);
    }
    return heights;
  }

  // Quasi-steady lubrication approximation for a symmetric planar gap.
  // Ellis shear thinning acts on stress above yield in the viscous branch.
  // All lengths, pressures and stresses are scaled scenario quantities.
  const critical = 1.2;
  const defaults = Object.freeze({threshold: 0.04, relaxation: 0.5});
  const faces = () => new Float64Array(W + 1);

  // Invert the integrated shear law. Only the outer fraction L of the
  // half-gap shears; the core translates at the speed of its outer edge.
  function invert(z, threshold, out) {
    const root = Math.sqrt(1 + 9 * z / critical);
    const ellis = 6 * z / (1 + root);
    if (!threshold || !z) {
      out.stress = ellis;
      out.slope = 3 / root;
      return;
    }
    // Near a pinned face the excess can be smaller than one ulp of the
    // threshold. Solve for it directly so the shearing rim never rounds
    // to zero inside Newton's derivative for a nonzero relative flux.
    let e = ellis + Math.sqrt(2 * threshold) * Math.sqrt(z);
    for (let j = 0; j < 8; j++) {
      const t = threshold + e, p = threshold / t, l = e / t;
      const flux = e * l * ((2 + p) / 6 + e * (3 + p) / (12 * critical));
      const derivative = l * ((1 + p + p * p) / 3 + e * (3 + 2 * p + p * p) / (6 * critical));
      out.stress = t;
      out.slope = 1 / derivative;
      if (Math.abs(flux - z) <= 1e-13 * derivative) break;
      e -= (flux - z) / derivative;
    }
  }

  function solve(before, after, viscosity, drop, specifiedFlux, material = {}) {
    const q = faces(), gap = faces(), wall = faces();
    const linear = faces(), nonlinear = faces(), core = faces(), plug = faces();
    const stress = faces(), pressure = faces(), elastic = faces();
    const {threshold = 0, relaxation = 0, previous} = material;
    // One Maxwell stress mode per axial face. Integrate its relaxation
    // exactly for a held shear rate, coupled to this step's unknown flux.
    const decay = relaxation ? Math.exp(-1 / (steps * relaxation)) : 0;
    const storage = relaxation ? 3 * 0.2 * (1 - decay) : 0;
    let mean = 0;
    for (let i = 0; i < W; i++) {
      const left = (i + W - 1) % W;
      gap[i] = (before[left] + before[i] + after[left] + after[i]) / 4;
      // Geometric conservation fixes flux differences, not the net flux.
      q[i + 1] = q[i] - steps * (after[i] - before[i]) / W;
      mean += q[i] / W;
    }
    // Longitudinal shortening accompanies radial contraction. Remove rigid
    // translation so this component cannot pump the whole window by fiat.
    for (let i = 0; i < W; i++) wall[i] = -0.8 * (q[i] - mean);

    // At zero relative flux a face can support an interval of stresses.
    // Bracket Newton steps across these jumps instead of introducing creep.
    let discharge = specifiedFlux ?? (threshold && Math.abs(drop) <= threshold ? 0 : drop / (3 * viscosity) - mean);
    let pressureDrop = 0, peakShear = 0, peakSpeed = 0;
    let lo = -Infinity, hi = Infinity;
    const out = {};
    for (let iteration = 0; ; iteration++) {
      let sum = 0, derivative = 0, capacity = 0;
      for (let i = 0; i < W; i++) {
        // Use the identical pin expression as the bracket search. Even a
        // very small nonzero flux can be a physical near-yield solution.
        const h = gap[i], relative = discharge - (wall[i] * h - q[i]);
        const z = viscosity * relative / (h * h);
        elastic[i] = decay * (previous?.[i] ?? 0) + storage * z;
        if (threshold && relative === 0) {
          stress[i] = elastic[i];
          capacity += threshold / h;
        } else {
          invert(Math.abs(z), threshold, out);
          stress[i] = elastic[i] + Math.sign(z) * out.stress;
          derivative += viscosity * (out.slope + storage) / (h * h * h);
        }
        sum += stress[i] / h;
      }
      pressureDrop = sum / W;
      if (specifiedFlux != null) break;
      const residual = drop * W - sum;
      if (Math.abs(residual) <= capacity + 1e-10) {
        if (capacity) {
          const supported = threshold * clamp(residual / capacity, -1, 1);
          for (let i = 0; i < W; i++) if (stress[i] === elastic[i]) stress[i] += supported;
          pressureDrop = (sum + capacity * supported / threshold) / W;
        }
        break;
      }
      if (iteration >= 80) throw new Error("Channel pressure did not converge");
      if (residual > 0) lo = discharge;
      else hi = discharge;
      const next = discharge + (residual - Math.sign(residual) * capacity) /
        (derivative || 3 * viscosity * W);
      const bracketed = Number.isFinite(lo) && Number.isFinite(hi);
      if (!bracketed || (next > lo && next < hi && iteration < 6)) {
        discharge = next;
      } else {
        // Test the exact no-slip flux of a face inside the bracket. Newton
        // alone can oscillate forever on opposite sides of its yield jump.
        const mid = (lo + hi) / 2;
        discharge = mid;
        let nearest = Infinity;
        for (let i = 0; threshold && i < W; i++) {
          const pin = wall[i] * gap[i] - q[i];
          if (pin > lo && pin < hi && Math.abs(pin - mid) < nearest) {
            nearest = Math.abs(pin - mid);
            discharge = pin;
          }
        }
      }
    }
    pressure[0] = pressureDrop;
    for (let i = 0; i < W; i++) {
      const h = gap[i];
      q[i] += discharge;
      pressure[i + 1] = pressure[i] - stress[i] / (h * W);
      const t = stress[i] - elastic[i];
      plug[i] = threshold ? Math.min(1, threshold / Math.abs(t)) : 0;
      const l = 1 - plug[i];
      linear[i] = h * h * t / (2 * viscosity);
      nonlinear[i] = linear[i] * 2 * Math.abs(t) / (3 * critical);
      core[i] = l * l * l * (linear[i] / 3 + nonlinear[i] * l / 4);
      peakShear = Math.max(peakShear, Math.abs(stress[i]));
      peakSpeed = Math.max(peakSpeed, Math.abs((q[i] + core[i]) / h), Math.abs(wall[i]));
    }
    for (const values of [q, gap, wall, linear, nonlinear, core, plug, stress, elastic]) values[W] = values[0];
    const substeps = clamp(Math.ceil(peakSpeed * W / (steps * 2)), 1, 10);
    return {before, after, q, gap, wall, linear, nonlinear, stress, pressure,
      discharge, viscosity, pressureDrop, peakShear, substeps, core, plug, elastic, threshold, relaxation};
  }

  function frame(time, region, discharge, viscosity, drop = 0, material) {
    const f = solve(shape(time, region), shape(time + 1 / steps, region), viscosity, drop, discharge, material);
    return Object.assign(f, rhythm(time + 0.5 / steps, region));
  }

  function drive(time, node, retained, rate, bolus, material) {
    const {push, reverse, awake} = rhythm(time + 0.5 / steps, node.index);
    const viscosity = (1 + 1.35 * (1 - retained) / retained) * (1 + 0.32 * (node.packing || 0));
    const load = (0.15 + Math.min(0.06, bolus * 0.38)) * Math.sqrt(retained) * rate;
    const force = 0.018 + awake * (0.87 + 0.23 * Math.cos(1.6 * time + node.index))
      + 3.6 * push - 2.12 * reverse;
    const drop = 2.05 * Math.tanh(3 * load * force / 2.05);
    if (!node.space) return frame(time, node.index, null, viscosity, drop, material);
    const before = node.space.hydraulic;
    const base = shape(time, node.index), next = shape(time + 1 / steps, node.index);
    const predicted = before.map((h, i) => Math.max(0.12, h + next[i] - base[i]));
    const mean = predicted.reduce((n, v) => n + v, 0) / W;
    for (let i = 0; i < W; i++) predicted[i] /= mean;
    const f = solve(before, predicted, viscosity, drop, null, material);
    return Object.assign(f, rhythm(time + 0.5 / steps, node.index), {next});
  }

  // Correct the predicted discharge after gas, particles and the compliant
  // wall have moved. Advance elastic memory only once, from the old state.
  function correct(f, start, end, material) {
    Object.assign(f, solve(start.hydraulic, end.hydraulic, f.viscosity, f.pressureDrop, null, material));
    f.start = start;
    f.end = end;
    delete f.next;
  }

  // Differentiate the same integrated velocity profile on neighboring
  // faces. v is relative to the moving grid, so neither wall leaks.
  function sample(f, x, y, fraction = 0.5) {
    if (typeof f === "number") return {u: f, v: 0};
    const gx = wrap(x) * W, i = Math.floor(gx), a = gx - i;
    const h = f.before[i] + fraction * (f.after[i] - f.before[i]);
    const j = i + 1, b = Math.max(0, y - f.plug[i]), d = Math.max(0, y - f.plug[j]);
    const left = f.q[i] + f.core[i] - b * b * (f.linear[i] + b * f.nonlinear[i]);
    const right = f.q[j] + f.core[j] - d * d * (f.linear[j] + d * f.nonlinear[j]);
    const u = (left + a * (right - left)) / h;
    const psiL = y * f.core[i] - b * b * b * (f.linear[i] / 3 + b * f.nonlinear[i] / 4);
    const psiR = y * f.core[j] - d * d * d * (f.linear[j] / 3 + d * f.nonlinear[j] / 4);
    const v = -W * (psiR - psiL) / h;
    return {u, v};
  }

  function local(f, x, y) {
    if (typeof f === "number") return {shear: 0, viscosity: 1, rate: 0, wall: 0};
    const gx = wrap(x) * W, i = Math.floor(gx), a = gx - i;
    const shear = y * (f.stress[i] + a * (f.stress[i + 1] - f.stress[i]));
    const elastic = y * (f.elastic[i] + a * (f.elastic[i + 1] - f.elastic[i]));
    const effective = shear - elastic;
    const excess = Math.max(0, Math.abs(effective) - f.threshold);
    const viscosity = f.viscosity / (1 + excess / critical);
    const rate = Math.sign(effective) * excess / viscosity;
    const locked = f.threshold > 0 && !excess;
    const apparent = locked ? null : f.threshold ? Math.abs(effective / rate) : viscosity;
    const wall = f.wall[i] + a * (f.wall[i + 1] - f.wall[i]);
    return {shear, viscosity, rate, wall, elastic, locked, apparent};
  }

  function at(frames, phase) {
    return frames[Math.min(steps - 1, Math.floor(phase * steps))];
  }

  // Resolve rapid crossings of constrictions without changing the clock.
  function move(f, x, y, count = f.substeps || 1) {
    if (typeof f === "number") return {x: f / steps, y: 0};
    const dt = 1 / (steps * count);
    let u = x, v = y;
    for (let j = 0; j < count; j++) {
      const a = sample(f, u, v, j / count);
      const b = sample(f, u + a.u * dt / 2, clamp(v + a.v * dt / 2, 0, 1), (j + 0.5) / count);
      u += b.u * dt;
      v = clamp(v + b.v * dt, 0, 1);
    }
    return {x: u - x, y: v - y};
  }

  function height(frames, x, phase) {
    if (!frames?.length) return 1;
    const f = at(frames, phase), t = phase === 1 ? 1 : wrap(phase * steps);
    const pos = wrap(x - 0.5 / W) * W, i = Math.floor(pos), j = (i + 1) % W, a = pos - i;
    const before = f.start?.wall || f.before, after = f.end?.wall || f.after;
    return (before[i] * (1 - a) + before[j] * a) * (1 - t)
      + (after[i] * (1 - a) + after[j] * a) * t;
  }

  return {W, H, steps, defaults, drive, correct, solve, frame, shape, sample, local, move, height, at, rhythm};
})();

if (typeof module !== "undefined") module.exports = Motility;
