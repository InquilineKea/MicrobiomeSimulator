"use strict";

globalThis.WallView = (() => {
  const {sectors} = Haustra, {W, steps} = Motility;
  const tau = 2 * Math.PI;
  const at = phase => phase === 1 ? 1 : (phase * steps) % 1;
  const pct = x => `${(100 * x).toFixed(1)}%`;
  const jitter = seed => {
    const n = Math.sin(seed * 91.73 + 2.13) * 41362.215;
    return n - Math.floor(n);
  };

  function flakes(c, patch, phase, w, surface, view, h) {
    const t = at(phase);
    for (const p of Motility.at(patch.frames, phase)?.flakes || []) {
      const x = p.x + p.dx * t, y = p.y + p.dy * t;
      if (x < 0 || x > 1) continue;
      const r = 3 + 27 * p.gel;
      c.save();
      c.translate(w * x, view ? h * view.project(x, y, 0.28) : surface(x) * y);
      c.rotate(0.5 * Math.cos(x * 14));
      c.fillStyle = "#ffc07142";
      c.strokeStyle = "#ffca8399";
      c.lineWidth = 1;
      c.beginPath(); c.ellipse(0, 0, 1.6 * r, r * 0.7, 0, 0, tau); c.fill(); c.stroke();
      c.fillStyle = "#ffe5ac";
      for (let i = 0; i < Math.min(8, Math.round(260 * p.load)); i++) {
        c.fillRect(Math.sin(i * 8) * r, Math.cos(i * 5) * r * 0.38, 2, 1.5);
      }
      c.restore();
    }
  }

  function pulses(c, patch, phase, w, edge, outer) {
    const t = at(phase);
    for (const {x, amount} of Motility.at(patch.frames, phase)?.bursts || []) {
      const px = x * w, y = edge(px) + t * (outer(px) - edge(px));
      c.beginPath(); c.arc(px, y, 3 + 92 * amount * (1 + t), 0, tau);
      c.fillStyle = "#a3ffec54"; c.fill(); c.strokeStyle = "#a3ffec"; c.stroke();
    }
  }

  class Map {
    constructor(redraw) {
      this.i = 6;
      this.j = 2;
      const canvas = document.getElementById("cross-section");
      const visible = () => !document.getElementById("wall-panel").hidden;
      canvas.addEventListener("pointerdown", e => {
        if (!visible()) return;
        this.i = Math.min(W - 1, Math.floor(W * e.offsetX / canvas.clientWidth));
        this.j = Math.max(0, Math.min(sectors - 1, Math.floor(sectors * e.offsetY / (canvas.clientHeight - 44))));
        redraw();
      });
      canvas.addEventListener("keydown", e => {
        if (!visible() || !e.key.startsWith("Arrow")) return;
        e.preventDefault();
        this.i = Math.max(0, Math.min(W - 1, this.i + (e.key === "ArrowRight") - (e.key === "ArrowLeft")));
        this.j = (this.j + sectors + (e.key === "ArrowDown") - (e.key === "ArrowUp")) % sectors;
        redraw();
      });
    }
    draw({c, w, h}, node, patch, phase, model, cohort) {
      const f = Motility.at(patch.frames, phase), t = at(phase);
      const a = f?.start || node.space, b = f?.end || node.space;
      const value = (key, k) => a[key][k] + t * (b[key][k] - a[key][k]);
      const dx = w / W, dy = (h - 44) / sectors, r = Math.min(dx, dy);
      c.fillStyle = "#061621"; c.fillRect(0, 0, w, h);
      for (let i = 0; i < W; i++) for (let j = 0; j < sectors; j++) {
        const k = i * sectors + j, seed = k + node.index * W * sectors;
        const x = (i + 0.16 + jitter(seed) * 0.68) * dx, y = (j + 0.16 + jitter(seed + 619) * 0.68) * dy;
        const matrix = value("film", k), cover = value("colony", k), rest = value("resting", k);
        const gel = c.createRadialGradient(x, y, 0, x, y, 1.4 * r);
        gel.addColorStop(0, `rgba(53,216,180,${Math.min(0.8, matrix * 1.15)})`);
        gel.addColorStop(1, "#1cb0bb00");
        c.fillStyle = gel;
        c.fillRect(x - 1.4 * r, y - 1.4 * r, 2.8 * r, 2.8 * r);
        for (let n = 0; n < 18 * cover; n++) {
          const q = 31 * seed + n, angle = k * 5.38 + 2.4 * n + jitter(q);
          const radius = (0.03 + Math.sqrt(n) * 0.15) * (0.72 + jitter(q + 310) * 0.56);
          c.globalAlpha = Math.min(1, 18 * cover - n);
          c.fillStyle = n < 18 * rest ? "#b3bafe" : n % 2 ? "#4aced1" : "#84ffce";
          c.beginPath();
          c.ellipse(x + dx * radius * Math.cos(angle), y + dy * radius * Math.sin(angle),
            r * (0.11 + jitter(q + 423) * 0.08), r * 0.068, tau * jitter(q + 988), 0, tau);
          c.fill();
        }
        c.globalAlpha = 1;
      }
      const names = [];
      for (const cell of cohort.cells) {
        const p = Currents.pose(cell, phase);
        if (!p.attached || p.departed || p.region !== patch.region || !model.mass[cell.id]) continue;
        const site = Haustra.site(p.x, p.turn);
        const x = (Math.floor(site / sectors) + 0.5) * dx, y = (site % sectors + 0.5) * dy;
        const species = model.catalog.species[cell.id];
        Microscope.drawCell(c, species, x, y, r * 0.85, p.angle, cell.life?.dormant ? 0.56 : 1, Individuals.look(cell));
        if (site === this.i * sectors + this.j) names.push(`${species.short} #${cell.uid}`);
      }
      c.strokeStyle = "#ebffff"; c.lineWidth = 1.5;
      c.strokeRect(this.i * dx + 1, this.j * dy + 1, dx - 2, dy - 2);
      const width = w / node.patch.length;
      node.patch.forEach((p, i) => {
        c.fillStyle = f?.shed[i] ? "#ffa765" : "#173d4b";
        c.fillRect(i * width + 1, h - 41, width - 2, 39);
        c.fillStyle = "#52d7b5";
        c.fillRect(i * width + 1, h - 2 - 30 * p.store / 0.32, width - 2, 30 * p.store / 0.32);
      });
      pulses(c, patch, phase, w, () => h - 22, () => h - 88);
      const k = this.i * sectors + this.j;
      document.getElementById("wall-site").textContent =
        `Site ${this.i + 1}:${this.j + 1}  /  Active ${pct(value("colony", k) - value("resting", k))}` +
        `  /  Resting ${pct(value("resting", k))}  /  EPS ${pct(value("film", k))}` +
        (names.length ? `  /  Anchored: ${names.join(", ")}` : "");
    }
  }
  return {Map, flakes, pulses};
})();
