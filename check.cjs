"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { ContactPatch } = require("./turnover.js");
const Currents = require("./currents.js");
const Gradients = require("./gradients.js");
const Motility = require("./motility.js");
const Digesta = require("./digesta.js");
const Dairy = require("./dairy.js");
const Longevity = require("./longevity.js");
const Haustra = require("./haustra.js");
const Habitat = require("./habitat.js");
const Individuals = require("./individuals.js");
const Assays = require("./assays.js");
const Study = require("./study.js");
const {createHash} = require("node:crypto");
const {readFileSync} = require("node:fs");
const path = require("node:path");
const preset = readFileSync(path.join(__dirname, "Seed1337.js"), "utf8").replaceAll("\r\n", "\n");
assert.equal(createHash("sha256").update(preset).digest("hex"),
  "7d2681bad6ccd72a927a8e743e00bfd5fc356eb54abc4ab65e3a1a96b8599eca", "Unexpected change to the approved Seed1337 preset");
require("./Seed1337.js");
require("./colon.js");
require("./community.js");

const { Community, presets, stories } = Gut;
function run(model, hours) {
  for (let i = 0; i < hours; i++) model.step();
  return model.current;
}

test("expanded Classic retains group shares and studied links without seeding workbook samples", () => {
  const {species, additions, links, groups} = Gut;
  assert.equal(additions.length, 55);
  assert.equal(new Set(species.map(s => s.name)).size, 121);
  for (const s of additions) {
    assert.ok(s.base > 0);
    assert.ok(Gut.neighbors[s.id].length && Gut.neighbors[s.id].every(l => !l.ref));
  }
  for (const [i, group] of groups.entries()) {
    const total = species.filter(s => s.group === i).reduce((n, s) => n + s.base, 0);
    assert.ok(Math.abs(total - group.weight) < 1e-10);
  }
  assert.ok(links.some(l => l.ref === "mucus" && species[l.from].name === "Akkermansia muciniphila" &&
    species[l.to].name === "Anaerostipes caccae"));
  const seedModel = new Community("Species", "Seed1337");
  assert.ok(seedModel.catalog.species.every(s => !s.added));
  const rows = Assays.workbook("Species", "Seed1337").entries;
  assert.equal(rows.length, seedModel.catalog.species.length);
  for (const s of seedModel.catalog.species) {
    const source = rows[s.row - 2];
    assert.equal(source.label, s.name);
    assert.equal(source.value, 100 * s.raw);
  }
});

test("report tables preserve separate marker counts, partial fractions and protein signals", () => {
  const counts = Assays.parse("\uFEFFassay,taxon,reads,sample\r\n16S,\"Roseburia, unresolved\",10,A\r\n16S,Other,0,A", "16S");
  assert.deepEqual(counts.entries.map(r => [r.label, r.value]), [["Roseburia, unresolved", 10], ["Other", 0]]);
  const yeast = Assays.parse("taxon\tfraction\nYeast A\t0.125", "26S");
  assert.equal(yeast.unit, "%");
  assert.equal(yeast.entries[0].value, 12.5);
  const proteins = Assays.parse('protein,intensity,taxon\n\"A \"\"test\"\", subunit\",1.3e5,Unassigned', "proteins");
  assert.equal(proteins.unit, "intensity");
  assert.deepEqual(proteins.entries[0], {label: 'A "test", subunit', taxon: "Unassigned", value: 130000});
});

test("reject mixed reports, wrong assays and invalid measurements rather than guessing", () => {
  for (const text of ["taxon,reads,assay\nA,8,26S", "sample,taxon,reads\nA,T,1\nB,T,2",
    "taxon,reads,percent\nA,2,10", "taxon,reads\nA,1.5", "taxon,reads\nA,", "taxon,percent\nA,101",
    "taxon,fraction\nA,1.1", "taxon,reads\n\"A,1", "protein,intensity,taxon\nP,23,A"]) {
    assert.throws(() => Assays.parse(text, "16S"));
  }
  assert.throws(() => Assays.parse("taxon,reads\nA,10", "proteins"));
  assert.throws(() => Assays.parse("protein,intensity\nP,1e999", "proteins"));
});

test("simulated pairs are repeatable, independent of measurements and sampled without changing a run", () => {
  const m = new Community("Species", "Seed1337");
  const snapshot = JSON.stringify(m.current), stock = m.mass.slice();
  const sample = site => Assays.simulate(m, site, 0, 10000);
  assert.equal(sample("stool"), null);
  const fluid = sample("liquid"), mucus = sample("mucus");
  assert.deepEqual(fluid, sample("liquid"));
  for (const key of ["16S", "26S"]) {
    assert.notDeepEqual(fluid[key], mucus[key]);
    assert.notDeepEqual(fluid[key], Assays.simulate(m, "liquid", 0, 10000, 2)[key]);
    assert.equal(fluid[key].entries.reduce((n, r) => n + r.value, 0), 10000);
    const file = Assays.parse(Assays.csv(fluid, key), key);
    assert.match(file.sample, /Simulated/);
    assert.deepEqual(file.entries.map(r => r.value), fluid[key].entries.map(r => r.value));
  }
  const detected = new Set(m.catalog.present.map(s => s.name.split(" ")[0]));
  assert.ok(fluid["16S"].entries.every(r => detected.has(r.label) && r.label !== "Blastocystis"));
  assert.deepEqual(fluid["26S"].entries.map(r => r.label), Digesta.yeast);
  assert.deepEqual(m.mass, stock);
  assert.equal(JSON.stringify(m.current), snapshot);
  assert.equal(m.history.length, 1);
});

test("residue traverses regions without wrapping; an exit exports biomass once and freezes both marker signals", () => {
  const m = new Community("Genus", "Seed1337"), track = m.colon.passage;
  const regions = new Set();
  let reverse = false, shed = 0, last = 0;
  for (let i = 0; i < 120; i++) {
    m.step();
    for (const node of m.colon.nodes) {
      for (const frame of node.motion) for (const p of frame.solids) {
        if (p.id === 5) regions.add(node.index);
        if (p.dx < -0.001) reverse = true;
        assert.ok(p.wet >= 0.5 && p.wet <= 0.88 && p.x > -1 && p.x < 2);
      }
    }
    const held = track.portions.reduce((sum, p) => sum + p.dry, track.waiting);
    assert.ok(Math.abs(track.entered - held - track.expelled) < 1e-10);
    if (track.exits.length) {
      const {lastStool} = m.system;
      assert.equal(lastStool.id, ++last);
      assert.ok(lastStool.biomass > 0);
      assert.ok(m.system.agents.every(a => !a.cell.residence?.has(last)));
      shed += lastStool.biomass;
    }
    assert.ok(Math.abs((m.budget.fluxes["stool exit"]?.C || 0) + shed) < 1e-10);
    if (last === 5) break;
  }
  assert.equal(last, 5);
  assert.ok(reverse);
  assert.deepEqual([...regions], [0, 1, 2, 3]);
  assert.ok(m.budget.peak < 1e-10);
  const sample = Assays.simulate(m, "stool", 0, 1000);
  m.step();
  assert.deepEqual(Assays.simulate(m, "stool", 3, 1000), sample);
  assert.equal(sample.time, m.system.lastStool.time);
});

test("fast transit has earlier and wetter exits; fasting drains initial contents without new residue", () => {
  const collect = mode => {
    const m = new Community("Genus", "Seed1337"), track = m.colon.passage;
    m.colon.transit = mode;
    m.levels = [...presets.Fasting];
    const exits = [];
    for (let i = 0; i < 115; i++) {
      m.step();
      exits.push(...track.exits);
    }
    assert.equal(track.serial, 4);
    assert.equal(track.waiting, 0);
    return exits;
  };
  const fast = collect("Fast"), slow = collect("Slow");
  assert.equal(fast.length, 4);
  assert.ok(slow.length > 0 && slow.length < fast.length);
  assert.ok(fast[0].time < slow[0].time);
  assert.ok(fast[0].wet > slow[0].wet);
});

test("a passing matrix entrains suspended material, not a mucus anchor; a clear gap retains passive flow", () => {
  const f = Motility.frame(7, 0, 0.03, 1.2);
  const move = (solids, attached) => {
    const cell = {id: 0, x: 0.5, y: 0.22, attached, carrier: null};
    f.solids = solids;
    Currents.start([cell], [1]);
    Currents.drift([cell], f, 0);
    return cell;
  };
  const solid = {id: 1, x: 0.5, span: 0.3, depth: 0.56, dx: 0.1, wet: 0.65};
  const free = move([], false), inside = move([solid], false);
  assert.ok(inside.x > free.x && inside.motion.brownian < free.motion.brownian);
  assert.deepEqual(move([solid], true), move([], true));
  assert.deepEqual(move([{...solid, x: 0.1}], false), free);
  assert.equal(Digesta.inside([{...solid, x: 1.1}], 0.02, 0.1, 0), undefined);
});

