"use strict";

// Independently advected samples of existing taxa. The cohort reads the
// completed hour; it never joins the reaction, contact or assay inventories.
const Individuals = (() => {
  const flow = typeof module === "undefined" ? Currents : require("./currents.js");
  const contents = typeof module === "undefined" ? Digesta : require("./digesta.js");
  const unit = n => flow.wrap(Math.sin(n * 127.1 + 68.7) * 43758.5453);
  const clamp = n => Math.max(0, Math.min(1, n));
  const historyHours = 72;

  function appearance(uid) {
    let key = 137;
    for (const ch of uid) key = (Math.imul(key, 31) + ch.charCodeAt(0)) >>> 0;
    return {variant: key % 4, length: 0.79 + 0.44 * unit(key), width: 0.78 + 0.46 * unit(key + 1)};
  }

  function look(cell) {
    const own = appearance(cell.uid);
    if (!cell.life) return own;
    const family = appearance(cell.life.family);
    return {variant: family.variant,
      length: (0.8 * family.length + 0.2 * own.length) * (0.78 + 0.52 * cell.life.cycle),
      width: 0.8 * family.width + 0.2 * own.width};
  }

  const stage = life => life.dormant ? "Dormant" : life.cycle >= 1 ? "Mature" :
    life.cycle >= 0.78 ? "Elongating" : life.energy < 0.36 ? "Recharging" : "Growing";

  // A normalized energy index, not another nutrient pool. Separate sleep
  // and wake thresholds prevent flicker as a cell passes through a gradient.
  function tick(life, stress, swimming) {
    const resting = life.dormant;
    const gain = 0.32 * life.food * (1 - 0.45 * stress) * life.efficiency;
    const cost = resting ? 0.026 : 0.085 + 0.045 * stress + (swimming ? 0.014 : 0);
    life.energy = clamp(life.energy + gain * (resting ? 0.55 : 1) - cost);
    life.empty = life.energy === 0 ? life.empty + 1 : 0;
    if (life.empty >= 3) return "death";
    if (resting) {
      if (life.energy < 0.42) return;
      life.dormant = false;
      return "wake";
    }
    if (life.energy <= 0.16) {
      life.dormant = true;
      return "sleep";
    }
    const growth = Math.min(1 - life.cycle, 0.5 * gain, Math.max(0, life.energy - 0.32));
    life.energy -= 0.6 * growth;
    life.cycle += growth;
    if (life.cycle >= 1 && life.energy >= 0.58) return "division";
  }

  function sense(cell, field) {
    const i = cell.site;
    let food = 0;
    for (const k of cell.diet) {
      const amount = field.grids[k][i] * field.volume.length / (k === "m" ? 1 : field.volume[i]);
      food += amount / (amount + 0.65);
    }
    // A missing optional dairy pulse does not dilute the usual food signal.
    const ordinary = cell.diet.length - Number(cell.diet.includes("v"));
    cell.life.food = Math.min(1, food / Math.max(1, ordinary));
    if (cell.life.dormant) cell.steering = false;
  }

  function sample(parent, slot, inlet, born) {
    const {id, diet, motile, mucus} = parent;
    const uid = `${id}:${inlet}.${slot}`, look = appearance(uid);
    const key = (id * 16 + slot) * 997 + inlet * 131;
    const start = flow.pose(parent, 0);
    const s = inlet ? 0.002 + 0.05 * unit(key) :
      slot <= 2 ? Math.max(0, Math.min(3.999, flow.axial(start) + 0.14 * (unit(key) - 0.5))) : 4 * unit(key);
    const region = Math.floor(s);
    const life = {family: uid, parent: null, generation: 0, born, energy: 0.17 + 0.78 * unit(key + 5),
      cycle: 0.97 * unit(key + 6), efficiency: 0.82 + 0.36 * unit(key + 7), dormant: false, empty: 0, food: 0};
    return {id, uid, observer: true, slot, life, diet, motile, mucus,
      region, x: s - region, y: 0.08 + unit(key + 1) * 0.88, turn: unit(key + 2),
      angle: 2 * Math.PI * unit(key + 3), crossings: 0, carrier: null, departed: false,
      seed: Math.imul(key + 1, 2654435761), pace: 0.72 + 0.56 * unit(key + 4),
      sampleRadius: 0.008 * Math.sqrt(look.length * look.width)};
  }

  function daughter(c, serial, side, born) {
    const {id, life} = c;
    // Inherit the anchor and heading, but not the parent's path, exposure
    // time or random stream. The first recorded substep separates the pair.
    return {...c, uid: `${id}:d${serial}`, path: null, crossings: 0, separation: side,
      seed: Math.imul(serial + 1, 2246822519), pace: c.pace * (0.97 + 0.06 * unit(serial)),
      life: {...life, parent: c.uid, generation: life.generation + 1, born,
        energy: life.energy / 2, cycle: 0, empty: 0}};
  }

  class Cohort {
    constructor(model) {
      this.model = model;
      this.samples = [];
      this.byUid = new Map();
      this.since = new Map();
      this.events = [];
      this.totals = {division: 0, sleep: 0, wake: 0, death: 0, exit: 0, removed: 0, arrival: 0};
      this.serial = 0;
      this.founders = new Map();
      for (const {cell, base} of model.system.agents) {
        const count = 3 + Math.round(6 * base / (base + 0.75));
        this.founders.set(cell.id, count);
        for (let slot = 1; slot <= count; slot++) {
          this.samples.push(sample(cell, slot, 0, Math.max(0, model.hour - 1)));
        }
      }
      this.advance();
    }

    record(type, c, daughters) {
      const {uid, id, region, life} = c;
      const event = {type, hour: this.hour, uid, id, region, family: life.family,
        generation: life.generation, parent: life.parent, daughters};
      this.totals[type]++;
      this.events.push(event);
    }

    lastEvent(uid) {
      return this.events.findLast(e => e.uid === uid);
    }

    ended(uid) {
      const event = this.lastEvent(uid);
      if (event?.type === "division") return `#${uid} divided into #${event.daughters.join(" and #")} / See Families`;
      if (event?.type === "death") return `#${uid} died after its reserves ran out / See Families`;
      if (event?.type === "exit") return `#${uid} left the colon`;
      if (event?.type === "removed") return `#${uid} lost with its taxon`;
      return `Cell #${uid} no longer tracked`;
    }

    guide(cells, field) {
      field.guide(cells);
      for (const c of cells) sense(c, field);
    }

    renew() {
      const {mass, system} = this.model;
      const active = [], ready = [], counts = new Map();
      for (const c of this.samples) {
        if (c.departed) continue;
        if (!mass[c.id]) {
          this.record("removed", c);
          continue;
        }
        const event = tick(c.life, c.stress, c.motion?.swimming > 0);
        if (event === "division") ready.push(c);
        else if (event) this.record(event, c);
        if (event === "death") continue;
        counts.set(c.id, (counts.get(c.id) || 0) + 1);
        active.push(c);
      }
      // Limit the number of displayed lineages, not the taxon's biomass.
      // A mature parent waits for space rather than discarding a daughter.
      const divided = new Set();
      for (const c of ready) {
        if (counts.get(c.id) >= this.founders.get(c.id) + 5) continue;
        const pair = [-1, 1].map(side => daughter(c, ++this.serial, side, this.hour - 1));
        divided.add(c);
        active.push(...pair);
        counts.set(c.id, counts.get(c.id) + 1);
        this.record("division", c, pair.map(child => child.uid));
      }
      // If the last local sample is lost, the next hour can sample a new
      // founder from a surviving taxon. This is not resurrection or division.
      for (const {cell, id} of system.agents) {
        if (!mass[id] || counts.has(id) || this.previousIds.has(id)) continue;
        const newcomer = sample(cell, 1, ++this.serial, this.hour - 1);
        active.push(newcomer);
        this.record("arrival", newcomer);
      }
      return active.filter(c => !divided.has(c));
    }

    advance() {
      const {hour, system, mass} = this.model, {patches} = system;
      if (this.hour === hour) return;
      const first = this.hour == null;
      this.hour = hour;
      this.events = this.events.filter(e => e.hour > hour - historyHours);
      const active = first ? this.samples.filter(c => mass[c.id]) : this.renew();
      this.samples = active;
      this.previousIds = new Set(active.map(c => c.id));
      const groups = patches.map(() => []);
      const group = () => {
        for (const cells of groups) cells.length = 0;
        for (const c of active) if (!c.departed) groups[c.region].push(c);
      };
      group();
      if (hour) {
        flow.start(active, mass);
        for (let j = 0; j < flow.steps; j++) {
          for (const p of patches) {
            // Carriers already completed their paths. Use the same substep
            // that the contact representatives saw, not the final pose.
            const food = p.food.map(g => ({...g, ...g.path[j + 1]}));
            flow.drift(groups[p.region], p.frames[j], hour - 1 + j / flow.steps, food);
          }
          if (!j) for (const c of active) if (c.separation) {
            c.x += c.separation * 0.006;
            c.angle += c.separation * 0.12;
            if (c.attached) c.wallSite = clamp(c.x);
            c.separation = 0;
          }
          flow.finish(active, patches.length);
          group();
        }
      }
      for (const c of active) if (c.departed) this.record("exit", c);
      for (const p of patches) {
        const cells = groups[p.region], {solids, t} = contents.scene(p, 1);
        this.guide(cells, p.chemistry);
        for (const c of cells) {
          c.matrix = c.attached ? null : contents.inside(solids, c.x, c.y, t)?.id ?? null;
          if (c.path) c.path.at(-1).attached = c.attached;
        }
      }
      this.cells = [...system.agents.map(a => a.cell).filter(c => mass[c.id]), ...active];
      this.surface = [];
      for (const {cell, id} of system.agents) {
        if (!mass[id] || !cell.residence) continue;
        for (const [portion, hours] of cell.residence) {
          // Surface marks have material coordinates, never the position or
          // identity of the representative that supplied residence evidence.
          const k = 1321 * portion + 57 * id;
          const count = Math.min(22, 3 + hours * 3);
          for (let i = 0; i < count; i++) {
            // Add marks outward without rearranging older neighbors.
            const a = 2.399963 * i + 6 * unit(k + 24), r = Math.sqrt(i);
            this.surface.push({id, uid: `${id}@${portion}.${i + 1}`, portion,
              fraction: 1.7 * unit(k + 7) - 0.85 + 0.029 * r * Math.cos(a),
              turn: flow.wrap(unit(k) + 0.015 * r * Math.sin(a)),
              angle: 6 * unit(k + i + 91), detail: i / count});
          }
        }
      }
      this.byUid.clear();
      for (const c of [...this.cells, ...this.surface]) {
        this.byUid.set(c.uid, c);
        if (!this.since.has(c.uid)) this.since.set(c.uid, c.life?.born ?? Math.max(0, hour - 1));
      }
      for (const uid of this.since.keys()) if (!this.byUid.has(uid)) this.since.delete(uid);
    }
  }
  return {Cohort, appearance, look, stage, historyHours};
})();

if (typeof module !== "undefined") module.exports = Individuals;
