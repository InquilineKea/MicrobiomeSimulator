"use strict";

(() => {
  const { groups, roles, inputs, resources, presets, meals, references, stories, Community } = Gut;
  const classicSize = `${Gut.species.length - 1} bacteria and one archaeon`;
  let { species, links, neighbors } = Gut;
  const $ = id => document.getElementById(id);
  const icons = {
    contact: "M8 5L3 10a3 3 0 0 0 4 4l5-5a3 3 0 0 0-4-4ZM17 10l-5 5a3 3 0 1 0 4 4l5-5a3 3 0 0 0-4-4ZM9 11l6 3M16 6l1-3M7 18l-1 3",
    sample: "M5 3h14 M8 3v7l-5 9q-1 2 2 2h14q3 0 2-2l-5-9V3 M7 13h10 M11 17h.2",
    pill: "M4 12L12 4a5.66 5.66 0 0 1 8 8l-8 8a5.66 5.66 0 0 1-8-8 M8 8l8 8",
    down: "M6 9l6 6 6-6", up: "M6 15l6-6 6 6",
    g: "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10",
    q: "M4 14c0-5 4-12 8-12s8 7 8 12a8 8 0 0 1-16 0 M8 14q0 4 4 4",
    n: "M4 8l8-5 8 5v9l-8 4-8-4z M4 8l8 5 8-5 M12 13v8",
    scope: "M8 3h5v10H8z M9 13v2h3v-2 M10 3V1 M4 17h12 M6 21h12 M11 17v4 M13 7a7 7 0 0 1 4 13",
    network: "M12 3a3 3 0 1 1 0 6 3 3 0 1 1 0-6 M5 15a3 3 0 1 1 0 6 3 3 0 1 1 0-6 M19 15a3 3 0 1 1 0 6 3 3 0 1 1 0-6 M10.5 9l-4 6 M13.5 9l4 6 M8 18h8",
    dna: "M2 14c8 0 8 8 8 8 M14 2c0 8 8 8 8 8 M2 22C2 4 22 20 22 2 M7 16l1 1 M11 12l1 1 M16 7l1 1 M15 5l4 4 M5 15l4 4",
    book: "M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14",
    help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.5 2.6C12 12.5 12 13 12 14 M12 17v.3",
    info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v5 M12 7v.3",
    download: "M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5",
    tag: "M3 3h9l9 9-9 9-9-9z M9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
    expand: "M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6",
    shrink: "M9 3v6H3 M21 9h-6V3 M15 21v-6h6 M3 15h6v6",
    step: "M5 5l10 7L5 19z M19 5v14", pause: "M7 5h3v14H7z M14 5h3v14h-3z",
    play: "M7 4l12 8-12 8z", reset: "M3 11a9 9 0 1 1 2 7 M3 4v7h7",
    plus: "M5 12h14 M12 5v14", minus: "M5 12h14", close: "M6 6l12 12 M18 6L6 18",
    pulse: "M2 12h5l3.5-9L14 21l3-9h5",
    sliders: "M3 6h4m4 0h10 M7 4h4v4H7z M3 17h10m4 0h4 M13 15h4v4h-4z",
    leaf: "M5 18C0 5 14 8 20 3c2 14-5 19-15 15 M3 21l12-11",
    pie: "M10 3a9 9 0 1 0 11 11H10z M14 2v8h8a9 9 0 0 0-8-8z",
    right: "M9 6l6 6-6 6", left: "M15 6l-6 6 6 6", search: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6",
    f: "M3 21L18 6 M8 16C3 16 3 11 3 11s5 0 5 5c5 0 5 5 5 5s-5 0-5-5 M13 11c-5 0-5-5-5-5s5 0 5 5c5 0 5 5 5 5s-5 0-5-5 M16 8c-1-5 5-5 5-5s0 6-5 5",
    s: "M5 8c7-9 17-4 16 3-1 6-8 10-13 10C1 21 1 13 5 8z M8 10h.6 M15 8h.6 M11 15h.6",
    p: "M6 17l-2 2a2 2 0 1 0 2 2l3-3 M7 16C1 9 12 2 17 3c6 1 5 9 0 13-3 3-7 4-10 0z M14 10a2 2 0 1 1 4 0 2 2 0 1 1-4 0",
    m: "M12 2C9 7 5 11 5 15a7 7 0 1 0 14 0c0-4-4-8-7-13z M9 15q0 3 3 3"
  };
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}" fill="${["pause", "play", "step"].includes(name) ? "currentColor" : "none"}"/></svg>`;
  document.querySelectorAll("[data-icon]").forEach(i => { i.outerHTML = icon(i.dataset.icon); });
  const dot = i => `<b class="dot" style="background:${groups[i].color}"></b>`;
  const names = str => [...str].map(k => resources[k]).join(", ");
  const option = (value, text) => new Option(text, value);
  let sorted = [...species].sort((a, b) => a.name.localeCompare(b.name));
  const pad = n => String(n).padStart(2, "0");
  const day = hour => `Day ${pad(1 + Math.floor(hour / 24))}`;
  const clock = hour => `${pad(hour % 24)}:00`;
  const stamp = hour => `${day(hour)} ${clock(hour)}`;
  const cite = id => {
    const [authors, title, doi] = references[id];
    return `<a href="https://doi.org/${doi}" target="_blank" rel="noopener noreferrer" title="${title}">${authors}</a>`;
  };
  let model = new Community();
  let running = true, speed = 1, period = 168, view, cursor, focus = 52, page = 0;
  let following = true, selectedStory, elapsed = 0, motion = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) running = false;
  // A running hour interpolates its recorded substeps. Pause, zoom and
  // inspection keep the exact pose; a manual step lands at the endpoint.
  let animatedFrame = model.current;
  const phase = () => !reduced.matches && model.current === animatedFrame ? elapsed / 2000 : 1;
  const field = new WorldView($("field"), inspect, () => model, phase);
  const atlas = new ColonView(() => model, inspect, phase, field);
  const contacts = new ContactView(() => model, stamp, inspect, () => play(false), reduced);
  const pressed = (el, active) => el.setAttribute("aria-pressed", String(active));
  const percentage = (id, digits = model.sample ? 4 : 2) => `${model.current.shares[id].toFixed(digits)}%`;
  function notify(text) {
    $("notice").textContent = text;
    $("notice").hidden = false;
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => { $("notice").hidden = true; }, 2600);
  }
  function selectGroup(id, choices, value, action) {
    for (const [n, label] of choices) {
      const button = document.createElement("button");
      button.textContent = label;
      pressed(button, value === n);
      button.onclick = () => {
        for (const item of $(id).children) pressed(item, item === button);
        action(n);
      };
      $(id).append(button);
    }
  }
  selectGroup("speeds", [1, 2, 5, 10].map(n => [n, `${n}\u00d7`]), speed, n => {
    speed = n;
    $("colon-speed").value = String(n);
  });
  $("colon-speed").onchange = () => $("speeds").children[$("colon-speed").selectedIndex].click();
  selectGroup("periods", [[24, "24h"], [72, "3d"], [168, "7d"]], period, n => { period = n; drawChart(); });

  const series = {
    population: groups.map((g, i) => ({ ...g, value: frame => frame.totals[i] })),
    rose: [{ name: "Roseburia", color: "#56e7c1", value: f => model.catalog.present.reduce(
      (sum, s) => sum + (s.name.split(" ")[0] === "Roseburia" ? f.shares[s.id] : 0), 0) }],
    recovery: [
      ["Biomass", "#56e7c1", f => f.biomass],
      ["Richness (%)", "#ffb75d", f => 100 * f.richness / model.catalog.present.length],
      ["Shannon (% of initial)", "#b298ff", f => 100 * f.diversity / model.initialDiversity]
    ],
    mucin: [
      ["Butyrate", "#56e7c1", f => f.butyrate], ["Mucin pool", "#ff808e", f => f.mucin],
      ["Mucin-derived butyrate", "#ffb75d", f => f.fromMucin], ["Host renewal", "#5babff", f => f.renewal]
    ],
    tma: [
      ["Precursors", "#ffb75d", f => f.precursors], ["TMA", "#56e7c1", f => f.tma], ["TMAO", "#b298ff", f => f.tmao]
    ]
  };
  for (const name of ["recovery", "mucin", "tma"]) {
    series[name] = series[name].map(([name, color, value]) => ({ name, color, value }));
  }
  const chartNotes = {
    population: "Percent of the current modeled community. Select a phylum in Community to browse its members.",
    rose: "Combined relative abundance of the Roseburia rows at the selected resolution. Genus and species sheets are never added together.",
    tracked: "Relative abundance of this taxon in the current run. Only the starting distribution comes from the workbook.",
    recovery: "Biomass starts near 100. Richness and Shannon diversity are relative to their starting values. Vertical marks show antibiotic pulses.",
    mucin: "Illustrative indices, not concentrations. Mucin-derived butyrate is the part attributed to one cross-feeding step.",
    tma: "Dietary precursors feed microbial TMA production, followed by host conversion to TMAO. These are indices, not blood measurements."
  };
  function showSeries(name) {
    $("series").value = name;
    $("legend").innerHTML = series[name].map(s => `<span><b class="dot" style="background:${s.color}"></b> ${s.name}</span>`).join("");
    $("trend-note").textContent = chartNotes[name];
    drawChart();
  }
  $("series").onchange = () => showSeries($("series").value);

  // The plot and community panel use the same normalized frame.
  function drawChart() {
    const canvas = $("chart");
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const c = canvas.getContext("2d");
    c.scale(ratio, ratio);
    const lines = series[$("series").value];
    const data = model.history.slice(-period - 1).map(frame => ({ hour: frame.hour, pulse: frame.hour === frame.lastPulse, totals: lines.map(l => l.value(frame)) }));
    const span = Math.max(1, data.length - 1);
    const fine = ["rose", "tracked"].includes($("series").value);
    const suffix = fine || $("series").value === "population" ? "%" : "";
    const left = 38, width = w - left - 9, bottom = h - 24;
    const peak = Math.max(...data.flatMap(frame => frame.totals));
    const unit = fine ? Math.pow(10, Math.floor(Math.log10(peak || 1))) : 10;
    const max = Math.max(unit, Math.ceil(peak / unit) * unit);
    const x = i => left + i * width / span;
    const y = value => bottom - (bottom - 10) * value / max;
    c.font = '11px "Segoe UI", sans-serif';
    c.fillStyle = "#8fa3b7";
    c.strokeStyle = "#273442";
    c.lineWidth = 1;
    c.textAlign = "right";
    const stride = fine ? max / 4 : Math.ceil(max / 60) * 10;
    for (let i = 0; i <= max + stride * 0.01; i += stride) {
      c.fillText(`${Number(i.toPrecision(3))}${suffix}`, left - 10, y(i) + 3.5);
      c.beginPath();
      c.setLineDash([3, 4]);
      c.moveTo(left, y(i));
      c.lineTo(w - 7, y(i));
      c.stroke();
    }
    c.setLineDash([]);
    const divisions = Math.min(span, w < 480 ? 3 : period === 168 ? 7 : 6);
    for (let n = 0; n <= divisions; n++) {
      const i = Math.round(n * span / divisions);
      if (!data[i]) continue;
      c.textAlign = n === 0 ? "left" : n === divisions ? "right" : "center";
      const label = span < 48 ? clock(data[i].hour) : `-${span - i}h`;
      c.fillText(n === divisions ? "Now" : label, x(i), h - 4);
    }
    data.forEach((d, i) => {
      if (!d.pulse) return;
      c.fillStyle = "#ff967abb";
      c.fillRect(x(i), 0, 2, bottom);
    });
    if (data.length === 1) {
      c.fillStyle = "#aab9c9";
      c.textAlign = "center";
      c.fillText("Press play to start from the sample", x(0.5), bottom / 2);
    }
    lines.forEach(({ color }, k) => {
      const path = new Path2D();
      data.forEach((frame, i) => {
        const v = y(frame.totals[k]);
        if (i === 0) path.moveTo(x(i), v);
        else {
          const before = y(data[i - 1].totals[k]);
          path.bezierCurveTo(x(i - 0.5), before, x(i - 0.5), v, x(i), v);
        }
      });
      c.strokeStyle = color;
      c.lineWidth = 1.9;
      c.lineJoin = "round";
      c.stroke(path);
      path.lineTo(x(data.length - 1), bottom);
      path.lineTo(left, bottom);
      const fill = c.createLinearGradient(0, y(data.at(-1).totals[k]) - 5, 0, bottom);
      fill.addColorStop(0, color + "19");
      fill.addColorStop(1, color + "00");
      c.fillStyle = fill;
      c.fill(path);
    });
    const index = cursor === undefined ? data.length - 1 : Math.min(data.length - 1, Math.max(0, Math.round((cursor - left) * span / width)));
    const target = data[index];
    if (cursor !== undefined) {
      c.fillStyle = "#859db785";
      c.fillRect(x(index), 0, 1, bottom);
      const tip = $("readout");
      tip.innerHTML = `<strong>${stamp(target.hour)}</strong>` + lines.map((g, i) =>
        `<div class="row"><span style="color:${g.color}">${g.name}</span>${target.totals[i].toFixed(fine ? 4 : 1)}${suffix}</div>`).join("");
      tip.hidden = false;
      tip.style.left = `${Math.max(0, x(index) + 220 > w ? x(index) - 211 : x(index) + 12)}px`;
    }
    lines.forEach(({ color }, k) => {
      c.beginPath();
      c.arc(x(index), y(target.totals[k]), 3.5, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
      c.strokeStyle = "#0e161f";
      c.lineWidth = 1;
      c.stroke();
    });
  }
  $("chart").onpointermove = e => { cursor = e.offsetX; drawChart(); };
  $("chart").onpointerleave = () => { cursor = undefined; $("readout").hidden = true; drawChart(); };
  new ResizeObserver(drawChart).observe($("chart"));
  new ResizeObserver(() => { field.resize(); field.draw(motion, model.current); }).observe($("field"));

  const dietSelectors = [$("preset"), $("diet"), $("map-diet"), $("colon-diet")];
  for (const menu of dietSelectors) {
    for (const name of Object.keys(presets)) menu.add(option(name, name));
    const custom = option("custom", "Custom environment");
    custom.disabled = true;
    menu.add(custom);
    menu.onchange = () => environment(menu.value);
  }
  const sliders = [...inputs].map((key, i) => {
    const label = document.createElement("label");
    label.className = "knob";
    const name = key === "m" ? "Mucin supply" : resources[key];
    label.innerHTML = `<span class="row"><span>${icon(key)}${name}</span><output></output></span>
      <input type="range" min="0" max="100" aria-label="${name}">`;
    const input = label.querySelector("input");
    input.oninput = () => { model.levels[i] = Number(input.value); showLevels(); };
    $("knobs").append(label);
    return input;
  });
  function showLevels() {
    const selected = Object.keys(presets).find(k => presets[k].every((v, i) => v === model.levels[i])) || "custom";
    dietSelectors.forEach(menu => { menu.value = selected; });
    $("food-description").textContent = meals[selected] || "Custom resource supply, applied at the next step.";
    atlas.sync();
    sliders.forEach((input, i) => {
      const value = model.levels[i];
      input.value = value;
      input.style.setProperty("--fill", `${value}%`);
      input.parentElement.querySelector("output").value = `${value}%`;
      input.setAttribute("aria-valuetext", `${value}%`);
    });
  }
  function environment(name) {
    model.levels = [...presets[name]];
    showLevels();
    if (!running) notify("New inputs selected. Press play or +1 day to advance.");
  }
  $("defaults").onclick = () => { environment(model.startDiet); notify(`${model.startDiet} restored`); };
  groups.forEach((g, i) => {
    const band = document.createElement("span");
    band.style.backgroundColor = g.color;
    $("bar").append(band);
    const button = document.createElement("button");
    button.innerHTML = `${dot(i)}${g.name}<strong></strong>`;
    button.title = `Browse ${g.name}`;
    button.onclick = () => browse(i);
    $("breakdown").append(button);
    $("phylum").add(option(i, g.name));
  });
  function refresh() {
    const { totals, diversity } = model.current;
    totals.forEach((n, i) => {
      $("bar").children[i].style.flex = n;
      $("breakdown").children[i].lastElementChild.textContent = `${n.toFixed(1)}%`;
    });
    $("shannon").textContent = diversity.toFixed(2);
    updateIndicators();
    document.querySelectorAll(".clock").forEach(el => {
      el.innerHTML = `${day(model.hour)}<em>&middot;</em>${clock(model.hour)}`;
    });
    document.querySelectorAll("[data-share]").forEach(el => { el.textContent = percentage(el.dataset.share); });
    if (atlas.tracking != null) {
      atlas.tracking = model.colon.passage.resolve(atlas.tracking);
      const p = model.colon.passage.portions.find(p => p.id === atlas.tracking);
      if (p) atlas.index = Math.max(0, Math.min(Colon.regions.length - 1, Math.floor(p.x)));
      else {
        atlas.index = Colon.regions.length - 1;
        notify(`Stool #${atlas.tracking} passed. Sample both markers at the outlet.`);
        atlas.tracking = null;
        animatedFrame = null;
        play(false);
      }
    }
    if (view === "colon") atlas.update(motion);
    if (view === "species") reports.refresh();
    if (view === "lab") lab.refresh();
    if (view === "simulation") {
      drawChart();
      field.draw(motion, model.current);
    }
    if (view === "dna") renderDNA();
    if (view === "interactions") updatePathway();
  }
  function play(shouldRun) {
    running = shouldRun;
    const label = running ? "Pause" : "Play";
    $("toggle").innerHTML = icon(label.toLowerCase());
    for (const id of ["map-play", "dna-play", "colon-play"]) {
      $(id).innerHTML = $("toggle").innerHTML;
      $(id).title = label;
      $(id).setAttribute("aria-label", label);
    }
    document.body.classList.toggle("stopped", !running);
    $("toggle").setAttribute("aria-label", label);
    $("toggle").title = `${label} (Space)`;
    const status = document.querySelector(".status");
    status.classList.toggle("paused", !running);
    status.querySelector("span").textContent = running ? "Live" : "Paused";
    if (!running && view === "colon") atlas.draw(motion);
    if (!running && view === "simulation") field.draw(motion);
    if (!running && view === "interactions" && layer === "contact") contacts.draw();
  }
  function stepRun(disrupt) {
    model.step(disrupt);
    field.cohort.advance();
    if (lab.series.auto !== "0") lab.series.afterStep(lab.settings());
  }
  function advance(hours, stop) {
    play(false);
    elapsed = 0;
    for (let i = 0; i < hours; i++) {
      stepRun();
      if (atlas.tracking != null) {
        atlas.tracking = model.colon.passage.resolve(atlas.tracking);
        if (model.colon.passage.exits.some(p => p.id === atlas.tracking)) break;
      }
      if (stop?.()) break;
    }
    refresh();
  }
  $("step").onclick = $("colon-step").onclick = () => advance(1);
  $("toggle").onclick = $("map-play").onclick = $("dna-play").onclick = $("colon-play").onclick = () => play(!running);
  $("day").onclick = $("map-day").onclick = $("colon-day").onclick = () => advance(24);
  function watchWave(kind) {
    atlas.tracking = null;
    // Advance the same run, including scheduled meals, rather than inserting
    // an extra contraction just for the animation.
    let hours = 0;
    do {
      stepRun();
      hours++;
    } while (hours < 24 && !model.colon.nodes[atlas.index].motion.some(f => f[kind] >= 0.75));
    elapsed = 0;
    animatedFrame = model.current;
    $("trace").value = "flow";
    play(!reduced.matches);
    refresh();
    const canvas = $("cross-section"), bounds = canvas.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > innerHeight) canvas.scrollIntoView({block: "center"});
    notify(`Advanced ${hours} h to the next ${kind === "push" ? "propulsive" : "retrograde"} wave`);
  }
  $("reverse-wave").onclick = () => watchWave("reverse");
  $("push-wave").onclick = () => watchWave("push");
  $("follow-stool").onclick = () => {
    atlas.tracking = atlas.tracking ? null : atlas.nearest.id;
    if (atlas.tracking) play(true);
    refresh();
  };
  $("next-stool").onclick = () => {
    atlas.tracking = null;
    const before = model.colon.passage.count;
    const start = model.hour;
    play(false);
    elapsed = 0;
    while (model.hour - start < 72 && model.colon.passage.count === before) stepRun();
    atlas.index = Colon.regions.length - 1;
    field.segment(atlas.index);
    refresh();
    notify(model.colon.passage.count === before ?
      "Advanced 72 h without a new exit. No sample was created." :
      `Advanced ${model.hour - start} h. Evacuated #${model.system.lastStool.ids.join(", #")}.`);
  };
  $("sample-stool").onclick = () => {
    play(false);
    $("notice").hidden = true;
    reports.stool();
    go("species");
  };
  $("chem-mix").onclick = () => {
    play(false);
    const patch = model.system.patches[atlas.index];
    patch.chemistry.mix(patch.cells);
    field.cohort.guide(field.cohort.samples.filter(c => !c.departed && c.region === atlas.index), patch.chemistry);
    atlas.update(motion);
    notify("Lumen mixed. Advance an hour to watch gradients return.");
  };
  $("empty-rectum").onclick = () => {
    if (!model.colon.passage.reservoir.length) return;
    atlas.tracking = null;
    model.colon.passage.request = true;
    advance(1);
    notify("Stored material evacuated. A new paired sample is available.");
  };
  $("trace-feed").onclick = () => {
    model.colon.upper.tagNext = true;
    $("feed").click();
  };
  $("feed").onclick = () => {
    if (model.colon.upper.automatic && model.colon.upper.schedule.includes((model.hour + 1) % 24)) {
      notify("The scheduled meal entered the upper GI tract.");
    } else {
      model.colon.upper.add(model.levels);
    }
    advance(1);
  };
  $("restart").onclick = $("colon-reset").onclick = () => {
    initialize(model.rank, model.sample);
    notify(model.sample ? "Restored the recorded starting distribution" : "Restored the balanced baseline");
  };
  $("labels").onclick = () => {
    field.labels = !field.labels;
    pressed($("labels"), field.labels);
    field.draw(motion, model.current);
  };
  $("paths").onclick = () => {
    field.paths = !field.paths;
    pressed($("paths"), field.paths);
    $("field-hint").hidden = !field.paths;
    field.draw(motion, model.current);
  };
  function expand() {
    const open = $("stage").classList.toggle("expanded");
    $("expand").innerHTML = icon(open ? "shrink" : "expand");
    $("expand").title = open ? "Exit expanded view" : "Expand microscope";
    $("expand").setAttribute("aria-label", $("expand").title);
  }
  $("expand").onclick = expand;
  $("in").onclick = () => field.setZoom(field.zoom * 1.5);
  $("out").onclick = () => field.setZoom(field.zoom / 1.5);
  $("zoom").onclick = () => field.home();
  $("overview").onclick = () => field.aim("whole");
  document.addEventListener("keydown", e => {
    if ($("detail").open || !["simulation", "colon"].includes(view)) return;
    if (e.key === "Escape" && $("stage").classList.contains("expanded")) expand();
    if (e.code === "Space" && !e.target.closest("button, input, select, a")) {
      e.preventDefault();
      if (!e.repeat) play(!running);
    }
  });

  function dialog(html) {
    $("content").innerHTML = html;
    $("detail").showModal();
    $("detail").scrollTop = 0;
  }
  $("detail").onclick = e => {
    if (e.target !== $("detail")) return;
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
  };
  function initialize(rank, sample) {
    atlas.tracking = null;
    atlas.gradients.following = null;
    atlas.index = 0;
    model = new Community(rank, sample);
    lab.reset(model);
    ({ species, links, neighbors } = model.catalog);
    sorted = model.sample ? species : [...species].sort((a, b) => a.name.localeCompare(b.name));
    following = true;
    lastEpisodeKey = "";
    contacts.reset();
    elapsed = motion = 0;
    animatedFrame = sample ? null : model.current;
    field.useCatalog(model.catalog);
    field.paths = false;
    pressed($("paths"), false);
    $("paths").disabled = !field.examples.length;
    $("paths").title = field.examples.length ? "Highlight study examples" : "No exact studied pairs in this sample";
    $("field-hint").hidden = true;
    const profileLabel = $("profile").querySelector("b");
    profileLabel.textContent = sample || "Classic";
    if (sample) {
      const resolution = document.createElement("small");
      resolution.textContent = rank;
      profileLabel.append(" ", resolution);
    }
    $("library-title").textContent = rank === "Genus" ? "Genus library" : "Species library";
    reports.live(sample, rank);
    $("detected").parentElement.hidden = !sample || model.catalog.present.length === species.length;
    $("detected").checked = Boolean(sample);
    $("phylum").value = $("role").value = $("search").value = "";
    $("type").value = "all";
    $("series").lastElementChild.disabled = true;
    $("series").lastElementChild.textContent = "Inspect a taxon to track it";
    $("focus").replaceChildren();
    for (const s of sorted) if (s.base) $("focus").add(option(s.id, s.name));
    focus = sample ? (model.catalog.present.find(s => s.name.startsWith("Roseburia")) || species[0]).id : 52;
    setFocus(focus);
    showLevels();
    showSeries("population");
    if (sample) play(false);
    field.resize();
    route();
  }
  $("profile").onclick = () => {
    if (!globalThis.BatchProfiles) {
      dialog("<h1>Starting distributions</h1><p>The preset data is missing. Keep the supplied scripts alongside index.html.</p>");
      return;
    }
    dialog(`<h1>Starting distribution</h1>
      <p>Choose the illustrative Classic community or a measured starting distribution. Changing the start replaces the current run.</p>
      <div class="filters"><select id="sample" aria-label="Starting distribution"></select>
      <select id="rank" aria-label="Taxonomic resolution"><option>Genus</option><option>Species</option></select></div>
      <div id="sample-info"></div>
      <p>Genus and species are two resolutions, not separate assays. Use genus for an overview; species calls may overstate richness.</p>
      <button class="primary" id="load">Start new run</button>`);
    $("sample").add(option("", "Classic community"));
    for (const name of Object.keys(BatchProfiles.Genus.samples)) $("sample").add(option(name, name));
    $("sample").value = model.sample || "Seed1337";
    $("rank").value = model.sample ? model.rank : "Species";
    const preview = () => {
      const name = $("sample").value, rank = $("rank").value;
      $("rank").disabled = !name;
      if (!name) {
        $("sample-info").textContent = `${classicSize}, with a week of simulated history.`;
        return;
      }
      const table = BatchProfiles[rank];
      const entries = Object.entries(table.samples[name]).sort((a, b) => b[1] - a[1]);
      const rose = entries.filter(([id]) => table.names[id].startsWith("Roseburia"));
      const count = entries.length === table.names.length ? `${entries.length} nonzero entries` : `${entries.length} of ${table.names.length} rows detected`;
      $("sample-info").innerHTML = `<p>${count}. Starts paused at hour zero, with no simulated prehistory.</p>` +
        (name === "Seed1337" ? `<p class="note"><strong>Seed1337 &middot; Vegetarian</strong><br>A historical snapshot, not a current health assessment. High butyrate and very low TMAO are scenario settings, not workbook assays.</p>` : "") +
        [...new Set([...entries.slice(0, 5), ...rose])].map(([id, value]) =>
          `<div class="row sample-row"><em>${table.names[id]}</em><strong>${(value * 100).toFixed(4)}%</strong></div>`).join("");
    };
    $("sample").onchange = $("rank").onchange = preview;
    preview();
    $("load").onclick = () => {
      const name = $("sample").value, rank = $("rank").value;
      $("detail").close();
      initialize(name ? rank : "Classic", name);
      go(view === "simulation" ? "simulation" : "colon");
    };
  };
  const tagList = keys => `<div class="tags">${keys.map(k => `<span>${k}</span>`).join("")}</div>`;
  function followCell(uid) {
    $("detail").close();
    field.focusCell(uid);
    if (view === "colon") {
      atlas.selectLayer(4);
      $("cross-section").scrollIntoView({block: "center"});
    } else go("simulation");
  }
  function families(uid) {
    play(false);
    const {cohort} = field;
    const family = cohort.byUid.get(uid)?.life?.family ?? cohort.lastEvent(uid)?.family;
    FamilyView.open({cohort, dialog, inspect, follow: followCell, advance, stamp}, family);
  }
  $("families").onclick = () => families(field.selected);
  $("chem-family").onclick = () => families(atlas.gradients.following);
  function inspect(id, hit) {
    play(false);
    const s = species[id];
    const group = groups[s.group];
    const {cohort} = field, frame = new Habitat.Frame(model, phase());
    const peers = cohort.cells.filter(c => c.id === id && !Currents.pose(c, frame.phase).departed);
    const selected = hit ? cohort.byUid.get(hit.uid) : peers[0];
    const pos = selected && frame.cell(selected);
    const cell = pos && !pos.pose.departed ? selected : null;
    const look = cell && Individuals.look(cell);
    const tags = Object.keys(roles).filter(k => roles[k](s));
    const related = neighbors[id];
    const encounters = model.history.slice(-24).flatMap(frame => frame.contacts)
      .filter(e => e.from === id || e.to === id);
    const refs = [...new Set(related.map(l => l.ref).filter(Boolean))];
    dialog(`<h1><em>${s.name}</em></h1>
      <p>${dot(s.group)} ${s.phylum}${s.group === 5 ? "" : ` &middot; ${group.name}`}${s.alias ? `<br>${s.alias}` : ""}</p>
      <div class="specimen"><canvas></canvas><div><strong data-share="${id}">${percentage(id)}</strong><small>Taxon relative abundance</small></div></div>
      ${cell ? `<section class="individual" aria-label="Selected individual">
        <div class="individual-title"><b id="cell-uid">#${cell.uid}</b><span>${frame.state(cell, pos)}</span></div>
        <div class="individual-location">${Colon.regions[pos.pose.region]} / XYZ ${[pos.x, pos.y, pos.z].map(x => x.toFixed(3)).join(", ")}</div>
        ${cell.portion ? `<p>Illustrative colony mark based on taxon residence. Tracking stays with this spot on the portion.</p>` :
          `<dl>
            <div><dt>Observed</dt><dd>${Math.max(0, model.hour - cohort.since.get(cell.uid) - 1 + frame.phase).toFixed(1)} h</dd></div>
            <div><dt>Crossings</dt><dd>${cell.crossings}</dd></div>
            <div><dt>Local stress</dt><dd>${Math.round(100 * cell.stress)}/100</dd></div>
          </dl>
          ${cell.life ? FamilyView.summary(cell) : "<p>Contact representative. Choose a family sample below to see its life cycle.</p>"}
          <p>${cell.motile ? "Motile" : "Passive"} &middot; ${cell.mucus ? "Mucus affinity" : "No mucus preference"}</p>`}
        <div class="individual-tools">
          <button class="primary" id="focus-cell">${icon("scope")}Follow in lumen</button>
          ${cell.life ? `<button class="outline" id="family-tree">Family tree</button>` : ""}
          ${cell.portion ? "" : `<button class="outline" id="local-chem">See gradients</button>`}
        </div>
        ${peers.length > 1 ? `<p>Compare individuals of this taxon</p><div class="peer-list"></div>` : ""}
      </section>` : ""}
      ${model.sample ? `<p>${model.sample} &middot; ${model.rank}${model.catalog.present.length < species.length ? ` row ${s.row}` : ""}: <strong>${(s.raw * 100).toFixed(4)}%</strong> in the workbook. ${s.annotation}.</p>` : ""}
      ${s.added ? "<p>Classic addition. Its starting share and modeled roles are illustrative, not evidence of detection in any particular sample.</p>" : ""}
      ${tagList(tags)}
      ${s.lactoseRole ? "<p>Lactose use is a model assumption for this representative, not a measured strain trait. Add a serving in Lab &gt; Dairy &amp; immunity.</p>" : ""}
      ${[["Primary resources", s.food], ["Cross-fed inputs", s.uses], ["Modeled products", s.makes]].map(([title, keys]) =>
        keys ? `<h2>${title}</h2><p>${names(keys)}</p>` : "").join("")}
      <p>${related.filter(l => l.kind === "feed").length} potential cross-feeding links and ${related.filter(l => l.kind === "compete").length} resource overlaps. These simplified roles can vary by strain.</p>
      ${encounters.length ? `<button class="link" id="recent-contact">${icon("contact")}${encounters.length} simulated taxon contacts in 24 h &middot; Replay latest</button>` : ""}
      ${refs.length ? `<p>Study examples: ${refs.map(cite).join(", ")}</p>` : ""}
      ${s.base ? `<div class="specimen actions"><button class="primary" id="explore">${icon("network")}Explore interactions</button>
      <button class="outline" id="track">${icon("pulse")}Track abundance</button></div>` : "<p>Not detected at the start of this run.</p>"}`);
    Microscope.portrait($("content").querySelector("canvas"), s, 164, -0.38, look || undefined);
    if (!s.base) return;
    const list = $("content").querySelector(".peer-list");
    if (list) for (const other of peers) {
      const b = document.createElement("button"), thumbnail = document.createElement("canvas");
      const region = Colon.regions[Currents.pose(other, frame.phase).region];
      b.title = `#${other.uid} / ${region}`;
      b.setAttribute("aria-label", `Inspect cell ${other.uid} in ${region}`);
      pressed(b, other === cell);
      Microscope.portrait(thumbnail, s, 164, -0.38, Individuals.look(other));
      b.append(thumbnail, `#${other.uid}`);
      if (other.life) {
        const badge = document.createElement("small");
        badge.textContent = `G${other.life.generation} / ${other.life.dormant ? "Sleep" : "Live"}`;
        b.append(badge);
        if (other.life.family === cell.life?.family) b.classList.add("kin");
      }
      b.onclick = () => {
        inspect(id, other);
        $("content").querySelector('.peer-list [aria-pressed="true"]').focus({preventScroll: true});
      };
      list.append(b);
    }
    if (cell) $("focus-cell").onclick = () => followCell(cell.uid);
    if (cell?.life) $("family-tree").onclick = () => families(cell.uid);
    if (cell && !cell.portion) $("local-chem").onclick = () => {
      $("detail").close();
      if (view === "colon") return atlas.follow(cell);
      window.addEventListener("hashchange", () => atlas.follow(cell), { once: true });
      go("colon");
    };
    if (encounters.length) $("recent-contact").onclick = () => {
      $("detail").close();
      openContacts(encounters.at(-1));
    };
    $("track").onclick = () => {
      $("detail").close();
      if ($("stage").classList.contains("expanded")) expand();
      series.tracked = [{ name: s.name, color: group.color, value: f => f.shares[id] }];
      $("series").lastElementChild.textContent = s.name;
      $("series").lastElementChild.disabled = false;
      openTrend("tracked");
    };
    $("explore").onclick = () => {
      $("detail").close();
      if ($("stage").classList.contains("expanded")) expand();
      $("type").value = "all";
      selectLayer("species");
      setFocus(id);
      go("interactions");
    };
  }
  function guide() {
    dialog(`<h1>Model guide</h1>
      <p>MicrobiomeSimulator is for education and exploratory research, not clinical prediction. Classic starts with ${classicSize} (M. smithii). Use the header selector for a workbook start. Only its starting fractions are measurements.</p>
      <p>Species &rarr; Workbook shows the original fractions. The workbook doesn't specify a marker. 16S and 26S are rRNA markers, not proteins. Use Local file to view a real report separately from the simulation.</p>
      <p>Simulated 16S and 26S are paired snapshots, not measurements. The first samples modeled bacteria and archaea by genus; the second samples five fictional yeast signals, not fungi inferred from Seed1337. Both include illustrative recovery bias and random sampling. Equal read depths do not imply equal biomass. Change the material, region or depth to take another pair. Each simulated CSV contains counts for the selected marker only.</p>
      <p>Seed1337 starts on Vegetarian. Reported high butyrate and very low TMAO are represented by illustrative starting indices of 160 and 2. Only Seed1337 scales the displayed TMAO index to 4% of the reference signal. This is a scenario assumption, not a measurement or a change to liver chemistry. The export includes the unscaled signal.</p>
      <h2>Reading the colon atlas</h2>
      <p>In Lumen, rotate the cutaway to see pockets around the wall. Canvas 2D uses the same camera without GPU shading. Zoom is relative to the whole organ, not optical magnification. The graphics are not to scale.</p>
      <p>Dry solids and compressible gas displace liquid, including water inside the porous stool. Gas can move past the liquid or lodge in folds. The wall expands around a load and briefly contracts behind it. The pressure solver uses the remaining relative liquid area, not a full three-dimensional flow calculation. Diameter is relative to the reference width.</p>
      <p>Haustral pockets retain starch and gas and release them under strain. Green clusters show an illustrative extracellular polymer matrix (EPS) around attached cells. It spreads along the surface, slows nearby cells and erodes with shear. Biofilm cover is a surface index separate from the three volume fractions.</p>
      <p>Biofilm unwraps the wall. Mint cells are active and lavender cells are resting. The bars show mucus stores. Rings mark secretion pulses and amber marks a patch shedding gel back into the lumen. These are occupancy estimates, not cell counts.</p>
      <p>Lower Cohesion to make portions easier to split during a surge. Raise it to favor merging. Follow tracks a leading fragment or merged portion. Next stool advances up to 72 hours to the next evacuation. The reservoir may release several portions together. Sample weights reflect each portion's own travel history.</p>
      <p>Meal tracker highlights dry residue from one meal. Feed &amp; trace starts one new carbon trace through fermentation, growth and clearance; this is separate from dry residue. The form scale is a water-only illustration.</p>
      <p>Lab pauses the main clock. Sequencing saves simulated marker pairs and can collect automatically when the clock advances. Compare runs starts three diet branches or four dairy branches with matched histories. Export lab tables before resetting; they are not stored in the main JSON export.</p>
      <h2>Dairy &amp; immunity</h2>
      <p>Serve once in Lab, then advance time to follow undigested lactose in Colon &gt; Gradients. Live yogurt starters help digest their own serving upstream. They do not seed a new population. Residual sugar can retain water, support fermentation and change gas clearance. Breath indices are not ppm or a diagnosis. ${cite("yogurt")}.</p>
      <p>Local butyrate and a hypothetical bifidobacterial signal support regulatory activity. Barrier exposure drives inflammatory feedback. Treg, cytokine and junction readings are illustrative, not assays. The butyrate mechanism has experimental evidence in mice. ${cite("treg")}, ${cite("bifido")}.</p>
      <h2>Longevity &amp; bile acid ecology</h2>
      <p>In Lab &gt; Longevity, vary mucus repair and persistent inflammation independently. Test two study-inspired community shifts without rewriting the original abundances. Neither is a reconstructed person or a prediction of lifespan. ${cite("m116")}, ${cite("extreme")}, ${cite("aging")}.</p>
      <p>Secondary bile is the sum of five illustrative pools. Spreading LCA across derivatives changes composition, not total stock. The optional isoalloLCA signal is a mouse-inspired hypothesis. A missing guild is not proof of absent function. ${cite("bile")}, ${cite("bileAging")}, ${cite("bileImmune")}.</p>
      <p>Watch next advances the same run to a reversal or surge in the selected segment. Light arrows follow downstream flow; gold arrows show backflow. The signed flow chart shows hourly averages, not the instantaneous movement inside each pocket.</p>
      <p>In Flow, point or tap between the centerline at the top and mucus below. Streaks trace passive particles. Pressure is relative to the downstream edge. Shear stress is a magnitude; elastic stress and shear rate are signed. Base viscosity is the shear-thinning fluid's low-stress limit before adding yield and memory. The readings are model indices, not measurements.</p>
      <p>Yield zones shows where the contents move together as a plug rather than sliding past one another. A plug can travel even though its internal shear rate is zero. Plug depth is the fraction of the center-to-wall distance at the probe. Elastic stress shows the stored part of the stress. It can oppose a push and cause brief recoil after release.</p>
      <p>Change either slider, then play or step one hour. The settings affect every region without restarting the run. Set stress memory to zero to clear stored stress on the next step. Ellis only turns off both effects. The Ellis only readout compares net flow under the same wall motion and pressure, without changing the simulation.</p>
      <p>The wall squeezes a periodic section of the lumen. Cells, food fragments and dissolved resources ride the same local flow. Gold particles hold part of the existing fiber and starch supply. Multiple compatible cells can share a particle, and mucus users can anchor near the wall. The cell readout separates passive transport, Brownian jitter, swimming and binding corrections in patch widths over the last hour, not net displacement.</p>
      <p>The model prescribes daily wall motion and pressure forcing, not local speeds. A thin-channel approximation solves for flow with shear thinning: stronger stress lowers apparent viscosity. It is not a patient-specific 3D reconstruction. Representatives cross regional boundaries in both directions. Regional guild and chemical transport are calculated separately, so crossing never adds biomass.</p>
      <p>Gradients maps local competition in each segment. Select a cell to follow it. Amber lines show nearby cells drawing on the same food; mint lines show compatible release and uptake, not proven transfer. The map projects the two turnover volumes onto a moving grid; it is not another source of mass. Each nutrient map uses a relative scale. Acid pressure is a buffered index of fermentation products, not pH, toxins or deliberate attacks.</p>
      <p>Local depletion slows feeding. Flagellated illustrations bias their motion toward food and away from acid pressure; mucus users can linger at the wall. A division illustrates cumulative growth and does not add another population. These behaviors are model assumptions, not strain measurements. Unassigned rows use the background diet.</p>
      <p>Contested food highlights overlapping demand for the same resource in the last hour. A single heavy feeder cannot produce a hotspot. Mix lumen pauses the clock and spreads dissolved resources and fermentation products evenly in this segment. The wall-bound mucin pattern and past demand stay in place. Uptake and release are last-hour model carbon units. The access percentage shows the local effect on the next uptake calculation compared with even availability and no excess acid pressure.</p>
      <p>Switch between four segments. Each has an unwrapped 10 by 7 oxygen grid from lumen to capillaries, with local mucus turnover and attachment. The inner layer excludes cells; a breach marks near loss of that barrier, not a simulated infection. The oxygen view uses a shared scale. ${cite("axial")}, ${cite("barrier")}, ${cite("oxygen")}.</p>
      <p>The guild model uses saturating uptake, pH envelopes and a hydrogen inhibition proxy, not flux balance analysis. The spatial indices describe local activity and habitat, not additional conserved mass. Low butyrate reduces epithelial oxygen use. Mucus erosion can raise permeability and the inflammatory signal, increasing modeled nitrate and oxygen availability. ${cite("transit")}.</p>
      <h2>Run a comparison</h2>
      <p>Classic simulates a balanced first week. Workbook runs start paused at hour zero. Change a preset or slider, then press play. At 1&times;, one model hour takes two seconds. Space toggles play; +1 day advances and pauses. Restart restores the selected distribution.</p>
      <p>Tap a cell for its role. Use the network button over the microscope to trace selected studied pairs. Zoom and drag to explore. On smaller screens, scroll down for controls.</p>
      <h2>What changes?</h2>
      <p>Each slider is an independent supply index, not a diet percentage. Fiber excludes resistant starch. Mucin is host-derived. Four lumen and four mucus volumes exchange substrates every quarter hour. The conserved population masses set guild capacities. Local guild activity feeds back on uptake.</p>
      <p>Under Inputs &amp; trends, Carbon &amp; electron balance compares the inventory with the starting material plus net inputs. It includes the host precursor pools, temporary refuges and clearance. Buffer pH and the host response are simplified indices. The interaction map includes potential pathways outside the simulated pools.</p>
      <p>Drag the habitat or use the wheel to zoom. The mini-map shows your position in the colon. Shapes, sizes and colors are illustrative. Rounded workbook fractions are normalized to 100%; original values remain in the library.</p>
      <p>Workbook rows retain their own identities, including suffixes. Approximate roles are flagged in the library. Unassigned rows draw from a generic sugar and protein pool rather than a named pathway. Neither absent taxa nor new species are introduced.</p>
      <h2>Food and antibiotics</h2>
      <p>Meals pass through three upper-GI stores. Diet changes affect future meals; fasting leaves residual food in transit and host mucin intact. Auto schedules up to three distinct daily times. Feed now adds one meal and advances one hour. Transit changes washout of the lumen more than the attached community. Fat and ketosis are not modeled.</p>
      <p>The fictional narrow pulse targets fiber and butyrate guilds, while broad exposes all guilds. Exposure decays over time. A sheltered fraction returns gradually and some taxa remain absent until reset. These settings do not represent a real drug, dose, or susceptibility. See ${cite("recovery")} and ${cite("disruption")}.</p>
      <h2>Interactions and evidence</h2>
      <p>Colon &gt; Lumen and Microscope share one camera. Wheel or pinch to zoom; drag to pan. Choose Cell to center a nearby individual. Tap it to compare cells of that taxon or follow one by ID. The cutaway opens the near wall and keeps solid material opaque.</p>
      <p>Choose Families &gt; Next division to advance the live run and find two daughters. Select a portrait to inspect a relative. A mint ring marks your selection and dashed gold rings identify visible relatives. Dim cells marked zz are dormant. If a tracked cell divides or dies, tracking stops. Open Families to see its branch.</p>
      <p>Local food, stress and movement affect a sample's illustrative energy reserve. Growth costs energy. At division, the parent retires and two daughters share its remaining energy. A mature cell can wait for a free sample slot. Dormant cells drift without swimming or growing. They can wake after recharging or die after sustained depletion. Leaving the colon is not death.</p>
      <p>Each taxon has just one representative for uptake and contact. Family samples do not add biomass or encounters. Observed time is time tracked, not biological age. Local stress is a relative model index, not pH. Surface marks stay on their stool portion; their position is illustrative, not evidence of colonization.</p>
      <p>Representatives move between regions. A departing representative retires; a new ID samples existing biomass near the inlet. Contacts depend on distance in the tube, not screen overlap. Replay follows the recorded paths. Mint particles illustrate compatible exchanges.</p>
      <p>Cell contact samples a moving representative of each classified bacterial row. Some illustrative Bacteroidetes cells can strike; others only bump. A block prevents damage. Successful hits recycle biomass into peptides, not DNA transfer. The contact system is inspired by type VI secretion (T6SS), but the partners, timing and defenses are fictional. Neither sheet measures these traits. ${cite("contact")}.</p>
      <p>An arrow points from a possible supplier to a consumer. A dashed line means shared demand, not killing. A star marks a pair studied together, not every listed metabolite or a universal strain-level effect. Other links are hypotheses inferred from the illustrative resource table. No interaction strengths are fitted.</p>
      <p>Commensal describes a relationship with a host, not a phylum. The commensal filter highlights examples, not an exhaustive classification. Classic phylum labels are paired with newer names in the library.</p>
      <h2>Lysis is not transfer</h2>
      <p>The DNA storyboard uses fictional cells on the same clock. It does not change the community. Its outcomes and intervals are for illustration, not observations or probabilities. Bacterial 16S, 23S and 5S rRNA genes are not tracked as cargo.</p>
      <details><summary>Sources and further reading</summary><ul>${Object.entries(references).map(([id, [, title]]) => `<li>${cite(id)} &mdash; ${title}</li>`).join("")}</ul></details>`);
  }
  $("guide").onclick = $("map-guide").onclick = $("colon-guide").onclick = guide;
  $("about-h").onclick = () => dialog(`<h1>Shannon diversity</h1><p>This index reflects both richness and evenness across the individual taxa, not the six color groups.</p><p>H = &minus;&sum; p<sub>i</sub> ln(p<sub>i</sub>), where p is each taxon's fraction. Equal shares across all initial taxa would give ${Math.log(model.catalog.present.length).toFixed(2)}. This is not a health score.</p>`);

  for (const name of Object.keys(roles)) $("role").add(option(name, name));
  const lab = new StudyView(model, advance);
  $("open-dairy").onclick = () => {
    play(false);
    lab.mode("dairy");
    go("lab");
  };
  const reports = Assays.mount(() => model, pair => {
    play(false);
    lab.series.save(pair);
    $("series-message").textContent = `Saved the existing draw from ${pair.source} at hour ${pair.time}.`;
    lab.mode("samples");
    go("lab");
  });
  function browse(group = "") {
    reports.live();
    $("phylum").value = String(group);
    $("role").value = $("search").value = "";
    $("detected").checked = Boolean(model.sample);
    go("species");
  }
  $("all-species").onclick = () => browse();
  function library() {
    $("library-note").textContent = model.sample ?
      `${model.sample} | ${model.catalog.present.length} nonzero rows at start. Percentages are live. Open a row to see its original fraction.` :
      `Classic starts with ${classicSize}. All Classic shares and roles are illustrative.`;
    $("added-only").parentElement.hidden = Boolean(model.sample);
    const q = $("search").value.trim().toLowerCase();
    const group = $("phylum").value;
    const role = $("role").value;
    const visible = sorted.filter(s => {
      if (model.sample && $("detected").checked && !s.base) return false;
      if (!model.sample && $("added-only").checked && !s.added) return false;
      const keywords = [s.name, s.short, s.alias, s.phylum, groups[s.group].name, names(s.food + s.uses + s.makes),
        ...Object.keys(roles).filter(r => roles[r](s))].join(" ").toLowerCase();
      return (!group || s.group === +group) && (!role || roles[role](s)) && keywords.includes(q);
    });
    $("found").textContent = `${visible.length} / ${species.length}`;
    $("library").replaceChildren();
    for (const s of visible) {
      const button = document.createElement("button");
      button.className = "microbe";
      button.innerHTML = `<canvas></canvas><span>${s.name}<small>${dot(s.group)} ${s.group === 5 ? s.phylum : groups[s.group].name}</small></span>
        <b class="percent" data-share="${s.id}">${percentage(s.id)}</b>`;
      Microscope.portrait(button.firstChild, s);
      button.onclick = () => inspect(s.id);
      $("library").append(button);
    }
    if (!visible.length) {
      $("library").innerHTML = `<p>No species match these filters.</p><button class="outline">Clear filters</button>`;
      $("library").lastChild.onclick = () => browse();
    }
  }
  for (const id of ["phylum", "role", "search", "detected", "added-only"]) $(id).oninput = library;

  for (const s of sorted) $("focus").add(option(s.id, s.name));
  function setFocus(id) {
    focus = id;
    $("focus").value = id;
    page = 0;
    if (view === "interactions") graph();
  }
  $("focus").onchange = () => setFocus(+$("focus").value);
  $("type").onchange = () => setFocus(focus);
  $("prev").onclick = () => { page--; graph(); };
  $("next").onclick = () => { page++; graph(); };
  function graph() {
    const central = species[focus];
    const other = l => species[l.from === focus ? l.to : l.from];
    const matches = neighbors[focus].filter(l => {
      switch ($("type").value) {
        case "in": return l.kind === "feed" && l.to === focus;
        case "out": return l.kind === "feed" && l.from === focus;
        case "compete": return l.kind === "compete";
        case "study": return Boolean(l.ref);
        default: return true;
      }
    }).sort((a, b) => Number(Boolean(b.ref)) - Number(Boolean(a.ref)) || other(a).name.localeCompare(other(b).name));
    const edges = matches.slice(page * 6, page * 6 + 6);
    const slots = [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]];
    if (edges.length <= 2) slots[0][1] = slots[1][1] = 2;
    const paths = edges.map((l, i) => {
      const [col, row] = slots[i];
      const end = col === 1 ? 275 : 725, start = col === 1 ? 360 : 640, y = row * 160 - 80;
      const mid = col === 1 ? 320 : 680;
      const shape = `M${start} 240 C${mid} 240 ${mid} ${y} ${end} ${y}`;
      const dir = (l.from === focus ? 1 : -1) * (col === 1 ? -1 : 1);
      return l.kind === "compete" ? `<path d="${shape}" stroke="#ffc171" stroke-dasharray="5 5"/>` :
        `<path d="${shape}" stroke="#56e7c1"/><path d="M-5 -5L0 0 -5 5" transform="translate(${l.from === focus ? end + (col === 1 ? 21 : -21) : start + (col === 1 ? -5 : 5)} ${l.from === focus ? y : 240}) scale(${dir} 1)" stroke="#56e7c1"/>`;
    });
    const box = $("network");
    box.innerHTML = `<svg viewBox="0 0 1000 480" preserveAspectRatio="none" aria-hidden="true">${paths.join("")}</svg>
      <button class="node center"><canvas></canvas><em>${central.name}</em><small data-share="${focus}">${percentage(focus)}</small></button>`;
    Microscope.portrait(box.querySelector("canvas"), central);
    box.querySelector("button").onclick = () => inspect(focus);
    edges.forEach((l, i) => {
      const s = other(l);
      const button = document.createElement("button");
      button.className = `node ${l.kind}`;
      button.style.gridColumn = slots[i][0];
      button.style.gridRow = slots[i][1];
      const direction = l.kind === "compete" ? "Competes with" : l.from === focus ? "Feeds" : "Fed by";
      button.innerHTML = `<span class="direction">${l.ref ? "&#9733; " : ""}${direction}</span><em>${dot(s.group)} ${s.short}</em><small>${names(l.keys)}</small>`;
      button.title = `Focus on ${s.name}`;
      button.onclick = () => setFocus(s.id);
      box.append(button);
    });
    $("match-count").textContent = matches.length ? `${page * 6 + 1}\u2013${page * 6 + edges.length} of ${matches.length} links` : "No links for this filter. Try all interactions.";
    $("prev").disabled = !page;
    $("next").disabled = (page + 1) * 6 >= matches.length;
    $("evidence").innerHTML = `<strong>Reading the map:</strong> Start at <em>${central.short}</em>. Each link describes what this species shares with a neighbor. Overlap suggests competition, not lysis. Unstarred links are inferred, not confirmed.` +
      edges.filter(l => l.ref).map(l => `<br>&#9733; <em>${species[l.from].short}</em> to <em>${species[l.to].short}</em>: ${cite(l.ref)} (studied pairing; modeled products may differ).`).join("");
  }
  setFocus(focus);

  const indicators = [
    ["richness", "Richness", "#dfebfa", "recovery"], ["biomass", "Biomass", "#5babff", "recovery"],
    ["mucin", "Mucin pool", "#ff808e", "mucin"], ["butyrate", "Butyrate", "#56e7c1", "mucin"],
    ["tma", "TMA", "#ffb75d", "tma"], ["tmao", "Host TMAO", "#b298ff", "tma"]
  ];
  function trends(name) {
    showSeries(name);
    $("trends").scrollIntoView({ block: "start" });
  }
  function openTrend(name) {
    if (view === "simulation") return trends(name);
    window.addEventListener("hashchange", () => trends(name), { once: true });
    go("simulation");
  }
  for (const [key, name, color, metric] of indicators) {
    const item = document.createElement("button");
    item.style.setProperty("--accent", color);
    item.title = metric === "recovery" ? "Show biomass and biodiversity" : "Open pathway map";
    item.innerHTML = `<span>${name}</span><strong id="live-${key}"></strong><svg viewBox="0 0 60 27"><path/></svg>`;
    item.onclick = () => {
      if (metric === "recovery") return trends(metric);
      selectLayer(metric);
      go("interactions");
    };
    $("metrics").append(item);
  }
  $("analytics").onclick = () => trends($("series").value);
  $("back-field").onclick = () => window.scrollTo(0, 0);
  $("colon-trends").onclick = () => openTrend("recovery");
  $("pulse").onclick = $("disrupt").onclick = $("colon-pulse").onclick = () => {
    if (model.lastPulse !== null && model.hour - model.lastPulse < 24) return;
    stepRun($("spectrum").value);
    elapsed = 0;
    showSeries("recovery");
    refresh();
    notify("Antibiotic pulse applied. Use +1 day or play to follow recovery.");
  };
  function updateIndicators() {
    const frame = model.current;
    const net = model.budget.net;
    $("inventory").textContent = `Model units: ${frame.carbon.toFixed(2)} C and ${frame.electrons.toFixed(2)} electron equivalents. Net exchange: ${net.C.toFixed(2)} C / ${net.E.toFixed(2)} e.`;
    $("exchange").textContent = `Peak relative error: ${model.budget.peak.toExponential(1)}. Mean buffer pH: ${frame.bufferPH.toFixed(2)}. Host signal: ${(frame.hostSignal * 100).toFixed(0)}%.`;
    const n = model.catalog.present.length;
    for (const [key] of indicators) {
      const label = $(`live-${key}`);
      label.textContent = key === "richness" ? `${frame.richness}/${n}` : frame[key].toFixed(1);
      const data = model.history.slice(-48).map(f => f[key]);
      const low = Math.min(...data), high = Math.max(...data);
      const points = data.map((v, i) => `${i ? "L" : "M"}${i * 59 / 47} ${high === low ? 14 : 24 - 21 * (v - low) / (high - low)}`);
      label.nextSibling.firstChild.setAttribute("d", points.join(""));
    }
    const age = model.lastPulse === null ? null : model.hour - model.lastPulse;
    $("all-species").innerHTML = `${frame.richness} ${model.rank === "Genus" ? "genera" : "taxa"}${icon("right")}`;
    $("disturbance").hidden = age === null;
    $("pulse").disabled = $("disrupt").disabled = $("colon-pulse").disabled = age !== null && age < 24;
    const message = age === null ? "A fictional shock reduces biomass and richness. Not a drug-specific prediction."
      : `Post-antibiotics +${age}h \u00b7 ${frame.richness}/${n} taxa \u00b7 H ${frame.diversity.toFixed(2)}`;
    $("disturbance").textContent = message;
    $("recovery-status").textContent = message;
  }

  let layer = "mucin";
  const layers = [["mucin", "Mucin & butyrate"], ["tma", "TMA & TMAO"], ["species", "Taxon network"], ["contact", "Cell contact"]];
  selectGroup("layers", layers, layer, selectLayer);
  $("contact-note").innerHTML = `<strong>Simulated contacts, not measured attacks.</strong> Some Bacteroidetes strains use a contact-dependent type VI secretion system (T6SS). Here, blue cells have fictional abilities and recovery times. A strike is not evidence of gene transfer. ${cite("contact")}. Next contact advances up to 24 hours. Replay pauses the clock and never applies damage twice.`;
  function openContacts(event) {
    contacts.reset();
    layer = "contact";
    const alreadyHere = view === "interactions";
    if (event) play(false);
    if (event && !alreadyHere) window.addEventListener("hashchange", () => contacts.replay(event), { once: true });
    go("interactions");
    if (event && alreadyHere) contacts.replay(event);
  }
  $("atlas-contact").onclick = () => openContacts(atlas.contact);
  $("field-contact").onclick = () => openContacts(Microscope.featured(model.current.contacts));
  $("meet-step").onclick = () => advance(1);
  $("meet-next").onclick = () => {
    if (!model.system.strikes && ["hit", "blocked"].includes($("contact-filter").value)) {
      notify("Strikes are off. Select bumps or allow strikes.");
      return;
    }
    play(false);
    elapsed = 0;
    let event;
    for (let i = 0; i < 24 && !event; i++) {
      stepRun();
      event = Microscope.featured(model.current.contacts.filter(e => contacts.matches(e)));
    }
    refresh();
    if (event) contacts.replay(event);
    else notify("Advanced 24 h without a matching contact.");
  };
  function selectLayer(name) {
    layer = name;
    [...$("layers").children].forEach((button, i) => pressed(button, layers[i][0] === name));
    $("species-map").hidden = layer !== "species";
    $("pathways").hidden = layer === "species" || layer === "contact";
    $("contact-view").hidden = layer !== "contact";
    if (layer === "contact") return contacts.update();
    if (layer === "species") return graph();
    const mucin = layer === "mucin";
    const tiles = mucin ? [
      ["Mucin pool", "mucin", "Host-supplied glycans. Degraders draw down this pool.", "m", "#ff808e"],
      ["Mucin degradation", "breakdown", "Low fiber increases reliance on mucin.", "Mucin degraders", "#ff9e88"],
      ["Cross-feeding", "", "Acetate and glycan fragments become available to other microbes.", "network", "#ffc572"],
      ["Butyrate producers", "fermentation", "Fiber & starch input. Includes Roseburia when present.", "Butyrate producers", "#5babff"],
      ["Butyrate pool", "butyrate", "Includes <b data-value='fromMucin'></b> attributed to mucin cross-feeding.", "pulse", "#56e7c1"],
      ["Host renewal", "renewal", "Butyrate modulates modeled mucin supply back into the pool.", "reset", "#83e1e6"]
    ] : [
      ["Food precursors", "precursors", "Choline and L-carnitine reach the gut in this scenario.", "leaf", "#ffb75d"],
      ["Microbial TMA", "tma", "A microbial function converts some precursors into trimethylamine.", "network", "#56e7c1"],
      ["Liver conversion", "", "Absorbed TMA is oxidized by host enzymes, particularly FMO3.", "pulse", "#5babff"],
      ["Host TMAO", "tmao", model.sample === "Seed1337" ? "Seed1337: reported very low TMAO. The scenario shows 4% of the reference signal, not an assay." : "Trimethylamine N-oxide lags TMA. A simplified loss term represents clearance.", "m", "#b298ff"]
    ];
    $("pathways").innerHTML = `<div class="row path-caption"><span>Live model indices &middot; not concentrations</span><span class="path-time"></span></div>
      <div class="flow ${mucin ? "loop" : "linear"}">` + tiles.map(([title, key, caption, symbol, color], i) =>
        `<article style="--accent:${color}" class="flow-step s${i}">
        <div class="row"><small>0${i + 1}</small>${roles[symbol] ? `<canvas data-guild="${symbol}"></canvas>` : icon(symbol)}</div>
        <h2>${title}</h2>${key ? `<strong data-value="${key}"></strong>` : ""}
        <p>${caption}</p>${roles[symbol] ? `<button class="link" data-role="${symbol}"></button>` : ""}
        </article>`).join("") + `</div>
        <div class="note">${mucin ?
          `<strong>The loop is conditional.</strong> Mucin users can support butyrate producers through shared metabolites. Some butyrate producers also use dietary substrates. Butyrate can change MUC2 expression, but expression is not mucus thickness. This model illustrates one possible feedback, not a protective effect. ${cite("mucus")}, ${cite("muc2")}, ${cite("thickness")}.`
          : `<strong>Function, not a "bad bacteria" label.</strong> TMA production depends on strain and available substrates. Neither workbook sheet measures that activity. This model uses precursor intake and a pooled microbial capacity, not species-specific assignments. It does not predict cardiovascular risk. ${cite("choline")}, ${cite("carnitine")}, ${cite("liver")}.`}</div>
        <button class="outline" id="show-trend">${icon("pulse")}View trend</button>`;
    $("pathways").querySelectorAll("[data-role]").forEach(button => {
      const role = button.dataset.role;
      const members = model.catalog.present.filter(roles[role]);
      const portrait = button.parentElement.querySelector("canvas");
      const representative = members.find(s => s.name.startsWith("Roseburia")) || members[0];
      if (representative) Microscope.portrait(portrait, representative);
      else portrait.hidden = true;
      button.onclick = () => {
        $("phylum").value = $("search").value = "";
        $("role").value = role;
        $("detected").checked = Boolean(model.sample);
        go("species");
      };
    });
    $("show-trend").onclick = () => openTrend(name);
    updatePathway();
  }
  function updatePathway() {
    if (layer === "contact") return contacts.update();
    if (layer === "species") return;
    $("pathways").querySelector(".path-time").textContent = stamp(model.hour);
    $("pathways").querySelectorAll("[data-value]").forEach(el => {
      el.textContent = model.current[el.dataset.value].toFixed(1);
    });
    $("pathways").querySelectorAll("[data-role]").forEach(el => {
      const members = model.catalog.present.filter(s => roles[el.dataset.role](s) && model.current.shares[s.id]);
      const total = members.reduce((n, s) => n + model.current.shares[s.id], 0);
      el.textContent = `${members.length} taxa \u00b7 ${total.toFixed(1)}% \u203a`;
    });
  }

  function drawStage(canvas, stage) {
    canvas.width = 240;
    canvas.height = 140;
    const c = canvas.getContext("2d");
    function cell(x, color, name, broken) {
      c.strokeStyle = color;
      c.fillStyle = color + "29";
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(x - 38, 40, 76, 54, 28);
      c.fill();
      c.stroke();
      if (broken) c.clearRect(x + 23, 48, 20, 36);
      c.fillStyle = color;
      c.font = "bold 24px sans-serif";
      c.fillText(name, x - 8, 76);
    }
    function fragment(x, y, color) {
      c.strokeStyle = color;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 8, y - 28, x + 17, y + 28, x + 25, y);
      c.stroke();
    }
    if (stage === "Lysis") {
      cell(60, "#5babff", "A");
      cell(154, "#ff808e", "B", true);
      fragment(197, 68, "#ffb75d");
    } else if (stage === "DNA released") {
      cell(59, "#ff808e", "B", true);
      fragment(114, 60, "#ffb75d");
      fragment(160, 94, "#ffb75d");
    } else if (stage === "Fragment lost") {
      for (let i = 0; i < 12; i++) {
        c.fillStyle = `rgba(255,183,93,${1 - i / 14})`;
        c.fillRect(65 + i * 10, 64 + 20 * Math.sin(i * 2), 6, 6);
      }
    } else {
      cell(135, "#56e7c1", "C");
      if (stage === "Marker retained") fragment(143, 68, "#ffb75d");
      if (stage === "Possible uptake") fragment(82, 68, "#ffb75d");
    }
  }
  let lastEpisodeKey = "";
  function renderDNA() {
    const entries = stories(model.hour);
    if (following || !entries.some(e => e.index === selectedStory)) selectedStory = entries[0].index;
    const current = entries.find(e => e.index === selectedStory);
    const key = `${entries[0].index}-${entries[0].steps.length}-${selectedStory}-${following}`;
    if (key === lastEpisodeKey) return;
    lastEpisodeKey = key;
    $("episode").replaceChildren();
    $("log").replaceChildren();
    for (const e of entries) {
      const title = `Event ${pad(e.index + 1)}`;
      $("episode").add(option(e.index, `${title} \u00b7 ${stamp(e.steps[0].hour)}`));
      const button = document.createElement("button");
      button.className = current === e ? "active" : "";
      button.innerHTML = `<span>${title}</span><time>${stamp(e.steps[0].hour)}</time><small>${e.steps.at(-1).title}${e.done ? "" : " &middot; in progress"}</small>`;
      button.onclick = () => { chooseEpisode(e.index); $("dna-heading").scrollIntoView({ block: "nearest" }); };
      $("log").append(button);
    }
    $("episode").value = selectedStory;
    $("sequence").innerHTML = current.steps.map(step =>
      `<article class="panel"><time>${stamp(step.hour)}</time><canvas></canvas><strong>${step.title}</strong><p>${step.text}</p></article>`).join("");
    $("sequence").querySelectorAll("canvas").forEach((canvas, i) => drawStage(canvas, current.steps[i].title));
    $("live-story").textContent = following ? "Following latest" : "Follow latest";
    $("live-story").disabled = following;
    $("advance").title = "Pause and advance the entire model to the next storyboard step";
  }
  function chooseEpisode(id) {
    selectedStory = id;
    following = false;
    renderDNA();
  }
  $("episode").onchange = () => chooseEpisode(+$("episode").value);
  $("live-story").onclick = () => { following = true; renderDNA(); };
  $("advance").onclick = () => {
    following = true;
    const now = stories(model.hour)[0];
    let delta = 1;
    while (delta < 12) {
      const future = stories(model.hour + delta)[0];
      if (future.index !== now.index || future.steps.length !== now.steps.length) break;
      delta++;
    }
    advance(delta);
  };
  $("export").onclick = () => {
    const world = new Habitat.Frame(model, 1);
    const snapshot = {
      model: "MicrobiomeSimulator 3.5 | illustrative, not calibrated",
      profile: model.sample, rank: model.rank,
      startDiet: model.startDiet, reportedContext: model.sample === "Seed1337" ? "Vegetarian; high butyrate, very low TMAO (qualitative)" : null,
      tmaoDisplayScale: model.system.tmaoSignal,
      contactCompetition: { enabled: model.system.strikes, description: "Fictional cell avatars, not strain evidence. Events recorded in hourly history." },
      spatial: { regions: Colon.regions, guilds: Colon.guilds, state: model.colon,
        coordinates: "End-of-hour world XYZ, unrotated model units. Axial s = region + local x; turn is in revolutions." },
      individuals: {
        description: "Illustrative cell families and surface marks, not additional biomass, measured cells or contacts. Energy, cycle and food are normalized indices. Contact representatives are in gradients.segments.",
        historyHours: Individuals.historyHours, events: field.cohort.events, totals: field.cohort.totals,
        samples: [...field.cohort.byUid.values()].filter(c => (c.observer || c.portion) && !c.departed).flatMap(c => {
          const pos = world.cell(c);
          if (!pos) return [];
          const {x, y, z, s} = pos;
          return [{id: c.id, uid: c.uid, since: field.cohort.since.get(c.uid), world: {x, y, z, s},
            life: c.life, portion: c.portion, attached: c.attached, carrier: c.carrier, crossings: c.crossings, motion: c.motion}];
        })
      },
      passage: { lastStool: model.system.lastStool ?? null, yeastLabels: Digesta.yeast,
        carbonTrace: model.system.carbonTrace, rectalBiomass: model.system.rectal,
        description: "Simulated outlet biomass by taxon ID. Residue and yeast signals are illustrative indices, not measurements." },
      gradients: { width: Gradients.W, height: Gradients.H, units: "Projected stock per pixel; pressure is a relative index",
        segments: model.system.patches.map(({chemistry, cells, food}) => ({
          cells: cells.map(({residence, touching, ...cell}) => {
            const {x, y, z, s} = world.cell(cell);
            return {...cell, world: {x, y, z, s}, touching: [...(touching || [])],
              residence: Object.fromEntries(residence || [])};
          }),
          food, mixed: Boolean(chemistry.mixed), pressure: Array.from(chemistry.pressure),
          relativeVolume: Array.from(chemistry.volume),
          grids: Object.fromEntries(Gradients.keys.map(k => [k, Array.from(chemistry.grids[k])]))
        })) },
      balance: model.budget,
      hour: model.hour, inputs, settings: model.levels, resources, groups, species,
      links, references, history: model.history,
      fictionalDNAEvents: stories(model.hour)
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `MicrobiomeSimulator-hour-${model.hour}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  function go(name) {
    if (location.hash === `#${name}`) route();
    else location.hash = name;
  }
  function route() {
    const routes = ["colon", "simulation", "species", "interactions", "dna", "lab"];
    view = routes.find(v => `#${v}` === location.hash) || "colon";
    if (!["colon", "simulation"].includes(view)) atlas.tracking = null;
    field.pointer = null;
    if (view === "simulation" && field.zoom === 1 && !field.moving) field.aim("liquid");
    if (view === "lab") play(false);
    else if (lab.trials.running) lab.trials.toggle(false);
    routes.forEach(v => { $(v).hidden = v !== view; });
    document.querySelectorAll("nav a").forEach(a => {
      if (a.hash === `#${view}`) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    if (view !== "simulation" && $("stage").classList.contains("expanded")) expand();
    if (view === "species") library();
    if (view === "interactions") selectLayer(layer);
    $(view).scrollTop = 0;
    window.scrollTo(0, 0);
    refresh();
  }
  window.addEventListener("hashchange", route);
  play(running);
  showLevels();
  showSeries("population");
  route();

  let previous = performance.now(), lastDraw = -Infinity;
  function tick(now) {
    const dt = Math.max(0, Math.min(250, now - previous));
    previous = now;
    if (running && !document.hidden) {
      elapsed += dt * speed;
      if (!reduced.matches) motion += dt / 1000;
      if (elapsed >= 2000) {
        while (elapsed >= 2000) {
          elapsed -= 2000;
          stepRun();
        }
        animatedFrame = model.current;
        refresh();
      }
    }
    const progress = running && !reduced.matches && speed <= 2 ? elapsed / 2000 : 0.51;
    if (view === "simulation" && running && !reduced.matches && now - lastDraw >= 32) {
      field.draw(motion, model.current);
      lastDraw = now;
    }
    if (view === "colon" && running && !reduced.matches && now - lastDraw >= 32) {
      atlas.draw(motion);
      lastDraw = now;
    }
    if (view === "interactions" && layer === "contact" && (running || contacts.started !== null) && now - lastDraw >= 32) {
      contacts.draw(progress);
      lastDraw = now;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