test("compression, breakup and rejoining preserve dry matter, water and contact lineage", () => {
  const m = new Community("Genus", "Seed1337");
  const p = m.colon.passage;
  p.cohesion = 0.6;
  let deformation = 0, redirects = 0;
  for (let h = 0; h < 72; h++) {
    m.step();
    let dry = p.waiting + p.expelled, wet = p.absorbed + p.waterOut;
    const active = new Set();
    for (const part of p.portions) {
      dry += part.dry;
      wet += Digesta.volume(part) - part.dry;
      assert.ok(part.dry > 0 && part.wet > 0 && part.wet < 1);
      active.add(part.id);
    }
    assert.equal(active.size, p.portions.length);
    assert.ok(Math.abs(dry - p.entered) < 1e-10 && Math.abs(wet - p.waterIn) < 1e-10);
    for (const e of p.events) if (e.kind === "join") {
      assert.equal(p.resolve(e.back), p.resolve(e.front));
      redirects++;
    }
    for (const a of m.system.agents) for (const id of a.cell.residence?.keys() || []) {
      assert.ok(active.has(id), `stale contact with portion ${id}`);
    }
    for (const s of m.colon.nodes) for (const f of s.motion) for (const part of f.solids) {
      deformation = Math.max(deformation, Math.abs(part.dSpan));
    }
  }
  assert.ok(p.splits > 0 && redirects > 0 && deformation > 0.01);
  assert.ok(m.budget.peak < 1e-10);
});

test("gas, solids and liquid share the moving wall; gas is booked through capture and venting", () => {
  const m = new Community("Genus", "Seed1337"), {nodes, gas} = m.colon;
  m.colon.transit = "Fast";
  let reverse = false, stored = false, released = false;
  for (let h = 0; h < 48; h++) {
    m.step();
    assert.ok(Math.abs(gas.initial + gas.formed - gas.cleared - gas.vented - Haustra.gasInventory(nodes)) < 1e-10);
    for (const s of nodes) {
      const a = s.space;
      assert.ok(Math.abs(a.water + a.bubbles + a.solids - 1) < 1e-12);
      assert.ok(a.held.every(n => n >= 0) && a.free.every(n => n >= 0));
      for (let i = 0; i < Motility.W; i++) {
        assert.ok(a.liquid[i] > 0 && Math.abs(a.liquid[i] + a.solid[i] + a.gas[i] - a.wall[i]) < 1e-12);
      }
      for (const f of s.motion) {
        if (f.gasShift.some(v => v < -0.01)) reverse = true;
        if (f.end.retained > f.start.retained) stored = true;
        if (f.push > 0.7 && f.end.retained < f.start.retained) released = true;
      }
    }
  }
  assert.ok(reverse && stored && released && gas.vented > 0);
});

test("a localized load expands the wall, displaces liquid, then leaves a contracting wake", () => {
  const s = new Community("Genus", "Seed1337").colon.nodes[0];
  const flat = new Float64Array(Motility.W).fill(1);
  Haustra.initialize([s], []);
  const sample = bodies => s.space = Haustra.geometry(s, flat, bodies);
  const base = sample([]), i = Motility.W / 2;
  s.haustra.free[i] += 0.16;
  const gas = sample([]);
  assert.ok(gas.wall[i] > base.wall[i] && gas.liquid[i] < base.liquid[i]);
  const squeeze = Motility.solve(base.hydraulic, gas.hydraulic, 1, 0);
  assert.ok(squeeze.q[i] < 0 && squeeze.q[i + 1] > 0);
  s.haustra.free[i] -= 0.16;
  const dry = 0.36, part = {x: 0.5, span: 0.26, dry};
  const loaded = sample([part]);
  assert.ok(loaded.wall[i] > base.wall[i] && loaded.liquid[i] < base.liquid[i]);
  const amount = a => a.solid.reduce((n, v) => n + v, 0);
  assert.ok(Math.abs(amount(loaded) - amount(sample([{...part, span: 0.17}]))) < 1e-12);
  for (let k = 0; k < 5; k++) sample([]);
  assert.ok(s.space.wall[i] < base.wall[i]);
});

test("circumferential recesses retain starch and local EPS responds to anchors and shear", () => {
  const s = new Community("Genus", "Seed1337").colon.nodes[0];
  const f = {stress: new Float64Array(Motility.W + 1), push: 0};
  const h = s.haustra, k = h.pocket.indexOf(Math.max(...h.pocket));
  const initial = s.pool.starch;
  h.anchors[k] = 1;
  h.film.fill(0);
  for (let i = 0; i < 10; i++) Haustra.recesses(s, f);
  const held = h.retained, eps = h.film[k];
  assert.ok(held > 0 && eps > 0.3 && h.film[k + 1] > 0 && h.film[k + 1] < eps);
  assert.ok(h.starch[k] > h.starch[k + 2]);
  f.push = 1;
  f.stress.fill(3);
  h.anchors.fill(0);
  for (let i = 0; i < 5; i++) Haustra.recesses(s, f);
  assert.ok(h.retained < held && h.film[k] < eps);
  assert.ok(Math.abs(s.pool.starch + h.retained - initial) < 1e-12);
});

test("stored mucus pulses, shedding and active plus resting cover stay local and bounded", () => {
  const m = new Community("Species", "Seed1337");
  let pulses = 0, shed = 0, drifting = 0;
  for (let t = 0; t < 24; t++) {
    m.step();
    for (const s of m.colon.nodes) {
      for (const f of s.motion) {
        pulses += f.bursts.length;
        shed += f.shed.filter(v => v > 0).length;
        drifting += f.flakes.filter(p => p.load > 0 && Math.abs(p.dx) > 0.001).length;
        assert.ok(f.bursts.length < Colon.WIDTH);
      }
      const h = s.haustra;
      assert.ok(h.colony.every((v, i) => v >= h.resting[i] && h.resting[i] >= 0 && v <= 1));
      assert.ok(s.patch.every(p => p.store >= 0 && p.inner >= 0 && p.outer >= 0));
    }
  }
  assert.ok(pulses && shed && drifting);
  assert.ok(m.current.nodes.some(s => s.dormant > 0 && s.colony > s.dormant));
  const s = m.colon.nodes[0], h = s.haustra;
  h.colony.fill(0); h.resting.fill(0); h.anchors.fill(0);
  s.patch.forEach(p => p.attached.fill(0));
  h.colony[0] = 0.9;
  Haustra.recesses(s, {push: 0, stress: new Float64Array(Motility.W)});
  assert.ok(h.colony[1] && h.colony[Haustra.sectors - 1] && h.colony[Haustra.sectors]);
  assert.equal(h.colony.at(-1), 0);
});

test("meal tags survive mixing and evacuation; the carbon dye cannot feed the community", () => {
  const a = new Community("Genus", "Seed1337"), b = a.fork();
  const {upper, passage} = a.colon;
  for (const m of [a, b]) {
    m.colon.transit = "Fast";
    m.colon.passage.cohesion = 0.6;
    m.colon.upper.add(m.levels);
  }
  upper.tagNext = true;
  let blended = false, butyrate = false, pooled = false;
  for (let i = 0; i < 72; i++) {
    a.step(); b.step();
    assert.deepEqual(a.mass, b.mass);
    assert.deepEqual(a.chemistry, b.chemistry);
    for (const meal of upper.meals) {
      assert.ok(Math.abs(passage.distribution(meal).reduce((x, y) => x + y, 0) - 1) < 1e-9);
    }
    const tracer = a.system.carbonTrace;
    let remaining = 0;
    for (const [k, arr] of Object.entries(tracer.pool)) {
      arr.forEach((v, j) => {
        assert.ok(v >= 0 && v <= a.system.pool[k][j] + 1e-10);
        remaining += v;
        if (k === "b" && v > 0) butyrate = true;
      });
    }
    assert.ok(Math.abs(tracer.delivered - remaining - tracer.cleared - tracer.growth) < 1e-9);
    if (passage.portions.some(p => Object.keys(p.tags).length > 1)) blended = true;
    if (passage.exits.length > 1) {
      pooled = true;
      const last = a.system.lastStool;
      assert.deepEqual(last.ids, passage.exits.map(p => p.id));
      assert.ok(Math.abs(last.dry - passage.exits.reduce((n, p) => n + p.dry, 0)) < 1e-12);
    }
  }
  assert.ok(pooled && blended && butyrate && upper.meals[0].exits.length);
  assert.ok(a.budget.peak < 1e-10);
});

test("rectal arrival stores microbial stock; only evacuation yields an assay and boundary loss", () => {
  const m = new Community("Genus", "Seed1337"), p = m.colon.passage;
  for (let n = 0; n < 72 && !p.fill; n++) m.step();
  assert.ok(p.fill > 0);
  const held = p.reservoir[0], stored = m.system.rectal[held.id];
  assert.ok(stored.biomass > 0 && !m.budget.fluxes["stool exit"]);
  assert.equal(Assays.simulate(m, "stool", 0, 1000), null);
  p.request = true;
  m.step();
  assert.equal(p.fill, 0);
  assert.equal(m.system.lastStool.biomass, stored.biomass);
  assert.equal(m.budget.fluxes["stool exit"].C, -stored.biomass);
  assert.equal(Assays.simulate(m, "stool", 0, 1000).batch, 1);
  assert.ok(m.budget.peak < 1e-10);
});

test("serial draws keep separate marker histories and compare compositions at different depths", () => {
  const m = new Community("Genus", "Seed1337"), run = new Study.Series(m);
  run.auto = "6";
  for (let i = 0; i < 36; i++) {
    m.step();
    run.afterStep({site: "all", region: 2, depth: 1000});
  }
  assert.equal(run.samples.filter(p => p.site === "stool").length, 1);
  assert.equal(run.samples.filter(p => p.site === "mucus").length, 6);
  const first = run.samples[0], old = JSON.stringify(first);
  m.step();
  assert.equal(first.time, 6);
  assert.equal(JSON.stringify(first), old);
  assert.ok(run.export("16S").includes('"16S"') && !run.export("16S").includes('"26S"'));
  const counts = (a, b) => Study.metrics({"16S": {entries: [{label:"A", value:a}, {label:"B", value:b}]},
    signals: {"16S": {A: 2, B: 3}}}, "16S");
  const equal = counts(500, 500);
  assert.equal(equal.shannon, Math.log(2));
  assert.equal(equal.simpson, 0.5);
  assert.equal(Study.bray(equal, counts(100, 100)), 0);
  assert.equal(Study.bray(equal, counts(150, 50)), 0.25);
  assert.equal(Study.bray(equal, counts(0, 0)), null);
});

