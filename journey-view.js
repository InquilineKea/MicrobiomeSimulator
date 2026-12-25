"use strict";

globalThis.JourneyView = (() => {
  const $ = id => document.getElementById(id);
  const stages = ["Upper GI", "Forming", ...Colon.regions, "Rectum", "Passed"];
  const pct = v => `${(100 * v).toFixed(1)}%`;
  const diet = m => Object.keys(Gut.presets).find(k => Gut.presets[k].every((v, i) => v === m.settings[i])) || "Custom";
  const sum = a => a.reduce((x, y) => x + y, 0);
  const lot = p => `#${p.id}`;

  return class Journey {
    constructor(refresh) {
      this.pick = $("meal-pick");
      this.pick.onchange = refresh;
      $("jump-meal").onclick = () => {
        $("journey").scrollIntoView({block: "center"});
        this.pick.focus({preventScroll: true});
      };
      for (const stage of stages) {
        const el = document.createElement("div");
        el.innerHTML = `${stage}<b></b>`;
        $("meal-path").append(el);
      }
    }
    update(model) {
      const {upper, passage} = model.colon;
      if (this.owner !== model) {
        this.owner = model;
        this.pick.replaceChildren(new Option("No highlight", ""));
        this.tagged = null;
        this.history = -1;
      }
      for (let i = this.pick.length - 1; i < upper.meals.length; i++) {
        const meal = upper.meals[i];
        this.pick.add(new Option(`#${meal.id} / h${meal.hour} / ${diet(meal)}`, meal.id), 1);
      }
      const tag = model.system.carbonTrace;
      if (tag && this.tagged !== tag.id) {
        this.pick.value = tag.id;
        this.tagged = tag.id;
      }
      const selected = upper.meals[+this.pick.value - 1];
      $("trace-feed").disabled = $("feed").disabled;
      $("meal-path").hidden = $("meal-lots").hidden = !selected?.dry;
      $("meal-carbon").hidden = !tag || tag.id !== selected?.id;
      $("meal-title").textContent = !selected ? "Select a previous meal or feed now. Yellow outlines identify portions containing that meal." :
        selected.dry ? `${Gut.meals[diet(selected)] || "Custom meal"} / share of this meal's dry residue` :
        "This meal has no modeled dry residue.";
      if (selected?.dry) {
        passage.distribution(selected).forEach((v, i) => {
          const el = $("meal-path").children[i];
          el.style.setProperty("--share", pct(v));
          el.querySelector("b").textContent = pct(v);
        });
        const held = passage.portions.filter(p => p.tags[selected.id] > 1e-7).map(lot);
        const gone = selected.exits.filter(e => e.amount > 1e-7).map(e => `#${e.portion} at h${e.time}`);
        $("meal-lots").textContent = [`In transit or held: ${held.join(", ") || "none"}`,
          `Evacuated: ${gone.join(", ") || "none"}`].join("  /  ");
      }
      if (!$("meal-carbon").hidden) {
        const pool = tag.pool;
        const values = [["Delivered", tag.delivered], ["In butyrate", sum(pool.b)], ["In acetate", sum(pool.a)],
          ["In other pools", Object.entries(pool).reduce((v, [k, a]) => v + ("ab".includes(k) ? 0 : sum(a)), 0)],
          ["Into growth", tag.growth], ["Cleared", tag.cleared]];
        $("meal-carbon").innerHTML = `<strong>Carbon tracer</strong> / model units, separate from inert residue
          <div class="study-values">${values.map(([k, n]) => `<span>${k}<b>${n.toFixed(3)}</b></span>`).join("")}</div>`;
      }
      const held = passage.reservoir;
      $("rectal-load").value = passage.fill;
      $("empty-rectum").disabled = !held.length;
      $("rectal-status").textContent = held.length ?
        `${held.map(lot).join(", ")} / ${passage.fill.toFixed(2)} units / oldest held ${(model.hour - held[0].rectalAt).toFixed(2)} h` :
        "Empty. Releases at 2.4 volume units after 30 min, or after 5 h.";
      if (this.history !== passage.evacuations) {
        this.history = passage.evacuations;
        const details = $("past-stools");
        details.querySelector("summary").textContent = `Evacuations: ${this.history} / last ${passage.recent.length} shown`;
        details.querySelector("div").innerHTML = passage.recent.map(e => {
          const meals = Object.keys(e.tags).filter(k => e.tags[k] > 1e-7).join(", ");
          return `<p>h${e.time} / Portions ${e.ids.join(", ")} / ${pct(e.wet)} water / Form ${e.form} / Meals: ${meals || "initial contents"}</p>`;
        }).join("") + "<small>Form 1 (driest) to 7 (wettest) is a water-only illustration, not a clinical Bristol score.</small>";
      }
      return selected?.id;
    }
  };
})();
