"use strict";

globalThis.ColonView = (() => {
  const $ = id => document.getElementById(id);
  const { guilds, regions, transit, WIDTH, DEPTH } = Colon;
  const number = n => n.toFixed(2);
  const pct = n => `${(100 * n).toFixed(1)}%`;
  const hour = t => `${String(t % 24).padStart(2, "0")}:00`;
  const sum = a => a.reduce((s, v) => s + v, 0);
  const trends = {
    host: [["inner", "Inner mucus"], ["outer", "Outer mucus"], ["inflammation", "Inflammation"]],
    bile: [["primaryBile", "Primary"], ["secondaryBile", "Secondary"], ["bileMade", "Formed / h"]],
    derivatives: [["isoLca", "isoLCA"], ["oxoLca", "3-oxoLCA"], ["isoalloLca", "isoalloLCA"]],
    aging: [["background", "Background"], ["permeability", "Permeability"], ["inflammation", "Inflammation"]],
    regulation: [["treg", "Treg"], ["il10", "IL-10"], ["junction", "Junction integrity"]],
    cytokines: [["tnf", "TNF-alpha"], ["il1", "IL-1 beta"], ["il6", "IL-6"]],
    dairy: [["lactose", "Lactose (g)"], ["fermented", "Fermented (g in last hour)"]],
    gases: [["hydrogen", "Hydrogen"], ["co2", "Carbon dioxide"], ["methane", "Methane"]],
    scfa: [["butyrate", "Butyrate"], ["acetate", "Acetate"], ["propionate", "Propionate"]],
    biomass: [["mobile", "Lumen"], ["attached", "Attached"], ["resting", "Dormant"]],
    flow: [["flow", "Net flow / h"]],
    hydraulics: [["pressureDrop", "Mean pressure drop"], ["peakShear", "Peak wall shear"]],
    material: [["plug", "Mean plug fraction"], ["elastic", "Mean elastic stress magnitude"]],
    phases: [["liquid", "Liquid"], ["solid", "Dry solids"], ["gas", "Free gas"]],
    pockets: [["pocketStarch", "Retained starch"], ["trapped", "Trapped gas"], ["film", "Biofilm cover"]],
    colonies: [["colony", "Total cover"], ["dormant", "Resting cover"], ["film", "Matrix"]],
    respiration: [["oxygen", "Oxygen"], ["nitrate", "Nitrate"]],
    protein: [["ammonia", "Ammonia"], ["bcfa", "Branched-chain acids"], ["sulfide", "Sulfide"]]
  };
  const chemicals = {
    starch: "Resistant starch", inulin: "Inulin", pectin: "Pectin", peptides: "Peptides",
    oligo: "Oligosaccharides", acetate: "Acetate", butyrate: "Butyrate", propionate: "Propionate",
    lactate: "Lactate", succinate: "Succinate", hydrogen: "H2", co2: "CO2", methane: "CH4",
    sulfide: "H2S", ammonia: "NH3", bcfa: "Branched-chain acids", primaryBile: "Primary bile", secondaryBile: "Secondary bile",
    ...Longevity.acids
  };
  const host = {
    inner: "Inner mucus", outer: "Outer mucus", breach: "Breached sites", renewal: "Mucin renewal",
    erosion: "Mucin use", absorption: "SCFA absorption", oxidative: "Oxidative fuel use",
    oxygen: "Luminal oxygen", nitrate: "Nitrate", inflammation: "Inflammation signal",
    permeability: "Permeability", amp: "AMP signal", iga: "Secretory IgA", ros: "ROS signal",
    treg: "Treg", il10: "IL-10", junction: "Junction integrity", tnf: "TNF-alpha", il1: "IL-1 beta", il6: "IL-6",
    osmotic: "Osmotic load", distension: "Distension",
    resistance: "Bile resistance proxy", water: "Water removed / h"
  };
  const colors = ["#53e7c1", "#7abaff", "#ff8998"];
  const row = (name, value) => `<div class="row"><span>${name}</span><b>${value}</b></div>`;
  const blank = (canvas) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const d = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    const c = canvas.getContext("2d");
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, h);
    return { c, w, h };
  };
  function dot(c, x, y, rx, ry, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    c.fill();
  }
  function tag(c, label, x, y, color) {
    c.font = '600 11px "Segoe UI", sans-serif';
    c.fillStyle = "#091521db";
    c.beginPath();
    c.roundRect(x, y - 12, c.measureText(label).width + 22, 23, 6);
    c.fill();
    c.fillStyle = color;
    c.fillText(label, x + 11, y + 4);
  }
  function history(model, selected) {
    const box = blank($("local-history"));
    if (!box) return;
    const { c, w, h } = box;
    const signals = trends[$("trace").value];
    const frames = model.history;
    const n = Math.max(frames.length - 1, 1);
    const values = frames.flatMap(f => signals.map(([k]) => f.nodes[selected][k]));
    const top = Math.max(0.001, ...values), bottom = Math.min(0, ...values);
    const x = i => 45 + (w - 54) * i / n;
    const y = v => h - 21 - (h - 31) * (v - bottom) / (top - bottom);
    c.font = '11px "Segoe UI", sans-serif';
    c.fillStyle = "#91a6b9";
    c.strokeStyle = "#253747";
    for (const value of [bottom, bottom < 0 ? 0 : top / 2, top]) {
      c.fillText(value.toFixed(top - bottom < 0.1 ? 3 : 2), 0, y(value) + 3);
      c.strokeStyle = bottom < 0 && !value ? "#c1d8dd88" : "#253747";
      c.beginPath(); c.moveTo(45, y(value)); c.lineTo(w - 7, y(value)); c.stroke();
    }
    c.fillText(n > 1 ? `-${n}h` : "Start", 45, h - 4);
    c.fillText("Now", w - 28, h - 4);
    frames.forEach((f, i) => {
      if (f.hour === f.lastPulse) {
        c.fillStyle = "#ffa18c99";
        c.fillRect(x(i), 4, 2, h - 24);
      }
    });
    $("trace-key").innerHTML = signals.map(([key, label], k) => {
      c.strokeStyle = colors[k]; c.lineWidth = 2;
      c.beginPath();
      frames.forEach((f, i) => c.lineTo(x(i), y(f.nodes[selected][key])));
      c.stroke();
      const value = frames.at(-1).nodes[selected][key];
      dot(c, x(frames.length - 1), y(value), 3, 3, colors[k]);
      return `<span><b class="dot" style="background:${colors[k]}"></b>${label} ${value.toFixed(3)}</span>`;
    }).join("");
  }
  function tissue(c, w, h, s, time, oxygen, model, phase, cohort) {
    const patch = model.system.patches[s.index];
    const small = w < 550;
    const u = Math.min(1.35, w / 900 + 0.32, h / 360);
    const at = x => s.patch[Math.min(WIDTH - 1, Math.max(0, Math.floor(WIDTH * x / w)))];
    const crypt = x => Math.pow(0.5 + 0.5 * Math.cos((x / w * (small ? 4 : 8) + 0.45) * 2 * Math.PI), 5);
    const displacement = x => 0.31 * (Motility.height(patch.frames, x / w, phase) - 1);
    const wall = x => h * (0.684 + displacement(x) + 0.096 * crypt(x) + 0.009 * Math.sin(x * 0.039));
    const edge = x => h * (0.676 + displacement(x) + 0.01 * Math.sin(x * 0.039));
    const inner = x => edge(x) - h * 0.128 * at(x).inner;
    const outer = x => Math.max(h * 0.105, inner(x) - h * 0.27 * Math.min(1.25, at(x).outer));
    const paint = (curve, color, stroke) => {
      c.beginPath(); c.moveTo(-3, h);
      for (let x = -3; x <= w + 4; x += 3) c.lineTo(x, curve(x));
      c.lineTo(w + 3, h); c.fillStyle = color; c.fill();
      c.strokeStyle = stroke; c.lineWidth = 1.3; c.stroke();
    };
    const gradient = c.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, "#06111e");
    gradient.addColorStop(0.56, "#113145");
    gradient.addColorStop(1, "#502337");
    c.fillStyle = gradient; c.fillRect(0, 0, w, h);
    const surface = x => outer(w * x);
    if (!oxygen) LumenView.matrix(c, patch, w, surface, phase, 0.8);
    if (!oxygen) FlowView.vectors(c, patch, w, surface, phase, 0.31 * h);
    if (!oxygen) WallView.flakes(c, patch, phase, w, surface);
    FlowView.suspension(c, patch, phase, (x, y) => ({x: x * w, y: y * surface(x)}));
    const points = new Map();
    const visible = Currents.visible(patch, phase);
    for (const cell of cohort.cells) {
      const mass = model.mass[cell.id];
      if (!mass) continue;
      const pose = Currents.pose(cell, phase), x = pose.x * w;
      if (pose.departed || pose.region !== s.index) continue;
      const size = Math.min(77 * u, w / 10) * (0.52 + 0.56 * Math.sqrt(mass / (1 + mass))) * (cell.observer ? 0.37 : 1);
      const y = pose.attached ? outer(x) + 0.35 * (inner(x) - outer(x)) : pose.y * outer(x);
      points.set(cell.observer ? cell.uid : cell.id, {x, y, size, angle: pose.angle, carrier: pose.carrier,
        attached: pose.attached, cell});
    }
    FlowView.particles(c, patch, points, w, surface, phase);
    if (!oxygen) Microscope.exchange(c, visible, points, time, w);
    const drawCells = attached => {
      for (const p of points.values()) {
        if (!!p.attached !== attached) continue;
        Microscope.drawCell(c, model.catalog.species[p.cell.id], p.x, p.y, p.size, p.angle,
          p.cell.life?.dormant ? 0.38 : p.cell.observer ? 0.68 : 1, Individuals.look(p.cell));
      }
    };
    drawCells(false);
    if (!oxygen) Microscope.contacts(c, model.current.contacts, points, phase);
    paint(outer, "#155459bf", "#54c9bc9e");
    for (let i = 0; i < 12; i++) {
      c.beginPath();
      for (let x = 0; x < w; x += 4) {
        c.lineTo(x, inner(x) + (outer(x) - inner(x)) * (i / 12) + 3 * Math.sin(i + x * 0.08));
      }
      c.lineWidth = 0.7; c.strokeStyle = "#8fd5c84d"; c.stroke();
    }
    drawCells(true);
    paint(inner, "#1f485b", "#83dbf3bb");
    for (let x = 0; x < w; x += 4) {
      c.strokeStyle = "#6eb2c569"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x, edge(x)); c.lineTo(x + Math.sin(x) * 3, inner(x)); c.stroke();
    }
    paint(edge, "#733c55", "#e79abb");
    if (!oxygen) WallView.pulses(c, patch, phase, w, edge, outer);
    for (let x = 0, n = 0; x < w + 14; x += u * 16, n++) {
      const y = wall(x);
      const goblet = n % 7 === 2;
      c.fillStyle = goblet ? "#4f9ea8" : n % 2 ? "#b9657a" : "#c77484";
      c.beginPath(); c.roundRect(x - 7.6 * u, y, 15.2 * u, h * 0.138, 7); c.fill();
      dot(c, x, y + h * 0.096, 4.4 * u, 7 * u, "#562d53");
      if (goblet) dot(c, x, y + 11 * u, 6 * u, 10 * u, "#a3efdb");
      for (let j = -5; j < 7; j += 3) dot(c, x + j * u, y, 1, 3 * u, "#f4ab9f");
    }
    const cap = x => h * 0.932 + 6 * Math.sin(x * 0.035);
    c.beginPath();
    for (let x = 0; x <= w; x++) c.lineTo(x, cap(x));
    c.strokeStyle = "#552440"; c.lineWidth = 16; c.stroke();
    c.strokeStyle = "#d05468"; c.lineWidth = 11; c.stroke();
    for (let j = 0; j < w / 22; j++) {
      const x = (j * 23 + time * 31) % w;
      dot(c, x, cap(x), 6, 3.1, "#ff9f94");
    }
    if (oxygen) {
      const dy = h * 0.9 / DEPTH;
      s.patch.forEach((p, i) => p.oxygen.forEach((v, j) => {
        const x = w * i / WIDTH, y = j * dy;
        c.fillStyle = `rgba(${Math.round(22 + 210 * Math.sqrt(v))},${Math.round(55 + 183 * Math.sqrt(v))},214,0.71)`;
        c.fillRect(x, y, w / WIDTH - 1, dy - 1);
        c.fillStyle = "#ffffff";
        c.font = `12px Consolas, monospace`;
        if (!small || i % 2 === 0) c.fillText(number(v), x + 4, y + dy * 0.56);
      }));
      tag(c, "O2 index    0  low  /  1  high", 12, h - 20, "#c6f4ff");
    } else {
      const left = 12;
      const flow = Motility.at(patch.frames, phase)?.discharge || 0;
      tag(c, Math.abs(flow) < 0.01 ? "Lumen" : flow < 0 ? "Lumen  \u2190" : "Lumen  \u2192", left, 23, "#dcecf7");
      const a = outer(50), b = inner(50);
      if (b - a > 24) tag(c, "Outer mucus", left, (a + b) / 2, "#72eacb");
      if (edge(50) - b > 22) tag(c, "Inner mucus", left, (edge(50) + b) / 2, "#9dddfd");
      if (s.breach) tag(c, "Barrier breach", left, edge(50) - 16, "#ff9a8b");
      tag(c, "Crypts & epithelium", left, h * 0.77, "#ffd0c5");
      tag(c, "Capillaries", left, h * 0.93, "#ffc4cb");
    }
  }
  return class ColonView {
    constructor(getModel, inspect, phase, world) {
      this.get = getModel;
      this.phase = phase;
      this.index = 0;
      this.tracking = null;
      this.motion = 0;
      this.layer = 4;
      this.gradients = new GradientView(inspect, () => this.draw(this.motion));
      this.fluid = new FlowView.FluidMap($("cross-section"), () => this.draw(this.motion));
      const selectRegion = i => {
        this.tracking = null;
        this.gradients.following = null;
        this.index = i;
        world.segment(i);
        this.update();
      };
      this.lumen = world;
      world.atlas = this;
      $("passage-track").onclick = e => selectRegion(Math.min(3, Math.floor(4 * e.offsetX / e.target.clientWidth)));
      this.wall = new WallView.Map(() => this.draw(this.motion));
      $("wall-lens").onclick = () => {
        world.site(this.index + (this.wall.i + 0.5) / Motility.W, this.wall.j / Haustra.sectors);
        this.selectLayer(4);
      };
      this.journey = new JourneyView(() => this.update());
      $("cohesion").oninput = () => {
        this.get().colon.passage.cohesion = +$("cohesion").value;
        this.syncMaterial();
      };
      const setMaterial = (threshold, relaxation) => {
        this.get().colon.rheology = {threshold, relaxation};
        this.syncMaterial();
      };
      $("yield-level").oninput = $("memory-time").oninput = () =>
        setMaterial(+$("yield-level").value, +$("memory-time").value / 60);
      $("ellis-only").onclick = () => setMaterial(0, 0);
      $("fluid-defaults").onclick = () => setMaterial(Motility.defaults.threshold, Motility.defaults.relaxation);
      $("show-flow").onchange = () => this.draw(this.motion);
      regions.forEach((name, i) => {
        const button = document.createElement("button");
        button.innerHTML = `<small>0${i + 1}</small><span>${name}</span><strong></strong><em></em>`;
        button.onclick = () => selectRegion(i);
        $("axial").append(button);
      });
      for (const name of Object.keys(transit)) {
        const button = document.createElement("button");
        button.textContent = name;
        button.onclick = () => { this.get().colon.transit = name; this.sync(); };
        $("transit").append(button);
      }
      [...$("patch-layer").children].forEach((b, i) => {
        b.onclick = () => this.selectLayer(i);
      });
      for (let i = 0; i < 3; i++) {
        const slot = document.createElement("select");
        slot.setAttribute("aria-label", `Daily meal ${i + 1}`);
        for (let h = 0; h < 24; h++) slot.add(new Option(hour(h), h));
        slot.add(new Option("Off", -1));
        slot.onchange = () => {
          this.get().colon.upper.schedule[i] = Number(slot.value);
          this.sync();
        };
        $("meal-slots").append(slot);
      }
      $("automatic").onchange = () => {
        this.get().colon.upper.automatic = $("automatic").checked;
        this.sync();
      };
      $("trace").onchange = () => history(this.get(), this.index);
      new ResizeObserver(() => {
        if (!$("colon").hidden) this.update();
      }).observe($("cross-section"));
    }
    selectLayer(layer, focus) {
      this.tracking = null;
      this.layer = layer;
      [...$("patch-layer").children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === layer)));
      this.update(this.motion, focus);
    }
    follow(cell) {
      this.gradients.following = cell.uid;
      this.selectLayer(2);
      $("patch-layer").scrollIntoView({block: "center"});
    }
    syncMaterial() {
      const m = this.get(), {threshold, relaxation} = m.colon.rheology;
      const last = m.current.rheology;
      const cohesion = m.colon.passage.cohesion;
      $("cohesion").value = cohesion;
      $("cohesion-value").textContent = cohesion.toFixed(2) + (cohesion !== m.current.cohesion ? " next h" : "");
      $("cohesion-value").classList.toggle("pending", cohesion !== m.current.cohesion);
      const pending = last.threshold !== threshold || last.relaxation !== relaxation;
      $("yield-level").value = threshold;
      $("memory-time").value = relaxation * 60;
      for (const slider of [$("yield-level"), $("memory-time")]) {
        slider.style.setProperty("--fill", `${100 * slider.valueAsNumber / slider.max}%`);
      }
      $("yield-value").textContent = threshold ? number(threshold) : "Off";
      $("memory-value").textContent = relaxation ? `${relaxation * 60} min` : "Off";
      const note = $("material-note");
      note.classList.toggle("pending", pending);
      note.textContent = pending ? "Next hour: all regions. Press +1 h or Play to apply." :
        "All regions. Ellis only switches off yield and stress memory.";
    }
    sync() {
      const m = this.get(), { upper, transit: mode } = m.colon;
      this.syncMaterial();
      if (this.model !== m) {
        this.model = m;
        this.tracking = null;
        $("spectrum").value = "Broad";
      }
      $("automatic").checked = upper.automatic;
      [...$("meal-slots").children].forEach((slot, i) => {
        slot.value = upper.schedule[i];
        slot.disabled = !upper.automatic;
        for (const opt of slot.options) opt.disabled = +opt.value >= 0 && upper.schedule.some((v, j) => j !== i && v === +opt.value);
      });
      for (const b of $("transit").children) b.setAttribute("aria-pressed", String(b.textContent === mode));
      $("transit-note").textContent = {
        Normal: "Water uptake slows flow toward the sigmoid.",
        Fast: "Faster flow washes out lumen residents first.",
        Slow: "More time for distal peptide fermentation."
      }[mode];
      $("feed").disabled = $("colon-diet").value === "Fasting";
      $("context-note").textContent = m.sample === "Seed1337"
        ? "Seed1337 starts vegetarian with high butyrate and very low TMAO. TMAO is shown at 4% of the reference index to illustrate this report, not an assay."
        : "Model indices, not measured concentrations.";
      this.mealNote();
    }
    mealNote() {
      const m = this.get(), upper = m.colon.upper;
      const next = upper.schedule.filter(h => h >= 0).map(h => (24 + h - m.hour % 24) % 24 || 24);
      $("meal-note").textContent = $("feed").disabled ? "Fasting. Earlier meals are still in transit."
        : !upper.automatic || !next.length ? "Manual meals only. Feed now advances one hour."
          : `Next meal in ${Math.min(...next)} h. Inflow follows digestion.`;
    }
    draw(time) {
      this.motion = time;
      const box = blank($("cross-section"));
      if (!box) return;
      const patch = this.get().system.patches[this.index], phase = this.phase();
      const f = Motility.at(patch.frames, phase);
      const mode = f?.mode || "Starting state";
      const label = $("motor-mode");
      if (label.dataset.mode !== mode) {
        label.dataset.mode = mode;
        label.textContent = mode;
      }
      if (this.layer === 2) {
        const target = this.lumen.cohort.byUid.get(this.gradients.following);
        if (target && Currents.pose(target, phase).region !== this.index) return this.update(time);
        return this.gradients.draw(box, time, phase);
      }
      if (this.layer === 3) return this.fluid.draw(box, patch, phase);
      if (this.layer === 4) return this.lumen.drawLumen(box, this.get(), this.index, phase, time, this.tracking);
      if (this.layer === 5) return this.wall.draw(box, this.get().colon.nodes[this.index], patch, phase, this.get(), this.lumen.cohort);
      tissue(box.c, box.w, box.h, this.get().colon.nodes[this.index], time,
        this.layer === 1, this.model, phase, this.lumen.cohort);
    }
    update(time = this.motion, focus) {
      const m = this.get(), f = m.current;
      let ended;
      if (this.layer === 2 && this.gradients.following) {
        const cell = this.lumen.cohort.byUid.get(this.gradients.following);
        const pose = cell && Currents.pose(cell, this.phase());
        if (pose && !pose.departed) {
          this.index = pose.region;
          focus = cell;
        } else ended = this.lumen.cohort.ended(this.gradients.following);
      }
      const s = m.colon.nodes[this.index];
      this.sync();
      this.lumen.meal = this.journey.update(m);
      $("chem-tools").hidden = $("chem-panel").hidden = this.layer !== 2;
      $("flow-tools").hidden = $("flow-panel").hidden = $("material-tools").hidden = this.layer !== 3;
      $("lumen-panel").hidden = $("passage-tools").hidden = $("chamber-tools").hidden = this.layer !== 4;
      $("wall-panel").hidden = this.layer !== 5;
      $("lens-dock").hidden = this.layer !== 4;
      $("cross-section").classList.toggle("world-camera", this.layer === 4);
      $("cross-section").tabIndex = this.layer >= 4 ? 0 : -1;
      $("chamber-gl").hidden = this.layer !== 4 || !this.lumen.cutaway.active;
      const passage = m.colon.passage;
      $("matrix-events").textContent = `Splits ${passage.splits} / Merges ${passage.joins}`;
      const last = m.system.lastStool;
      $("sample-stool").disabled = !last;
      const portions = m.colon.passage.portions;
      const gap = p => Math.abs(p.x - this.index - 0.5);
      this.nearest = portions.reduce((a, b) => !a || gap(b) < gap(a) ? b : a, null);
      $("follow-stool").disabled = !this.nearest;
      $("follow-stool").setAttribute("aria-pressed", String(this.tracking != null));
      $("follow-stool").textContent = this.tracking ? `Unfollow #${this.tracking}` :
        this.nearest ? `Follow #${this.nearest.id}` : "No stool";
      $("last-stool").textContent = last ? `Last exit: #${last.ids.join(", #")} at hour ${last.time} | ${Math.round(last.wet * 100)}% model water` :
        "No stool has passed yet. Advance to the next exit to collect a sample.";
      $("cross-section").classList.toggle("chemical", this.layer >= 2);
      $("cross-section").setAttribute("aria-label", this.layer === 5 ?
        "Biofilm map. Use arrow keys to inspect neighboring patches." : this.layer === 4 ?
        "Lumen contents. Point or tap to inspect the liquid, stool matrix or mucus. Select a cell for details." :
        this.layer === 3 ?
        "Fluid map. Point or tap in the lumen to sample velocity, pressure, shear and viscosity." :
        this.layer === 2 ? "Chemical gradients. Select a bacterium or choose Follow a cell to inspect its activity." :
          "Colon tissue, mucus and capillary oxygen supply");
      if (this.layer === 2) this.gradients.update(m, this.index, focus, ended);
      [...$("axial").children].forEach((button, i) => {
        const node = f.nodes[i];
        button.setAttribute("aria-pressed", String(i === this.index));
        button.querySelector("strong").textContent = `pH ${node.ph.toFixed(2)}`;
        button.querySelector("em").textContent = `Flow ${node.flow.toFixed(3)}`;
      });
      $("region-name").textContent = `${regions[this.index]} colon`;
      $("show-flow").parentElement.hidden = this.layer === 1 || this.layer === 5;
      $("local-viscosity").textContent = `Base viscosity ${number(s.viscosity)}\u00d7`;
      const cells = m.system.patches[this.index].cells.filter(c => !c.departed && m.mass[c.id]);
      $("surface-count").textContent = `${cells.filter(c => c.attached).length} on mucus \u00b7 ${cells.filter(c => c.carrier != null).length} on food \u00b7 ${cells.filter(c => c.matrix != null).length} in stool`;
      if (this.layer === 5 || this.layer === 0) {
        const local = f.nodes[this.index];
        $("surface-count").textContent = `${local.pulses} secretion pulses this hour / ${local.flakes} drifting flakes`;
      }
      const contacts = f.contacts.filter(e => e.segment === this.index);
      this.contact = Microscope.featured(contacts);
      const strip = $("atlas-contact");
      const {species} = m.catalog;
      strip.style.setProperty("--accent", Microscope.contactColors[this.contact?.outcome] || "#b0c6da");
      strip.querySelector("span").textContent = this.contact ?
        `${species[this.contact.from].short} \u2192 ${species[this.contact.to].short} \u00b7 ${Microscope.contactLabels[this.contact.outcome]}`
        : "No contact here this hour. View recent encounters";
      $("patch-kpis").innerHTML = [["Inner mucus", number(s.inner)], ["Luminal O2", s.pool.oxygen.toFixed(3)],
        ["Inflammation", pct(s.inflammation)], ["Permeability", pct(s.permeability)]]
        .map(([k, v]) => `<div>${k}<strong>${v}</strong></div>`).join("");
      const a = f.inflow;
      $("inflow").innerHTML = row("Lactose to colon", `${f.dairy.inflow.toFixed(2)} g`)
        + row("Resistant fiber & starch", (a.pectin + a.inulin + a.starch).toFixed(3))
        + row("Residual peptides", a.peptides.toFixed(3)) + row("Primary bile", a.primaryBile.toFixed(3));
      $("exposure").textContent = m.lastPulse === null ? "Fictional exposure, not a drug dose."
        : `${f.spectrum} +${m.hour - m.lastPulse} h \u00b7 exposure ${pct(f.exposure)} \u00b7 ${f.richness} taxa`;
      $("global-scores").innerHTML = row("Butyrate", f.butyrate.toFixed(1)) + row("Host TMAO", f.tmao.toFixed(1))
        + row("Shannon diversity", number(f.diversity));
      $("guild-readings").innerHTML = guilds.map((g, i) =>
        `<div class="guild-row" title="${g.description}">${row(g.name, `${number(s.mobile[i])} / ${number(s.resident[i])}`)}
        <div style="--color:${g.color}"><b style="width:${100 * s.mobile[i] / (sum(s.mobile) + sum(s.resident) || 1)}%"></b><b style="width:${100 * s.resident[i] / (sum(s.mobile) + sum(s.resident) || 1)}%"></b></div></div>`).join("");
      $("chemical-readings").innerHTML = row("Lactose (g)", s.lactose.toFixed(3)) +
        Object.entries(chemicals).map(([k, name]) => row(name, s.pool[k].toFixed(3))).join("");
      $("host-readings").innerHTML = Object.entries(host).map(([k, name]) => row(name, (s[k] ?? s.pool[k]).toFixed(3))).join("");
      this.draw(time);
      history(m, this.index);
    }
  };
})();
