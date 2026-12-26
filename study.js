"use strict";

const Study = (() => {
  const assays = typeof module === "undefined" ? Assays : require("./assays.js");
  const longevity = typeof module === "undefined" ? Longevity : require("./longevity.js");
  const sum = values => values.reduce((a, b) => a + b, 0);
  const total = record => sum(Object.values(record));
  const escape = v => `"${String(v).replaceAll('"', '""')}"`;
  const csv = rows => rows.map(row => row.map(escape).join(",")).join("\r\n");

  // Compare relative compositions, not library sizes. An empty marker
  // library is missing evidence rather than a community of zero diversity.
  function metrics(pair, marker) {
    const entries = pair[marker].entries, reads = sum(entries.map(r => r.value));
    const shares = Object.fromEntries(entries.filter(r => r.value > 0).map(r => [r.label, r.value / reads]));
    const p = Object.values(shares);
    return {reads, shares, richness: p.length, signal: total(pair.signals[marker]),
      shannon: reads ? -sum(p.map(v => v * Math.log(v))) : null,
      simpson: reads ? 1 - sum(p.map(v => v * v)) : null};
  }
  function bray(a, b) {
    if (!a.reads || !b.reads) return null;
    const keys = new Set([...Object.keys(a.shares), ...Object.keys(b.shares)]);
    return sum([...keys].map(k => Math.abs((a.shares[k] || 0) - (b.shares[k] || 0)))) / 2;
  }
  function baseline(model) {
    const shares = new Map();
    for (const taxon of model.catalog.present) {
      const key = taxon.name.split(" ")[0];
      shares.set(key, (shares.get(key) || 0) + (model.sample ? taxon.raw : taxon.base / 100));
    }
    return shares;
  }

  class Series {
    constructor(model) {
      this.model = model;
      this.samples = [];
      this.baseline = baseline(model);
      this.start = model.hour;
      this.auto = "0";
      this.draw = 0;
      this.lastBatch = null;
    }
    save(pair) {
      if (!pair) return;
      this.draw = Math.max(this.draw, pair.replicate);
      const sample = structuredClone(pair);
      sample.id = this.samples.length + 1;
      sample.collected = this.model.hour;
      if (pair.batch != null) this.lastBatch = pair.batch;
      this.samples.push(sample);
    }
    collect({site, region, depth}, automatic = false) {
      const materials = site === "all" ? ["liquid", "mucus", "stool"] : [site];
      const before = this.samples.length;
      for (const kind of materials) {
        const stool = this.model.system.lastStool;
        if (kind === "stool" && (!stool || (automatic && stool.batch === this.lastBatch))) continue;
        this.save(assays.simulate(this.model, kind, region, depth, this.draw + 1));
      }
      return this.samples.length - before;
    }
    afterStep(settings) {
      if (this.auto === "exit") {
        return this.model.colon.passage.exits.length ? this.collect({...settings, site: "stool"}, true) : 0;
      }
      if (+this.auto && (this.model.hour - this.start) % +this.auto === 0) return this.collect(settings, true);
      return 0;
    }
    export(marker) {
      const rows = [["simulated", "profile", "rank", "pair", "source", "source_hour", "collected_hour",
        "draw", "marker", "requested_depth", "taxon", "reads", "model_signal", "shannon", "simpson_1_D"]];
      for (const pair of this.samples) {
        const m = metrics(pair, marker), counts = new Map(pair[marker].entries.map(r => [r.label, r.value]));
        for (const [label, value] of Object.entries(pair.signals[marker])) {
          rows.push(["yes", this.model.sample || "Classic", this.model.rank, pair.id, pair.source, pair.time,
            pair.collected, pair.replicate, marker, pair.depth, label, counts.get(label) || 0, value, m.shannon ?? "", m.simpson ?? ""]);
        }
      }
      return csv(rows);
    }
  }
  const measures = {
    butyrate: "Butyrate", tmao: "Host TMAO", diversity: "Shannon", biomass: "Biomass",
    richness: "Richness", inner: "Inner mucus", outer: "Outer mucus", colony: "Colony cover",
    dormant: "Resting cover", film: "Biofilm matrix", rectal: "Reservoir volume",
    evacuations: "Evacuations", residueOut: "Dry residue out",
    stock: "Colon lactose (g)", delivered: "Lactose delivered (g)", digested: "Digested upstream (g)",
    rate: "Lactose used (g/h)", fermented: "Lactose used (g)", passed: "Residual sugar out (g)",
    breathH: "Breath H2 index", breathM: "Breath CH4 index", distension: "Distension",
    water: "Water retained / h", lactate: "Lactate", acetate: "Acetate", co2: "Dissolved CO2",
    ph: "Mean pH", inflammation: "Inflammation", junction: "Junction integrity", treg: "Treg",
    il10: "IL-10", il6: "IL-6", tnf: "TNF-alpha", il1: "IL-1 beta", iga: "Secretory IgA",
    primaryBile: "Primary bile", secondaryBile: "Secondary bile", bileMade: "Secondary formed / h",
    bileDiversity: "Effective bile types", ...longevity.acids,
    background: "Inflammatory background", permeability: "Permeability", bileSignal: "Bile regulatory input",
    ...Object.fromEntries(longevity.genera.map(name => [name, `${name} (%)`]))
  };
  function point(model, start) {
    const f = model.current, row = {hour: f.hour};
    for (const key of Object.keys(measures)) {
      row[key] = f.dairy[key] ?? f.bile[key] ?? f.genera[key] ?? f[key] ?? sum(f.nodes.map(n => n[key])) / f.nodes.length;
    }
    for (const key of ["evacuations", "residueOut"]) row[key] -= start[key];
    for (const key of ["delivered", "digested", "fermented", "passed"]) row[key] -= start.dairy[key];
    return row;
  }

  class Comparison {
    constructor(model, configs, hours) {
      this.start = model.hour;
      this.elapsed = 0;
      this.hours = hours;
      this.profile = model.sample || "Classic";
      this.rank = model.rank;
      this.baseline = model.current;
      this.arms = configs.map(({diet = "Current inputs", transit = model.colon.transit, serving, longevity: options}, i) => {
        const branch = model.fork();
        if (diet !== "Current inputs") branch.levels = [...Gut.presets[diet]];
        branch.colon.transit = transit;
        if (options) branch.colon.longevity = longevity.settings(options);
        if (serving) branch.serveDairy(serving);
        return {name: "ABCD"[i], diet, transit, serving, branch, rows: [point(branch, this.baseline)]};
      });
    }
    step() {
      if (this.elapsed === this.hours) return;
      for (const arm of this.arms) arm.branch.step();
      for (const arm of this.arms) arm.rows.push(point(arm.branch, this.baseline));
      this.elapsed++;
    }
    export() {
      const keys = Object.keys(measures);
      const factors = Object.keys(longevity.defaults);
      const rows = [["profile", "rank", "scenario", "diet", "transit", "inputs", "food", "lactose_g",
        "host_lactase_pct", "supplement", "bifido_response", ...factors.map(k => `scenario_${k}`), "model_hour", "elapsed_h", ...keys]];
      for (const arm of this.arms) for (const r of arm.rows) {
        const s = arm.serving;
        rows.push([this.profile, this.rank, arm.name, arm.diet, arm.transit, arm.branch.levels.join(" "),
          s?.food ?? "", s?.grams ?? "", s?.lactase ?? "", s ? !!s.supplement : "", arm.branch.colon.bifidoResponse,
          ...factors.map(k => arm.branch.colon.longevity[k]), r.hour, r.hour - this.start, ...keys.map(k => r[k])]);
      }
      return csv(rows);
    }
  }
  return {metrics, bray, Series, measures, Comparison};
})();

if (typeof module !== "undefined") module.exports = Study;
