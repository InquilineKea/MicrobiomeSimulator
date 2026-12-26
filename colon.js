"use strict";

// Educational finite-volume model. Pools and yields are in arbitrary equivalents;
// the time axis is for comparing scenarios, not calibrated physiology or PK.
globalThis.Colon = (() => {
  const motor = typeof module === "undefined" ? Motility : require("./motility.js");
  const contents = typeof module === "undefined" ? Digesta : require("./digesta.js");
  const chamber = typeof module === "undefined" ? Haustra : require("./haustra.js");
  const dairy = typeof module === "undefined" ? Dairy : require("./dairy.js");
  const longevity = typeof module === "undefined" ? Longevity : require("./longevity.js");
  const regions = ["Ascending", "Transverse", "Descending", "Sigmoid"];
  const guilds = [
    ["Fiber degraders", "#65b8ff", "Bacteroides, Prevotella, R. bromii"],
    ["Mucin specialists", "#ff8998", "Akkermansia and other glycan users"],
    ["Butyrate producers", "#52e6bb", "Roseburia, Faecalibacterium"],
    ["Propionate producers", "#b89cff", "Veillonella, Phascolarctobacterium"],
    ["Hydrogen users", "#f3cc75", "Acetogens, methanogens and sulfate reducers"],
    ["Bile transformers", "#c7e284", "Secondary bile acid guild"],
    ["Facultative guild", "#ff9668", "Facultative residents, not a pathogen count"],
    ["Peptide users", "#e79ec7", "Proteolytic fermenters"],
    ["Other residents", "#88a6b9", "Other roles and unassigned workbook rows"]
  ].map(([name, color, description]) => ({ name, color, description }));
  const transit = { Slow: 0.48, Normal: 1, Fast: 2.45 };
  const DT = 1 / motor.steps, WIDTH = 10, DEPTH = 7;
  const clamp = (v, high = 1) => Math.max(0, Math.min(high, v));
  const sat = (v, k) => v / (v + k);
  const total = a => a.reduce((s, x) => s + x, 0);
  const mean = (a, fn) => a.reduce((s, x) => s + fn(x), 0) / a.length;
  const smooth = (current, target, rate) => current + DT * rate * (target - current);
  const zeros = () => guilds.map(() => 0);
  const polymer = p => p.pectin + p.inulin + p.starch;
  const feedKeys = ["pectin", "inulin", "starch", "peptides", "sugars", "primaryBile", "precursors", "sulfate"];
  const emptyFeed = () => Object.fromEntries(feedKeys.map(k => [k, 0]));
  const attachment = [0.18, 0.76, 0.24, 0.15, 0.21, 0.22, 0.11, 0.17, 0.24];
  const phCenter = [5.95, 6.55, 6.25, 6.2, 6.6, 6.6, 6.85, 6.85, 6.4];

  function assign(s) {
    if (/^Akkermansia|^Ruminococcus (gnavus|torques)|^Bifidobacterium bifidum/.test(s.name)) return 1;
    if (/^Methano|^Desulfovibrio|^Bilophila|hydrogenotrophica/.test(s.name)) return 4;
    if (/scindens/.test(s.name)) return 5;
    if (/^(Escherichia|Klebsiella|Enterobacter|Citrobacter)\b/.test(s.name)) return 6;
    if (s.makes.includes("b") && !s.food.includes("p")) return 2;
    if (s.uses.includes("u") || s.uses.includes("l")) return 3;
    if (s.food.includes("p")) return 7;
    if (/[fsm]/.test(s.food)) return 0;
    return 8;
  }

  // Three serial stores delay and spread each meal. No instant downstream
  // diet change, and a switch to fasting does not erase food already in transit.
  class UpperGI {
    constructor() {
      this.stores = Array.from({ length: 3 }, emptyFeed);
      this.dairy = dairy.empty();
      this.schedule = [8, 13, 19];
      this.automatic = true;
      this.pending = [];
      this.lastMeal = null;
      this.meals = [];
      this.active = [];
      this.tagNext = false;
      this.traced = null;
      this.traceFraction = 0;
      this.inflow = emptyFeed();
    }
    add(levels) {
      this.pending.push([...levels]);
    }
    begin(hour, levels) {
      this.inflow = emptyFeed();
      this.dairy.inflow = 0;
      this.traceFraction = 0;
      if (this.automatic && this.schedule.includes(hour % 24)) this.add(levels);
      for (const settings of this.pending) {
        const [fiber, starch, protein, , sugar, choline, carnitine] = settings;
        if (!(fiber + starch + protein + sugar + choline + carnitine)) continue;
        const meal = {
          pectin: fiber * 0.011, inulin: fiber * 0.009, starch: starch * 0.018,
          peptides: protein * 0.014, sugars: sugar * 0.0035,
          primaryBile: 0.055 + protein * 0.0025, sulfate: 0.04 + protein * 0.001,
          precursors: (0.55 * choline / 50 + 0.45 * carnitine / 35) * 0.42
        };
        for (const k of feedKeys) this.stores[0][k] += meal[k];
        this.lastMeal = hour;
        const entry = {id: this.meals.length + 1, hour, settings, feed: meal,
          stages: [1, 0, 0], dry: contents.residue(meal), delivered: 0, exits: []};
        this.meals.push(entry);
        this.active.push(entry);
        if (this.tagNext) {
          this.traced = entry;
          this.tagNext = false;
        }
      }
      this.pending = [];
    }
    release() {
      const delivered = emptyFeed();
      dairy.release(this.dairy, DT);
      this.labels = {};
      // Fractions of each meal use the exact same three-stage transfer as
      // the feed pools. The dye never contributes additional substrate.
      for (const tag of this.active) {
        const stages = tag.stages;
        let released = 0;
        for (let i = stages.length - 1; i >= 0; i--) {
          const part = stages[i] * DT * 0.65;
          stages[i] -= part;
          if (i === 2) released = part;
          else stages[i + 1] += part;
        }
        if (total(stages) < 1e-13) {
          released += total(stages);
          stages.fill(0);
        }
        if (released && tag.dry) this.labels[tag.id] = released * tag.dry;
        if (tag === this.traced) this.traceFraction += released;
        tag.delivered += released;
      }
      this.active = this.active.filter(m => total(m.stages) > 0);
      for (let i = this.stores.length - 1; i >= 0; i--) {
        const src = this.stores[i], dest = this.stores[i + 1] || delivered;
        for (const k of feedKeys) {
          const amount = src[k] * DT * 0.65;
          src[k] -= amount;
          dest[k] += amount;
        }
      }
      for (const k of feedKeys) this.inflow[k] += delivered[k];
      return delivered;
    }
  }

  function segment(index, seed) {
    const start = (4 - index) / 4;
    const patch = Array.from({ length: WIDTH }, (_, x) => ({
      outer: 1, inner: 1, inflammation: 0.02, permeability: 0.02,
      store: 0, release: 0, shedding: ((7 * x + index) % 13) * 0.011,
      capillary: 0.91 + 0.09 * Math.cos(x * Math.PI * 0.6),
      oxygen: Array.from({ length: DEPTH }, (_, y) => 0.01 + 0.7 * (y / DEPTH) ** 4),
      next: Array(DEPTH).fill(0),
      attached: seed.map((n, g) => n * attachment[g])
    }));
    return {
      index, patch, flakes: [], ph: 6 + index * 0.25, flow: 0, water: 0, absorption: 0,
      viscosity: 1, pressureDrop: 0, peakShear: 0, motion: [], mode: "Rest",
      resistance: sat(0.04, 0.045),
      background: 0, bileMade: 0, bileSignal: 0,
      inflammation: 0.02, inner: 1, outer: 1, permeability: 0.02, renewal: 1,
      iga: 0.1, amp: 0.1, ros: 0, oxidative: 0.75, erosion: 0, breach: 0,
      treg: 0.2, il10: 0.1, tnf: 0.02, il6: 0.02, il1: 0.02, junction: 0.98, antigen: 0,
      bifidoSignal: 0, bifidoActivity: 0, lactose: 0, fermented: 0, osmotic: 0, retainedWater: 0,
      breathH: 0, breathM: 0, distension: 0,
      mobile: seed.map((n, g) => n * (1 - attachment[g])), resting: zeros(),
      resident: seed.map((n, g) => n * attachment[g]), flux: zeros(),
      pool: {
        pectin: 0.25 * start, inulin: 0.2 * start, starch: 0.36 * start,
        peptides: 0.35, sugars: 0.05, primaryBile: 0.07, sulfate: 0.08, precursors: 0.2,
        oligo: 0.18 * start, acetate: 0.32, succinate: 0.08, lactate: 0.06, fucose: 0.02,
        propionate: 0.13, butyrate: 0.16, hydrogen: 0.04, co2: 0.18, methane: 0.02,
        secondaryBile: 0.04, dca: 0.022, lca: 0.018, isoLca: 0, oxoLca: 0, isoalloLca: 0,
        ammonia: 0.06, bcfa: 0.03, sulfide: 0.01,
        oxygen: 0.008, nitrate: 0.006, mucinOligo: 0, mucinButyrate: 0
      }
    };
  }

  // Equal-volume mixing cells. Removing water reduces downstream liquid
  // discharge, not solute inventory. Internal face transfers cancel exactly.
  function transport(nodes, key, fields, dispersion, dt) {
    for (const k of fields) {
      let incoming = 0;
      for (let i = 0; i < nodes.length; i++) {
        const value = nodes[i][key][k];
        const mixing = nodes[i + 1] ? dispersion * (value - nodes[i + 1][key][k]) : 0;
        const speed = nodes[i].flow;
        const donor = speed < 0 ? (nodes[i + 1]?.[key][k] ?? 0) : value;
        const outgoing = dt * (speed * donor + mixing);
        nodes[i][key][k] += incoming - outgoing;
        incoming = outgoing;
      }
    }
  }

  // Unwrapped mucosal patch: periodic along the wall, lumen at y=0,
  // capillaries at the other boundary. Use separate old/new buffers.
  function radial(s, supply, fallback, activity, options) {
    const p = s.pool;
    const fuel = sat(p.butyrate, 0.043);
    // Lagged regulatory and innate signals. These are bounded proxies, not
    // counts or cytokine concentrations. The barrier still responds locally.
    const stress = options.repair / 100;
    s.background = smooth(s.background, 0.0012 * options.tone, 1 / 36);
    s.bileSignal = options.signal ? 0.08 * sat(p.isoalloLca, 0.012) : 0;
    s.treg = smooth(s.treg, 0.62 * fuel + 0.23 * s.bifidoSignal + s.bileSignal, 0.11);
    s.il10 = smooth(s.il10, 0.75 * s.treg + 0.18 * s.bifidoSignal, 0.28);
    const trigger = s.background + (1 - s.background) * sat(s.antigen ** 2, 0.16 ** 2);
    s.tnf = smooth(s.tnf, trigger * (1 - 0.22 * s.il10), 0.56);
    s.il1 = smooth(s.il1, (0.74 * trigger + 0.26 * s.ros) * (1 - 0.17 * s.il10), 0.37);
    s.il6 = smooth(s.il6, 0.46 * s.tnf + 0.54 * s.il1, 0.24);
    s.junction = smooth(s.junction, clamp(0.93 + 0.07 * fuel + 0.06 * s.il10 - 0.44 * s.tnf - 0.22 * s.il1 - 0.08 * stress), 0.19);
    s.oxidative = fuel * (1 - 0.72 * s.inflammation);
    const protection = 0.18 + 0.82 * s.oxidative;
    const renewal = supply * (0.57 + 0.53 * fuel) * (1 - 0.35 * s.inflammation) * (1 - 0.2 * stress);
    let exchange = 0, digested = 0, exposure = 0;
    for (let x = 0; x < WIDTH; x++) {
      const site = s.patch[x], left = s.patch[(x + WIDTH - 1) % WIDTH], right = s.patch[(x + 1) % WIDTH];
      const o = site.oxygen;
      for (let y = 0; y < DEPTH; y++) {
        const below = y === DEPTH - 1 ? site.capillary : o[y + 1];
        const above = y ? o[y - 1] : p.oxygen;
        const laplace = below + above - 2 * o[y] + 0.25 * (left.oxygen[y] + right.oxygen[y] - 2 * o[y]);
        const sink = y >= DEPTH - 2 ? 1.95 * protection : 0.04;
        site.next[y] = clamp(o[y] + DT * (0.94 * laplace - sink * o[y]));
      }
      exchange += (o[0] - p.oxygen) * 0.94 / WIDTH;
      const mucinDemand = 0.64 * (site.attached[1] + s.mobile[1])
        + 0.31 * fallback * (site.attached[0] + s.mobile[0]);
      const turnover = 0.086 * renewal * (0.9 + 0.1 * site.capillary);
      site.store = Math.min(0.32, site.store + DT * turnover * 0.65);
      const erosion = mucinDemand * activity * sat(site.outer + site.inner * 0.1, 0.12);
      const outerLoss = Math.min(erosion, site.outer / DT);
      const innerLoss = Math.min(site.inner / DT, erosion - outerLoss);
      const extrusion = Math.min(site.inner / DT - innerLoss, 0.081 * site.inner);
      site.inner = clamp(site.inner + site.release + DT * (0.35 * turnover - extrusion - innerLoss), 1.6);
      site.outer = clamp(site.outer + DT * (extrusion - outerLoss), 1.8);
      digested += (outerLoss + innerLoss) / WIDTH;

      // Barrier exposure and inflammatory damage reinforce one another;
      // there is no discrete switch or forced "dysbiosis" flag.
      const damage = site.inflammation ** 3 / (0.36 ** 3 + site.inflammation ** 3);
      site.permeability = clamp(0.016 + 0.8 * (1 - clamp(site.inner)) ** 2 + 0.36 * damage + 0.16 * (1 - s.junction));
      const antigen = site.permeability * (0.32 + 4.5 * s.mobile[6] + 0.38 * (1 - site.outer / 1.8)) * (1 - 0.35 * s.iga);
      exposure += antigen / WIDTH;
      const innate = s.background + (1 - s.background) * sat(antigen ** 2, 0.16 ** 2);
      const drive = 0.62 * innate + 0.15 * s.tnf + 0.13 * s.il6 + 0.10 * s.il1;
      site.inflammation = smooth(site.inflammation, drive * (1 - 0.21 * s.il10), 0.135);
    }
    for (const site of s.patch) [site.oxygen, site.next] = [site.next, site.oxygen];
    for (const key of ["inner", "outer", "permeability", "inflammation"]) s[key] = mean(s.patch, site => site[key]);
    s.breach = s.patch.filter(site => site.inner < 0.15).length / WIDTH;
    s.renewal = renewal;
    s.erosion = digested;
    s.ros = 0.68 * s.inflammation;
    s.amp = 0.08 + 0.35 * s.inflammation;
    s.antigen = exposure;
    s.iga = smooth(s.iga, 0.12 + 0.24 * s.permeability + 0.06 * s.treg, 0.16);
    p.oxygen = clamp(p.oxygen + DT * (exchange + 0.045 * s.ros - 0.14 * p.oxygen));
    p.nitrate += DT * (0.062 * s.inflammation - 0.28 * p.nitrate);
    return digested * DT;
  }

  // Resource-limited surrogate yield table. Inputs and outputs are pool
  // equivalents, not balanced molecular reactions or AGORA reconstructions.
  function convert(p, rate, substrates, products) {
    let amount = rate * DT;
    for (const [k, coefficient] of Object.entries(substrates)) amount = Math.min(amount, p[k] / coefficient);
    for (const [k, coefficient] of Object.entries(substrates)) p[k] = Math.max(0, p[k] - amount * coefficient);
    for (const [k, coefficient] of Object.entries(products)) p[k] += coefficient * amount;
    return amount;
  }
  function process(s, mucinSupply, hydrogenMix, generalistPressure, reactor) {
    const p = s.pool;
    const options = reactor.longevity;
    const fiber = polymer(p);
    const fallback = 1 / (1 + (fiber / 0.085) ** 2);
    const inhibition = 1 / (1 + p.hydrogen / 0.3);
    const anaerobic = 1 / (1 + (p.oxygen / 0.047) ** 2);
    const capacity = s.mobile.map((m, g) => {
      const envelope = Math.exp(-0.53 * ((s.ph - phCenter[g]) / 1.15) ** 2);
      const sensitivity = g === 6 ? 1 : g === 2 ? anaerobic : 0.45 + 0.55 * anaerobic;
      return (m + s.resident[g]) * envelope * sensitivity;
    });
    const mucus = radial(s, mucinSupply, fallback * generalistPressure, 0.7 + 0.3 * inhibition, options);
    p.oligo += mucus * 0.36;
    p.mucinOligo += mucus * 0.36;
    p.fucose += mucus * 0.12;
    p.acetate += mucus * 0.28;
    p.propionate += mucus * 0.16;
    const flux = zeros();
    flux[1] = mucus;
    for (const k of ["pectin", "inulin", "starch"]) {
      flux[0] += convert(p, 1.36 * capacity[0] * p[k] / (fiber + 0.16) * inhibition,
        { [k]: 1 }, { oligo: 0.41, acetate: 0.19, succinate: 0.14, lactate: 0.1, hydrogen: 0.13, co2: 0.1 });
    }
    const tracer = p.oligo ? clamp(p.mucinOligo / p.oligo) : 0;
    const butRate = 1.68 * capacity[2] * inhibition * sat(p.oligo, 0.045);
    for (const k of ["acetate", "lactate"]) {
      flux[2] += convert(p, butRate * p[k] / (0.025 + p.acetate + p.lactate),
        { oligo: 1, [k]: 0.28 }, { butyrate: 0.85, co2: 0.16, hydrogen: 0.14 });
    }
    p.mucinOligo = Math.max(0, p.mucinOligo - tracer * flux[2]);
    p.mucinButyrate += 0.85 * tracer * flux[2];
    // An alternative cross-feeding route does not require glycan fragments.
    flux[2] += convert(p, 0.64 * capacity[2] * inhibition * sat(p.lactate, 0.1) * sat(p.acetate, 0.04),
      {lactate: 1, acetate: 0.35}, {butyrate: 0.8, co2: 0.25, hydrogen: 0.22});
    for (const k of ["succinate", "lactate", "fucose"]) {
      flux[3] += convert(p, 1.65 * capacity[3] * p[k] / (p.succinate + p.lactate + p.fucose + 0.052),
        { [k]: 1 }, { propionate: 0.76, co2: 0.15 });
    }
    const consumption = capacity[4] * 2.4 * sat(p.hydrogen, 0.04);
    flux[4] += convert(p, consumption * hydrogenMix[0], { hydrogen: 1, co2: 0.25 }, { methane: 0.25 });
    flux[4] += convert(p, consumption * hydrogenMix[1], { hydrogen: 1, co2: 0.5 }, { acetate: 0.25 });
    flux[4] += convert(p, consumption * hydrogenMix[2], { hydrogen: 1, sulfate: 0.25 }, { sulfide: 0.25 });
    // Unresolved activity is an opt-in counterfactual for starts without
    // a mapped guild. It never changes membership or creates microbial mass.
    const activity = sat(total(capacity), 0.45);
    const bileCapacity = !reactor.seed[5] && options.unresolved ? 0.009 * activity : capacity[5];
    flux[5] = longevity.transform(s, bileCapacity, activity, DT, options, reactor.bileLedger);
    for (const k of ["oxygen", "nitrate"]) {
      flux[6] += convert(p, 1.6 * capacity[6] * sat(p.sugars, 0.03) * sat(p[k], 0.017),
        { sugars: 1, [k]: 0.26 }, { acetate: 0.58, co2: 0.18 });
    }
    flux[7] = convert(p, capacity[7] * sat(p.peptides, 0.12) * (0.16 + 0.87 * fallback),
      { peptides: 1 }, { ammonia: 0.31, bcfa: 0.29, sulfide: 0.045, acetate: 0.14 });
    flux[8] = convert(p, 0.43 * capacity[8] * sat(p.sugars, 0.05), { sugars: 1 }, { lactate: 0.46, acetate: 0.24 });
    s.flux = flux.map(x => x / DT);
    s.absorption = 0.29 * (p.acetate + p.propionate + p.butyrate);
    for (const k of ["acetate", "propionate", "butyrate", "mucinButyrate"]) p[k] *= 1 - DT * 0.29;
    // Observe part of the existing dissolved gas clearance, without another sink.
    s.breathH = smooth(s.breathH, 100 * 0.24 * p.hydrogen, 0.9);
    s.breathM = smooth(s.breathM, 100 * 0.24 * p.methane, 0.9);
    for (const k of ["co2", "hydrogen", "methane", "sulfide", "precursors"]) p[k] *= 1 - DT * 0.24;
    const acidity = p.acetate + p.propionate + p.butyrate + 1.6 * p.lactate + 0.8 * p.succinate;
    s.ph = smooth(s.ph, 6.95 + s.index * 0.08 - 1.82 * sat(acidity, 0.25) + 0.4 * sat(p.ammonia, 0.15), 0.44);
    s.resistance = sat(p.secondaryBile, 0.045);
  }

  function populations(s, seed, exposure, spectrum) {
    const stress = sat(exposure ** 2, 0.24);
    for (let g = 0; g < guilds.length; g++) {
      if (!seed[g]) continue;
      const active = s.mobile[g] + s.resident[g];
      const productivity = sat(s.flux[g] / (active + 1e-10), g === 5 ? 0.15 : 0.3);
      const growth = 0.047 + 0.33 * productivity + (g === 6 ? 0.13 * s.inflammation : 0);
      const defense = 0.009 * s.amp + 0.013 * s.iga + (g === 6 ? 0.028 * s.resistance : 0.024 * s.ros);
      const crowding = 0.138 * active / seed[g];
      // Abstract exposure classes: no real agent, dose, MIC or resistance trait.
      const affected = spectrum === "Broad" || g === 0 || g === 2;
      const loss = affected ? 2.9 * stress : 0;
      const wake = s.resting[g] * DT * 0.07 * (1 - stress);
      const sleep = s.mobile[g] * DT * stress * (affected ? 0.08 : 0);
      s.resting[g] += sleep - wake;
      const bind = s.mobile[g] * attachment[g] * 0.15;
      const shed = s.resident[g] * (1 - attachment[g]) * 0.15;
      s.mobile[g] = (s.mobile[g] - sleep) * Math.exp(DT * (growth - 0.062 - crowding - defense - loss))
        + wake + DT * (shed - bind);
      s.mobile[g] = Math.max(0, s.mobile[g]);
      for (const site of s.patch) {
        const old = site.attached[g];
        const shelter = clamp(site.outer);
        const release = old * (1 - attachment[g]) * 0.15;
        const net = growth * 0.65 - 0.028 - 0.6 * crowding - defense - 0.12 * (1 - shelter);
        site.attached[g] = Math.max(0, old * Math.exp(DT * (net - loss * (1 - 0.48 * shelter)))
          + DT * (bind - release));
      }
      s.resident[g] = mean(s.patch, site => site.attached[g]);
    }
  }

  class Reactor {
    constructor(catalog, highButyrate = false) {
      this.upper = new UpperGI();
      this.bifidoResponse = 1;
      this.longevity = longevity.settings();
      this.consumers = [];
      this.transit = "Normal";
      this.rheology = {...motor.defaults};
      this.spectrum = "Broad";
      this.exposure = 0;
      this.seed = zeros();
      this.hydrogenMix = [0, 0, 0];
      this.membership = catalog.species.map(s => {
        const g = assign(s);
        this.seed[g] += s.base / 100;
        if (g === 4) this.hydrogenMix[/^Methano/.test(s.name) ? 0 : /Blautia/.test(s.name) ? 1 : 2] += s.base;
        return g;
      });
      const h = total(this.hydrogenMix);
      if (h) this.hydrogenMix = this.hydrogenMix.map(x => x / h);
      const generalists = catalog.present.filter(s => /^Bacteroides/.test(s.name));
      this.generalistShare = total(generalists.map(s => s.base)) / (100 * this.seed[0] || 1);
      this.recentFiber = 1;
      this.nodes = regions.map((_, i) => segment(i, this.seed));
      if (!this.hydrogenMix[0]) for (const s of this.nodes) s.pool.methane = 0;
      this.passage = new contents.Passage(this.nodes);
      this.gas = chamber.initialize(this.nodes, this.passage.portions);
      if (highButyrate) for (const s of this.nodes) s.pool.butyrate *= 1.6;
      this.fields = Object.keys(this.nodes[0].pool).filter(k => k !== "secondaryBile");
      const initial = total(this.nodes.map(s => s.pool.primaryBile + longevity.secondary(s.pool)));
      this.bileLedger = {initial, input: 0, converted: 0, out: 0, peakError: 0};
      this.indices = guilds.map((_, g) => g);
    }
    advance(hour, levels, disrupt, mass) {
      this.upper.begin(hour, levels);
      // The conserved taxon inventory sets carrying capacity. Regional
      // occupancy is an intensive proxy, not extra mass in the ledger.
      const live = zeros();
      for (let i = 0; i < mass.length; i++) live[this.membership[i]] += mass[i] / 100;
      const capacity = this.seed.map((base, g) => base * 0.55 + 0.45 * live[g]);
      if (disrupt) {
        this.spectrum = disrupt === "Narrow" ? "Narrow" : "Broad";
        this.exposure = 1;
      }
      for (const s of this.nodes) {
        s.motion = [];
        s.retainedWater = 0;
        s.bileMade = 0;
        s.bifidoSignal = this.bifidoResponse * s.bifidoActivity;
      }
      this.passage.exits = [];
      this.passage.arrivals = [];
      this.passage.events = [];
      for (let step = 0; step < motor.steps; step++) {
        const inflow = this.upper.release();
        this.recentFiber = smooth(this.recentFiber, polymer(inflow) / (DT * 0.275), 0.07);
        const scarcity = clamp(1 - this.recentFiber / 0.8);
        const pressure = this.generalistShare * (1.8 + 8 * scarcity ** 2);
        const rate = transit[this.transit];
        const bolus = polymer(inflow) + inflow.peptides;
        let retained = 1;
        for (const s of this.nodes) {
          // Last completed turnover stocks drive this hour's fluid solve.
          // Water spared here travels onward instead of being absorbed twice.
          s.osmotic = sat(s.lactose, 1.8);
          const potential = retained * (0.245 - s.index * 0.022) / Math.sqrt(rate);
          const removed = potential * (1 - 0.83 * s.osmotic);
          retained -= removed;
          const load = rate * (0.15 + Math.min(0.06, bolus * 0.38));
          s.water = removed * load;
          s.retainedWater += DT * (potential - removed) * load;
          s.packing = this.passage.packing(s.index);
          const f = motor.drive(hour - 1 + step * DT, s, retained, rate * (1 + 0.32 * s.osmotic), bolus,
            {...this.rheology, previous: s.memory});
          s.motion.push(f);
        }
        this.passage.step(this.nodes, inflow, DT, hour - 1 + (step + 1) * DT, this.upper);
        chamber.gases(this.nodes, this.gas);
        for (const s of this.nodes) {
          const f = s.motion.at(-1);
          chamber.renew(s, f, hour * motor.steps + step);
          chamber.recesses(s, f);
          const end = chamber.geometry(s, f.next, this.passage.portions, f);
          motor.correct(f, s.space, end, {...this.rheology, previous: s.memory});
          s.space = end;
          s.memory = f.elastic;
          s.viscosity = f.viscosity;
          s.flow = s.index === this.nodes.length - 1 ? Math.max(0, f.discharge) : f.discharge;
        }
        chamber.driftFlakes(this.nodes);
        const outlet = this.nodes.at(-1);
        this.bileLedger.out += DT * outlet.flow * (outlet.pool.primaryBile + outlet.pool.secondaryBile);
        this.bileLedger.input += inflow.primaryBile;
        transport(this.nodes, "pool", this.fields, 0.018, DT);
        transport(this.nodes, "mobile", this.indices, 0.012, DT);
        transport(this.nodes, "yeast", contents.indices, 0.012, DT);
        for (const k of feedKeys) this.nodes[0].pool[k] += inflow[k];
        for (const s of this.nodes) {
          process(s, levels[3] / 60, this.hydrogenMix, pressure, this);
          populations(s, capacity, this.exposure, this.spectrum);
        }
        this.exposure *= Math.exp(-0.52 * DT);
      }
      for (const s of this.nodes) {
        s.flow = mean(s.motion, f => f.discharge);
        s.distension = sat(s.space.bubbles + s.space.retained + 3 * s.retainedWater, 0.08);
        s.pressureDrop = mean(s.motion, f => f.pressureDrop);
        s.peakShear = Math.max(...s.motion.map(f => f.peakShear));
        s.plug = mean(s.motion, f => mean(f.plug.subarray(0, motor.W), n => n));
        s.elastic = mean(s.motion, f => mean(f.elastic.subarray(0, motor.W), Math.abs));
        s.mode = s.motion.reduce((a, b) => Math.abs(a.discharge) > Math.abs(b.discharge) ? a : b).mode;
      }
    }
    snapshot() {
      const nodes = this.nodes.map(s => ({
        ph: s.ph, flow: s.flow, water: s.water, absorption: s.absorption, resistance: s.resistance,
        viscosity: s.viscosity, pressureDrop: s.pressureDrop, peakShear: s.peakShear,
        plug: s.plug ?? 0, elastic: s.elastic ?? 0,
        packing: s.packing ?? this.passage.packing(s.index),
        liquid: s.space.water, solid: s.space.solids, gas: s.space.bubbles, trapped: s.space.retained,
        film: s.haustra.cover, pocketStarch: s.haustra.retained,
        colony: mean(s.haustra.colony, n => n), dormant: mean(s.haustra.resting, n => n),
        pulses: total(s.motion.map(f => f.bursts.length)), flakes: s.flakes.length,
        mobile: total(s.mobile), attached: total(s.resident), resting: total(s.resting),
        inner: s.inner, outer: s.outer, breach: s.breach, permeability: s.permeability,
        background: s.background, bileSignal: s.bileSignal, bileMade: s.bileMade, bileDiversity: longevity.diversity(s.pool),
        inflammation: s.inflammation, oxidative: s.oxidative, erosion: s.erosion,
        treg: s.treg, il10: s.il10, tnf: s.tnf, il6: s.il6, il1: s.il1, antigen: s.antigen,
        junction: s.junction, bifidoSignal: s.bifidoSignal, lactose: s.lactose, fermented: s.fermented,
        osmotic: s.osmotic, retainedWater: s.retainedWater, distension: s.distension, breathH: s.breathH, breathM: s.breathM,
        amp: s.amp, iga: s.iga, ros: s.ros, ...s.pool
      }));
      const avg = k => mean(nodes, s => s[k]);
      return {
        nodes, motility: this.nodes.map(s => s.mode), rheology: {...this.rheology},
        longevity: {...this.longevity}, bile: longevity.summary(nodes, this.bileLedger),
        passed: this.passage.count, residueOut: this.passage.expelled,
        evacuations: this.passage.evacuations, rectal: this.passage.fill,
        splits: this.passage.splits, joins: this.passage.joins, cohesion: this.passage.cohesion,
        transit: this.transit, spectrum: this.spectrum, exposure: this.exposure,
        inflow: { ...this.upper.inflow }, lastMeal: this.upper.lastMeal,
        dairy: dairy.snapshot(this.upper.dairy, nodes, this.consumers), bifidoResponse: this.bifidoResponse,
        inner: avg("inner"), outer: avg("outer"), inflammation: avg("inflammation"),
        oxygen: avg("oxygen"), barrierLoss: avg("breach")
      };
    }
  }
  return { Reactor, UpperGI, guilds, regions, transit, convert, transport, WIDTH, DEPTH };
})();
