"use strict";

globalThis.LongevityView = (() => {
  const $ = id => document.getElementById(id);
  const {keys, acids, patterns, genera} = Longevity;
  const colors = ["#f7ba6a", "#6fc4ff", "#58e6bb", "#f18ca1", "#d3e78b"];
  const labels = {inner: "Inner mucus", junction: "Junction integrity", permeability: "Permeability",
    background: "Background drive", inflammation: "Inflammation", treg: "Treg", bileSignal: "Bile input to Treg"};
  const sliders = ["repair", "tone", "spectrum"];
  const checks = ["signal", "unresolved"];
  const fixed = n => n > 0 && n < 0.0005 ? "<0.001" : n.toFixed(3);
  const share = n => `${n.toFixed(2)}%`;

  function trace(points) {
    const hi = Math.max(...points), lo = Math.min(...points);
    const y = v => 24 - 21 * (v - lo) / Math.max(0.001, hi - lo);
    const path = points.map((v, i) => `${200 * i / (points.length - 1 || 1)},${y(v)}`).join(" ");
    return `<svg viewBox="0 0 200 28" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="${path}" vector-effect="non-scaling-stroke"></polyline>
      <circle cx="${points.length === 1 ? 0 : 200}" cy="${y(points.at(-1))}" r="2" fill="currentColor"></circle></svg>`;
  }

  return class LongevityView {
    constructor(advance, compare) {
      const menu = $("age-community");
      for (const [key, p] of Object.entries(patterns)) menu.add(new Option(p.label, key));
      menu.onchange = () => this.set({community: menu.value});
      for (const key of sliders) {
        const control = $(`age-${key}`);
        control.oninput = () => this.set({[key]: +control.value});
      }
      for (const key of checks) $(`age-${key}`).onchange = e => this.set({[key]: e.target.checked});
      $("age-reset").onclick = () => this.set(Longevity.defaults);
      $("age-step").onclick = () => advance(1);
      $("age-six").onclick = () => advance(6);
      $("age-day").onclick = () => advance(24);
      $("age-host").onclick = () => compare("host");
      $("age-ecology").onclick = () => compare("ecology");
      $("age-all").onclick = () => this.select(null);
      this.rows = Colon.regions.map((name, i) => {
        const row = document.createElement("button");
        row.innerHTML = `<span>${name}</span><span class="age-stack" aria-hidden="true"></span><b></b>`;
        row.onclick = () => this.select(this.region === i ? null : i);
        $("age-regions").append(row);
        return row;
      });
    }
    reset(model) {
      this.model = model;
      this.region = null;
      this.starts = {};
      for (const s of model.catalog.present) {
        const name = Longevity.genus(s.name);
        if (genera.includes(name)) this.starts[name] = (this.starts[name] || 0) + s.base;
      }
      $("age-unresolved-label").hidden = !!model.colon.seed[5];
      this.controls();
    }
    select(i) {
      this.region = i;
      this.draw();
    }
    set(change) {
      const {colon} = this.model;
      colon.longevity = Longevity.settings({...colon.longevity, ...change});
      this.controls();
    }
    controls() {
      const {colon, current} = this.model, options = colon.longevity;
      $("age-community").value = options.community;
      for (const key of sliders) {
        const control = $(`age-${key}`);
        control.value = options[key];
        control.style.setProperty("--fill", `${options[key]}%`);
        control.parentElement.querySelector("output").textContent = options[key];
      }
      for (const key of checks) $(`age-${key}`).checked = options[key];
      const targets = patterns[options.community].genera;
      const present = targets.filter(g => this.starts[g]);
      $("age-pattern").textContent = !targets.length ? "Use the current food competition rules." :
        present.length ? `Favors ${present.join(", ")} among existing residents.` : "None of these genera are represented.";
      $("age-changes").textContent = Object.keys(options).some(k => options[k] !== current.longevity[k]) ?
        "Settings changed. Advance time to see the response." : "Settings apply to the main run. Time is paused.";
      const pattern = patterns[options.community === "usual" ? "m116" : options.community];
      $("age-design").textContent = `Test levels: repair ${options.repair || 60}, background ${options.tone || 60}; ` +
        `${pattern.label} shift, LCA spread ${options.spectrum || 80}. Nonzero settings replace these example levels.`;
    }
    draw() {
      this.controls();
      const {current: f, history, colon} = this.model;
      const i = this.region, site = i == null ? f.bile : f.nodes[i];
      const place = Colon.regions[i] || "Whole colon";
      $("age-source").textContent = colon.seed[5] ? "Primary bile arrives with meals. The mapped bile guild produces secondary bile." :
        f.longevity.unresolved ? "Unobserved conversion is assumed, not detected. No taxa have been added." :
          "No mapped bile guild. The initial secondary stock can travel and change form, but is not replenished unless you assume unobserved conversion.";
      $("age-all").setAttribute("aria-pressed", String(i == null));
      const totals = [["Primary", fixed(site.primaryBile)], ["Secondary", fixed(site.secondaryBile)],
        ["Formed / h", fixed(site.bileMade)], ["Effective types", site.bileDiversity ? site.bileDiversity.toFixed(2) : "No pool"]];
      $("age-totals").innerHTML = totals.map(([label, value]) => `<span>${label}<b>${value}</b></span>`).join("");
      const high = Math.max(1e-9, ...f.nodes.map(s => s.secondaryBile));
      this.rows.forEach((row, j) => {
        const node = f.nodes[j];
        row.setAttribute("aria-pressed", String(i === j));
        row.querySelector(".age-stack").innerHTML = keys.map((k, n) =>
          `<i style="width:${100 * node[k] / high}%;background:${colors[n]}"></i>`).join("");
        row.querySelector("b").textContent = fixed(node.secondaryBile);
      });
      $("age-acids").innerHTML = keys.map((k, n) => `<div style="--acid:${colors[n]}">
        <span>${acids[k]}</span><b>${fixed(site[k])}</b>
        <span>${site.bileDiversity ? share(100 * site[k] / site.secondaryBile) : "No pool"}</span></div>`).join("");
      $("age-place").textContent = place;
      $("age-period").textContent = history.length < 2 ? "Advance time to build a history." :
        `h${history[0].hour} to h${f.hour}. Each line has its own scale. ${i == null ? "Regional means." : "Local readings."}`;
      $("age-trends").innerHTML = Object.entries(labels).map(([key, label]) => {
        const points = history.map(frame => i == null ? frame.nodes.reduce((n, v) => n + v[key], 0) / frame.nodes.length : frame.nodes[i][key]);
        return `<div><span>${label}</span>${trace(points)}<b>${points.at(-1).toFixed(4)}</b></div>`;
      }).join("");
      $("age-genera").innerHTML = `<div><span>Genus</span><span>Start</span><span>Now</span></div>` + genera.map(g =>
        `<div><i>${g}</i>${this.starts[g] ? `<span>${share(this.starts[g])}</span><b>${share(f.genera[g])}</b>` :
          `<span class="age-absent">Not represented</span>`}</div>`).join("");
    }
  };
})();
