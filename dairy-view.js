"use strict";

globalThis.DairyView = (() => {
  const $ = id => document.getElementById(id);
  const colors = ["#62e1bf", "#f8bd71", "#77b6ff", "#ef94b5", "#9ab0bf"];
  const charts = {
    sugar: [["stock", "In colon"], ["rate", "Used"], ["inflow", "Arrived"]],
    gas: [["breathH", "Hydrogen"], ["breathM", "Methane"]],
    acid: [["lactate", "Lactate"], ["acetate", "Acetate"], ["butyrate", "Butyrate"]],
    load: [["water", "Water retained"], ["distension", "Distension"]],
    host: [["il10", "IL-10"], ["treg", "Treg"], ["junction", "Junction integrity"]],
    innate: [["tnf", "TNF-alpha"], ["il6", "IL-6"], ["il1", "IL-1 beta"]]
  };
  const signals = {bifidoSignal: "Bifido activity signal", treg: "Treg", il10: "IL-10", junction: "Junction integrity",
    iga: "Secretory IgA", antigen: "Antigen exposure", tnf: "TNF-alpha", il6: "IL-6", il1: "IL-1 beta", inflammation: "Inflammation"};
  const grams = n => `${n.toFixed(2)} g`;
  const values = pairs => pairs.map(([name, value]) => `<span>${name}<b>${value}</b></span>`).join("");
  const bar = (label, value, share, color) =>
    `<div class="dairy-bar" style="--ink-bar:${color};--amount:${100 * Math.min(1, share)}%">
      <span>${label}</span><b>${value}</b></div>`;
  const mean = (f, key) => f.nodes.reduce((n, s) => n + s[key], 0) / f.nodes.length;

  function history(model) {
    const canvas = $("dairy-plot"), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(2, devicePixelRatio);
    canvas.width = w * scale;
    canvas.height = h * scale;
    const c = canvas.getContext("2d");
    c.scale(scale, scale);
    const kind = $("dairy-metric").value, series = charts[kind];
    const frames = model.history.slice(-25);
    const curves = series.map(([key]) => frames.map(f => f.dairy[key] ?? mean(f, key)));
    const max = Math.max(0.001, ...curves.flat());
    const x = i => 48 + (w - 62) * i / Math.max(1, frames.length - 1);
    const y = n => h - 24 - (h - 36) * n / max;
    c.font = '11px "Cascadia Mono", monospace';
    c.fillStyle = "#a5bdcb";
    for (let i = 0; i <= 4; i++) {
      const v = i * max / 4;
      c.strokeStyle = "#293c4b";
      c.beginPath(); c.moveTo(x(0), y(v)); c.lineTo(w - 12, y(v)); c.stroke();
      c.fillText(v.toFixed(max < 1 ? 3 : 2), 0, y(v) + 3);
    }
    for (const s of model.colon.upper.dairy.servings) {
      if (s.hour < frames[0].hour) continue;
      c.fillStyle = "#f5da8e80";
      c.fillRect(x(s.hour - frames[0].hour), 6, 2, h - 30);
    }
    c.fillStyle = "#a5bdcb";
    c.fillText(`h${frames[0].hour}`, x(0), h - 4);
    c.textAlign = "right"; c.fillText("Now", w - 12, h - 4);
    $("dairy-key").innerHTML = series.map(([, name], i) => {
      const points = curves[i];
      c.strokeStyle = c.fillStyle = colors[i];
      c.lineWidth = 2;
      c.setLineDash([[], [7, 3], [2, 3]][i]);
      c.beginPath();
      points.forEach((v, j) => c.lineTo(x(j), y(v)));
      c.stroke();
      c.beginPath(); c.arc(x(points.length - 1), y(points.at(-1)), 3, 0, Math.PI * 2); c.fill();
      return `<span style="color:${colors[i]}">${name} <b>${points.at(-1).toFixed(3)}</b></span>`;
    }).join("");
    const caption = {sugar: "Grams in the colon; grams used and delivered in each hour.",
      gas: "Whole-colon breath indices, including background fermentation. Not a clinical test.",
      load: "Hourly water spared from absorption (sum) and distension (mean), in model units."};
    $("dairy-caption").textContent = (caption[kind] || "Mean of four regions, in model units.") +
      " Gold lines mark servings. The fluid and host response follow the previous hour's uptake.";
  }

  return class DairyView {
    constructor(advance, compare) {
      const food = $("dairy-food"), dose = $("dairy-dose"), lactase = $("dairy-lactase");
      for (const [id, [label]] of Object.entries(Dairy.foods)) food.add(new Option(label, id));
      Colon.regions.forEach((region, i) => $("immune-region").add(new Option(region, i)));
      for (const input of [dose, lactase]) input.oninput = () => {
        input.style.setProperty("--fill", `${100 * input.value / input.max}%`);
        input.parentElement.querySelector("output").textContent = input.value + (input === dose ? " g" : "%");
      };
      food.onchange = () => {
        dose.value = Dairy.foods[food.value][1];
        dose.disabled = food.value === "free";
        dose.oninput();
      };
      $("dairy-serve").onclick = () => {
        this.model.serveDairy({food: food.value, grams: +dose.value, lactase: +lactase.value, supplement: $("dairy-extra").checked});
        advance(1);
      };
      $("dairy-step").onclick = () => advance(1);
      $("dairy-six").onclick = () => advance(6);
      $("dairy-day").onclick = () => advance(24);
      $("dairy-compare").onclick = () => compare(+dose.value || 12);
      $("dairy-metric").onchange = () => history(this.model);
      $("immune-region").onchange = () => this.draw();
      $("bifido-response").onchange = e => { this.model.colon.bifidoResponse = Number(e.target.checked); };
      new ResizeObserver(() => history(this.model)).observe($("dairy-plot"));
    }
    reset(model) {
      this.model = model;
      $("bifido-response").checked = !!model.colon.bifidoResponse;
      $("dairy-food").value = "milk";
      $("dairy-food").onchange();
      $("dairy-lactase").value = 10;
      $("dairy-lactase").oninput();
      $("dairy-extra").checked = false;
      $("immune-region").value = "0";
      $("dairy-metric").value = "sugar";
    }
    draw() {
      const model = this.model, f = model.current, d = f.dairy, last = d.last;
      $("dairy-last").textContent = last ?
        `Last: ${Dairy.foods[last.food][0]}, ${last.grams} g at h${last.hour} / ${last.lactase}% lactase${last.supplement ? " + supplement" : ""}.` :
        "No serving yet. Try milk, then advance 6 h.";
      $("dairy-total").textContent = `${grams(d.ingested)} / ${d.count} served`;
      const parts = [["digested", "Digested"], ["upstream", "In transit"], ["stock", "In colon"], ["fermented", "Fermented"], ["passed", "Unfermented out"]];
      $("dairy-balance").innerHTML = `<div>${parts.map(([key], i) =>
        `<i style="background:${colors[i]};width:${100 * d[key] / (d.ingested || 1)}%"></i>`).join("")}</div>` +
        `<div class="study-values">${values(parts.map(([key, label], i) =>
          [`<span style="color:${colors[i]}">${label}</span>`, grams(d[key])]))}</div>`;
      $("dairy-split").textContent = `All servings: host ${grams(d.host)}, supplement ${grams(d.supplement)}, yogurt cultures ${grams(d.cultures)}. ${grams(d.delivered)} reached the colon.`;
      history(model);
      const high = Math.max(0.1, ...f.nodes.map(s => s.lactose));
      $("dairy-regions").innerHTML = f.nodes.map((s, i) =>
        `<div>${bar(Colon.regions[i], grams(s.lactose), s.lactose / high, colors[2])}
          <p>Used ${grams(s.fermented)} / h &middot; pH ${s.ph.toFixed(2)}<br>Lactate ${s.lactate.toFixed(3)} &middot; Gas ${(100 * s.gas).toFixed(1)}%</p></div>`).join("");
      const stool = model.colon.passage.recent[0];
      $("dairy-gases").innerHTML = values([["Breath H2", d.breathH.toFixed(3)], ["Breath CH4", d.breathM.toFixed(3)],
        ["Dissolved CO2 (mean)", mean(f, "co2").toFixed(3)], ["Water retained / h", d.water.toFixed(3)],
        ["Distension", d.distension.toFixed(3)], ["Last stool water", stool ? `${(100 * stool.wet).toFixed(1)}% (h${stool.time})` : "No stool yet"]]);
      $("dairy-consumers").innerHTML = [...d.consumers].sort((a, b) => b.grams - a.grams).filter(c => c.grams >= 0.0005)
        .map(c => bar(model.catalog.species[c.id].name, `${c.grams.toFixed(3)} g / ${Math.round(100 * c.adaptation)}% adapted`, c.grams / d.rate, colors[0])).join("") ||
        "<p>No uptake above the display threshold.</p>";
      $("dairy-starters").innerHTML = Dairy.starters.map((name, i) =>
        bar(name, d.activity[i].toFixed(3), d.activity[i], colors[1])).join("");
      const site = f.nodes[+$("immune-region").value];
      $("immune-readings").innerHTML = Object.entries(signals).map(([key, name], i) =>
        bar(name, site[key].toFixed(4), site[key], colors[i < 5 ? 0 : 3])).join("");
      $("age-genera").innerHTML = values(["Bifidobacterium", "Faecalibacterium"].map(genus => {
        const members = model.catalog.present.filter(s => s.name.split(/[ _]/)[0] === genus);
        const share = members.reduce((n, s) => n + f.shares[s.id], 0);
        return [`${genus} in this run`, members.length ? `${share.toFixed(2)}%` : "Not represented"];
      }));
    }
  };
})();
