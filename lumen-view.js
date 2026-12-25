"use strict";

globalThis.LumenView = (() => {
  const $ = id => document.getElementById(id);
  const tau = 2 * Math.PI;
  const textures = [];

  // Cache porous material in parcel coordinates. The moving contour below
  // stretches it with the lumen, rather than drawing fresh noise each frame.
  function texture(id) {
    const key = id % 6;
    if (textures[key]) return textures[key];
    const tile = document.createElement("canvas");
    tile.width = 768;
    tile.height = 400;
    const c = tile.getContext("2d");
    let seed = key + 72;
    const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    const base = c.createLinearGradient(0, 0, 90, 400);
    base.addColorStop(0, "#53331e");
    base.addColorStop(0.67, "#88502a");
    base.addColorStop(1, "#d69c51");
    c.fillStyle = base;
    c.fillRect(0, 0, 768, 400);
    for (let i = 0; i < 2400; i++) {
      const x = rand() * 768, y = rand() * 400, r = i < 160 ? rand() * 41 : 1 + rand() * 5;
      c.fillStyle = ["#31201246", "#ffdb8739", "#291c187a", "#f29a412b"][i % 4];
      c.beginPath();
      c.ellipse(x, y, r * (0.8 + rand()), r * (0.3 + rand()), rand() * 2, 0, tau);
      c.fill();
    }
    for (let i = 0; i < 320; i++) {
      const x = rand() * 768, y = rand() * 400, len = rand() * 44;
      c.strokeStyle = ["#ffda9470", "#30181099", "#e5a35278"][i % 3];
      c.lineWidth = 0.7 + 2.5 * rand();
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + len / 3, y + 24 * (rand() - 0.5), x + len, y + len * (rand() - 0.5));
      c.stroke();
    }
    return textures[key] = tile;
  }

  function matrix(c, patch, w, surface, phase, opacity = 1, meal) {
    const {solids, t} = Digesta.scene(patch, phase);
    for (const p of solids) {
      const center = p.x + p.dx * t;
      const span = Digesta.spanAt(p, t);
      const left = (center - span) * w, width = 2 * span * w;
      if (left > w || left + width < 0) continue;
      const tile = texture(p.id);
      c.save();
      c.globalAlpha = opacity * (1.32 - p.wet * 0.63) * (0.52 + 0.48 * (p.bound ?? 1));
      c.beginPath();
      c.moveTo(left, 0);
      let height = 0;
      for (let i = 0; i <= 128; i++) {
        const x = (left + i / 128 * width) / w;
        const y = surface(x) * Digesta.edge(p, x, t);
        c.lineTo(x * w, y);
        height = Math.max(height, y);
      }
      c.closePath();
      c.save();
      c.clip();
      c.drawImage(tile, left, 0, width, height + 1);
      c.restore();
      c.lineWidth = 5;
      c.strokeStyle = "#c47d3966";
      c.stroke();
      c.lineWidth = 1.4;
      c.strokeStyle = p.tags?.[meal] > 1e-7 ? "#fffc55" : "#ffcd86";
      c.stroke();
      c.restore();
    }
  }

  function track(patches, region, phase, tracking, meal) {
    const canvas = $("passage-track"), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w) return;
    if (canvas.width !== w * 2 || canvas.height !== h * 2) {
      canvas.width = w * 2;
      canvas.height = h * 2;
    }
    const c = canvas.getContext("2d"), scale = w / patches.length;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, w, h);
    const seen = new Set();
    patches.forEach((patch, i) => {
      const {solids, t} = Digesta.scene(patch, phase);
      for (const p of solids) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        c.beginPath();
        c.ellipse(scale * (i + p.x + t * p.dx), h / 2, Digesta.spanAt(p, t) * scale,
          h * Digesta.depthAt(p, t) / 2, 0, 0, tau);
        c.fillStyle = p.wet > 0.77 ? "#bb824c" : "#e4ad69";
        c.fill();
        const tagged = p.tags?.[meal] > 1e-7;
        if (p.id === tracking || tagged) {
          c.strokeStyle = tagged ? "#fffc55" : "#ffefba";
          c.lineWidth = 2;
          c.stroke();
          c.lineWidth = 1;
        }
      }
    });
    for (let i = 0; i < patches.length; i++) {
      c.strokeStyle = i === region ? "#77f1d2" : "#69829b55";
      c.strokeRect(i * scale + 1, 1, scale - 2, h - 2);
    }
  }

  function indicators(view) {
    const fields = $("lumen-legend").querySelectorAll("b");
    const values = ["solids", "water", "bubbles"].map(k => (1 - view.t) * view.start[k] + view.t * view.end[k]);
    let coverage = 0;
    for (let i = 0; i < view.end.film.length; i++) coverage += Habitat.mix(view.start.film[i], view.end.film[i], view.t);
    values.push(coverage / view.end.film.length);
    fields.forEach((b, i) => {
      const text = (100 * values[i]).toFixed(1) + "%";
      if (b.textContent !== text) b.textContent = text;
    });
  }

  return {matrix, track, indicators};
})();