test("live forks preserve memory and pending meals, run in lockstep and never mutate the source", () => {
  const m = new Community("Species", "Seed1337");
  run(m, 22);
  m.colon.upper.add(presets.Mediterranean);
  const saved = JSON.stringify([m.current, m.colon, m.mass, m.budget]);
  const job = new Study.Comparison(m, ["Current inputs", "Vegetarian", "Western"].map(diet =>
    ({diet, transit: "Normal"})), 26);
  for (let i = 0; i < 27; i++) job.step();
  const [a, b, c] = job.arms;
  assert.equal(job.elapsed, 26);
  assert.deepEqual(a.rows, b.rows);
  assert.deepEqual(a.rows[0], c.rows[0]);
  assert.notEqual(a.rows.at(-1).butyrate, c.rows.at(-1).butyrate);
  assert.equal(JSON.stringify([m.current, m.colon, m.mass, m.budget]), saved);
  run(m, 26);
  assert.deepEqual(a.branch.current, m.current);
  assert.ok(job.arms.every(a => a.branch.budget.peak < 1e-10));
});

test("the two Seed1337 columns are matched by ID, not position, with no species imputation", () => {
  for (const [rank, count, rose] of [["Genus", 37, "Roseburia"], ["Species", 55, "Roseburia sp900542495"]]) {
    const model = new Community(rank, "Seed1337");
    assert.equal(model.hour, 0);
    assert.equal(model.current.richness, count);
    const entries = model.catalog.present.filter(s => s.name.startsWith("Roseburia"));
    assert.equal(entries.length, 1);
    assert.equal(entries[0].name, rose);
    assert.equal(entries[0].raw, 0.003461);
    assert.equal(model.current.shares[entries[0].id].toFixed(4), "0.3461");
  }
});

test("Seed1337 context applies to both resolutions without treating all vegetarians as Seed1337", () => {
  const other = new Community();
  other.levels = [...presets.Vegetarian];
  const generic = run(other, 72);
  for (const rank of ["Genus", "Species"]) {
    const m = new Community(rank, "Seed1337");
    assert.deepEqual(m.levels, presets.Vegetarian);
    assert.ok(m.current.butyrate > 100 && m.current.tmao < 5);
    assert.ok(m.current.nodes.every(s => Object.values(s).every(Number.isFinite)));
    const f = run(m, 72);
    assert.ok(f.tmao < generic.tmao / 5);
    assert.ok(m.budget.peak < 1e-10);
    m.levels = presets.Fasting;
    assert.ok(run(m, 72).butyrate < f.butyrate);
  }
});

test("dairy boluses keep their own enzyme settings and cannot skip upper GI transit", () => {
  const upper = new Colon.UpperGI();
  const serving = {food: "heated", grams: 10, lactase: 0};
  assert.throws(() => Dairy.serve(upper, 0, {...serving, food: "free"}), RangeError);
  assert.throws(() => Dairy.serve(upper, 0, {...serving, grams: NaN}), RangeError);
  Dairy.serve(upper, 0, serving);
  upper.begin(1, presets.Fasting);
  upper.release(); upper.release();
  assert.equal(upper.dairy.inflow, 0);
  upper.release();
  assert.ok(upper.dairy.inflow > 0);
  Dairy.serve(upper, 1, {...serving, supplement: true});
  Dairy.serve(upper, 1, {...serving, lactase: 100});
  for (let i = 0; i < 100 * Motility.steps; i++) upper.release();
  const d = upper.dairy;
  assert.equal(d.active.length, 0);
  assert.equal(d.cultures, 0);
  assert.ok(Math.abs(d.delivered - 12) < 1e-9 && Math.abs(d.digested - 18) < 1e-9);
  assert.equal(upper.meals.length, 0);
});

test("matched dairy challenge separates lactase, yogurt and background gas without seeding residents", () => {
  const m = new Community("Species", "Seed1337");
  const job = new Study.Comparison(m, Dairy.challenge(12).map(serving =>
    ({diet: "Current inputs", transit: "Normal", serving})), 24);
  for (let h = 0; h < 24; h++) job.step();
  const [high, low, free, live] = job.arms;
  assert.equal(m.hour, 0);
  assert.equal(m.colon.upper.dairy.ingested, 0);
  assert.equal(free.rows.at(-1).delivered, 0);
  assert.ok(free.rows.some(v => v.breathH > 0));
  assert.ok(live.branch.history[2].dairy.activity.every(x => x > 0));
  assert.ok(high.rows[6].stock < live.rows[6].stock && live.rows[6].stock < low.rows[6].stock);
  assert.ok(low.rows[6].water > high.rows[6].water && low.rows[6].breathH > high.rows[6].breathH);
  assert.ok(low.rows.at(-1).fermented > live.rows.at(-1).fermented);
  assert.ok(job.export().includes("host_lactase_pct") && job.export().includes('"D"'));
  for (const arm of job.arms) {
    const b = arm.branch;
    assert.equal(b.current.richness, m.current.richness);
    assert.ok(arm.rows.every(r => Object.values(r).every(Number.isFinite)));
    assert.ok(b.current.dairy.peakError < 1e-10 && b.budget.peak < 1e-10);
    if (!b.colon.hydrogenMix[0]) assert.ok(arm.rows.every(r => !r.breathM));
    for (const f of b.history) {
      const d = f.dairy;
      assert.ok(Math.abs(d.fermented + d.stock + d.passed - d.delivered) < 1e-10);
      assert.ok(Math.abs(d.rate - d.consumers.reduce((n, c) => n + c.grams, 0)) < 1e-10);
    }
  }
});

test("lactose reaches gradients, adaptation, water, gas and stool without duplicate material", () => {
  const a = new Community("Genus", "Seed1337"), b = a.fork();
  a.serveDairy({food: "milk", grams: 30, lactase: 0});
  run(a, 6);
  assert.ok(a.current.dairy.consumers.some(c => c.adaptation > 0));
  const grids = a.system.patches.map(p => p.chemistry.grids.v.reduce((n, v) => n + v, 0));
  assert.ok(grids[0] > 0 && Math.abs(grids.reduce((n, v) => n + v, 0) - Dairy.carbonPerGram * a.current.dairy.stock) < 1e-10);
  run(a, 42); run(b, 48);
  const {nodes, gas, passage: p} = a.colon;
  assert.ok(p.recent.at(-1).wet > b.colon.passage.recent.at(-1).wet);
  assert.ok(Math.abs(gas.initial + gas.formed - gas.cleared - gas.vented - Haustra.gasInventory(nodes)) < 1e-10);
  const wet = p.portions.reduce((n, part) => n + Digesta.volume(part) - part.dry, p.absorbed + p.waterOut);
  assert.ok(Math.abs(wet - p.waterIn) < 1e-10);
  assert.ok(a.budget.peak < 1e-10 && a.current.dairy.peakError < 1e-10);
});

test("bifidobacterial signaling is a separate hypothesis, not a fixed abundance bonus", () => {
  const on = new Community("Species", "Seed1337");
  on.serveDairy({food: "live", grams: 12, lactase: 10});
  run(on, 2);
  const off = on.fork();
  off.colon.bifidoResponse = 0;
  run(on, 16); run(off, 16);
  assert.ok(on.current.nodes.some((s, i) => s.il10 > off.current.nodes[i].il10 && s.treg > off.current.nodes[i].treg));
  assert.ok(off.current.nodes.every(s => !s.bifidoSignal));
  assert.ok(on.current.inflammation < off.current.inflammation);
  assert.ok(off.current.dairy.fermented > 0 && off.current.dairy.delivered === on.current.dairy.delivered);
  for (const f of on.history) for (const s of f.nodes) {
    for (const key of ["il10", "il6", "il1", "tnf", "treg", "iga", "junction", "inflammation"])
      assert.ok(s[key] >= 0 && s[key] <= 1);
  }
});

test("secondary bile diversity describes composition, not amount or new production", () => {
  const p = {dca: 0, lca: 0, isoLca: 0, oxoLca: 0, isoalloLca: 0};
  assert.equal(Longevity.diversity(p), 0);
  p.dca = 0.5;
  assert.equal(Longevity.diversity(p), 1);
  p.lca = 0.5;
  assert.equal(Longevity.diversity(p), 2);
  assert.throws(() => Longevity.settings({tone: NaN}), RangeError);
  const m = new Community("Genus", "Seed1337");
  const basal = m.fork(), spread = m.fork();
  spread.colon.longevity = Longevity.settings({spectrum: 80, signal: false});
  for (let i = 0; i < 12; i++) {
    basal.step(); spread.step();
    assert.equal(spread.current.bile.bileMade, 0);
    assert.ok(Math.abs(basal.current.bile.secondaryBile - spread.current.bile.secondaryBile) < 1e-10);
    assert.ok(spread.current.nodes.every(n => !n.bileSignal));
  }
  assert.ok(spread.current.bile.bileDiversity > basal.current.bile.bileDiversity);
  const signal = spread.fork();
  signal.colon.longevity.signal = true;
  signal.step(); spread.step();
  assert.ok(signal.current.nodes.every((n, i) => n.bileSignal > 0 && n.treg > spread.current.nodes[i].treg));
  assert.equal(signal.history.at(-2).longevity.signal, false);
});

