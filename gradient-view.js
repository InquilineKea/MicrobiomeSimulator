"use strict";

globalThis.GradientView = (() => {
  const {W, H, N, keys, index} = Gradients;
  const $ = id => document.getElementById(id);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const rivals = "#ffc576", partners = "#64ffcb";
  const amount = x => Number(x.toPrecision(3)).toString();
  const chemical = key => Gut.resources[key];
  // Numeric keys belong to the contact and uptake ledger. Extra samples
  // use their own IDs, even beside a representative of the same taxon.
  const keyOf = cell => cell.observer ? cell.uid : cell.id;
  const scale = [[6, 15, 29], [10, 44, 72], [18, 93, 106], [107, 80, 67], [170, 59, 74], [253, 130, 96]];

  // Interpolate the coarse simulation grid only for display. Thin contour
  // bands mark equal field values, not the edge of individual cells.
  function raster(values) {
    const canvas = document.createElement("canvas");
    const w = canvas.width = W * 12, h = canvas.height = H * 12;
    const ctx = canvas.getContext("2d"), image = ctx.createImageData(w, h);
    const mix = (a, b, t) => a + (b - a) * t;
    for (let y = 0; y < h; y++) {
      const gy = clamp((y + 0.5) / 12 - 0.5, 0, H - 1);
      const row = Math.floor(gy) * W, next = Math.min(row + W, N - W);
      for (let x = 0; x < w; x++) {
        const gx = (x + 0.5) / 12 - 0.5 + W;
        const l = Math.floor(gx) % W, r = (l + 1) % W, t = gx % 1;
        const v = mix(mix(values[row + l], values[row + r], t),
          mix(values[next + l], values[next + r], t), gy % 1);
        const u = v * (scale.length - 1), k = Math.min(scale.length - 2, Math.floor(u));
        const band = Math.max(0, 1 - 7 * Math.abs(v * 10 - Math.round(v * 10)));
        const light = band * 21 * Math.min(1, v * 10);
        const at = 4 * (y * w + x);
        for (let i = 0; i < 3; i++) image.data[at + i] = mix(scale[k][i], scale[k + 1][i], u - k) + light;
        image.data[at + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  function activity(cell) {
    if (cell.life?.dormant) return "Dormant";
    if (cell.dividing) return "Dividing";
    if (cell.attached) return "Holding onto mucus";
    if (cell.carrier != null) return "Riding a food particle";
    if (cell.matrix != null) return "Moving in the stool matrix";
    if (cell.steering) return "Following a gradient";
    if (cell.stress > 0.8) return "Slowed by acids";
    if (cell.observer) return cell.motile ? "Swimming" : "Drifting";
    if (cell.diet.some(k => "xalu".includes(k) && cell.taken[k] > 0)) return "Cross-feeding";
    return cell.growth > 0 ? "Feeding in flow" : "Drifting";
  }

  function neighbors(focus, cells) {
    const winners = {};
    for (const other of cells) {
      if (other === focus) continue;
      const d = Math.sqrt(Currents.distance2(focus, other));
      if (d > 0.29) continue;
      function match(type, source, sink, reverse = false) {
        for (const k of Object.keys(source)) {
          const score = Math.min(source[k], sink[k] || 0) / (0.05 + d);
          if (score > (winners[type]?.score || 0)) winners[type] = {other, k, type, score, reverse};
        }
      }
      match("rival", focus.taken, other.taken);
      match("partner", focus.made, other.taken);
      match("partner", other.made, focus.taken, true);
    }
    return Object.values(winners);
  }

  function link(ctx, from, to, type, time, width, opacity) {
    if (!from || !to) return;
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    if (d >= width * 0.41) return;
    const rival = type === "rival", color = rival ? rivals : partners;
    ctx.save();
    ctx.globalAlpha = 0.87 * opacity * clamp((0.41 - d / width) * 7, 0, 1);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    if (rival) ctx.setLineDash([4, 6]);
    const bend = (rival ? -0.19 : 0.19) + 0.045 * Math.sin(time * 1.4);
    const x = (from.x + to.x) / 2 - (to.y - from.y) * bend;
    const y = (from.y + to.y) / 2 + (to.x - from.x) * bend;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(x, y, to.x, to.y);
    ctx.stroke();
    ctx.restore();
  }

  return class GradientView {
    constructor(inspect, redraw) {
      this.redraw = redraw;
      this.points = new Map();
      const canvas = $("cross-section");
      for (const key of keys) $("chem-layer").add(new Option(chemical(key), key));
      $("chem-layer").onchange = () => { this.map(); this.redraw(); };
      $("chem-focus").onchange = () => this.select($("chem-focus").value);
      $("chem-links").onchange = redraw;
      $("chem-inspect").onclick = () => inspect(this.focus.id, this.focus);
      canvas.addEventListener("click", e => {
        if ($("chem-panel").hidden) return;
        let best = Infinity, picked;
        for (const [id, p] of this.points) {
          const dx = Math.abs(e.offsetX - p.x);
          const distance = Math.hypot(dx, e.offsetY - p.y);
          if (distance < Math.max(18, p.size * 0.53) && distance < best) {
            best = distance;
            picked = id;
          }
        }
        if (picked !== undefined) this.select(picked);
      });
      canvas.addEventListener("pointermove", e => {
        if ($("chem-panel").hidden || !this.values) return;
        const u = e.offsetX / canvas.clientWidth;
        if (!this.edge) return;
        this.pointer = {x: u, y: e.offsetY};
        this.updateProbe();
      });
      canvas.addEventListener("pointerleave", () => {
        this.pointer = null;
        this.updateProbe();
      });
    }
    updateProbe() {
      const pos = this.pointer || this.focusPose;
      if (!pos || !this.edge || !this.values) return;
      const y = this.pointer ? pos.y / this.edge(pos.x) : pos.y;
      const value = this.values[index(pos.x, y)];
      const text = y > 1 ? "Mucus surface" :
        `${this.pointer ? "Here" : "At cell"}: ${Math.round(100 * value)}/100`;
      if ($("chem-probe").textContent !== text) $("chem-probe").textContent = text;
    }
    valuesFor(grids, volume, phase) {
      const key = $("chem-layer").value;
      if (key === "competition") return Gradients.competition(Currents.visible(this.patch, phase).map(cell =>
        ({...Currents.pose(cell, phase), taken: cell.taken})));
      const values = new Float64Array(N);
      if (key === "pressure") {
        for (let i = 0; i < N; i++) values[i] = Gradients.pressureAt(grids, i, volume);
        return values;
      }
      const fields = key === "food" ? "fsgvp" : key === "shared" ? "xalu" : key;
      let mean = 0;
      for (const k of fields) {
        for (let i = 0; i < N; i++) {
          mean += grids[k][i];
          values[i] += grids[k][i] * N / (k === "m" ? 1 : Math.max(1e-10, volume[i]));
        }
      }
      for (let i = 0; i < N; i++) values[i] /= values[i] + Math.max(mean, 0.05);
      return values;
    }
    map() {
      const {grids, samples, mixed, hour, water, volume} = this.patch.chemistry;
      this.slices = hour && !mixed ? samples.map((grid, i) => this.valuesFor(grid, water[i], i / samples.length)) : [];
      this.slices.push(this.valuesFor(grids, volume, 1));
      this.values = new Float64Array(N);
      this.images = this.slices.map(raster);
      if (!this.focus) $("chem-probe").textContent = "";
    }
    update(model, segment, focus, ended) {
      const patch = model.system.patches[segment];
      const changed = this.patch !== patch;
      this.patch = patch;
      this.events = model.current.contacts.filter(e => e.segment === segment);
      $("chem-mix").disabled = Boolean(patch.chemistry.mixed);
      this.species = model.catalog.species;
      this.mass = model.mass;
      this.live = patch.cells.filter(c => !c.departed && this.mass[c.id] > 0);
      if (focus && !this.live.includes(focus)) this.live.push(focus);
      const menu = $("chem-focus");
      const members = this.live.map(c => c.uid).join(",");
      if (changed || this.members !== members) {
        this.members = members;
        const sorted = [...this.live].sort((a, b) => this.species[a.id].name.localeCompare(this.species[b.id].name));
        menu.replaceChildren(...sorted.map(c => new Option(`${this.species[c.id].name} #${c.uid}`, keyOf(c))));
      }
      const wanted = focus ?? (changed ? null : this.focus);
      const former = this.focus;
      this.focus = ended ? null : this.live.includes(wanted) ? wanted : this.live.find(c => c.bacteroidetes) || this.live[0];
      if (changed || former !== this.focus) this.fading = null;
      else if (this.hour !== model.hour) this.fading = this.hour + 1 === model.hour ? this.links : null;
      this.hour = model.hour;
      this.map();
      this.readout(ended);
    }
    select(id) {
      const cell = this.live.find(c => String(keyOf(c)) === String(id));
      if (!cell) return;
      this.fading = null;
      this.focus = cell;
      this.following = cell.uid;
      this.readout();
      this.redraw();
    }
    readout(ended) {
      const focus = this.focus;
      const menu = $("chem-focus"), title = $("chem-inspect"), targets = $("chem-neighbors");
      this.links = [];
      menu.disabled = !this.live.length;
      title.disabled = !focus;
      $("chem-family").hidden = !focus?.life && !ended;
      menu.value = focus ? keyOf(focus) : "";
      targets.replaceChildren();
      if (!focus) {
        title.textContent = ended ? "Tracking ended" : "No active cells in this segment";
        $("chem-flux").replaceChildren();
        $("cell-motion").replaceChildren();
        $("chem-response").textContent = "";
        $("chem-state").textContent = ended || "";
        return;
      }
      title.textContent = this.species[focus.id].name + " \u203a";
      $("chem-state").textContent = `#${focus.uid} / ` + (this.species[focus.id].proxy ? "Role proxy / " : "") + activity(focus);
      const motion = focus.motion;
      const p = this.patch.food[focus.carrier];
      const count = p && this.live.filter(c => c.carrier === p.id).length;
      const shelter = p ? `${p.key === "f" ? "Fiber" : "Starch"} #${p.id + 1} (${count} bound)` :
        focus.attached ? `Mucus anchor / EPS ${Math.round(100 * (focus.film || 0))}%` :
          focus.matrix != null ? `Stool #${focus.matrix}` : "Free in lumen";
      $("cell-motion").innerHTML = `<span>${shelter}</span>` + (motion ?
        [["Flow", motion.passive], ["Brownian", motion.brownian], ["Swim", motion.swimming], ["Binding", motion.adhesion]]
          .map(([label, value]) => `<span>${label} <b>${value.toFixed(3)}</b></span>`).join("") : "");
      $("cell-motion").title = "Motion contributions over the last hour in patch widths. Opposing motions can cancel.";
      const flux = (label, entries) => {
        const box = document.createElement("div");
        const heading = document.createElement("b");
        heading.textContent = label;
        box.append(heading, entries.join(" / ") || "None this hour");
        return box;
      };
      const list = record => Object.entries(record).filter(([, n]) => n > 0)
        .map(([k, n]) => `${chemical(k)} ${amount(n)}`);
      if (focus.observer) {
        $("chem-flux").replaceChildren(flux("Local acid pressure", [`${Math.round(100 * focus.stress)}/100`]));
        const life = focus.life;
        $("chem-response").textContent = `Family #${life.family} / G${life.generation} / Energy ${Math.round(life.energy * 100)}% / Cycle ${Math.round(life.cycle * 100)}%. Uptake and contacts are recorded once per taxon.`;
        return;
      }
      const background = ![...(this.species[focus.id].food + this.species[focus.id].uses)].some(k => keys.includes(k));
      $("chem-flux").replaceChildren(flux(background ? "Background uptake / last hour" : "Took up / last hour", list(focus.taken)), flux("Released / last hour", list(focus.made)),
        flux("Local acid pressure", [`${Math.round(100 * focus.stress)}/100`]));
      const field = this.patch.chemistry;
      const access = focus.diet.map(k => {
        const delta = Math.round(100 * (field.access(focus, k) - 1));
        return `${chemical(k)} ${delta > 0 ? "+" : ""}${delta}%`;
      });
      $("chem-response").textContent = (field.mixed ? "Mixed lumen. " : "") +
        `Local uptake effect: ${access.join(", ")}.`;
      this.links = neighbors(focus, this.live.filter(c => !c.observer));
      for (const {other, k, type, reverse} of this.links) {
        const name = this.species[other.id].short;
        const b = document.createElement("button");
        b.className = type;
        b.textContent = type === "rival" ? `Shares ${chemical(k).toLowerCase()} demand with ${name}` :
          `${chemical(k)}: potential ${reverse ? "source" : "consumer"} ${name}`;
        b.onclick = () => this.select(other.id);
        targets.append(b);
      }
      if (!this.links.length) targets.textContent = "No matching uptake or release nearby this hour.";
    }
    draw({c, w, h}, time, phase) {
      if (!this.images) return;
      c.save();
      const base = Math.min(w / 11, h * 0.21, 110);
      // Render actual intermediate transport states in wall coordinates.
      const edge = this.edge = FlowView.surface(this.patch, h, phase);
      const t = (this.images.length - 1) * phase, i = Math.floor(t);
      const a = this.slices[i], b = this.slices[Math.ceil(t)];
      for (let j = 0; j < N; j++) this.values[j] = a[j] + (t - i) * (b[j] - a[j]);
      const visible = Currents.visible(this.patch, phase).filter(cell => this.mass[cell.id]);
      const ledger = visible.slice();
      if (this.focus?.observer) {
        const p = Currents.pose(this.focus, phase);
        if (!p.departed && p.region === this.patch.region) visible.push(this.focus);
      }
      this.focusPose = visible.includes(this.focus) ? Currents.pose(this.focus, phase) : null;
      this.updateProbe();
      const paint = image => {
        for (let x = 0; x < w; x += 6) {
          const dx = Math.min(6, w - x);
          c.drawImage(image, x * image.width / w, 0, dx * image.width / w, image.height,
            x, 0, dx, edge((x + dx / 2) / w) + 3);
        }
      };
      paint(this.images[i]);
      if (t > i) {
        c.globalAlpha = t - i;
        paint(this.images[i + 1]);
      }
      c.globalAlpha = 1;
      const points = this.points;
      points.clear();
      LumenView.matrix(c, this.patch, w, edge, phase, 0.18);
      FlowView.suspension(c, this.patch, phase, (x, y) => ({x: x * w, y: y * edge(x)}));
      FlowView.mucus(c, w, h, edge);
      FlowView.vectors(c, this.patch, w, edge, phase, 0.62 * h);
      for (const cell of visible) {
        const {id} = cell, pose = Currents.pose(cell, phase);
        const mass = this.mass[id];
        const size = base * (0.47 + 0.5 * Math.sqrt(mass / (1 + mass)));
        points.set(keyOf(cell), {x: pose.x * w, y: pose.y * edge(pose.x), angle: pose.angle, size,
          carrier: pose.carrier, attached: pose.attached});
      }
      FlowView.particles(c, this.patch, points, w, edge, phase);
      Microscope.exchange(c, ledger, points, time, w);
      if ($("chem-links").checked && this.focusPose) {
        const fade = this.fading ? Math.min(1, phase * 2.5) : 1;
        const connect = (links, opacity) => {
          for (const {other, type, reverse} of links) {
            const a = points.get(this.focus.id), b = points.get(other.id);
            link(c, reverse ? b : a, reverse ? a : b, type, time, w, opacity);
          }
        };
        if (fade < 1) connect(this.fading, 1 - fade);
        connect(this.links, fade);
      }
      const draw = cell => {
        const s = this.species[cell.id], {x, y, size, angle, attached} = points.get(keyOf(cell));
        const look = Individuals.look(cell);
        c.save();
        c.translate(x, y);
        if (cell === this.focus) {
          c.strokeStyle = "#ffffffd9";
          c.lineWidth = 1.5;
          c.beginPath();
          for (let j = 0; j < 4; j++) {
            const a = j * Math.PI / 2;
            c.moveTo(size * 0.67 * Math.cos(a), size * 0.67 * Math.sin(a));
            c.arc(0, 0, size * 0.67, a, a + 0.96);
          }
          c.stroke();
        }
        if (attached) {
          c.strokeStyle = "#97efce88"; c.lineWidth = 1.3;
          const wall = edge(x / w) - y;
          for (const dx of [-0.22, 0, 0.22]) {
            c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(size * dx, wall * 0.4, dx * size, wall + 5); c.stroke();
          }
        }
        c.rotate(angle);
        if (cell.dividing) {
          const split = Math.sin(phase * Math.PI * 0.5) ** 2;
          const fade = clamp((1 - phase) * 4, 0, 1);
          Microscope.drawCell(c, s, -0.24 * size * split * fade, 0, size * (1 - 0.32 * split * fade), 0, 1, look);
          Microscope.drawCell(c, s, size * (0.15 + 0.48 * split), -size * 0.16 * split,
            size * (0.46 + 0.22 * split), -0.32 * split, Math.min(1, 4 * phase) * fade, look);
        } else Microscope.drawCell(c, s, 0, 0, size, 0, cell.life?.dormant ? 0.56 : 1, look);
        c.restore();
      };
      for (const cell of visible) if (cell !== this.focus) draw(cell);
      if (this.focusPose) draw(this.focus);
      Microscope.contacts(c, this.events, points, phase);
      if (this.focusPose) {
        const p = points.get(keyOf(this.focus));
        c.font = 'italic 600 12px "Segoe UI", sans-serif';
        const name = this.species[this.focus.id].short;
        const width = Math.min(c.measureText(name).width + 22, w - 12);
        const x = clamp(p.x - width / 2, 6, w - width - 6);
        const y = p.y > h - p.size * 0.68 - 34 ? p.y - p.size * 0.68 - 29 : p.y + p.size * 0.68 + 4;
        c.fillStyle = "#06131ef2";
        c.beginPath(); c.roundRect(x, y, width, 25, 6); c.fill();
        c.fillStyle = "#f0ffff"; c.fillText(name, x + 11, y + 17, width - 20);
      }
      c.restore();
    }
  };
})();
