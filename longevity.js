"use strict";

// Scenario controls, not chronological ages, participant profiles or strain calls.
const Longevity = (() => {
  const defaults = Object.freeze({community: "usual", repair: 0, tone: 0, spectrum: 0, unresolved: false, signal: true});
  const patterns = {
    usual: {label: "No shift", genera: []},
    m116: {label: "M116-inspired", genera: ["Bifidobacterium", "Faecalibacterium"]},
    italy: {label: "Italian cohort-inspired", genera: ["Bifidobacterium", "Akkermansia", "Christensenella"]}
  };
  const genera = [...new Set(Object.values(patterns).flatMap(p => p.genera))];
  const acids = {dca: "DCA", lca: "LCA", isoLca: "isoLCA", oxoLca: "3-oxoLCA", isoalloLca: "isoalloLCA"};
  const keys = Object.keys(acids);
  const genus = name => name.split(/[ _]/)[0];
  const sum = (nodes, k) => nodes.reduce((n, s) => n + s[k], 0);

  function settings(changes) {
    const next = {...defaults, ...changes};
    if (!Object.hasOwn(patterns, next.community) || typeof next.unresolved !== "boolean" ||
        typeof next.signal !== "boolean" || [next.repair, next.tone, next.spectrum].some(n => !Number.isFinite(n) || n < 0 || n > 100))
      throw RangeError("Invalid longevity scenario");
    return next;
  }

  function contrast(kind, current) {
    const host = kind === "host";
    const repair = current.repair || 60, tone = current.tone || 60;
    const community = current.community === "usual" ? "m116" : current.community;
    const spectrum = current.spectrum || 80;
    return [0, 1, 2, 3].map(i => {
      const x = i & 1, y = i & 2;
      const title = host ? `Repair stress ${x ? repair : 0} / background ${y ? tone : 0}` :
        `${patterns[x ? community : "usual"].label} / LCA spread ${y ? spectrum : 0}`;
      const factors = host ? {repair: x ? repair : 0, tone: y ? tone : 0} :
        {community: x ? community : "usual", spectrum: y ? spectrum : 0};
      return {title, longevity: {...current, ...factors}};
    });
  }

  // One secondary inventory. The total is a readout, never transported alongside
  // its components. Diversification reallocates LCA rather than creating bile.
  function secondary(p) {
    return p.dca + p.lca + p.isoLca + p.oxoLca + p.isoalloLca;
  }
  function diversity(p) {
    const total = secondary(p);
    if (total < 1e-9) return 0;
    let h = 0;
    for (const k of keys) {
      const share = p[k] / total;
      if (share > 0) h -= share * Math.log(share);
    }
    return Math.exp(h);
  }
  function transform(s, capacity, activity, dt, options, ledger) {
    const p = s.pool;
    const available = p.primaryBile / (p.primaryBile + 0.04);
    const converted = Math.min(p.primaryBile, dt * 0.88 * capacity * available);
    p.primaryBile -= converted;
    p.dca += 0.55 * 0.86 * converted;
    p.lca += 0.45 * 0.86 * converted;
    s.bileMade += 0.86 * converted;
    ledger.converted += converted;
    const moved = p.lca * (1 - Math.exp(-dt * 0.0014 * options.spectrum * activity));
    p.lca -= moved;
    p.isoLca += 0.50 * moved;
    p.oxoLca += 0.32 * moved;
    p.isoalloLca += 0.18 * moved;
    p.secondaryBile = secondary(p);
    return converted;
  }

  function summary(nodes, ledger) {
    const totals = Object.fromEntries(keys.map(k => [k, sum(nodes, k)]));
    const primaryBile = sum(nodes, "primaryBile"), secondaryBile = secondary(totals);
    const error = ledger.initial + ledger.input - ledger.out - 0.14 * ledger.converted - primaryBile - secondaryBile;
    ledger.peakError = Math.max(ledger.peakError, Math.abs(error));
    if (!(ledger.peakError < 1e-9 * (1 + ledger.input))) throw Error("Unbalanced bile inventory");
    return {...totals, primaryBile, secondaryBile, bileMade: sum(nodes, "bileMade"), bileDiversity: diversity(totals)};
  }
  return {defaults, patterns, genera, genus, acids, keys, settings, contrast, secondary, transform, summary, diversity};
})();

if (typeof module !== "undefined") module.exports = Longevity;
