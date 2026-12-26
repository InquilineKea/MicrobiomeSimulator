"use strict";

// Only serving lactose is specified in grams. The conversion to the community
// carbon scale and all activity, residence and response coefficients are illustrative.
const Dairy = (() => {
  const carbonPerGram = 0.65;
  const foods = {
    milk: ["Milk", 12], live: ["Live yogurt", 7], heated: ["Heat-treated yogurt", 7],
    ice: ["Ice cream", 6], cheese: ["Aged cheese", 0.5], free: ["Lactose-free milk", 0]
  };
  const starters = ["Streptococcus thermophilus", "Lactobacillus delbrueckii subsp. bulgaricus"];
  const enzyme = [0.36, 0.27];
  const sum = a => a.reduce((s, n) => s + n, 0);
  const empty = () => ({
    active: [], servings: [], ingested: 0, digested: 0, host: 0, supplement: 0, cultures: 0,
    delivered: 0, fermented: 0, passed: 0, inflow: 0, activity: [0, 0], peakError: 0
  });

  function serve(upper, hour, {food, grams, lactase, supplement = false}) {
    if (!Object.hasOwn(foods, food) || !Number.isFinite(grams) || grams < 0 || grams > 40 ||
        !Number.isFinite(lactase) || lactase < 0 || lactase > 100 || (food === "free" && grams !== 0))
      throw RangeError("Invalid dairy serving");
    const d = upper.dairy;
    const serving = {hour, food, grams, lactase, supplement: !!supplement};
    d.servings.push(serving);
    d.ingested += grams;
    // Keep the settings with this bolus: a later supplement cannot act retroactively.
    if (grams || food === "live") d.active.push({...serving, stages: [1, 0, 0], residual: 0});
  }

  function release(d, dt) {
    const move = dt * 0.65;
    d.activity.fill(0);
    for (const b of d.active) {
      const a = b.stages, out = a[2] * move, enter = a[1] * move;
      const finished = sum(a) - out < 1e-12;
      // The second store models small-intestinal digestion. Only the residual
      // lactose is carried on into the last store and then the colonic ledger.
      const load = b.grams * (finished ? a[0] + a[1] : enter);
      const host = load * b.lactase / 100;
      const extra = b.supplement ? (load - host) * 0.8 : 0;
      let cultures = 0;
      if (b.food === "live") {
        // Food-associated enzyme activity, not an addition to resident biomass.
        for (let i = 0; i < starters.length; i++) {
          d.activity[i] += enzyme[i] * a[1];
          cultures += (load - host - extra - cultures) * enzyme[i];
        }
      }
      const delivered = finished ? b.residual + load - host - extra - cultures : b.residual * move;
      d.host += host;
      d.supplement += extra;
      d.cultures += cultures;
      d.digested += host + extra + cultures;
      d.inflow += delivered;
      d.delivered += delivered;
      b.residual += load - host - extra - cultures - delivered;
      if (finished) a.fill(0);
      else {
        a[2] += enter - out;
        a[1] += a[0] * move - enter;
        a[0] *= 1 - move;
      }
    }
    if (d.active.length) d.active = d.active.filter(b => sum(b.stages) > 0);
  }

  // Representative roles, not lactase genotypes. Genus-only cases are explicitly
  // coarse scenarios; don't transfer a template's trait to other named species.
  function role(name) {
    if (name === "Bifidobacterium" || /^Bifidobacterium (longum|adolescentis|bifidum|breve|animalis|pseudocatenulatum)$/.test(name)) return "bifido";
    if ([starters[0], "Lactococcus lactis", "Lactobacillus acidophilus"].includes(name)) return "lactic";
    if (["Bacteroides", "Bacteroides uniformis", "Bacteroides thetaiotaomicron"].includes(name)) return "mixed";
    return "";
  }

  function snapshot(d, nodes, consumers) {
    const upstream = d.active.reduce((n, b) => n + (b.stages[0] + b.stages[1]) * b.grams + b.residual, 0);
    const stock = sum(nodes.map(s => s.lactose));
    const error = d.ingested - upstream - d.digested - stock - d.fermented - d.passed;
    d.peakError = Math.max(d.peakError, Math.abs(error));
    if (!(d.peakError < 1e-8 * Math.max(1, d.ingested))) throw Error("Unbalanced lactose");
    const {active, servings, activity, ...totals} = d;
    return {...totals, upstream, stock, activity: [...activity], consumers,
      last: servings.at(-1) || null, count: servings.length,
      rate: sum(nodes.map(s => s.fermented)), water: sum(nodes.map(s => s.retainedWater)),
      breathH: sum(nodes.map(s => s.breathH)), breathM: sum(nodes.map(s => s.breathM)),
      distension: sum(nodes.map(s => s.distension)) / nodes.length};
  }

  function challenge(grams) {
    return [["milk", 95], ["milk", 10], ["free", 10], ["live", 10]].map(([food, lactase]) =>
      ({food, grams: food === "free" ? 0 : grams, lactase}));
  }
  return {carbonPerGram, foods, starters, empty, serve, release, role, snapshot, challenge};
})();

if (typeof module !== "undefined") module.exports = Dairy;
