"use strict";

// Reports sample the model; neither synthetic nor imported counts feed it.
const Assays = (() => {
  const contents = typeof module === "undefined" ? Digesta : require("./digesta.js");
  const descriptions = {
    workbook: ["Workbook abundance", "Original fractions shown as percentages. Genus and species are taxonomic resolutions. The workbook does not identify the sequencing method."],
    "16S": ["16S rRNA gene", "A marker used to profile bacteria and archaea. A read count is not a cell count, and many 16S results cannot resolve individual species."],
    "26S": ["26S rRNA gene", "A large-subunit marker used for yeasts and some other fungi. This is not a second census of the bacteria in the 16S view."],
    proteins: ["Protein measurements", "Metaproteomics measures proteins rather than ribosomal genes. Signal intensity is not a microbial abundance or a direct measure of enzyme activity."]
  };
  const units = {reads: "reads", fraction: "%", percent: "%", intensity: "intensity", spectral_count: "spectra"};

  // Quoted CSV/TSV fields can contain a delimiter, newline or doubled quote.
  function table(text) {
    text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    const separator = text.split("\n", 1)[0].includes("\t") ? "\t" : ",";
    const rows = [];
    let row = [], field = "", quoted = false, closed = false;
    for (let i = 0; i <= text.length; i++) {
      const c = text[i] ?? "\n";
      if (quoted) {
        if (c !== '"') field += c;
        else if (text[i + 1] === '"') { field += c; i++; }
        else { quoted = false; closed = true; }
      } else if (c === separator || c === "\n") {
        row.push(field.trim());
        field = "";
        closed = false;
        if (c === "\n") {
          if (row.length > 1 || row[0]) rows.push(row);
          row = [];
        }
      } else if (c === '"' && !field && !closed) quoted = true;
      else if (closed || c === '"') throw new Error("Check the quotation marks in the table.");
      else field += c;
    }
    if (quoted) throw new Error("The last quoted field is incomplete.");
    return rows;
  }

  function parse(text, assay) {
    const [header = [], ...rows] = table(text);
    const keys = header.map(s => s.toLowerCase().replace(/\s+/g, "_"));
    const protein = assay === "proteins";
    const feature = protein ? "protein" : "taxon";
    const metrics = keys.filter(k => Object.hasOwn(units, k));
    const metric = metrics[0];
    if (new Set(keys).size !== keys.length || !keys.includes(feature) || metrics.length !== 1 ||
        (protein ? !["spectral_count", "intensity"].includes(metric) : keys.includes("protein") ||
          !["reads", "fraction", "percent"].includes(metric))) {
      throw new Error(`Expected ${feature} and one ${protein ? "intensity or spectral_count" : "reads, percent or fraction"} column.`);
    }
    if (!rows.length) throw new Error("The table has no results.");
    const col = name => keys.indexOf(name);
    const sample = rows[0][col("sample")];
    const entries = rows.map((row, i) => {
      const at = `Row ${i + 2}`;
      if (row.length !== keys.length || !row[col(feature)]) throw new Error(`${at}: missing label or wrong number of columns.`);
      if (keys.includes("sample") && (!sample || row[col("sample")] !== sample)) {
        throw new Error("Use one sample per file. Check the sample column.");
      }
      if (keys.includes("assay") && row[col("assay")].toLowerCase() !== assay.toLowerCase()) {
        throw new Error(`${at}: the assay column does not match the selected view.`);
      }
      const raw = row[col(metric)];
      const n = Number(raw);
      if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(n) ||
          (metric === "fraction" && n > 1) || (metric === "percent" && n > 100) ||
          (["reads", "spectral_count"].includes(metric) && !Number.isSafeInteger(n))) {
        throw new Error(`${at}: invalid ${metric} value. Use nonnegative numbers without unit symbols.`);
      }
      return {label: row[col(feature)], taxon: protein ? row[col("taxon")] : "", value: metric === "fraction" ? 100 * n : n};
    });
    return {entries, unit: units[metric], sample};
  }

  function workbook(rank, sample) {
    const {names, samples} = BatchProfiles[rank];
    return {unit: "%", entries: names.map((label, i) => ({label, value: (samples[sample][i] ?? 0) * 100}))};
  }

  // Independent, reproducible draws. A fixed label bias illustrates unequal
  // marker recovery; it is not a measured copy number or primer efficiency.
  function reads(weights, depth, seed) {
    const labels = [], cumulative = [];
    let total = 0;
    for (const [label, weight] of weights) {
      if (!(weight > 0)) continue;
      let code = 0;
      for (const c of label) code = (31 * code + c.charCodeAt(0)) >>> 0;
      total += weight * (0.7 + (code % 61) / 100);
      cumulative.push(total);
      labels.push({label, value: 0});
    }
    for (let i = 0; total && i < depth; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const pick = total * seed / 4294967296;
      let lo = 0, hi = labels.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (pick < cumulative[mid]) hi = mid;
        else lo = mid + 1;
      }
      labels[lo].value++;
    }
    return {unit: "reads", entries: labels.filter(r => r.value)};
  }

  function simulate(model, site, region, depth, replicate = 1) {
    const stool = site === "stool" ? model.system.lastStool : null;
    if (site === "stool" && !stool) return null;
    const mucus = site === "mucus", node = model.colon.nodes[region];
    const genera = new Map();
    for (const a of model.system.agents) {
      const genus = model.catalog.species[a.id].name.split(" ")[0];
      if (genus === "Blastocystis") continue; // Eukaryotic rows are not 16S templates.
      const suspended = a.location === region + 1 && (a.cell.matrix != null || a.cell.carrier != null) ? 0.35 : 1;
      const amount = stool ? stool.mass[a.id] :
        model.system.sampleWeight(a, region, mucus) * (mucus ? 1 : suspended);
      genera.set(genus, (genera.get(genus) || 0) + amount);
    }
    const signal = stool ? stool.yeast : mucus ? node.mural : node.yeast;
    const time = stool ? stool.time : model.hour;
    const seed = Math.imul(4 * time + 1, 7919) + Math.imul(replicate, 104729) +
      (stool ? 73 : region * 11 + Number(mucus));
    const source = stool ? `Passed stool #${stool.ids.join(" + #")}` :
      `${Colon.regions[region]} ${mucus ? "outer mucus" : "lumen fluid"}`;
    return {
      source, time, depth, replicate, site, region: stool ? null : region,
      batch: stool?.batch ?? null,
      signals: {"16S": Object.fromEntries(genera), "26S": Object.fromEntries(contents.yeast.map((k, i) => [k, signal[i]]))},
      "16S": reads(genera, depth, seed),
      "26S": reads(contents.yeast.map((name, i) => [name, signal[i]]), depth, seed ^ 0x2574da91)
    };
  }

  function csv(pair, assay) {
    const sample = `Simulated ${pair.source} hour ${pair.time} draw ${pair.replicate}`;
    return ["sample,assay,taxon,reads", ...pair[assay].entries.map(r =>
      `${sample},${assay},"${r.label.replaceAll('"', '""')}",${r.value}`)].join("\r\n");
  }

  function mount(getModel, savePair) {
    const $ = id => document.getElementById(id);
    const files = new Map();
    const buttons = [...$("library-mode").children];
    const picker = $("report-file"), samples = $("report-sample"), rank = $("report-rank");
    const search = $("report-search"), output = $("report-rows");
    let mode = "live", report, visible, shown;
    const site = $("sample-site"), region = $("sample-region"), depth = $("sample-depth");
    let pair, imported = false, draw = 0, owner = getModel();
    for (const [i, name] of Colon.regions.entries()) region.add(new Option(name, i));
    function collect() {
      const m = getModel();
      if (site.value === "stool" && !m.system.lastStool) site.value = "liquid";
      region.disabled = site.value === "stool";
      pair = simulate(m, site.value, +region.value, +depth.value, ++draw);
    }
    for (const label of Object.keys(globalThis.BatchProfiles?.Genus.samples || {})) samples.add(new Option(label, label));
    if (!samples.length) buttons.find(b => b.dataset.report === "workbook").disabled = true;

    function appendPage() {
      const peak = report.entries[0].value;
      for (const {label, taxon, value} of visible.slice(shown, shown + 30)) {
        const line = document.createElement("div");
        const name = document.createElement("span"), amount = document.createElement("b");
        name.textContent = label;
        if (taxon) {
          const source = document.createElement("small");
          source.textContent = taxon;
          name.append(source);
        }
        const number = value.toLocaleString("en-US", {maximumSignificantDigits: 10});
        amount.textContent = report.unit === "%" ? `${number}%` : `${number} ${report.unit}`;
        if (report === pair?.[mode]) {
          const percent = document.createElement("small");
          percent.textContent = `${(100 * value / pair.depth).toFixed(2)}% of ${mode} reads`;
          amount.append(percent);
        }
        line.style.setProperty("--share", `${peak ? 100 * (value / peak) : 0}%`);
        line.append(name, amount);
        output.append(line);
        shown++;
      }
      $("report-count").textContent = `${shown} / ${visible.length} rows`;
      $("more-rows").hidden = shown === visible.length;
      if (!visible.length) output.textContent = "No matching rows.";
    }

    function filter() {
      const q = search.value.trim().toLowerCase();
      visible = report.entries.filter(r => (mode !== "workbook" || !$("nonzero").checked || r.value > 0) &&
        `${r.label} ${r.taxon || ""}`.toLowerCase().includes(q));
      output.replaceChildren();
      shown = 0;
      appendPage();
    }

    function show(next) {
      mode = next;
      const live = mode === "live", book = mode === "workbook";
      for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.report === mode));
      $("found").hidden = $("live-library").hidden = !live;
      $("lab-report").hidden = live;
      if (live) return;
      const [heading, description] = descriptions[mode];
      $("report-heading").textContent = heading;
      $("report-description").textContent = description;
      $("workbook-controls").hidden = !book;
      if (book) $("nonzero").parentElement.hidden = Object.keys(BatchProfiles[rank.value].samples[samples.value]).length === BatchProfiles[rank.value].names.length;
      const marker = mode === "16S" || mode === "26S", synthetic = marker && !imported;
      $("marker-source").hidden = !marker;
      $("simulated-sample").hidden = !synthetic;
      $("marker-sim").setAttribute("aria-pressed", String(!imported));
      $("marker-file").setAttribute("aria-pressed", String(imported));
      $("report-import").hidden = book || synthetic;
      if (synthetic) {
        site.querySelector("[value=stool]").disabled = !getModel().system.lastStool;
        if (!pair) collect();
        region.hidden = site.value === "stool";
        $("sample-note").textContent = mode === "16S" ?
          "Simulated genus-level reads from modeled bacteria and archaea, not measured DNA." :
          "Simulated yeast reads from a separate illustrative community. No fungi are inferred from the workbook.";
      }
      $("report-error").hidden = true;
      $("report-format").textContent = "One sample per local CSV or TSV. Columns: " + (mode === "proteins" ?
        "protein, intensity (or spectral_count). Optional: taxon." :
        "taxon, reads (or percent or fraction). Use numeric values without %.");
      search.value = "";
      report = book ? workbook(rank.value, samples.value) : synthetic ? pair[mode] : files.get(mode);
      $("report-browser").hidden = $("forget-report").hidden = !report;
      $("open-report").textContent = report ? "Replace file" : "Open CSV or TSV";
      output.replaceChildren();
      if (!report) {
        $("report-source").textContent = "No report loaded. Files stay in this tab, separate from the simulator and its exports.";
        return;
      }
      const source = synthetic ? `Simulated pair ${pair.replicate} / ${pair.source} / Hour ${pair.time} / ${report.entries.length ? pair.depth.toLocaleString("en-US") : 0} ${mode} reads` :
        book ? `${samples.value} / ${rank.value}` :
        [report.file, report.sample, "Independent of the live profile"].filter(Boolean).join(" / ");
      $("report-source").textContent = `${source} | ${report.entries.length} rows. Bars scale to the largest value in this report only.`;
      report.entries.sort((a, b) => b.value - a.value);
      filter();
    }

    $("open-report").onclick = () => picker.click();
    $("marker-sim").onclick = () => { imported = false; show(mode); };
    $("marker-file").onclick = () => { imported = true; show(mode); };
    site.onchange = region.onchange = depth.onchange = $("take-pair").onclick = () => { collect(); show(mode); };
    $("save-pair").onclick = () => { if (pair && !imported) savePair(pair); };
    $("sample-csv").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv(pair, mode)], {type: "text/csv"}));
      a.download = `MicrobiomeSimulator-simulated-${mode}-hour-${pair.time}-draw-${pair.replicate}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    };
    picker.onchange = async () => {
      const file = picker.files[0], selected = mode;
      if (!file) return;
      picker.value = "";
      $("open-report").disabled = $("forget-report").disabled = true;
      try {
        const result = parse(await file.text(), selected);
        files.set(selected, {...result, file: file.name});
        if (mode === selected) show(selected);
      } catch (error) {
        if (mode === selected) {
          $("report-error").textContent = `Not loaded. ${error.message}`;
          $("report-error").hidden = false;
        }
      } finally {
        $("open-report").disabled = $("forget-report").disabled = false;
      }
    };
    $("forget-report").onclick = () => { files.delete(mode); show(mode); };
    $("more-rows").onclick = appendPage;
    search.oninput = $("nonzero").onchange = filter;
    samples.onchange = rank.onchange = () => show("workbook");
    for (const button of buttons) button.onclick = () => show(button.dataset.report);
    return {
      stool() {
        imported = false;
        site.value = "stool";
        collect();
        show("16S");
      },
      refresh() {
        site.querySelector("[value=stool]").disabled = !getModel().system.lastStool;
      },
      live(sample, resolution) {
        if (owner !== getModel()) {
          owner = getModel();
          pair = null;
          draw = 0;
          site.value = "liquid";
          region.value = "0";
        }
        if (sample) { samples.value = sample; rank.value = resolution; }
        $("added-only").checked = false;
        show("live");
      }
    };
  }
  return {parse, workbook, simulate, csv, mount};
})();

if (typeof module !== "undefined") module.exports = Assays;