test("regional bile components balance input, conversion losses and outlet through meals and transit", () => {
  const m = new Community();
  m.colon.longevity = Longevity.settings({spectrum: 70, community: "italy"});
  m.serveDairy({food: "milk", grams: 12, lactase: 10});
  let formed = 0;
  const initial = m.current.bile.primaryBile + m.current.bile.secondaryBile;
  const ledger = m.colon.bileLedger, before = {...ledger};
  for (let h = 0; h < 36; h++) {
    if (h === 12) m.colon.transit = "Fast";
    if (h === 24) m.levels = [...presets.Fasting];
    m.step(h === 18);
    const {bile, nodes} = m.current;
    formed += bile.bileMade;
    for (const node of nodes) {
      assert.ok(Longevity.keys.every(k => Number.isFinite(node[k]) && node[k] >= 0));
      assert.ok(Math.abs(node.secondaryBile - Longevity.secondary(node)) < 1e-12);
    }
    assert.ok(Math.abs(initial + ledger.input - before.input - (ledger.out - before.out) -
      formed * 0.14 / 0.86 - bile.primaryBile - bile.secondaryBile) < 1e-10);
  }
  assert.ok(formed > 0 && ledger.out > before.out && ledger.peakError < 1e-10);
  assert.ok(m.budget.peak < 1e-10 && m.current.dairy.peakError < 1e-10);
});

test("matched ecology arms separate community competition from bile diversity without adding taxa", () => {
  const m = new Community("Species", "Seed1337");
  assert.equal(m.colon.seed[5], 0);
  const initial = JSON.stringify([m.current, m.colon, m.mass]);
  const settings = Longevity.settings({unresolved: true});
  const job = new Study.Comparison(m, Longevity.contrast("ecology", settings), 24);
  for (let i = 0; i < 24; i++) job.step();
  for (const {branch, rows} of job.arms) {
    assert.deepEqual(rows[0], job.arms[0].rows[0]);
    assert.ok(rows.every(r => Object.values(r).every(Number.isFinite)));
    assert.equal(branch.colon.seed[5], 0);
    assert.ok(branch.current.bile.bileMade > 0 && branch.budget.peak < 1e-10);
    assert.equal(branch.current.genera.Akkermansia, 0);
    assert.equal(branch.current.genera.Christensenella, 0);
  }
  const [a, b, c, d] = job.arms.map(arm => arm.rows.at(-1));
  assert.ok(b.Bifidobacterium > a.Bifidobacterium && b.Faecalibacterium > a.Faecalibacterium);
  assert.ok(c.bileDiversity > a.bileDiversity && d.bileDiversity > b.bileDiversity);
  assert.ok(c.isoalloLca > 0 && !a.isoalloLca && !b.isoalloLca);
  assert.ok(job.export().includes('"scenario_unresolved"') && job.export().includes('"m116"'));
  assert.equal(JSON.stringify([m.current, m.colon, m.mass]), initial);
});

test("repair stress and inflammatory background can vary independently and relax over time", () => {
  const m = new Community("Species", "Seed1337");
  const job = new Study.Comparison(m, Longevity.contrast("host", m.colon.longevity), 36);
  for (let i = 0; i < 36; i++) job.step();
  const [a, b, c, d] = job.arms.map(arm => arm.rows.at(-1));
  assert.ok(b.inner < a.inner && b.permeability > a.permeability && !b.background);
  assert.ok(c.background > 0 && c.inflammation > a.inflammation && c.tnf > a.tnf);
  assert.ok(d.inflammation > c.inflammation && d.junction < b.junction);
  const branch = job.arms[2].branch;
  branch.colon.longevity = Longevity.settings();
  branch.step();
  assert.ok(branch.current.nodes.every(s => s.background > 0 && s.background < c.background));
  assert.equal(m.hour, 0);
});

test("manual meals travel through all upstream stages; fasting adds no meal", () => {
  const upper = new Colon.UpperGI();
  upper.automatic = false;
  upper.add(presets.Mediterranean);
  upper.begin(8, presets.Western);
  const initial = { ...upper.stores[0] };
  assert.ok(initial.starch > 0 && initial.peptides > 0 && initial.primaryBile > 0);
  assert.equal(upper.release().starch, 0);
  assert.equal(upper.release().starch, 0);
  assert.ok(upper.release().starch > 0);
  for (let i = 0; i < 280; i++) upper.release();
  for (const key of Object.keys(initial)) assert.ok(Math.abs(upper.inflow[key] - initial[key]) < 1e-10);
  upper.automatic = true;
  upper.begin(13, presets.Fasting);
  assert.equal(upper.lastMeal, 8);
});

test("axial advection and dispersion conserve an inert tracer except for outlet flux", () => {
  const cells = [1, 0.3, 0, 0.2].map((x, i) => ({ pool: { x }, flow: 0.3 - 0.05 * i }));
  let output = 0;
  for (let j = 0; j < 120; j++) {
    output += cells[3].flow * cells[3].pool.x * 0.25;
    Colon.transport(cells, "pool", ["x"], 0.018, 0.25);
    assert.ok(cells.every(c => c.pool.x >= 0));
  }
  assert.ok(Math.abs(output + cells.reduce((sum, c) => sum + c.pool.x, 0) - 1.5) < 1e-12);
  const p = { a: 0.1, b: 0.01, c: 0 };
  assert.equal(Colon.convert(p, 100, { a: 1, b: 0.5 }, { c: 1 }), 0.02);
  assert.equal(p.b, 0);
  assert.equal(p.c, 0.02);
});

test("regional gradients, transit washout, attachment and distal fermentation", () => {
  const slow = new Community(), fast = new Community(), normal = new Community();
  slow.colon.transit = "Slow";
  fast.colon.transit = "Fast";
  const a = run(slow, 96).nodes, b = run(fast, 96).nodes, c = run(normal, 96).nodes;
  assert.ok(c[0].ph < c[3].ph && c[0].flow > c[3].flow);
  assert.ok(a[3].ammonia > c[3].ammonia && a[3].bcfa > b[3].bcfa);
  assert.ok(b[0].mobile < c[0].mobile);
  assert.ok(b[0].attached / c[0].attached > b[0].mobile / c[0].mobile);
  for (const s of normal.colon.nodes) {
    assert.ok(s.patch.every(column => column.oxygen.at(-1) > column.oxygen[0]));
    assert.notEqual(s.patch[0].oxygen.at(-1), s.patch[1].oxygen.at(-1));
  }
});

test("retrograde flow takes regional stock from the downstream donor, not the outlet", () => {
  const nodes = [0, 1, 0, 0].map(x => ({pool: {x}, flow: -0.4}));
  Colon.transport(nodes, "pool", ["x"], 0, 0.25);
  assert.deepEqual(nodes.map(s => s.pool.x), [0.1, 0.9, 0, 0]);
  for (let i = 0; i < 50; i++) Colon.transport(nodes, "pool", ["x"], 0.012, 0.25);
  assert.ok(nodes.every(s => s.pool.x >= 0));
  assert.ok(Math.abs(nodes.reduce((n, s) => n + s.pool.x, 0) - 1) < 1e-12);
});

test("a forward outlet drains the last active lumen volume and books the loss", () => {
  const closed = new Community("Genus", "Seed1337").system;
  const open = new Community("Genus", "Seed1337").system;
  closed.outlet = 0;
  open.outlet = 0.5;
  for (const system of [closed, open]) {
    system.transport(0.25);
    system.budget.check(system.inventory());
  }
  const changed = Array.from(open.pool.f.keys()).filter(i => open.pool.f[i] < closed.pool.f[i]);
  assert.deepEqual(changed, [2 * Colon.regions.length + 2]);
  assert.ok(open.budget.fluxes.clearance.C < closed.budget.fluxes.clearance.C);
});

test("connected representatives switch currents exactly once in either direction and never repeat at an edge", () => {
  for (const sign of [1, -1]) {
    const start = sign === 1 ? 0 : 1, end = 1 - start;
    const patches = [0, 1].map(i => new ContactPatch(i === start ? [{id: 0, diet: []}] : [], [{group: 0}], i));
    const cell = patches[start].cells[0];
    Object.assign(cell, {x: sign > 0 ? 0.985 : 0.015, region: start, turn: 0.98, uid: "0:7", crossings: 0});
    const nodes = patches.map((p, i) => ({index: i, flow: (i === start ? 0.2 : 0.08) * sign}));
    ContactPatch.move(patches, nodes, 1, [1], false, []);
    assert.equal(cell.path.length, Currents.steps + 1);
    assert.equal(cell.crossings, 1);
    assert.equal(cell.region, end);
    assert.equal(patches[end].cells[0], cell);
    assert.equal(patches[start].cells.length, 0);
    assert.ok(Math.abs(cell.motion.passive - (0.2 + (Currents.steps - 1) * 0.08) / Currents.steps) < 1e-12);
    let last = Currents.axial(cell.path[0]);
    for (let j = 0; j <= 100; j++) {
      const p = Currents.pose(cell, j / 100);
      const visible = patches.flatMap(patch => Currents.visible(patch, j / 100));
      assert.deepEqual(visible.map(c => c.uid), ["0:7"]);
      assert.equal(p.uid, "0:7");
      const x = Currents.axial(p);
      assert.ok(Math.abs(x - last) < 0.01);
      last = x;
    }
  }
});

test("contact distance spans neighboring regions but distinguishes angular depth and opposite local edges", () => {
  const a = {region: 0, x: 0.998, y: 0.84, turn: 0.999};
  const b = {region: 1, x: 0.002, y: 0.84, turn: 0.001};
  assert.ok(Currents.distance2(a, b) < 0.01 ** 2);
  assert.ok(Currents.distance2(a, {...b, turn: 0.5}) > 0.2 ** 2);
  assert.ok(Currents.distance2(a, {...b, region: 0}) > 0.99 ** 2);
});

