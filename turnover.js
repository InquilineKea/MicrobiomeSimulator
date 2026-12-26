"use strict";

// A dimensionless resource model for the schematic community, not a
// reconstruction of any organism's metabolism. Each mobile organic pool
// is in carbon units. H2 is counted in electron equivalents, not carbon.
const Turnover = (() => {
  const core = typeof module === "undefined" ? Multiscale : require("./multiscale.js");
  const chemistry = typeof module === "undefined" ? Gradients : require("./gradients.js");
  const currents = typeof module === "undefined" ? Currents : require("./currents.js");
  const contents = typeof module === "undefined" ? Digesta : require("./digesta.js");
  const chamber = typeof module === "undefined" ? Haustra : require("./haustra.js");
  const dairy = typeof module === "undefined" ? Dairy : require("./dairy.js");
  const longevity = typeof module === "undefined" ? Longevity : require("./longevity.js");
  const {Budget, Transport, fraction, monod} = core;
  const {max, min, exp, sin, PI} = Math;
  const electrons = {f: 4, s: 4, g: 4, v: 4, m: 4, p: 4.2, x: 4, a: 4, l: 4, u: 3.5, r: 14 / 3, b: 5, e: 6, t: 2, c: 0};
  const keys = Object.keys(electrons);
  const count = 4, width = count + 2, size = 4 * width;
  const fields = () => new Float64Array(size);
  const mask = new Uint8Array(size);
  const mobility = fields();
  const flow = fields(), still = fields();
  for (let y = 1; y <= 2; y++) for (let x = 1; x <= count; x++) {
    const i = x + width * y;
    mask[i] = 1;
    mobility[i] = y === 1 ? 1 : 0.24;
    flow[i] = y === 1 ? 0.31 : 0.022;
  }
  const bed = new Transport(width, mask, mobility);
  const sum = a => a.reduce((s, v) => s + v, 0);
  const inputs = {f: 3.8, s: 3.2, g: 3, m: 2.7, p: 2.8};
  const doubles = ["x", "a", "l", "u"];
  const productKeys = "xalurbte";
  const tissue = 4.2;
  const seed = id => (id * 37 + 17) % 64;

  // One illustrative cell per present row. Coordinates belong to
  // the model, not the canvas: zoom, frame rate and replays cannot cause hits.
  class ContactPatch {
    constructor(agents, species, region = 0) {
      this.region = region;
      this.scenes = new Array(24);
      this.food = currents.grains(region);
      this.frames = [];
      this.tracers = currents.tracers(region, []);
      const ordered = [...agents].sort((a, b) => Number(species[a.id].group === 5) - Number(species[b.id].group === 5));
      this.cells = ordered.map((agent, i) => {
        const s = species[agent.id];
        agent.cell = {
          id: agent.id, bacteroidetes: s.group === 1, classified: s.group < 5, ready: 0,
          diet: agent.diet, mucus: agent.mucus, motile: s.shape === "flagellum",
          x: (i * 0.618034 + 0.13) % 1, y: (i * 0.414214 + 0.24) % 1,
          carrier: null
        };
        return agent.cell;
      });
      const initiators = this.cells.filter(c => c.bacteroidetes);
      // Vary the fictional avatars, not the catalog's species annotations.
      initiators.forEach((c, i) => {
        c.cooldown = [2, 4, 0, 3][i % 4];
        c.touching = new Set();
      });
    }

    step(hour, node, mass, enabled, stock) {
      return ContactPatch.move([this], [node], hour, mass, enabled, [stock]);
    }
    begin(node, mass, stock) {
      this.priorFrames = this.frames;
      this.priorTracers = this.frames.length ? this.tracers : null;
      this.frames = node.motion || [];
      this.tracers = currents.tracers(node.index, this.frames, this.tracers);
      if (stock) currents.resizeFood(this.food, stock);
      for (const p of this.food) p.path = [{x: p.x, y: p.y, angle: p.angle}];
      currents.start(this.cells, mass);
    }

    // Use a single substep barrier across the four segments. A migrant
    // consumes exactly one drift per substep, even when moving upstream.
    static move(patches, nodes, hour, mass, enabled, stocks) {
      const events = [], busy = new Set(), connected = patches.length > 1;
      patches.forEach((patch, i) => patch.begin(nodes[i], mass, stocks[i]));
      const cells = patches.flatMap(p => p.cells);
      const initiators = cells.filter(c => c.bacteroidetes);
      for (let j = 0; j < currents.steps; j++) {
        for (const [i, patch] of patches.entries()) {
          const f = patch.frames[j] ?? nodes[i].flow;
          currents.carry(patch.food, f);
          currents.drift(patch.cells, f, hour - 1 + j / currents.steps, patch.food);
        }
        for (const a of initiators) {
          // Continuous contact is one encounter, not a fresh attack at
          // each clock tick. Re-arm only after the current opens a gap.
          const touching = a.touching;
          let rival, nearest = Infinity;
          for (const b of cells) {
            if (b === a || !b.classified) continue;
            const d = Math.abs(currents.offset(a, b)) <= a.radius + b.radius ? currents.distance2(a, b) : Infinity;
            if (!a.radius || !b.radius || a.departed || b.departed || d > (a.radius + b.radius) ** 2) {
              touching.delete(b.id);
              continue;
            }
            if (d < nearest && !touching.has(b.id) && !busy.has(a) && !busy.has(b)) {
              rival = b;
              nearest = d;
            }
          }
          if (!rival) continue;
          touching.add(rival.id);
          rival.touching?.add(a.id);
          busy.add(a);
          busy.add(rival);
          // Fictional recovery times and defenses vary across encounters;
          // no capability or immunity is inferred from a sample or strain.
          const reason = !enabled ? "off" : !a.cooldown ? "passive" : hour < a.ready ? "recharging" : "ready";
          const strike = reason === "ready";
          const blocked = (hour + a.id + rival.id + j) % 3 === 0;
          const outcome = !strike ? "bump" : blocked ? "blocked" : "hit";
          if (strike) a.ready = hour + a.cooldown;
          const loss = outcome === "hit" ? 0.025 * min(mass[a.id], mass[rival.id]) : 0;
          mass[rival.id] -= loss;
          const start = a.path[j], end = rival.path[j];
          const gap = Math.sqrt(currents.distance2(start, end));
          const approach = max(0, gap - a.radius - rival.radius) / max(1e-8, gap - Math.sqrt(nearest));
          const mid = currents.axial(a) + currents.offset(a, rival) / 2;
          const segment = connected ? min(nodes.length - 1, max(0, Math.floor(mid))) : nodes[0].index;
          events.push({hour, segment, from: a.id, to: rival.id, outcome, loss, reason,
            fromUid: a.uid, toUid: rival.uid,
            phase: (j + min(0.85, max(0.15, approach))) / currents.steps,
            x: connected ? min(1, max(0, mid - segment)) : currents.wrap(mid), y: (a.y + rival.y) / 2});
        }
        currents.separate(cells, connected ? nodes.length : 0);
        if (connected) {
          for (const patch of patches) patch.cells = [];
          for (const c of cells) patches[c.region].cells.push(c);
        }
      }
      // Replay needs the original wall, not the shape of the live run.
      // Radius arrays are replaced at each substep; only gel stores mutate.
      const geometry = events.length && nodes.every(n => n.motion && n.patch) ? nodes.map(node => ({
        patch: node.patch.map(({inner, outer}) => ({inner, outer})),
        frames: node.motion.map(f => ({start: {radius: f.start.radius}, end: {radius: f.end.radius}}))
      })) : null;
      for (const patch of patches) {
        patch.visitors = connected ? cells.filter(c => c.path.some(p => p.region === patch.region)) : cells;
        patch.archive(hour, events.filter(e => !connected || e.segment === patch.region), cells, geometry);
      }
      return events;
    }
    archive(hour, events, cells, geometry) {
      // Each hour replaces paths and flux records rather than mutating them.
      // Keep one shared neighborhood per hour, not a copy for every contact.
      this.scenes[hour % this.scenes.length] = events.length ? {
        hour, region: this.region, events, geometry, tracers: this.tracers, food: this.food.map(p => ({...p})),
        cells: cells.filter(c => c.radius && (this.visitors.includes(c) ||
          events.some(e => e.from === c.id || e.to === c.id))).map(({id, path, radius, taken, made}) =>
          ({id, path, radius, taken, made}))
      } : null;
    }
  }

  class System {
    constructor(model) {
      this.model = model;
      this.pool = Object.fromEntries([...keys, "h"].map(k => [k, fields()]));
      this.origin = Object.fromEntries([...doubles, "b"].map(k => [k, fields()]));
      this.mobile = [...Object.values(this.pool), ...Object.values(this.origin)];
      this.bufferPH = fields();
      this.tma = 0;
      // Qualitative scenario scaling, not a measured conversion efficiency.
      this.tmaoSignal = model.sample === "Seed1337" ? 0.04 : 1;
      this.tmao = model.chemistry.tmao / (90 * this.tmaoSignal);
      this.velocity = flow.slice();
      this.amp = 0;
      this.hostStore = 0;
      this.reserves = new Float64Array(model.mass.length);
      this.rectal = {};
      this.carbonTrace = null;
      this.agents = model.catalog.present.map(s => {
        const diet = [...(s.food + s.uses)].filter(k => keys.includes(k) && k !== "c");
        // Unassigned source rows use a shared background pool, never a
        // fabricated strain-specific pathway.
        const products = [...s.makes].filter(k => productKeys.includes(k));
        const standardDiet = diet.filter(k => k !== "v");
        return {id: s.id, base: s.base, genus: longevity.genus(s.name), diet: diet.length ? diet : ["g", "p"],
          standardDiet: standardDiet.length ? standardDiet : ["g", "p"],
          lactoseRole: s.lactoseRole, adaptation: 0, bifido: /^Bifidobacterium\b/.test(s.name),
          products, mucus: s.food.includes("m"), location: 1 + s.id % count, intake: 0};
      });
      this.patches = Array.from({length: count}, (_, index) =>
        new ContactPatch(this.agents.filter(a => a.location === index + 1), model.catalog.species, index));
      this.contacts = [];
      this.strikes = true;
      for (const i of bed.nodes) {
        for (const k of Object.keys(inputs)) this.pool[k][i] = k === "m" ? (i > width * 2 ? 2.7 : 0.2) : 1.5;
        this.pool.b[i] = 7 * model.chemistry.butyrate / (100 * bed.nodes.length);
        this.bufferPH[i] = 6.7;
      }
      this.patches.forEach((patch, i) => {
        for (const c of patch.cells) {
          Object.assign(c, {region: i, turn: chamber.angle(c.id), uid: `${c.id}:0`,
            generation: 0, crossings: 0, departed: false});
        }
        patch.initialSolids = model.colon.nodes[i].initialSolids;
        patch.chemistry = new chemistry.Patch(patch.cells, this.pool, width + 1 + i, 2 * width + 1 + i);
        currents.resizeFood(patch.food, patch.chemistry.totals);
        this.locate(patch);
        chamber.anchors(model.colon.nodes[i], patch.cells, model.mass);
      });
      this.budget = new Budget(this.inventory());
    }

    locate(patch) {
      const {solids, t} = contents.scene(patch, 1);
      for (const c of patch.cells) {
        c.matrix = c.departed || c.attached ? null : contents.inside(solids, c.x, c.y, t)?.id ?? null;
      }
    }

    // A taxon is not a single bacterium. When its moving representative
    // exits, sample another from the existing population with a NEW identity.
    // No biomass is reintroduced and no path connects the outlet to the inlet.
    replaceDepartures() {
      const last = this.patches.at(-1), first = this.patches[0];
      const leaving = last.cells.filter(c => c.departed);
      if (!leaving.length) return;
      last.cells = last.cells.filter(c => !c.departed);
      const arrivals = [];
      for (const a of this.agents) {
        const c = a.cell;
        if (!c.departed) {
          for (const former of leaving) c.touching?.delete(former.id);
          continue;
        }
        const {id, bacteroidetes, classified, diet, mucus, motile, cooldown, residence} = c;
        const generation = c.generation + 1, turn = chamber.angle(id + 137 * generation);
        // Residence is cumulative by taxon and portion; motion and contact
        // memory belong to one individual and must not survive its exit.
        a.cell = {id, bacteroidetes, classified, diet, mucus, motile, cooldown, residence,
          uid: `${id}:${generation}`, generation, crossings: 0, region: 0, x: 0.002 + 0.05 * turn,
          y: 0.12 + 0.8 * chamber.angle(31 * id + generation), turn, departed: false, ready: 0,
          seed: Math.imul(id + 1 + 137 * generation, 2654435761), carrier: null,
          touching: bacteroidetes ? new Set() : undefined};
        arrivals.push(a.cell);
        a.location = 1;
      }
      first.cells.push(...arrivals);
      first.chemistry.sense(arrivals);
    }

    // These weights partition the existing taxon inventory; a patch avatar
    // is not a second population to count when material crosses a seam.
    sampleWeight(a, region, mucus) {
      const {colon, mass} = this.model, node = colon.nodes[region];
      const g = colon.membership[a.id], s = a.cell;
      const mobile = node.mobile[g] / (node.mobile[g] + node.resident[g] || 1);
      // Only the avatar's own window can supply direct attachment evidence.
      const free = a.location !== region + 1 ? mobile : s.attached ? 0.16 * mobile : 0.25 + 0.75 * mobile;
      return mass[a.id] * (mucus ? 1 - free : free);
    }

    store(portion) {
      const {mass} = this.model;
      const shed = new Array(mass.length).fill(0);
      let total = 0;
      for (const a of this.agents) {
        const duration = a.cell.residence?.get(portion.id) || 0;
        const hitch = 1 + monod(duration, 2);
        a.cell.residence?.delete(portion.id);
        const loss = this.sampleWeight(a, count - 1, false) * hitch * 0.055 * monod(portion.dry, 0.35);
        mass[a.id] -= loss;
        shed[a.id] = loss;
        total += loss;
      }
      this.rectal[portion.id] = {mass: shed, biomass: total};
    }

    evacuate(passage) {
      const event = passage.recent[0], mass = this.model.mass.map(() => 0);
      const yeast = contents.yeast.map(() => 0);
      for (const p of passage.exits) {
        const held = this.rectal[p.id];
        for (let i = 0; i < mass.length; i++) mass[i] += held.mass[i];
        for (const i of contents.indices) yeast[i] += p.yeast[i] * p.dry / event.dry;
        delete this.rectal[p.id];
      }
      const biomass = sum(mass);
      this.boundary("stool exit", -biomass, -tissue * biomass);
      this.lastStool = {...event, hour: this.model.hour, id: event.ids[0], mass, biomass, yeast};
    }

    inventory() {
      const biomass = sum(this.model.mass) + sum(this.reserves) + sum(Object.values(this.rectal).map(p => p.biomass));
      let C = biomass + this.tma + this.tmao + this.hostStore;
      let E = biomass * tissue + sum(this.pool.h) + (this.tma + this.hostStore) * 6 + this.tmao * (16 / 3);
      for (const k of keys) {
        const amount = sum(this.pool[k]);
        C += amount;
        E += electrons[k] * amount;
      }
      return {C, E};
    }

    boundary(label, carbon, equivalents) {
      this.budget.boundary(label, "C", carbon);
      this.budget.boundary(label, "E", equivalents);
    }

    shock(spatial) {
      const {mass} = this.model;
      for (const a of this.agents) {
        if (spatial?.spectrum === "Narrow" && ![0, 2].includes(spatial.membership[a.id])) continue;
        const lot = seed(a.id);
        const removed = mass[a.id] * (lot < 20 ? 1 - (0.18 + 0.015 * lot) : 1);
        const refuge = lot >= 20 && lot <= 58 ? removed * 0.24 : 0;
        this.reserves[a.id] += refuge;
        mass[a.id] -= removed;
        this.pool.p[2 * width + a.location] += removed - refuge;
      }
    }

    supply(level, dt, t, spatial) {
      const integrity = spatial ? 1 - 0.35 * spatial.nodes.reduce((n, s) => n + s.inflammation / count, 0) : 1;
      const frac = (0.68 + 0.64 * monod(sum(this.pool.b), 7)) * integrity;
      const chem = this.model.chemistry;
      chem.renewal = 100 * level("m") * frac;
      if (spatial?.upper.dairy.inflow) {
        const lactose = spatial.upper.dairy.inflow * dairy.carbonPerGram * dt;
        this.pool.v[width + 1] += lactose;
        this.boundary("residual lactose", lactose, lactose * electrons.v);
      }
      for (const k of Object.keys(inputs)) {
        const pulse = spatial ? 1 : 1 + 0.26 * sin(2 * PI * t / 24 + k.charCodeAt(0)) + 0.11 * sin(2 * PI * t / 11);
        const amount = inputs[k] * dt * level(k) * (k === "m" ? frac : pulse);
        if (k === "m") {
          for (let x = 1; x <= count; x++) this.pool.m[2 * width + x] += amount / count;
        } else {
          this.pool[k][width + 1] += amount;
          if (this.carbonTrace) {
            const {traced, inflow, traceFraction} = spatial.upper;
            const substrate = p => k === "f" ? p.pectin + p.inulin : p[{s: "starch", g: "sugars", p: "peptides"}[k]];
            const label = substrate(inflow) ? amount * min(1, traceFraction * substrate(traced.feed) / substrate(inflow)) : 0;
            this.carbonTrace.pool[k][width + 1] += label;
            this.carbonTrace.delivered += label;
          }
        }
        this.boundary(k === "m" ? "host mucin" : "diet", amount, amount * electrons[k]);
      }
    }

    ferment(a, i, rate, dt, site, ledger) {
      const amount = this.pool.v[i];
      if (!amount) return;
      const uptake = amount * fraction(rate * (1 + 0.65 * a.adaptation) / (amount + 0.75), dt);
      const grams = uptake / dairy.carbonPerGram;
      this.pool.v[i] -= uptake;
      ledger.fermented += grams;
      site.fermented += grams;
      const c = a.cell;
      c.taken.v = (c.taken.v || 0) + uptake;
      const growth = 0.18 * uptake;
      c.growth += growth;
      a.intake += growth;
      // Partition the remaining C and reducing equivalents once. The regional
      // fields receive activity indices, not a second harvest of the sugar.
      const mixed = a.lactoseRole === "mixed";
      const remaining = 4 * uptake - tissue * growth;
      const acids = mixed ? 0.64 * uptake : remaining / 4;
      const acetate = acids * (mixed ? 0.58 : a.lactoseRole === "bifido" ? 0.6 : 0);
      const other = acids - acetate;
      const co2 = uptake - growth - acids;
      const hydrogen = mixed ? remaining - 4 * acetate - electrons.u * other : 0;
      for (const [k, product, value] of [["a", "acetate", acetate],
        mixed ? ["u", "succinate", other] : ["l", "lactate", other],
        ["c", "co2", co2], ["h", "hydrogen", hydrogen]]) {
        if (!value) continue;
        this.pool[k][i] += value;
        c.made[k] = (c.made[k] || 0) + value;
        site.pool[product] += value * 0.24;
      }
    }

    projectDairy(spatial) {
      const nodes = spatial.nodes;
      const signal = nodes.map(() => 0);
      spatial.consumers = [];
      for (const a of this.agents) {
        const c = a.cell;
        if (a.bifido) signal[a.location - 1] += c.made.a || 0;
        if (!a.lactoseRole) continue;
        const uptake = c.taken.v || 0;
        a.adaptation += (monod(uptake, 0.05 * a.base) - a.adaptation) * fraction(uptake ? 0.12 : 0.025, 1);
        if (uptake) spatial.consumers.push({id: a.id, grams: uptake / dairy.carbonPerGram, adaptation: a.adaptation});
      }
      for (const s of nodes) {
        const i = width + 1 + s.index;
        s.lactose = (this.pool.v[i] + this.pool.v[i + width]) / dairy.carbonPerGram;
        s.bifidoActivity = monod(signal[s.index], 0.055);
      }
    }

    consume(a, dt, lackFiber, spatial) {
      const {pool, origin, model} = this;
      const mass = model.mass[a.id];
      if (!mass) return;
      let carbon = 0, reducing = 0, labeled = 0, primary = 0;
      const relative = mass / a.base;
      const site = spatial?.nodes[a.location - 1];
      const guild = spatial?.membership[a.id];
      const occupation = site ? (site.mobile[guild] + site.resident[guild]) / spatial.seed[guild] : 1;
      // A study-inspired shift changes competition for existing resources,
      // never the recorded starting proportions or unrepresented taxa.
      const favored = spatial && longevity.patterns[spatial.longevity.community].genera.includes(a.genus);
      const activity = (0.24 + 0.76 * min(1.7, occupation)) * (favored ? 1.25 : 1);
      const local = spatial && this.patches[a.location - 1].chemistry;
      for (let y = 1; y <= 2; y++) {
        const i = a.location + width * y;
        const contact = y === 1 ? (a.mucus ? 0.24 : 0.8) : (a.mucus ? 0.76 : 0.2);
        const kinetics = activity * contact * 0.52 * mass / ((0.42 + relative) * a.standardDiet.length);
        const stress = 1 / (1 + 0.3 * this.amp + (this.bufferPH[i] - 6.6) ** 2);
        if (a.lactoseRole && site && pool.v[i]) {
          const rate = mass * contact * stress * activity * local.access(a.cell, "v") * 0.92;
          this.ferment(a, i, rate, dt, site, spatial.upper.dairy);
        }
        let substrate = 0, equivalents = 0, tracer = 0, mucin = 0, dietary = 0;
        for (const k of a.standardDiet) {
          const amount = pool[k][i];
          if (!amount) continue;
          const preference = k === "m" ? 1 + 0.85 * lackFiber : 1;
          const access = local ? local.access(a.cell, k) : 1;
          const portion = fraction(kinetics * stress * preference * access / (amount + 0.45), dt);
          const taken = amount * portion;
          if (local) a.cell.taken[k] = (a.cell.taken[k] || 0) + taken;
          pool[k][i] -= taken;
          if (this.carbonTrace) {
            const tag = this.carbonTrace.pool[k];
            const label = tag[i] * portion;
            dietary += label;
            tag[i] -= label;
          }
          substrate += taken;
          equivalents += taken * electrons[k];
          if (k === "m") {
            mucin += taken;
            this.degraded += taken;
          }
          if (origin[k]) {
            const label = origin[k][i] * portion;
            origin[k][i] -= label;
            tracer += label;
          }
        }
        if (!substrate) continue;
        const grown = min(0.29 * substrate, 0.31 * equivalents / tissue);
        a.intake += grown;
        // End a dye path at its first incorporation into biomass. The
        // remaining label can continue through several cross-feeding steps.
        const share = dietary / substrate;
        if (this.carbonTrace) this.carbonTrace.growth += share * grown;
        if (local) a.cell.growth += grown;
        carbon = substrate - grown;
        reducing = equivalents - tissue * grown;
        primary = mucin / substrate;
        labeled = tracer / substrate;
        const part = carbon * 0.74 / max(1, a.products.length);
        for (const k of a.products) {
          const released = min(part, reducing / electrons[k]);
          carbon -= released;
          reducing = max(0, reducing - released * electrons[k]);
          pool[k][i] += released;
          if (this.carbonTrace) this.carbonTrace.pool[k][i] += share * released;
          if (local) a.cell.made[k] = (a.cell.made[k] || 0) + released;
          if (origin[k]) origin[k][i] += released * (k === "b" ? labeled : primary);
        }
        pool.c[i] += carbon;
        if (this.carbonTrace) this.carbonTrace.pool.c[i] += share * carbon;
        pool.h[i] += reducing;
      }
    }

    transport(dt) {
      bed.advect(this.mobile, this.velocity, still, dt);
      bed.diffuse(this.mobile, 0.26 * dt);
      if (this.carbonTrace) {
        const dye = Object.values(this.carbonTrace.pool);
        bed.advect(dye, this.velocity, still, dt);
        bed.diffuse(dye, 0.26 * dt);
      }
      for (const i of bed.nodes) {
        const acid = this.pool.a[i] + this.pool.l[i] + this.pool.b[i] + this.pool.r[i];
        this.bufferPH[i] = 7.05 - 0.65 * Math.log1p(0.38 * acid);
        const exit = i === width + count ? (this.outlet ?? this.velocity[i]) : 0;
        let carbon = 0, equivalents = 0;
        for (const k of keys) {
          const clearance = k === "v" ? 0 : k === "m" ? 0.072 : "abrlucte".includes(k) ? 0.22 : 0.054;
          const portion = fraction(exit + clearance, dt);
          const lost = this.pool[k][i] * portion;
          this.pool[k][i] -= lost;
          if (k === "v" && lost) this.model.colon.upper.dairy.passed += lost / dairy.carbonPerGram;
          if (this.carbonTrace) {
            const tag = this.carbonTrace.pool[k], cleared = tag[i] * portion;
            tag[i] -= cleared;
            this.carbonTrace.cleared += cleared;
          }
          if (this.origin[k]) this.origin[k][i] *= 1 - portion;
          carbon += lost;
          equivalents += lost * electrons[k];
        }
        const gas = this.pool.h[i] * fraction(exit + 0.25, dt);
        this.pool.h[i] -= gas;
        this.boundary("clearance", -carbon, -equivalents - gas);
      }
    }

    host(level) {
      // TMA and TMAO are C-equivalent pools. Oxidation transfers the
      // difference in reducing equivalents to an external electron acceptor.
      const chem = this.model.chemistry;
      chem.precursors = 100 * (0.55 * level("q") + 0.45 * level("n"));
      const feed = 0.003 * chem.precursors;
      this.hostStore += feed;
      this.boundary("precursors", feed, feed * 6);
      const converted = this.tma * fraction(0.42, 1);
      const exported = this.tmao * fraction(0.22, 1);
      this.tmao += converted - exported;
      this.tma -= converted;
      this.boundary("host oxidation", -exported, -exported * 16 / 3 - converted * 2 / 3);
      const formed = this.hostStore * fraction(0.7 * monod(sum(this.model.mass), 45), 1);
      this.hostStore -= formed;
      this.tma += formed;
      const wash = this.hostStore * fraction(0.25, 1);
      this.hostStore -= wash;
      this.boundary("precursor clearance", -wash, -6 * wash);
      chem.tma = 150 * this.tma;
      // Scale only the reported index, not the carbon budget or host clearance.
      chem.tmao = 90 * this.tmao * this.tmaoSignal;
    }

    step(level, age, substeps = 4, spatial = null) {
      const {mass, chemistry: chem, hour} = this.model;
      const tag = spatial?.upper.traced;
      if (tag && this.carbonTrace?.id !== tag.id) {
        this.carbonTrace = {id: tag.id, delivered: 0, growth: 0, cleared: 0,
          pool: Object.fromEntries(keys.map(k => [k, fields()]))};
      }
      if (spatial) {
        this.replaceDepartures();
        for (const s of spatial.nodes) s.fermented = 0;
        for (const {cell} of this.agents) {
          cell.taken = {};
          cell.made = {};
          cell.growth = 0;
        }
      }
      if (age === 0) this.shock(spatial);
      const fiber = (level("f") + level("s")) / 2;
      this.degraded = 0;
      const dt = 1 / substeps;
      for (let j = 0; j < substeps; j++) {
        if (spatial) {
          // Transport stores the left face of each volume. The regional
          // reactor stores its right face. Reverse flow draws from the
          // downstream volume, never from outside the sigmoid outlet.
          const step = Math.floor(j * currents.steps / substeps);
          for (let i = 1; i < count; i++) {
            const v = spatial.nodes[i - 1].motion[step].discharge;
            this.velocity[width + 1 + i] = v;
            this.velocity[2 * width + 1 + i] = 0.08 * v;
          }
          this.outlet = max(0, spatial.nodes[count - 1].motion[step].discharge);
        }
        this.supply(level, dt, hour - 1 + (j + 0.5) * dt, spatial);
        this.transport(dt);
        // Alternate traversal to avoid fixed first access to shared substrate.
        for (let k = 0; k < this.agents.length; k++) {
          const a = this.agents[j % 2 ? this.agents.length - 1 - k : k];
          this.consume(a, dt, max(0, 1 - fiber), spatial);
        }
        for (const a of this.agents) {
          mass[a.id] += a.intake;
          a.intake = 0;
        }
        this.budget.check(this.inventory());
      }
      const deficit = 1 - monod(sum(this.pool.m), 5);
      this.amp += (deficit - this.amp) * fraction(0.12, 1);
      for (const a of this.agents) {
        const id = a.id;
        if (this.reserves[id] && age >= 16 + (seed(id) - 20) * 3) {
          mass[id] += this.reserves[id];
          this.reserves[id] = 0;
        }
        const sensitive = spatial && (spatial.spectrum === "Broad" || [0, 2].includes(spatial.membership[id]));
        const exposure = sensitive ? 0.48 * spatial.exposure ** 2 / (0.25 + spatial.exposure ** 2) : 0;
        const washout = spatial ? max(0, spatial.nodes[a.location - 1].flow) * (a.cell.attached ? 0.016 : 0.09) : 0;
        const loss = mass[id] * fraction(0.035 + 0.008 * this.amp + exposure + washout, 1);
        mass[id] -= loss;
        this.pool.p[width + a.location] += 0.22 * loss;
        this.boundary("turnover", -0.78 * loss, -0.78 * loss * tissue);
      }
      this.contacts = [];
      if (spatial) {
        this.projectDairy(spatial);
        const stocks = this.patches.map((patch, index) => {
          const lumen = width + 1 + index, mucus = lumen + width;
          return {f: this.pool.f[lumen] + this.pool.f[mucus], s: this.pool.s[lumen] + this.pool.s[mucus]};
        });
        this.contacts = ContactPatch.move(this.patches, spatial.nodes, hour, mass, this.strikes, stocks);
        for (const a of this.agents) a.location = a.cell.region + 1;
        for (const event of this.contacts) this.pool.p[width + 1 + event.segment] += event.loss;
        for (const node of spatial.nodes) {
          const patch = this.patches[node.index];
          const lumen = width + 1 + node.index, mucus = lumen + width;
          const sources = patch.visitors.filter(c => c.path[0].region === node.index);
          patch.chemistry.advance(patch.cells, this.pool, lumen, mucus, patch.frames, patch.food, hour, sources);
          this.locate(patch);
          chamber.anchors(node, patch.cells, mass);
          for (const c of patch.cells) {
            c.path.at(-1).attached = c.attached;
            // Division is a visual milestone in existing growth, never extra mass.
            c.cycle = mass[c.id] ? (c.cycle || 0) + c.growth / mass[c.id] : 0;
            c.dividing = c.cycle >= 1;
            c.cycle %= 1;
          }
        }
        for (const portion of spatial.passage.arrivals) this.store(portion);
        if (spatial.passage.exits.length) this.evacuate(spatial.passage);
      }
      this.host(level);
      chem.mucin = 100 * sum(this.pool.m) / 14.5;
      chem.breakdown = 100 * this.degraded / inputs.m;
      chem.butyrate = 100 * sum(this.pool.b) / 7;
      chem.fromMucin = min(chem.butyrate, 100 * sum(this.origin.b) / 7);
      chem.fermentation = fiber * 100;
      chem.bufferPH = sum(this.bufferPH) / bed.nodes.length;
      chem.hostSignal = this.amp;
      this.budget.check(this.inventory());
    }
  }

  return {System, ContactPatch};
})();

if (typeof module !== "undefined") module.exports = Turnover;
