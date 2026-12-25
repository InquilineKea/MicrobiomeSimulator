"use strict";

globalThis.FamilyView = (() => {
  const $ = id => document.getElementById(id);
  const percent = value => `${Math.round(value * 100)}%`;
  const labels = {division: "Divided", sleep: "Entered dormancy", wake: "Woke up",
    death: "Died (depleted)", exit: "Left colon", removed: "Taxon lost", arrival: "New founder"};

  function meters(life) {
    return `<div class="life-meters">
      <label>Energy <b>${percent(life.energy)}</b><progress max="1" value="${life.energy}"></progress></label>
      <label>Growth cycle <b>${percent(life.cycle)}</b><progress max="1" value="${life.cycle}"></progress></label>
    </div>`;
  }

  function summary(c) {
    const l = c.life;
    const origin = l.parent ? `Parent #${l.parent}` : "Founder";
    return `<div class="lineage-heading"><b>${Individuals.stage(l)}</b> G${l.generation} &middot; ${origin}</div>
      ${meters(l)}
      <p>Family #${l.family} &middot; Local food ${percent(l.food)}
      ${l.dormant ? " &middot; Growth and swimming paused" : l.cycle === 1 ? " &middot; Waiting for energy or sample space" : ""}</p>`;
  }

  function open({cohort, dialog, inspect, follow, advance, stamp}, family, message = "", category = "all") {
    const {model, events, totals} = cohort;
    const species = model.catalog.species;
    const live = cohort.samples.filter(c => !c.departed);
    const families = new Map();
    // Keep extinct branches accessible until their last recorded event expires.
    for (const e of events) families.set(e.family, e.id);
    for (const c of live) families.set(c.life.family, c.id);
    const recent = events.findLast(e => e.type === "division");
    if (!families.has(family)) family = recent?.family ?? live[0]?.life.family ?? events.at(-1)?.family;
    const members = live.filter(c => c.life.family === family);
    const history = events.filter(e => e.family === family).reverse();
    const splits = history.filter(e => e.type === "division");
    const dormant = live.filter(c => c.life.dormant);
    const options = {cohort, dialog, inspect, follow, advance, stamp};
    const show = (key, note) => open(options, key, note);
    const member = uid => {
      const c = cohort.byUid.get(uid);
      if (c && !c.departed) return `<button data-member="${uid}">#${uid}<small>${Individuals.stage(c.life)}</small></button>`;
      const event = history.find(e => e.uid === uid);
      return `<span>#${uid}<small>${event ? labels[event.type] : "Outside history"}</small></span>`;
    };
    dialog(`<section class="family-view">
      <h1>Cell families</h1>
      <p>${stamp(model.hour)} &middot; Tracked samples, not population counts</p>
      <div class="life-counts">
        <div><b>${live.length}</b>Living</div><div><b>${dormant.length}</b>Dormant</div>
        <div><b>${totals.division}</b>Divisions</div><div><b>${totals.death}</b>Deaths</div>
      </div>
      <div class="individual-tools">
        <button class="primary" id="next-division">Next division</button>
        <button class="outline" id="family-step">+1 h</button>
      </div>
      <p>${message || "Next division advances this run by up to 24 h and opens the dividing family."}</p>
      <div class="family-menus">
        <select id="family-filter" aria-label="Browse families by activity">
          <option value="all">All families</option><option value="division">Divisions</option>
          <option value="sleep">Dormant now</option><option value="wake">Woke up</option>
          <option value="death">Deaths</option><option value="exit">Exits</option>
        </select>
        <select id="family-select" aria-label="Choose a family"></select>
      </div>
      ${family ? `<h2><em>${species[families.get(family)].name}</em></h2>
        <p>Founder #${family} &middot; ${members.length} living &middot; ${splits.length} ${splits.length === 1 ? "division" : "divisions"} in the last ${Individuals.historyHours}&nbsp;h</p>
        <div class="family-members">${members.map(c => `<article class="individual">
          <button data-member="${c.uid}"><canvas></canvas><span>#${c.uid} &rsaquo;<small>G${c.life.generation} / ${Individuals.stage(c.life)}</small></span></button>
          <p>${Colon.regions[c.region]} &middot; ${c.life.parent ? `From #${c.life.parent}` : "Founder"}</p>
          ${meters(c.life)}<button class="outline" data-follow="${c.uid}">Follow in lumen</button>
        </article>`).join("")}</div>
        ${members.length ? "" : "<p>No living samples remain in this family.</p>"}
        ${splits.length ? `<h2>Branches</h2>${splits.map(e => `
          <div class="family-branch">
            <div>${stamp(e.hour)} &middot; G${e.generation} #${e.uid}</div>
            <div>${e.daughters.map(member).join("")}</div>
          </div>`).join("")}` : ""}
        <h2>Family history</h2>
        ${history.map(e => `<div class="life-event"><time>${stamp(e.hour)}</time><b>#${e.uid}</b>${labels[e.type]}</div>`).join("") || "<p>No events recorded yet.</p>"}` :
        "<p>No family samples available.</p>"}
      <p>Divisions and deaths are cumulative for this display run. The last ${Individuals.historyHours} h of events are retained. Life cycles are illustrative and do not add taxon biomass or contacts.</p>
    </section>`);
    const menu = $("family-select"), filter = $("family-filter");
    for (const option of filter.options) {
      const type = option.value;
      option.disabled = type === "sleep" ? !dormant.length : type !== "all" && !events.some(e => e.type === type);
    }
    filter.value = category;
    const populate = () => {
      const type = filter.value;
      const keys = type === "all" ? [...families.keys()] : type === "sleep" ? dormant.map(c => c.life.family) :
        events.filter(e => e.type === type).map(e => e.family).reverse();
      const choices = [...new Set(keys)].map(key => new Option(`${species[families.get(key)].short} #${key}`, key));
      if (type === "all") choices.sort((a, b) => a.text.localeCompare(b.text));
      menu.replaceChildren(...choices);
      if (!choices.length) menu.add(new Option("No matching families", ""));
      menu.disabled = !choices.length;
      if (keys.includes(family)) menu.value = family;
    };
    populate();
    filter.onchange = () => {
      populate();
      if (menu.value && menu.value !== family) open(options, menu.value, "", filter.value);
    };
    menu.onchange = () => open(options, menu.value, "", filter.value);
    $("family-step").onclick = () => { advance(1); show(family); };
    $("next-division").onclick = () => {
      const start = model.hour, before = totals.division;
      advance(24, () => totals.division > before);
      const divisions = cohort.events.filter(e => e.hour > start && e.type === "division");
      const event = divisions.find(e => e.daughters.every(uid => {
        const c = cohort.byUid.get(uid);
        return c && !c.departed && c.matrix == null;
      })) ?? divisions.at(-1);
      show(event?.family ?? family, `Advanced ${model.hour - start} h. ${event ?
        `#${event.uid} divided into #${event.daughters.join(" and #")}.` : "No division in this interval."}`);
    };
    for (const b of $("content").querySelectorAll("[data-member]")) {
      const c = cohort.byUid.get(b.dataset.member);
      const canvas = b.querySelector("canvas");
      if (canvas) Microscope.portrait(canvas, species[c.id], 155, -0.38, Individuals.look(c));
      b.onclick = () => inspect(c.id, c);
    }
    for (const b of $("content").querySelectorAll("[data-follow]")) b.onclick = () => follow(b.dataset.follow);
  }
  return {open, summary};
})();
