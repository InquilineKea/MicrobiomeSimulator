"use strict";

globalThis.StudyView = (() => {
  const $ = id => document.getElementById(id);
  const colors = ["#5ce5bd", "#70aaff", "#f4bd62", "#fa8d90", "#b6a5ef", "#a1cb79", "#547387"];
  const percent = v => v == null ? "n/a" : `${(100 * v).toFixed(1)}%`;
  const number = n => n == null ? "n/a" : n.toFixed(3);
  const label = pair => `#${pair.id} / h${pair.time} / ${pair.source}`;
  function download(name, csv) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv"}));
    a.download = `MicrobiomeSimulator-simulated-${name}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  function composition(series) {
    const samples = series.samples, marker = $("series-marker").value;
    const yeast = marker === "26S";
    $("series-note").textContent = yeast ?
      "Illustrative yeast community only. Signal units are not fungal biomass or inferences from the workbook." :
      "Bacterial and archaeal genus reads. Model mass is the pre-draw sampling weight, not a cell count. Starting shares are context, not a 16S assay.";
    $("series-empty").hidden = !!samples.length;
    $("series-download").disabled = $("series-data").hidden = !samples.length;
    if (!samples.length) return;
    const metrics = samples.map(pair => Study.metrics(pair, marker)), totals = new Map();
    for (const m of metrics) for (const [k, v] of Object.entries(m.shares)) totals.set(k, (totals.get(k) || 0) + v);
    const top = [...totals.keys()].sort((a, b) => totals.get(b) - totals.get(a)).slice(0, 6);
    const labels = [...top];
    if (top.length < totals.size) labels.push("Other");
    const key = $("series-key"), plot = $("series-chart");
    key.replaceChildren();
    labels.forEach((name, i) => {
      const el = document.createElement("span");
      el.style.setProperty("--swatch", colors[i]);
      el.textContent = name;
      key.append(el);
    });
    plot.replaceChildren();
    samples.forEach((pair, index) => {
      const bar = document.createElement("button"), m = metrics[index];
      bar.type = "button";
      bar.title = label(pair);
      bar.setAttribute("aria-label", label(pair));
      const stack = document.createElement("span");
      let rest = m.reads ? 1 : 0;
      labels.forEach((k, i) => {
        const v = i === top.length ? Math.max(0, rest) : m.shares[k] || 0;
        rest -= v;
        if (!v) return;
        const segment = document.createElement("i");
        segment.style.height = `${100 * v}%`;
        segment.style.background = colors[i];
        segment.title = `${label(pair)} / ${k} ${percent(v)}`;
        stack.append(segment);
      });
      const material = document.createElement("b"), stamp = document.createElement("time");
      material.textContent = {liquid: "Liquid", mucus: "Mucus", stool: "Stool"}[pair.site];
      stamp.textContent = `h${pair.time}`;
      bar.append(stack, material, stamp, `#${pair.id}`);
      bar.onclick = () => { $("series-inspect").value = index; inspect(series); };
      plot.append(bar);
    });
    inspect(series);
  }

  function inspect(series) {
    const marker = $("series-marker").value, yeast = marker === "26S";
    const index = +$("series-inspect").value, pair = series.samples[index];
    const reference = series.samples[+$("series-ref").value];
    const m = Study.metrics(pair, marker), base = Study.metrics(reference, marker);
    [...$("series-chart").children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === index)));
    const stats = [["Reads", m.reads.toLocaleString("en-US")], ["Richness", m.richness], ["Shannon", number(m.shannon)],
      ["Simpson (1-D)", number(m.simpson)], ["Bray-Curtis", number(Study.bray(m, base))],
      [yeast ? "Yeast signal" : "Model mass", number(m.signal)]];
    $("series-metrics").innerHTML = stats.map(([k, v]) => `<span>${k}<b>${v}</b></span>`).join("");
    const columns = ["Genus", "Reads", "Read share", "Reference", yeast ? "Signal" : "Model mass"];
    if (!yeast) columns.push(series.model.sample ? "Workbook start" : "Classic start");
    $("series-head").innerHTML = `<tr>${columns.map(k => `<th scope="col">${k}</th>`).join("")}</tr>`;
    const rows = $("series-body");
    rows.replaceChildren();
    const counts = new Map(pair[marker].entries.map(r => [r.label, r.value]));
    const keys = new Set([...Object.keys(pair.signals[marker]), ...Object.keys(base.shares)]);
    for (const name of [...keys].sort((a, b) => (m.shares[b] || 0) - (m.shares[a] || 0))) {
      const tr = document.createElement("tr");
      const values = [name, counts.get(name) || 0, percent(m.reads ? m.shares[name] || 0 : null),
        percent(base.reads ? base.shares[name] || 0 : null), number(pair.signals[marker][name])];
      if (!yeast) values.push(percent(series.baseline.get(name)));
      for (const value of values) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      }
      rows.append(tr);
    }
  }

  class Trials {
    constructor() {
      this.cards = ["A", "B", "C", "D"].map((name, i) => {
        const card = document.createElement("article");
        card.style.setProperty("--arm", colors[i]);
        card.innerHTML = `<h2>Scenario ${name}</h2>
          <div class="arm-food"></div>
          <label>Diet<select aria-label="Scenario ${name} diet"></select></label>
          <label>Transit<select aria-label="Scenario ${name} transit"></select></label>
          <div class="arm-results"></div>`;
        const [diet, transit] = card.querySelectorAll("select");
        for (const key of ["Current inputs", ...Object.keys(Gut.presets)]) diet.add(new Option(key, key));
        for (const key of Object.keys(Colon.transit)) transit.add(new Option(key, key));
        $("trial-arms").append(card);
        return {card, diet, transit, results: card.querySelector(".arm-results")};
      });
      for (let g = 0.5; g <= 40; g += 0.5) $("trial-dose").add(new Option(`${g} g`, g));
      $("trial-dose").onchange = () => this.configure("dairy", +$("trial-dose").value);
      $("trial-kind").onchange = () => this.configure($("trial-kind").value);
      for (const [k, name] of Object.entries(Study.measures)) $("trial-metric").add(new Option(name, k));
      $("trial-metric").onchange = $("trial-hour").oninput = () => this.draw();
      $("trial-start").onclick = () => this.start();
      $("trial-pause").onclick = () => this.toggle(!this.running);
      $("trial-download").onclick = () => download(`comparison-h${this.job.start}`, this.job.export());
      new ResizeObserver(() => this.draw()).observe($("trial-plot"));
    }
    reset(model) {
      this.toggle(false);
      this.job = null;
      this.model = model;
      this.initialTransit = model.colon.transit;
      this.cards.forEach(({diet, transit}, i) => {
        diet.value = ["Current inputs", "Mediterranean", "High fiber / butyrate", "Current inputs"][i];
        transit.value = model.colon.transit;
      });
      this.configure("diet");
    }
    configure(kind, grams = 12) {
      this.toggle(false);
      this.job = null;
      this.kind = kind;
      const matched = kind !== "diet";
      $("trial-kind").value = kind;
      $("trial-dose-label").hidden = kind !== "dairy";
      $("trial-dose").value = grams;
      $("trial-arms").classList.toggle("four", matched);
      $("trial-metric").value = {diet: "butyrate", dairy: "stock", host: "inflammation", ecology: "bileDiversity"}[kind];
      if (matched) $("trial-length").value = "24";
      this.cards.forEach(({card, diet, transit}, i) => {
        card.hidden = i === 3 && !matched;
        diet.parentElement.hidden = transit.parentElement.hidden = matched;
        card.querySelector(".arm-food").hidden = !matched;
      });
      this.draw();
    }
    scenarios() {
      if (this.kind === "diet") return this.cards.slice(0, 3).map(({diet, transit}) =>
        ({diet: diet.value, transit: transit.value}));
      if (this.kind === "dairy") return Dairy.challenge(+$("trial-dose").value).map(serving => ({
        serving, title: `${Dairy.foods[serving.food][0]} / ${serving.grams} g lactose / ${serving.lactase}% lactase`
      }));
      return Longevity.contrast(this.kind, this.model.colon.longevity);
    }
    start() {
      this.toggle(false);
      this.configs = this.scenarios();
      this.job = new Study.Comparison(this.model, this.configs, +$("trial-length").value);
      $("trial-hour").value = 0;
      this.toggle(true);
    }
    toggle(running) {
      cancelAnimationFrame(this.frame);
      this.running = running;
      if (running) this.frame = requestAnimationFrame(() => this.run());
      this.draw();
    }
    run() {
      if (!this.running) return;
      try {
        // All arms complete one common hour before displaying any result.
        this.job.step();
        if (this.job.elapsed === this.job.hours) this.toggle(false);
        else {
          if (this.job.elapsed % 3 === 0) this.draw();
          this.frame = requestAnimationFrame(() => this.run());
        }
      } catch (error) {
        this.running = false;
        this.job = null;
        this.draw();
        $("trial-status").textContent = `Comparison stopped: ${error.message}. Main run unchanged.`;
      }
    }
    draw() {
      if (!this.model || !this.kind) return;
      const job = this.job, field = $("trial-hour"), metric = $("trial-metric").value;
      const done = job && job.elapsed === job.hours;
      $("trial-pause").disabled = !job || done;
      $("trial-pause").textContent = job && !done && !this.running ? "Resume" : "Pause";
      $("trial-start").textContent = job ? "New comparison" : "Start comparison";
      $("trial-start").disabled = this.running;
      $("trial-length").disabled = this.running;
      $("trial-kind").disabled = $("trial-dose").disabled = this.running;
      $("trial-download").disabled = !job;
      field.disabled = !job?.elapsed || this.running;
      field.max = job?.elapsed || 1;
      if (job && (this.running || this.wasRunning)) field.value = job.elapsed;
      this.wasRunning = this.running;
      const i = +field.value;
      $("trial-time").textContent = job ? `+${i} h` : "";
      const scheduled = this.model?.colon.upper;
      if (!job && this.model && this.initialTransit !== this.model.colon.transit) {
        this.initialTransit = this.model.colon.transit;
        for (const card of this.cards) card.transit.value = this.initialTransit;
      }
      $("trial-status").textContent = job ?
        `${done ? "Complete" : this.running ? "Running" : "Paused"} / ${job.elapsed} of ${job.hours} h / started at h${job.start}` :
        "Start to compare on a shared scale. A is the reference.";
      const configs = job ? this.configs : this.scenarios();
      const scenario = configs[0].longevity;
      const source = this.model.colon.seed[5] ? "Mapped bile guild." : scenario?.unresolved ?
        "Unobserved bile conversion assumed." : "No mapped conversion; only residual secondary bile is available.";
      $("trial-note").textContent = scenario ?
        `Same starting community, diet, transit and accumulated history. ${source} ` +
        (this.kind === "host" ? "B changes repair, C changes inflammatory background, D changes both." :
          "B changes food competition, C redistributes LCA, D changes both.") +
        " Settings are illustrative indices, not ages or lifespan estimates." :
        this.kind === "dairy" ?
        "Four copies of this run, one serving each without supplemental lactase. Same background meals, prior servings and transit. Compare B with D at equal lactose. C adds no lactose. Changing the setup clears this comparison." :
        "Starts three copies at the same hour. Changing the experiment clears this comparison. " +
        (scheduled?.automatic && scheduled.schedule.some(h => h >= 0) ?
          "Pending meals are retained. Changes apply to future meals." :
          "Automatic meals are off. Enable a meal schedule in Colon to compare future diets.");
      const highlights = {
        host: ["inner", "junction", "permeability", "background"],
        ecology: ["secondaryBile", "isoalloLca", "Bifidobacterium", "treg"],
        dairy: ["delivered", "fermented", "breathH", "distension"],
        diet: ["biomass", "diversity", "butyrate", "evacuations"]
      };
      this.cards.forEach(({card, diet, transit, results}, n) => {
        diet.disabled = transit.disabled = this.running;
        card.querySelector(".arm-food").textContent = configs[n]?.title || "";
        const arm = job?.arms[n];
        if (!arm) { results.replaceChildren(); return; }
        const row = arm.rows[i], delta = Number((row[metric] - job.arms[0].rows[i][metric]).toFixed(3));
        results.innerHTML = `<small>${arm.diet} / ${arm.transit} / h${row.hour}</small>
          <strong>${number(row[metric])}</strong> ${Study.measures[metric]}
          <p>${n ? `${delta > 0 ? "+" : ""}${number(delta)} vs A` : "Reference"}</p>
          <div class="study-values">${highlights[this.kind].map(k =>
            `<span>${Study.measures[k]}<b>${row[k].toFixed(scenario ? 3 : k === "evacuations" ? 0 : 2)}</b></span>`).join("")}</div>`;
      });
      const canvas = $("trial-plot"), w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(2, devicePixelRatio);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const c = canvas.getContext("2d");
      c.scale(scale, scale);
      const samples = job?.arms.flatMap(a => a.rows.map(r => r[metric])) || [0, 1];
      const low = Math.min(...samples), high = Math.max(...samples);
      const range = Math.max(0.001, high - low);
      const x = hour => 63 + (w - 87) * hour / (job?.elapsed || 1);
      const y = v => h - 30 - (v - low) * (h - 50) / range;
      c.font = '11px "Cascadia Mono", monospace';
      c.fillStyle = "#b4c8df"; c.strokeStyle = "#294051";
      for (let k = 0; k <= 4; k++) {
        const v = low + k * range / 4;
        c.beginPath(); c.moveTo(60, y(v)); c.lineTo(w - 20, y(v)); c.stroke();
        if (job) c.fillText(v.toFixed(3), 0, y(v) + 4);
      }
      if (!job) return;
      c.fillText("+0 h", 56, h - 6);
      c.textAlign = "right"; c.fillText(`+${job.elapsed} h`, w - 15, h - 6);
      c.strokeStyle = "#d8ebfb88"; c.beginPath(); c.moveTo(x(i), 8); c.lineTo(x(i), h - 24); c.stroke();
      job.arms.forEach((arm, n) => {
        c.strokeStyle = c.fillStyle = colors[n];
        c.setLineDash([[], [7, 3], [2, 3], [10, 3, 2, 3]][n]);
        c.lineWidth = 2.3; c.beginPath();
        arm.rows.forEach((r, j) => c.lineTo(x(j), y(r[metric])));
        c.stroke();
        c.beginPath(); c.arc(x(i), y(arm.rows[i][metric]), 4, 0, 2 * Math.PI); c.fill();
      });
    }
  }

  return class Lab {
    constructor(model, advance) {
      this.trials = new Trials();
      const compare = (kind, grams) => {
        this.trials.configure(kind, grams);
        this.mode("compare");
        this.trials.start();
        $("lab").scrollIntoView();
      };
      this.dairy = new DairyView(advance, grams => compare("dairy", grams));
      this.longevity = new LongevityView(advance, compare);
      this.reset(model);
      Colon.regions.forEach((name, i) => $("series-region").add(new Option(name, i)));
      $("series-site").onchange = () => this.refresh();
      $("series-marker").onchange = () => composition(this.series);
      $("series-ref").onchange = $("series-inspect").onchange = () => inspect(this.series);
      $("series-auto").onchange = () => {
        this.series.start = this.series.model.hour;
        this.series.auto = $("series-auto").value;
        $("series-message").textContent = this.series.auto === "exit" ? "Saving a stool pair at each new evacuation." :
          +this.series.auto ? "Recording selected material as the main clock advances. Unchanged stool is skipped." :
          "Auto-collection is off.";
      };
      $("series-take").onclick = () => {
        const n = this.series.collect(this.settings());
        $("series-message").textContent = n ? `Saved ${n} simulated ${n === 1 ? "pair" : "pairs"}.` : "No evacuation yet.";
        this.refresh();
      };
      $("series-day").onclick = () => {
        const before = this.series.samples.length;
        advance(24);
        $("series-message").textContent = `Advanced the main run by 24 h. Saved ${this.series.samples.length - before} new pairs.`;
      };
      $("series-download").onclick = () => {
        const marker = $("series-marker").value;
        download(`series-${marker}-h${this.series.model.hour}`, this.series.export(marker));
      };
      $("lab-samples").onclick = () => this.mode("samples");
      $("lab-runs").onclick = () => this.mode("compare");
      $("lab-dairy").onclick = () => this.mode("dairy");
      $("lab-longevity").onclick = () => this.mode("longevity");
      $("open-longevity").onclick = () => {
        this.mode("longevity");
        $("lab").scrollIntoView();
      };
    }
    mode(tab) {
      if (tab !== "compare" && this.trials.running) this.trials.toggle(false);
      for (const [key, section, button] of [["samples", "series", "samples"], ["compare", "comparison", "runs"],
        ["dairy", "dairy", "dairy"], ["longevity", "longevity", "longevity"]]) {
        $(`${section}-panel`).hidden = tab !== key;
        $(`lab-${button}`).setAttribute("aria-pressed", String(tab === key));
      }
      this.refresh();
    }
    settings() {
      return {site: $("series-site").value, region: +$("series-region").value, depth: +$("series-depth").value};
    }
    reset(model) {
      this.trials.reset(model);
      this.dairy.reset(model);
      this.longevity.reset(model);
      this.series = new Study.Series(model);
      for (const id of ["series-ref", "series-inspect"]) $(id).replaceChildren();
      $("series-auto").value = "0";
      $("series-site").value = "liquid";
      $("series-message").textContent = "Collect both markers at once. Repeated draws include sampling variability.";
      composition(this.series);
    }
    refresh() {
      const {model, samples} = this.series;
      if (!$("comparison-panel").hidden) this.trials.draw();
      if (!$("dairy-panel").hidden) this.dairy.draw();
      if (!$("longevity-panel").hidden) this.longevity.draw();
      $("lab-run").textContent = `${model.sample ? `${model.sample} / ${model.rank}` : "Classic"} / main run paused at hour ${model.hour}`;
      const stool = $("series-site").value === "stool";
      $("series-location").hidden = stool;
      $("series-take").disabled = stool && !model.system.lastStool;
      $("series-take").textContent = stool && !model.system.lastStool ? "Awaiting evacuation" :
        $("series-site").value === "all" ? "Collect available" : "Collect pair";
      const pick = $("series-inspect");
      if (pick.length !== samples.length) {
        for (let i = pick.length; i < samples.length; i++) {
          for (const el of [pick, $("series-ref")]) el.add(new Option(label(samples[i]), i));
        }
        pick.value = samples.length - 1;
        composition(this.series);
        $("series-chart").scrollLeft = $("series-chart").scrollWidth;
      }
    }
  };
})();