test("retiring a representative preserves taxon stock, history, and the previous outlet position", () => {
  const m = new Community("Species", "Seed1337");
  const patches = m.system.patches, old = patches.at(-1).cells[0];
  const a = m.system.agents.find(a => a.cell === old);
  Object.assign(old, {x: 0.999, y: 0.3, attached: false, carrier: null});
  const nodes = patches.map((p, index) => ({index, flow: index === 3 ? 0.25 : 0}));
  ContactPatch.move(patches, nodes, 1, m.mass, false, []);
  assert.ok(old.departed && !Currents.visible(patches[3], 1).includes(old));
  const history = structuredClone(old.path), stock = m.system.inventory();
  m.system.replaceDepartures();
  assert.notEqual(a.cell.uid, old.uid);
  assert.equal(a.cell.region, 0);
  assert.equal(a.location, 1);
  assert.ok(!a.cell.path && old.x === 1 && old.region === 3);
  assert.equal(patches.flatMap(p => p.cells).filter(c => c.id === old.id).length, 1);
  assert.deepEqual(old.path, history);
  assert.deepEqual(m.system.inventory(), stock);
});

test("world coordinates are continuous at flexures and zoom, roll and depth tests do not move cells", () => {
  const m = new Community("Species", "Seed1337"), scene = new Habitat.Frame(m, 1);
  const cam = new Habitat.Camera();
  cam.resize(1240, 610);
  const before = structuredClone(m.system.agents);
  for (const seam of [1, 2, 3]) {
    const a = scene.point(seam - 1e-7, 0.8, 0.42);
    const b = scene.point(seam + 1e-7, 0.8, 0.42);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-5);
  }
  const point = scene.cell(m.system.agents[0].cell), cursor = cam.project(point);
  for (const z of [2.5, 15, 180, 8]) {
    cam.zoomAt(z, cursor.x, cursor.y);
    const p = cam.project(point);
    assert.ok(Math.hypot(p.x - cursor.x, p.y - cursor.y) < 1e-8);
    assert.ok(Math.abs(Habitat.nearest(point.x, point.y).s - point.s) < 1e-4);
  }
  const s = [...scene.solids.values()][0].x;
  const behind = scene.point(s, 0.99, 0), front = scene.point(s, 0.99, 0, 0.5);
  assert.ok(scene.occluded(behind, 0) && !scene.occluded(front, 0.5));
  assert.deepEqual(m.system.agents, before);
});

test("same-taxon individuals have distinct, repeatable appearances and independent recorded movement", () => {
  const m = new Community("Species", "Seed1337"), cohort = new Individuals.Cohort(m);
  const copy = m.fork(), replay = new Individuals.Cohort(copy);
  const peers = cohort.samples.filter(c => c.id === cohort.samples[0].id);
  const looks = peers.map(c => Individuals.appearance(c.uid));
  assert.ok(new Set(looks.map(a => a.variant)).size >= 3);
  const starts = peers.map(c => Currents.pose(c, 1));
  m.step();
  cohort.advance();
  assert.ok(peers.every((c, i) => Currents.distance2(Currents.pose(c, 0), starts[i]) < 1e-16));
  assert.ok(new Set(peers.map(c => c.motion.brownian)).size > 1);
  assert.ok(peers.some(c => Math.abs(Currents.distance2(peers[0], c) -
    Currents.distance2(starts[0], c.path[0])) > 1e-6));
  copy.step();
  replay.advance();
  assert.deepEqual(replay.samples, cohort.samples);
  assert.deepEqual(peers.map(c => Individuals.appearance(c.uid)), looks);
});

test("division retires the parent, splits reserves and starts two independent tracks at its last pose", () => {
  const m = new Community("Species", "Seed1337"), cohort = new Individuals.Cohort(m);
  const parent = cohort.samples.find(c => c.region === 0);
  const start = Currents.pose(parent, 1);
  Object.assign(parent.life, {energy: 1, cycle: 1, food: 1});
  m.step();
  cohort.advance();
  const event = cohort.lastEvent(parent.uid);
  assert.equal(event.type, "division");
  assert.equal(event.daughters.length, 2);
  assert.ok(!cohort.byUid.has(parent.uid));
  assert.match(cohort.ended(parent.uid), /divided/);
  const [a, b] = event.daughters.map(uid => cohort.byUid.get(uid));
  assert.notEqual(a.uid, b.uid);
  assert.notEqual(a.life, b.life);
  assert.notEqual(a.path, b.path);
  assert.equal(a.life.energy + b.life.energy, parent.life.energy);
  for (const c of [a, b]) {
    assert.equal(c.life.family, parent.uid);
    assert.equal(c.life.parent, parent.uid);
    assert.equal(c.life.generation, 1);
    assert.equal(c.life.cycle, 0);
    assert.equal(c.crossings, 0);
    assert.equal(Individuals.look(c).variant, Individuals.look(parent).variant);
    assert.equal(Currents.pose(c, 0).uid, c.uid);
    assert.ok(Currents.distance2(start, Currents.pose(c, 0)) < 1e-16);
  }
  assert.ok(Currents.distance2(a, b) > 1e-8);
  const count = cohort.totals.division;
  cohort.advance();
  assert.equal(cohort.totals.division, count);
});

test("depleted swimmers drift without growth, recover with food or die after sustained depletion", () => {
  const m = new Community("Species", "Seed1337"), cohort = new Individuals.Cohort(m);
  const [recover, starve] = cohort.samples.filter(c => c.motile && c.region === 0 && !c.attached);
  for (const c of [recover, starve]) Object.assign(c.life, {energy: 0.1, cycle: 0.45, food: 0, efficiency: 1});
  for (let hour = 1; hour <= 6; hour++) {
    starve.life.food = 0;
    if (hour > 1) recover.life.food = 1;
    recover.stress = starve.stress = 0;
    m.step();
    cohort.advance();
    if (hour === 1) {
      assert.equal(cohort.lastEvent(recover.uid).type, "sleep");
      assert.equal(recover.motion.swimming, 0);
      assert.ok(recover.motion.brownian > 0);
    }
    if (recover.life.dormant) assert.equal(recover.life.cycle, 0.45);
  }
  assert.equal(cohort.lastEvent(recover.uid).type, "wake");
  assert.ok(!recover.life.dormant && recover.life.cycle > 0.45);
  assert.ok(!cohort.byUid.has(starve.uid));
  assert.equal(cohort.lastEvent(starve.uid).type, "death");
  assert.equal(starve.life.energy, 0);
  assert.equal(starve.life.cycle, 0.45);
});

test("family trees remain bounded and repeatable through multiple generations and history expiry", () => {
  const model = new Community("Species", "Seed1337"), a = new Individuals.Cohort(model), b = new Individuals.Cohort(model);
  const identities = new Set(a.samples.map(c => c.uid));
  let deepest = 0;
  for (let i = 1; i <= Individuals.historyHours + 8; i++) {
    model.step();
    a.advance();
    b.advance();
    const counts = new Map();
    for (const c of a.samples) {
      counts.set(c.id, (counts.get(c.id) || 0) + 1);
      assert.ok(counts.get(c.id) <= a.founders.get(c.id) + 5);
      assert.ok(c.life.energy >= 0 && c.life.energy <= 1 && c.life.cycle >= 0 && c.life.cycle <= 1);
      deepest = Math.max(deepest, c.life.generation);
    }
    for (const e of a.events.filter(e => e.hour === i && e.daughters)) {
      assert.ok(identities.has(e.uid));
      for (const uid of e.daughters) {
        assert.ok(!identities.has(uid));
        identities.add(uid);
      }
    }
    for (const e of a.events.filter(e => e.hour === i && e.type === "arrival")) identities.add(e.uid);
  }
  assert.ok(deepest >= 2 && a.totals.death && a.totals.wake && a.totals.exit);
  assert.ok(a.events.every(e => model.hour - e.hour < Individuals.historyHours));
  assert.deepEqual(a.events, b.events);
  assert.deepEqual(a.samples.map(c => c.life), b.samples.map(c => c.life));
});

test("observation leaves transport, contact history, biomass and marker samples unchanged across a pulse", () => {
  const m = new Community("Species", "Seed1337"), control = m.fork();
  const cohort = new Individuals.Cohort(m);
  let crossed = false, retired = false;
  for (let i = 0; i < 18; i++) {
    const gone = cohort.samples.filter(c => c.departed).map(c => c.uid);
    m.step(i === 11);
    control.step(i === 11);
    cohort.advance();
    for (const uid of gone) assert.ok(!cohort.byUid.has(uid));
    const live = cohort.cells.filter(c => !c.departed);
    assert.equal(new Set(live.map(c => c.uid)).size, live.length);
    assert.ok(live.every(c => m.mass[c.id] && Number.isFinite(c.stress + c.x + c.y + c.turn)));
    crossed ||= live.some(c => c.observer && c.crossings);
    retired ||= !!gone.length;
    assert.deepEqual(m.current, control.current);
    assert.deepEqual(m.system.inventory(), control.system.inventory());
  }
  assert.ok(crossed && retired);
  assert.ok(cohort.totals.division && cohort.totals.death);
  assert.deepEqual(m.mass, control.mass);
  for (const kind of ["liquid", "mucus", "stool"]) {
    assert.deepEqual(Assays.simulate(m, kind, 0, 10000, 1), Assays.simulate(control, kind, 0, 10000, 1));
  }
});

