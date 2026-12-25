"use strict";

globalThis.ContactView = (() => {
  const $ = id => document.getElementById(id);
  const { contactLabels, contactColors, drawContact, featured } = Microscope;
  const reasons = {
    passive: "This cell only jostles its neighbors.",
    recharging: "The initiating cell is still recovering from a strike.",
    off: "Strikes are switched off. The cells drift apart."
  };

  return class ContactView {
    constructor(getModel, stamp, inspect, pause, reduced) {
      this.get = getModel;
      this.stamp = stamp;
      this.pause = pause;
      this.reduced = reduced;
      this.selected = null;
      for (const [i, name] of Colon.regions.entries()) $("contact-region").add(new Option(name, i));
      $("contact-filter").onchange = $("contact-region").onchange = () => this.update();
      $("strikes").onchange = () => { this.get().system.strikes = $("strikes").checked; };
      $("meet-a").onclick = () => { this.pause(); inspect(this.selected.from); };
      $("meet-b").onclick = () => { this.pause(); inspect(this.selected.to); };
      $("replay").onclick = () => this.replay(this.selected);
      new ResizeObserver(() => this.draw()).observe($("encounter"));
    }
    reset() {
      $("contact-filter").value = $("contact-region").value = "all";
      this.selected = null;
      this.started = null;
    }
    matches(e) {
      const region = $("contact-region").value, kind = $("contact-filter").value;
      return (region === "all" || e.segment === +region) && (kind === "all" || e.outcome === kind);
    }
    update() {
      const model = this.get();
      $("strikes").checked = model.system.strikes;
      const recent = model.history.slice(-24).reverse().flatMap(f => f.contacts);
      const events = recent.filter(e => this.matches(e));
      const counts = $("contact-counts");
      counts.replaceChildren();
      for (const [kind, label] of [["hit", "Strikes"], ["blocked", "Blocked"], ["bump", "Bumps"]]) {
        const count = document.createElement("span");
        count.style.color = contactColors[kind];
        count.textContent = `${recent.filter(e => e.outcome === kind).length} ${label}`;
        counts.append(count);
      }
      const log = $("contact-log");
      log.replaceChildren();
      this.buttons = new Map();
      for (const e of events) {
        const {species} = model.catalog;
        const button = document.createElement("button");
        button.style.setProperty("--accent", contactColors[e.outcome]);
        const label = document.createElement("span");
        label.textContent = `${species[e.from].short} \u2192 ${species[e.to].short}`;
        const time = document.createElement("small");
        time.textContent = `${this.stamp(e.hour)} \u00b7 ${Colon.regions[e.segment]}`;
        const badge = document.createElement("b");
        badge.textContent = contactLabels[e.outcome];
        button.append(label, time, badge);
        button.onclick = () => this.replay(e);
        this.buttons.set(e, button);
        log.append(button);
      }
      if (!events.length) log.textContent = "No matching contacts in the last 24 hours.";
      this.started = null;
      this.show(featured(events.filter(e => e.hour === events[0].hour)));
    }
    show(e) {
      const {species} = this.get().catalog;
      this.buttons.get(this.selected)?.setAttribute("aria-pressed", "false");
      this.selected = e;
      this.buttons.get(e)?.setAttribute("aria-pressed", "true");
      $("meet-names").hidden = !e;
      $("replay").disabled = !e || this.reduced.matches;
      $("meet-where").textContent = e ? `${Colon.regions[e.segment]} \u00b7 Lumen` : "Lumen";
      $("meet-when").textContent = e ? this.stamp(e.hour) : "";
      $("meet-result").style.color = contactColors[e?.outcome] || "";
      $("meet-result").textContent = e ? contactLabels[e.outcome] : "Waiting for contact";
      if (e) {
        $("meet-a").textContent = species[e.from].name;
        $("meet-b").textContent = species[e.to].name;
      }
      $("meet-description").textContent = !e ? "Advance the simulation or broaden the filters." :
        e.outcome === "hit" ? `${e.loss.toPrecision(3)} biomass units returned to the local peptide pool.` :
        e.outcome === "blocked" ? "The neighbor deflects the strike. No biomass lost." : reasons[e.reason];
      this.draw();
    }
    replay(e) {
      this.pause();
      this.show(e);
      this.started = this.reduced.matches ? null : performance.now();
    }
    draw(progress) {
      const canvas = $("encounter"), w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const d = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
        canvas.width = Math.round(w * d);
        canvas.height = Math.round(h * d);
      }
      const c = canvas.getContext("2d");
      c.setTransform(d, 0, 0, d, 0, 0);
      c.clearRect(0, 0, w, h);
      if (!this.selected) return;
      const event = this.selected, model = this.get();
      const scenes = model.system.patches[event.segment].scenes;
      const scene = scenes[event.hour % scenes.length];
      if (!scene || scene.hour !== event.hour) return;
      if (this.started !== null) {
        progress = Math.min(1, (performance.now() - this.started) / 2500);
        if (progress === 1) this.started = null;
      } else if (model.hour !== event.hour) {
        progress = undefined;
      }
      const t = progress ?? 0.5;
      const phase = t < 0.5 ? 2 * t * event.phase : event.phase + (2 * t - 1) * (1 - event.phase);
      drawContact(c, model.catalog.species, event, scene, w, h, phase);
    }
  };
})();
