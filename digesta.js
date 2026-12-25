"use strict";

// A nonperiodic track across the four regions, shared by the live camera.
// Dry residue is an inert index, not a second nutrient store.
const Digesta = (() => {
  const yeast = ["Saccharomyces", "Debaryomyces", "Kluyveromyces", "Pichia", "Kazachstania"];
  const initial = [0.34, 0.23, 0.12, 0.18, 0.13];
  const affinity = [0.35, 0.75, 0.45, 0.85, 0.58];
  const indices = yeast.map((_, i) => i);

  // Synthetic marker signals, not cultured organisms or inferred fungi.
  // Transient dietary signals pass through faster than the mural reservoir.
  function markers(s, meal, dt) {
    const incoming = [meal.starch, meal.pectin, meal.sugars, meal.inulin, meal.peptides];
    for (const i of indices) {
      const deposit = s.index === 0 ? 0.32 * incoming[i] : 0;
      const exchange = dt * (0.06 * affinity[i] * s.yeast[i] - 0.025 * s.mural[i]);
      s.yeast[i] += deposit - exchange - dt * 0.028 * s.yeast[i];
      s.mural[i] += exchange + dt * 0.012 * (initial[i] * affinity[i] - s.mural[i]);
    }
  }

  const restSpan = dry => 0.32 * Math.cbrt(dry / 0.35);
  const volume = p => p.dry / (1 - p.wet);
  const residue = meal => 0.065 * (meal.starch + meal.inulin + meal.pectin + 0.5 * meal.peptides);
  const porosity = p => Math.min(0.96, Math.max(0.15,
    p.wet * (1 - 0.55 * p.compaction) + 0.08 * (1 - p.bound)));
  const form = wet => 1 + [0.55, 0.60, 0.65, 0.71, 0.77, 0.83].filter(v => wet >= v).length;
  function transfer(source, dest, fraction) {
    for (const key of Object.keys(source)) {
      const amount = source[key] * fraction;
      dest[key] = (dest[key] || 0) + amount;
      source[key] -= amount;
      if (!source[key]) delete source[key];
    }
  }
  const depth = p => Math.min(0.93, Math.sqrt(0.12 * volume(p) / p.span));
  function portion(id, x, dry, wet) {
    const p = {id, x, dry, wet, span: restSpan(dry), yeast: null, settle: 0, tags: {},
      compaction: Math.max(0, 0.88 - wet) * 2, rectalAt: null, bound: Math.min(1, x / 2)};
    p.depth = depth(p);
    return p;
  }

  // The front piece retains the original ID. Contact time is inherited on
  // splitting and dry-mass averaged on joining, like the marker mixture.
  function split(p, id, time) {
    const share = 0.56, oldSpan = p.span;
    const tail = portion(id, p.x - share * oldSpan, p.dry * (1 - share), p.wet);
    transfer(p.tags, tail.tags, 1 - share);
    tail.compaction = p.compaction;
    tail.bound = p.bound;
    p.dry *= share;
    p.x += (1 - share) * oldSpan;
    tail.yeast = p.yeast?.slice() ?? null;
    p.span = oldSpan * share;
    tail.span = oldSpan * (1 - share);
    p.settle = tail.settle = time + 3;
    return tail;
  }

  function join(front, back, time) {
    const wetMass = volume(front) + volume(back);
    const dry = front.dry + back.dry, share = back.dry / dry;
    front.x += share * (back.x - front.x);
    if (front.yeast && back.yeast) {
      for (const i of indices) front.yeast[i] += share * (back.yeast[i] - front.yeast[i]);
    }
    front.dry = dry;
    transfer(back.tags, front.tags, 1);
    front.compaction += share * (back.compaction - front.compaction);
    front.bound += share * (back.bound - front.bound);
    front.wet = 1 - dry / wetMass;
    front.span = Math.min(1.3 * restSpan(dry), front.span + back.span);
    front.settle = time + 3;
    return share;
  }

  const spanAt = (p, t) => p.span + (p.dSpan || 0) * t;
  const depthAt = (p, t) => p.depth + (p.dDepth || 0) * t;
  // Wall-relative depth of a porous aggregate at a longitudinal position.
  function edge(p, x, t) {
    const a = (x - p.x - p.dx * t) / spanAt(p, t);
    if (Math.abs(a) >= 1) return 0;
    const texture = 1 + 0.055 * Math.cos(13 * a + p.id) + 0.032 * Math.sin(27 * a - p.id);
    return Math.min(0.94, depthAt(p, t) * Math.sqrt(1 - a * a) * texture);
  }

  function inside(solids, x, y, t) {
    return solids?.find(p => y < edge(p, x, t));
  }

  function scene(patch, phase) {
    const n = patch.frames.length;
    if (!n) return {solids: patch.initialSolids || [], t: 0};
    const i = Math.min(n - 1, Math.floor(phase * n));
    return {solids: patch.frames[i].solids || [], t: phase * n - i};
  }

  class Passage {
    constructor(nodes) {
      this.portions = [3.55, 2.6, 1.63, 0.55].map((x, i) => portion(i + 1, x, 0.36, 0.68 + i * 0.065));
      this.serial = this.portions.length;
      this.entered = this.portions.reduce((n, p) => n + p.dry, 0);
      this.waiting = this.expelled = this.count = 0;
      this.waitingTags = {};
      this.lastInput = 0;
      this.arrivals = [];
      this.evacuations = 0;
      this.request = false;
      this.recent = [];
      this.cohesion = 1;
      this.splits = this.joins = 0;
      this.events = [];
      this.waterIn = this.portions.reduce((n, p) => n + volume(p) - p.dry, 0);
      this.waterOut = this.absorbed = 0;
      this.exits = [];
      for (const s of nodes) {
        s.yeast = initial.map((v, i) => v * (1 - 0.12 * s.index * (1 - affinity[i])));
        s.mural = initial.map((v, i) => v * affinity[i]);
        s.initialSolids = this.portions.filter(p => Math.abs(p.x - s.index - 0.5) < 0.5 + p.span)
          .map(p => ({...p, x: p.x - s.index, dx: 0}));
      }
    }

    get reservoir() {
      return this.portions.filter(p => p.rectalAt != null);
    }
    get fill() {
      return this.reservoir.reduce((n, p) => n + volume(p), 0);
    }
    distribution(meal) {
      const bins = [meal.dry * meal.stages.reduce((s, v) => s + v, 0), this.waitingTags[meal.id] || 0,
        0, 0, 0, 0, 0, meal.exits.reduce((n, e) => n + e.amount, 0)];
      for (const p of this.portions) {
        const amount = p.tags[meal.id];
        if (!amount) continue;
        if (p.rectalAt != null) bins[6] += amount;
        else bins[2 + Math.min(3, Math.max(0, Math.floor(p.x)))] += amount;
      }
      return bins.map(v => meal.dry ? v / meal.dry : 0);
    }

    drain(time, upper) {
      const held = this.reservoir;
      if (!held.length || this.exits.length) return;
      const age = time - held[0].rectalAt;
      if (!this.request && age < 5 && (age < 0.5 || this.fill < 2.4)) return;
      this.request = false;
      const batch = ++this.evacuations;
      const wetMass = this.fill, dry = held.reduce((n, p) => n + p.dry, 0);
      const wet = 1 - dry / wetMass;
      const event = {batch, time, dry, wet, form: form(wet), ids: held.map(p => p.id), tags: {}, age};
      this.recent.unshift(event);
      if (this.recent.length > 32) this.recent.pop();
      for (const p of held) {
        this.expelled += p.dry;
        this.waterOut += volume(p) - p.dry;
        this.count++;
        for (const [id, amount] of Object.entries(p.tags)) {
          event.tags[id] = (event.tags[id] || 0) + amount;
          upper.meals[id - 1].exits.push({batch, portion: p.id, time, amount});
        }
        this.exits.push({...p, time, batch});
      }
      this.portions = this.portions.filter(p => p.rectalAt == null);
    }

    // A tracked parent follows its leading fragment, or the aggregate it
    // joined. Events are processed in order, including within an hour.
    resolve(id) {
      for (const e of this.events) if (e.kind === "join" && e.back === id) id = e.front;
      return id;
    }

    rearrange(nodes, time) {
      const changes = [];
      for (let i = 0; i < this.portions.length; i++) {
        const p = this.portions[i], front = this.portions[i - 1];
        if (p.settle > time || p.x < p.span || p.x + p.span > nodes.length) continue;
        const f = nodes[Math.floor(p.x)].motion.at(-1);
        const strain = f.push * (0.4 * Math.abs(f.pressureDrop) + 0.94 * Math.abs(f.discharge)) * p.wet;
        if (p.dry >= 0.25 && strain > this.cohesion) {
          const tail = split(p, ++this.serial, time);
          this.portions.splice(++i, 0, tail);
          changes.push({kind: "split", front: p.id, back: tail.id, time});
          this.splits++;
        } else if (front && front.settle <= time && front.x + front.span < nodes.length &&
            front.x - p.x < 0.94 * (front.span + p.span) && f.push < 0.1 &&
            Math.abs(f.discharge) < 0.08 && p.dry + front.dry < 0.68 * this.cohesion) {
          const share = join(front, p, time);
          this.portions.splice(i--, 1);
          changes.push({kind: "join", front: front.id, back: p.id, share, time});
          this.joins++;
        }
      }
      this.events.push(...changes);
      return changes;
    }

    packing(index) {
      let load = 0;
      for (const p of this.portions) {
        const overlap = Math.min(p.x + p.span, index + 1) - Math.max(p.x - p.span, index);
        if (overlap > 0) load += overlap * p.depth * (1 - p.wet);
      }
      return Math.min(1, load);
    }

    step(nodes, meal, dt, time, upper) {
      const input = residue(meal);
      if (upper) transfer(upper.labels, this.waitingTags, 1);
      if (input > 1e-6) this.lastInput = time;
      this.entered += input;
      this.waiting += input;
      const residual = this.waiting > 1e-5 && time - this.lastInput >= 4;
      if ((this.waiting >= 0.32 || residual) && (!this.portions.length || this.portions.at(-1).x > 0.27)) {
        const p = portion(++this.serial, 0, Math.min(this.waiting, 0.48), 0.88);
        transfer(this.waitingTags, p.tags, p.dry / this.waiting);
        p.x = -p.span;
        this.portions.push(p);
        this.waiting -= p.dry;
        this.waterIn += volume(p) - p.dry;
      }
      const changes = this.rearrange(nodes, time);
      for (const s of nodes) {
        s.motion.at(-1).solids = [];
        s.motion.at(-1).changes = changes;
        markers(s, meal, dt);
      }
      let ahead;
      for (const p of this.portions) {
        if (p.rectalAt != null) {
          const old = volume(p);
          p.wet = 0.5 + (p.wet - 0.5) * Math.exp(-dt * 0.009);
          this.absorbed += old - volume(p);
          continue;
        }
        const s = nodes[Math.max(0, Math.min(nodes.length - 1, Math.floor(p.x)))];
        const f = s.motion.at(-1);
        // Exchange marker signal with surrounding fluid along the journey.
        p.yeast ??= s.yeast.slice();
        for (const i of indices) p.yeast[i] += dt * 0.18 * p.wet * (s.yeast[i] - p.yeast[i]);
        const drift = dt * f.discharge * (1.08 + 1.25 * f.push);
        const col = Math.min(f.before.length - 1, Math.max(0, Math.floor((p.x - s.index) * f.before.length)));
        const narrowing = 1 - f.after[col];
        const contact = ahead ? Math.max(0, p.x + drift + p.span + ahead.span - ahead.x) : 0;
        const relaxed = restSpan(p.dry);
        const target = relaxed * Math.max(0.68, Math.min(1.45, 1 + 0.76 * narrowing - 1.2 * contact));
        const span = p.span + (target - p.span) * (1 - Math.exp(-dt * 2.5));
        // A slower portion ahead limits forward movement. Reverse waves
        // can shift the queue upstream but cannot eject it through the inlet.
        const limit = ahead ? ahead.x - 0.88 * (span + ahead.span) : Infinity;
        const next = Math.max(-span, Math.min(limit, p.x + drift));
        const wetMass = volume(p);
        // Drain pore water faster under compression. A compacted matrix
        // offers less connected pore space for subsequent flow.
        p.compaction += (Math.min(1, 0.22 * s.index + contact + Math.max(0, narrowing))
          - p.compaction) * (1 - Math.exp(-dt * 0.45));
        // A wet floc starts loose. Consolidation closes connected pores
        // progressively, without changing the amount of dry residue.
        p.bound += (1 - p.bound) * (1 - Math.exp(-dt * this.cohesion * (0.075 + 0.22 * p.compaction)));
        const pores = porosity(p);
        const drainage = s.water * (0.28 + 0.38 * pores) + 0.024 * Math.max(0, narrowing) * pores;
        const wet = 0.5 + (p.wet - 0.5) * Math.exp(-dt * drainage);
        const radius = depth({dry: p.dry, wet, span});
        p.depth = depth(p);
        for (const region of nodes) {
          if (Math.max(p.x + p.span, next + span) <= region.index ||
              Math.min(p.x - p.span, next - span) >= region.index + 1) continue;
          region.motion.at(-1).solids.push({id: p.id, wet: p.wet, span: p.span, depth: p.depth,
            pores, bound: p.bound, tags: {...p.tags}, dry: p.dry,
            dSpan: span - p.span, dDepth: radius - p.depth, x: p.x - region.index, dx: next - p.x});
        }
        p.x = next;
        p.span = span;
        p.depth = radius;
        p.wet = wet;
        this.absorbed += wetMass - volume(p);
        if (p.x - p.span >= nodes.length) {
          p.rectalAt = time;
          this.arrivals.push(p);
          ahead = null;
        } else ahead = p;
      }
      this.drain(time, upper);
    }
  }
  return {Passage, yeast, indices, scene, inside, edge, spanAt, depthAt, volume, residue, porosity, form};
})();

if (typeof module !== "undefined") module.exports = Digesta;