test("stool colony identities follow their own surface through motion rather than a taxon representative", () => {
  const m = new Community("Species", "Seed1337"), cohort = new Individuals.Cohort(m);
  m.step();
  cohort.advance();
  const frame = new Habitat.Frame(m, 1);
  const c = cohort.surface.find(c => frame.cell(c) && frame.cell(c).s < 2);
  assert.ok(c);
  const start = frame.cell(c), portion = frame.solids.get(c.portion);
  assert.equal(start.pose.y, Digesta.edge(portion, start.s, 0));
  assert.ok(cohort.cells.every(p => p.uid !== c.uid));
  m.step();
  cohort.advance();
  const next = new Habitat.Frame(m, 1), mark = cohort.byUid.get(c.uid);
  assert.equal(mark.turn, c.turn);
  assert.equal(mark.fraction, c.fraction);
  const solid = next.solids.get(c.portion);
  assert.equal(next.cell(mark).s, solid.x + c.fraction * solid.span);
  assert.notEqual(start.s, next.cell(mark).s);
});

test("fast surges crossing half a window still animate downstream", () => {
  const patch = new ContactPatch([{id: 0, diet: []}], [{group: 0}]);
  patch.step(1, {index: 0, flow: 2.3}, [1], false);
  for (const object of [patch.cells[0], patch.food[0]]) {
    let x = Currents.pose(object, 0).x, travel = 0;
    for (let i = 1; i <= 80; i++) {
      const next = Currents.pose(object, i / 80).x;
      const step = Currents.delta(next - x);
      assert.ok(step > 0 && step < 0.04);
      travel += step;
      x = next;
    }
    assert.ok(Math.abs(travel - 2.3) < 0.03);
  }
});

test("wall motion displaces fluid during mixing; strong waves propagate and rest damps transport", () => {
  const m = new Community("Species", "Seed1337");
  const peaks = m.colon.nodes.map(() => []), reversals = m.colon.nodes.map(() => []);
  let counterflow = false, squeeze = false, resting = 0;
  for (let hour = 0; hour < 24; hour++) {
    m.step();
    for (const s of m.colon.nodes) {
      if (s.index) assert.ok(s.viscosity > m.colon.nodes[s.index - 1].viscosity);
      for (const f of s.motion) {
        peaks[s.index].push(f.discharge);
        reversals[s.index].push(f.reverse);
        if (f.mode === "Rest") {
          resting++;
          assert.ok(Math.abs(f.discharge) < 0.01);
        }
        assert.ok(Math.abs(f.q[0] - f.q.at(-1)) < 1e-12);
        for (let i = 0; i < Motility.W; i++) {
          const loss = (f.before[i] - f.after[i]) / Motility.W;
          if (loss > 0.001) squeeze = true;
          assert.ok(Math.abs(loss - (f.q[i + 1] - f.q[i]) / Motility.steps) < 1e-12);
          if (f.mode === "Haustral mixing" && f.discharge > 0 &&
            Motility.sample(f, (i + 0.5) / Motility.W, 0.05).u < -0.025) counterflow = true;
        }
      }
    }
  }
  assert.ok(resting && counterflow && squeeze);
  for (const p of peaks) assert.ok(Math.min(...p) < 0 && Math.max(...p) > 0.15);
  const firstPeak = series => series.findIndex(v => v > 0.75);
  const firstSurge = peaks.map(p => p.findIndex(v => v > 0.2));
  const firstReversal = reversals.map(firstPeak);
  for (let i = 1; i < peaks.length; i++) {
    assert.ok(firstSurge[i] > firstSurge[i - 1]);
    assert.ok(firstReversal[i] < firstReversal[i - 1]);
  }
  assert.ok(m.budget.peak < 1e-10);
});

test("a pressure-driven straight gap has a symmetric core, no wall slip and reversible flow", () => {
  const h = new Float64Array(Motility.W).fill(1);
  const channel = drop => Motility.solve(h, h, 1, drop);
  const still = channel(0), weak = channel(1e-6), strong = channel(0.9), reverse = channel(-0.9);
  assert.equal(still.discharge, 0);
  // In the low-stress limit the half-channel reduces to planar Poiseuille flow.
  assert.ok(Math.abs(weak.discharge / 1e-6 - 1 / 3) < 1e-6);
  assert.ok(Math.abs(strong.discharge + reverse.discharge) < 1e-11);
  assert.ok(strong.discharge / 0.9 > weak.discharge / 1e-6);
  assert.ok(Math.abs(Motility.sample(strong, 0.4, 1).u) < 1e-10);
  assert.equal(Motility.local(strong, 0.4, 0).shear, 0);
  assert.ok(Motility.local(strong, 0.4, 1).viscosity < Motility.local(strong, 0.4, 0).viscosity);
  let integral = 0;
  for (let i = 0; i < 200; i++) {
    const {u, v} = Motility.sample(strong, 0.4, (i + 0.5) / 200);
    assert.ok(u > 0 && v === 0);
    integral += u / 200;
  }
  assert.ok(Math.abs(integral - strong.discharge) < 1e-5);
});

test("yield holds a weak pressure and produces a translating plug with a shearing rim", () => {
  const h = new Float64Array(Motility.W).fill(1);
  const channel = drop => Motility.solve(h, h, 1, drop, null, {threshold: 0.2});
  for (const drop of [-0.2, -0.15, 0, 0.15, 0.2]) {
    const f = channel(drop);
    assert.equal(f.discharge, 0);
    assert.ok(Math.abs(f.pressureDrop - drop) < 1e-10);
    assert.equal(Motility.local(f, 0.5, 0.8).apparent, null);
  }
  const justAbove = channel(0.2 + 1e-7);
  assert.ok(justAbove.discharge > 0 && justAbove.discharge < 1e-13);
  assert.ok(Math.abs(justAbove.pressureDrop - 0.2 - 1e-7) < 1e-10);
  const f = channel(0.4);
  const speed = y => Motility.sample(f, 0.5, y).u;
  assert.ok(Math.abs(f.plug[0] - 0.5) < 1e-10);
  assert.ok(speed(0) > 0 && speed(0) === speed(0.45) && speed(0.75) < speed(0.45));
  assert.ok(Math.abs(speed(1)) < 1e-10);
  assert.ok(Math.abs(channel(-0.4).discharge + f.discharge) < 1e-10);
  let integral = 0;
  for (let i = 0; i < 500; i++) integral += speed((i + 0.5) / 500) / 500;
  assert.ok(Math.abs(integral - f.discharge) < 1e-6);
});

test("vanishing relative flow at a pinned face approaches yield from either direction", () => {
  const h = new Float64Array(Motility.W).fill(1);
  for (const sign of [-1, 1]) {
    const f = Motility.solve(h, h, 2.6, 0, sign * 1e-35, {threshold: 0.04});
    assert.ok(Math.abs(f.pressureDrop - sign * 0.04) < 1e-12);
    assert.ok(f.pressure.every(Number.isFinite) && f.stress.every(Number.isFinite));
  }
});

test("a loaded channel recoils after release, then arrests and relaxes without creep", () => {
  const h = new Float64Array(Motility.W).fill(1);
  const channel = (drop, previous) =>
    Motility.solve(h, h, 1, drop, null, {...Motility.defaults, previous});
  const start = channel(1.5);
  let f = start;
  for (let i = 1; i < Motility.steps; i++) f = channel(1.5, f.elastic);
  assert.ok(f.elastic[0] > start.elastic[0] && f.discharge < start.discharge);
  f = channel(0, f.elastic);
  assert.ok(f.discharge < 0 && f.elastic[0] > 0);
  for (let i = 0; i < 6; i++) {
    const next = channel(0, f.elastic);
    assert.ok(next.elastic[0] < f.elastic[0]);
    assert.ok(Math.abs(next.discharge) <= Math.abs(f.discharge));
    f = next;
  }
  assert.equal(f.discharge, 0);
  const relaxed = channel(0, f.elastic);
  const decay = Math.exp(-1 / (Motility.steps * Motility.defaults.relaxation));
  assert.ok(Math.abs(relaxed.elastic[0] / f.elastic[0] - decay) < 1e-10);
});

test("material changes preserve history and disabling both effects restores the Ellis reference", () => {
  const m = new Community("Species", "Seed1337");
  m.colon.rheology = {threshold: 0.2, relaxation: 2};
  const recorded = run(m, 10);
  assert.ok(recorded.nodes.every(s => s.plug > 0 && s.elastic > 0));
  const saved = m.colon.nodes[0].memory.slice();
  m.colon.rheology.threshold = 0;
  m.colon.rheology.relaxation = 0;
  assert.deepEqual(recorded.rheology, {threshold: 0.2, relaxation: 2});
  assert.deepEqual(m.colon.nodes[0].memory, saved);
  m.step();
  for (const s of m.colon.nodes) {
    assert.equal(s.elastic, 0);
    assert.equal(s.plug, 0);
    for (const f of s.motion) {
      const ref = Motility.solve(f.before, f.after, f.viscosity, f.pressureDrop);
      assert.ok(Math.abs(ref.discharge - f.discharge) < 1e-10);
    }
  }
  assert.ok(m.budget.peak < 1e-10);
});

test("constrictions resist flow and a moving wall displaces fluid at zero applied pressure", () => {
  const straight = Array(Motility.W).fill(1);
  const pinched = straight.map((_, i) => 1 + 0.32 * Math.sin(2 * Math.PI * (i + 0.5) / Motility.W));
  const smooth = Motility.solve(straight, straight, 1, 0.35);
  const narrow = Motility.solve(pinched, pinched, 1, 0.35);
  assert.ok(narrow.discharge > 0 && narrow.discharge < smooth.discharge);
  assert.ok(narrow.peakShear > smooth.peakShear);
  assert.ok(Math.abs(narrow.pressureDrop - 0.35) < 1e-10 && Math.abs(narrow.pressure.at(-1)) < 1e-10);
  const squeeze = Motility.solve(straight, pinched, 1, 0);
  assert.ok(Math.min(...squeeze.q) < 0 && Math.max(...squeeze.q) > 0);
  assert.ok(Math.abs(squeeze.pressureDrop) < 1e-10);
  for (let i = 0; i < Motility.W; i++) {
    for (const y of [0, 1]) assert.equal(Math.abs(Motility.sample(squeeze, i / Motility.W, y).v), 0);
  }
});

test("a homogeneous solution stays homogeneous through squeezes, reversals and surges", () => {
  const pool = Object.fromEntries(Gradients.keys.map(k => [k, [k === "a" ? 1 : 0, 0]]));
  const patch = new Gradients.Patch([], pool, 0, 1);
  for (let hour = 5; hour <= 11; hour++) {
    const frames = Array.from({length: Motility.steps}, (_, i) =>
      Motility.drive(hour + i / Motility.steps, {index: 0}, 0.845, 2.45, 0.16));
    patch.advance([], pool, 0, 1, frames);
    assert.ok(Math.max(...patch.volume) > Math.min(...patch.volume));
    assert.ok(Math.abs(patch.grids.a.reduce((a, b) => a + b) - 1) < 1e-10);
    assert.ok(patch.pressure.every(p => Math.abs(p - 0.2) < 1e-10));
  }
});

test("a soluble pulse and a free food carrier share two-axis displacement during a reversal", () => {
  const {W, H, index} = Gradients;
  const pool = Object.fromEntries(Gradients.keys.map(k => [k, [Number(k === "b"), 0]]));
  const patch = new Gradients.Patch([], pool, 0, 1);
  const x = 15.5 / W, y = 3.5 / H;
  patch.grids.b.fill(0);
  patch.grids.b[index(x, y)] = 1;
  const frames = Array.from({length: Motility.steps}, (_, i) =>
    Motility.frame(6.5 + i / Motility.steps, 0, -0.1, 1.05));
  const p = {id: 0, x, y, angle: 0, radius: 0.02, path: []};
  Currents.carry([p], frames[0]);
  assert.ok(p.x < x && Math.abs(p.y - y) > 0.01);
  patch.advance([], pool, 0, 1, frames);
  const moved = patch.samples[1].b;
  const cx = moved.reduce((a, v, i) => a + v * (i % W + 0.5) / W, 0);
  const cy = moved.reduce((a, v, i) => a + v * (Math.floor(i / W) + 0.5) / H, 0);
  assert.ok(Math.abs(cx - p.x) < 1e-12 && Math.abs(cy - p.y) < 1e-12);
  for (const sample of patch.samples) {
    assert.ok(sample.b.every(v => v >= 0));
    assert.ok(Math.abs(sample.b.reduce((a, v) => a + v, 0) - 1) < 1e-12);
  }
});

test("a shared food surface carries a cluster until depletion; swimming is separate from jitter", () => {
  const patch = new ContactPatch([{id: 0, diet: ["f"]}, {id: 1, diet: ["f"]}, {id: 2, diet: ["s"]}],
    [{group: 0}, {group: 0}, {group: 0, shape: "flagellum"}]);
  const [a, b, swimmer] = patch.cells, p = patch.food[0];
  a.x = p.x - 0.046;
  b.x = p.x + 0.046;
  a.y = b.y = p.y;
  swimmer.x = 0.4;
  const mass = [1, 1, 1], node = {index: 0, flow: 0.04};
  for (let h = 1; h <= 4; h++) {
    patch.step(h, node, mass, false, {f: 3, s: 0});
    for (const c of [a, b]) {
      assert.equal(c.carrier, p.id);
      assert.ok(Math.abs(c.x - p.x) < 0.08 && c.motion.adhesion > 0);
      assert.ok(c.motion.brownian > 0 && c.motion.passive > 0 && !c.motion.swimming);
    }
    assert.ok(swimmer.motion.swimming > 0 && swimmer.carrier == null);
  }
  patch.step(5, node, mass, false, {f: 0, s: 0});
  assert.ok(!p.radius && a.carrier == null && b.carrier == null);
  assert.deepEqual(mass, [1, 1, 1]);
});

test("broad and narrow pulses differ; exposure decays while sheltered material remains", () => {
  const broad = new Community(), narrow = new Community();
  broad.step("Broad");
  narrow.step("Narrow");
  assert.ok(broad.current.biomass < narrow.current.biomass);
  assert.ok(broad.current.nodes.some(n => n.resting > 0));
  const initial = broad.current.exposure;
  assert.ok(run(broad, 24).exposure < initial * 0.01);
  assert.ok(broad.budget.peak < 1e-10 && narrow.budget.peak < 1e-10);
});

test("equal forcing after a barrier challenge supports distinct persistent daily trajectories", () => {
  const intact = new Community(), challenged = new Community();
  challenged.levels[3] = 10;
  run(challenged, 96);
  run(intact, 96);
  assert.ok(challenged.current.barrierLoss > 0);
  challenged.levels = [...intact.levels];
  for (const m of [intact, challenged]) {
    const early = run(m, 240);
    const late = run(m, 240);
    assert.ok(Math.abs(early.inflammation - late.inflammation) < 0.02);
    assert.ok(m.budget.peak < 1e-10);
  }
  for (let i = 1; i <= 24; i++) {
    const a = intact.history.at(-i), b = challenged.history.at(-i);
    assert.deepEqual(a.inflow, b.inflow);
    assert.ok(b.inflammation > a.inflammation + 0.5 && b.oxygen > a.oxygen);
    assert.ok(b.inner < a.inner && b.butyrate < a.butyrate);
  }
});

test("public presets contain only Seed1337 and retain its starting fractions through diet changes and disturbance", () => {
  for (const [rank, table] of Object.entries(BatchProfiles)) {
    assert.deepEqual(Object.keys(table.samples), ["Seed1337"]);
    assert.equal(table.names.length, rank === "Genus" ? 37 : 55);
    assert.equal(table.names.length, Object.keys(table.samples.Seed1337).length);
    for (const [name, rows] of Object.entries(table.samples)) {
      const model = new Community(rank, name);
      const start = model.current;
      for (const s of model.catalog.species) {
        assert.equal(s.name, table.names[s.row - 2]);
        assert.equal(s.raw, rows[s.row - 2] || 0);
        assert.ok(Math.abs(start.shares[s.id] / 100 - s.raw) < 0.00001);
      }
      model.step(true);
      assert.ok(model.current.richness < start.richness && model.current.biomass < 50);
      model.levels = presets.Fasting;
      run(model, 24);
      model.levels = presets.Vegetarian;
      run(model, 100);
      for (const s of model.catalog.species) if (!s.raw) assert.equal(model.current.shares[s.id], 0);
      for (const f of model.history) {
        assert.ok(Math.abs(f.totals.reduce((a, b) => a + b) - 100) < 1e-8);
        assert.ok(f.shares.every(x => x >= 0 && Number.isFinite(x)));
        assert.ok(f.fromMucin >= 0 && f.fromMucin <= f.butyrate && Number.isFinite(f.tmao));
      }
    }
  }
});

test("removing host supply depletes mucin cross-feeding; more fermentation changes renewal", () => {
  const high = new Community(), depleted = new Community(), low = new Community();
  high.levels = presets["High fiber / butyrate"];
  low.levels = presets["Low fiber"];
  depleted.levels[3] = 0;
  const a = run(high, 144), b = run(depleted, 144), c = run(low, 144);
  assert.ok(a.butyrate > c.butyrate && a.renewal > c.renewal);
  assert.ok(a.fromMucin > 0 && b.fromMucin < 0.01 && b.mucin < 0.1);
});

test("removing TMA precursors changes microbial TMA before host TMAO", () => {
  const a = new Community(), b = new Community();
  a.levels[5] = a.levels[6] = 0;
  a.step();
  b.step();
  // The previous day's meals are still in transit until the first changed bolus.
  assert.equal(a.current.tma, b.current.tma);
  for (let h = 1; h < 24 && a.current.inflow.precursors === b.current.inflow.precursors; h++) {
    a.step(); b.step();
  }
  assert.ok(a.current.inflow.precursors < b.current.inflow.precursors);
  assert.ok(a.current.tma < b.current.tma);
  assert.equal(a.current.tmao, b.current.tmao);
  a.step(); b.step();
  assert.ok(a.current.tmao < b.current.tmao);
  assert.ok(run(a, 72).tmao < 0.1);
});

test("shock reduces diversity and biomass, followed by incomplete recovery", () => {
  const model = new Community();
  const start = model.current;
  model.step(true);
  const shock = model.current;
  assert.ok(shock.diversity < start.diversity && shock.biomass < start.biomass / 3);
  const later = run(model, 216);
  assert.ok(later.richness > shock.richness && later.richness < start.richness);
  assert.ok(later.biomass > shock.biomass && later.diversity > shock.diversity);
  assert.equal(model.history.length, 169);
});

test("DNA release is distinct from uptake and stable retention", () => {
  assert.deepEqual(stories(2)[0].steps.map(s => s.title), ["Lysis", "DNA released"]);
  assert.equal(stories(5)[0].steps.at(-1).title, "Fragment lost");
  assert.equal(stories(17)[0].done, false);
  assert.equal(stories(20)[0].steps.at(-1).title, "Marker retained");
  assert.equal(stories(32)[0].steps.at(-1).title, "Uptake only");
});

test("contact needs touching live neighbors; deflection and cooldown cause no biomass loss", () => {
  const patch = new ContactPatch([{id: 0}, {id: 1}], [{group: 1}, {group: 0}]);
  const [a, b] = patch.cells, node = {index: 0, flow: 0}, mass = [1, 1];
  const meet = hour => {
    b.x = a.x;
    b.y = a.y;
    return patch.step(hour, node, mass, true);
  };
  assert.deepEqual(patch.step(1, node, mass, true), []);
  assert.equal(meet(2)[0].outcome, "blocked");
  assert.equal(meet(3)[0].reason, "recharging");
  assert.deepEqual(mass, [1, 1]);
  const [hit] = meet(4);
  assert.equal(hit.outcome, "hit");
  assert.ok(hit.loss > 0 && mass[1] === 1 - hit.loss && mass[0] === 1);
  mass[1] = 0;
  assert.deepEqual(meet(6), []);
});

test("localized release diffuses, changes access and steers a motile neighbor without adding stock", () => {
  const pool = Object.fromEntries(Gradients.keys.map(k => [k, [0, 0]]));
  const cells = [9, 11, 24].map(x => ({ x: (x + 0.5) / Gradients.W, y: 0.5, diet: ["x"], motile: true }));
  const [source, near, far] = cells;
  const field = new Gradients.Patch(cells, pool, 0, 1);
  pool.x[0] = source.made.x = 0.05;
  field.advance(cells, pool, 0, 1, 0);
  assert.ok(near.vx < 0 && near.steering && !far.steering);
  const before = field.grids.x[near.site];
  source.made = {};
  field.advance(cells, pool, 0, 1, 0);
  assert.ok(field.grids.x[near.site] > before);
  assert.ok(field.access(near, "x") > field.access(far, "x"));
  pool.l[0] = source.made.l = 0.3;
  field.advance(cells, pool, 0, 1, 0);
  assert.ok(source.stress > far.stress && field.access(source, "p") < field.access(far, "p"));
  field.mix(cells);
  assert.ok(!near.steering && source.stress === far.stress);
  assert.ok(Math.abs(field.grids.x.reduce((n, x) => n + x, 0) - 0.05) < 1e-10);
});

test("neighbors meeting across the seam yield locally, and sampling their paths cannot repeat damage", () => {
  const patch = new ContactPatch([{id: 0}, {id: 1}], [{group: 1}, {group: 0}]);
  const [a, b] = patch.cells, node = {index: 0, flow: 0.11}, mass = [1, 1];
  a.x = 0.99;
  b.x = 0.01;
  a.y = b.y = 0.6;
  const [event] = patch.step(1, node, mass, true);
  assert.ok(event.phase > 0 && event.phase < 1 && event.loss > 0);
  assert.ok(Math.abs(Currents.delta(a.x - b.x)) > 0.02);
  const scene = patch.scenes[1], after = [...mass];
  const recorded = scene.cells.map(c => Currents.pose(c, event.phase));
  for (const cell of scene.cells) {
    let prev = Currents.pose(cell, 0);
    for (let i = 1; i <= 60; i++) {
      const pose = Currents.pose(cell, i / 60);
      assert.ok(Math.abs(Currents.delta(pose.x - prev.x)) < 0.01);
      assert.ok(Math.min(pose.x, 1 - pose.x) < 0.2);
      prev = pose;
    }
  }
  assert.deepEqual(mass, after);
  for (let h = 2; h <= 24; h++) patch.step(h, node, mass, true);
  assert.deepEqual(patch.scenes[1].cells.map(c => Currents.pose(c, event.phase)), recorded);
  patch.step(25, node, mass, true);
  assert.notEqual(patch.scenes[1], scene);
});

test("ordinary neighbors separate and attached cells lag without needing a strike", () => {
  const patch = new ContactPatch([{id: 0}, {id: 1}], [{group: 0}, {group: 0}]);
  const [a, b] = patch.cells, mass = [1, 1];
  a.x = b.x = 0.2;
  a.y = b.y = 0.84;
  a.attached = true;
  assert.deepEqual(patch.step(1, {index: 0, flow: 0.15}, mass, false), []);
  assert.ok(b.x - a.x > a.radius + b.radius);
  assert.ok(Math.abs(a.x - 0.2) < Math.abs(b.x - 0.2));
  assert.deepEqual(mass, [1, 1]);
});

test("contested food requires overlapping demand for the same chemical", () => {
  const a = {x: 0.2, y: 0.5, taken: {f: 1}};
  const b = {x: 0.25, y: 0.5, taken: {p: 1}};
  assert.equal(Math.max(...Gradients.competition([a, b])), 0);
  b.taken = {f: 1};
  assert.ok(Gradients.competition([a, b])[Gradients.index(a.x, a.y)] > 0);
  b.x = 0.8;
  assert.equal(Math.max(...Gradients.competition([a, b])), 0);
});

test("every local projection reconciles to bulk chemistry through mixing, meals and disturbance", () => {
  const m = new Community("Species", "Seed1337");
  const cells = m.system.patches.flatMap(p => p.cells);
  assert.deepEqual(cells.map(c => c.id).sort((a, b) => a - b), m.catalog.present.map(s => s.id));
  const width = m.system.patches.length + 2;
  for (let hour = 0; hour < 60; hour++) {
    if (hour === 16) m.levels = presets.Fasting;
    if (hour === 36) m.levels = presets.Vegetarian;
    m.step(hour === 24);
    for (const [i, {chemistry, cells}] of m.system.patches.entries()) {
      if (hour === 15) {
        const wall = chemistry.grids.m.slice();
        chemistry.mix(cells);
        assert.deepEqual(chemistry.grids.m, wall);
        assert.equal(Math.max(...chemistry.pressure), Math.min(...chemistry.pressure));
      }
      if (hour === 16) assert.ok(Math.max(...chemistry.pressure) > Math.min(...chemistry.pressure));
      for (const key of Gradients.keys) {
        const grid = chemistry.grids[key], pool = m.system.pool[key];
        const stock = pool[width + i + 1] + pool[2 * width + i + 1];
        assert.ok(grid.every(v => v >= 0 && Number.isFinite(v)));
        assert.ok(Math.abs(grid.reduce((a, b) => a + b, 0) - stock) < 1e-10);
      }
    }
  }
  assert.ok(m.budget.peak < 1e-10);
});

test("contact losses go into local peptides, not a second kill or a transfer event", () => {
  const active = new Community("Species", "Seed1337"), off = new Community("Species", "Seed1337");
  off.system.strikes = false;
  for (let h = 0; h < 48; h++) {
    active.step();
    off.step();
    assert.ok(off.current.contacts.every(c => !c.loss && c.reason === "off"));
    const seen = new Set();
    let recycled = 0;
    for (const e of active.current.contacts) {
      assert.equal(active.catalog.species[e.from].group, 1);
      for (const id of [e.from, e.to]) {
        assert.ok(!seen.has(id) && active.catalog.species[id].raw > 0);
        seen.add(id);
        const c = active.system.agents.find(a => a.id === id).cell;
        const scene = active.system.patches[e.segment].scenes[e.hour % 24];
        const recorded = scene.cells.find(cell => cell.id === id);
        assert.equal(Currents.pose(recorded, e.phase).uid, id === e.from ? e.fromUid : e.toUid);
        assert.equal(c.uid, id === e.from ? e.fromUid : e.toUid);
        assert.equal(active.system.agents.find(a => a.id === id).location, c.region + 1);
        const replay = new Habitat.Frame(null, e.phase, scene.geometry);
        assert.deepEqual(replay.cell(recorded), new Habitat.Frame(active, e.phase).cell(c));
      }
      assert.equal(active.mass[e.to], off.mass[e.to] - e.loss);
      recycled += e.loss;
    }
    if (!recycled) continue;
    const peptides = m => m.system.pool.p.reduce((sum, v) => sum + v, 0);
    assert.ok(Math.abs(peptides(active) - peptides(off) - recycled) < 1e-10);
    assert.ok(active.budget.peak < 1e-10);
    return;
  }
  assert.fail("Expected at least one simulated contact hit");
});

test("carbon and reducing equivalents close across feeding, clearance, shock and recovery", () => {
  const model = new Community("Genus", "Seed1337");
  model.step(true);
  assert.ok(model.system.reserves.some(n => n > 0));
  run(model, 144);
  assert.ok(model.system.reserves.every(n => n === 0));
  assert.ok(model.system.mobile.every(field => field.every(n => Number.isFinite(n) && n >= 0)));
  assert.ok(model.budget.peak < 1e-10);
  assert.ok(model.budget.fluxes.diet.C > 0 && model.budget.fluxes.clearance.E < 0);
  model.system.pool.h[8] += 1;
  assert.throws(() => model.step(), /Unbalanced E/);
});

test("shorter transport and reaction steps converge for the same host input", () => {
  function runWith(n) {
    const model = new Community("Genus", "Seed1337");
    for (let j = 0; j < 8; j++) {
      model.hour++;
      model.system.step(() => 1, null, n);
    }
    return [model.budget.current.C, model.budget.current.E, model.chemistry.mucin];
  }
  const a = runWith(4), b = runWith(8), c = runWith(16);
  for (let i = 0; i < a.length; i++) {
    assert.ok(Math.abs(c[i] - b[i]) < 0.7 * Math.abs(b[i] - a[i]));
    assert.ok(Math.abs(c[i] - b[i]) / c[i] < 0.005);
  }
});
