"use strict";

globalThis.FlowView = (() => {
  const tau = Math.PI * 2;

  function surface(patch, h, phase) {
    return x => h * Math.min(0.975, 0.845 + 0.62 * (Motility.height(patch.frames, x, phase) - 1));
  }

  function mucus(c, w, h, edge) {
    const gel = c.createLinearGradient(0, h * 0.62, 0, h);
    gel.addColorStop(0, "#276765");
    gel.addColorStop(1, "#0b2432");
    c.beginPath();
    for (let x = 0; x <= w; x++) c.lineTo(x, edge(x / w));
    c.lineTo(w, h); c.lineTo(0, h); c.closePath();
    c.fillStyle = gel; c.fill();
    for (let j = 0; j < 8; j++) {
      c.beginPath();
      for (let i = 0; i <= 144; i++) {
        const y = edge(i / 144);
        c.lineTo(w * i / 144, y + (h - y) * j / 8 + 1.5 * Math.sin(i * 0.53 + j));
      }
      c.lineWidth = j ? 0.7 : 1.6;
      c.strokeStyle = j ? "#94d9bf3f" : "#8bf5dbb5";
      c.stroke();
    }
  }

  function vectors(c, patch, w, edge, phase, wallScale) {
    if (!patch.frames.length || !document.getElementById("show-flow").checked) return;
    const f = Motility.at(patch.frames, phase);
    const count = Math.max(6, Math.floor(w / 64));
    c.save();
    c.lineWidth = 1.15;
    c.lineCap = "round";
    for (let row = 0; row < 5; row++) for (let col = 0; col < count; col++) {
      const x = (col + (row % 2 ? 0.7 : 0.35)) / count, y = (row + 0.5) / 5;
      const {u, v} = Motility.sample(f, x, y);
      const i = Math.floor(x * Motility.W);
      const squeeze = (f.after[i] - f.before[i]) * Motility.steps * wallScale;
      const slope = (edge(x + 0.001) - edge(x - 0.001)) / 0.002;
      const dy = v * edge(x) + y * (u * slope + squeeze);
      const speed = Math.hypot(u, dy / w);
      if (speed < 0.008) continue;
      const length = Math.min(w / count * 0.68, 9 + 97 * speed);
      c.save();
      c.translate(x * w, y * edge(x));
      c.rotate(Math.atan2(dy, w * u));
      c.strokeStyle = u < 0 ? "#ffd4a3" : "#c6f8fa";
      c.globalAlpha = Math.min(0.74, 0.2 + speed);
      c.beginPath(); c.moveTo(-length / 2, 0); c.lineTo(length / 2, 0);
      c.moveTo(length / 2 - 4, -3); c.lineTo(length / 2, 0); c.lineTo(length / 2 - 4, 3);
      c.stroke(); c.restore();
    }
    c.restore();
  }

  function grain(c, p, x, y, radius, angle) {
    if (radius < 1) return;
    const fiber = p.key === "f";
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(radius, radius);
    const gel = c.createRadialGradient(-0.28, -0.34, 0.08, 0, 0, 1);
    gel.addColorStop(0, fiber ? "#ba7138cc" : "#b69a58cc");
    gel.addColorStop(1, fiber ? "#572e1799" : "#67502699");
    c.fillStyle = gel;
    c.strokeStyle = fiber ? "#ffac61bd" : "#ffde8abd";
    c.beginPath();
    for (let i = 0; i < 48; i++) {
      const a = i * tau / 48;
      const r = 0.88 + 0.12 * Math.sin(3 * a + p.id) + 0.08 * Math.cos(8 * a - p.id) + 0.05 * Math.sin(19 * a);
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath(); c.fill(); c.lineWidth = 0.034; c.stroke();
    c.clip();
    c.fillStyle = fiber ? "#f4a356" : "#ffe398";
    for (let i = 1; i <= 65; i++) {
      const a = i * 2.4 + 0.17 * Math.cos(i + p.id), r = Math.sqrt(i / 65);
      const size = 0.7 + 0.35 * Math.sin(i * 5.7 + p.id);
      c.beginPath();
      c.ellipse(Math.cos(a) * r, Math.sin(a) * r, size * (fiber ? 0.34 : 0.14),
        size * (fiber ? 0.04 : 0.09), 0.38 * Math.cos(a + p.id), 0, tau);
      c.globalAlpha = 0.29 + 0.13 * (i % 4); c.fill();
    }
    c.restore();
  }

  function particles(c, patch, points, w, edge, phase) {
    for (const p of patch.food) {
      const pose = Currents.pose(p, phase);
      const x = w * pose.x, y = edge(pose.x) * pose.y;
      const r = p.radius * Math.min(w, edge(pose.x) / Currents.depth);
      if (r < 1) continue;
      for (const b of points.values()) {
        if (b.carrier !== p.id || Math.abs(b.x - x) > w / 4) continue;
        c.save();
        c.lineCap = "round";
        c.strokeStyle = "#edca7555"; c.lineWidth = r * 0.95;
        c.beginPath(); c.moveTo(x, y); c.lineTo(b.x, b.y); c.stroke();
        c.strokeStyle = "#ffdf99ac"; c.lineWidth = 1.7; c.stroke();
        c.restore();
      }
      grain(c, p, x, y, r, pose.angle);
      if (x < r || x > w - r) grain(c, p, x + (x < r ? w : -w), y, r, pose.angle);
    }
  }

  function tracers(patch, phase, draw) {
    const path = patch.tracers, t = (path.length - 1) * phase;
    const a = path[Math.floor(t)], b = path[Math.ceil(t)], f = t % 1;
    for (let i = 0; i < a.length; i += 2) {
      const x = Currents.wrap(a[i] + f * (b[i] - a[i]));
      const y = a[i + 1] + f * (b[i + 1] - a[i + 1]);
      draw(x, y, i / 2);
    }
  }

  function suspension(c, patch, phase, project) {
    tracers(patch, phase, (x, y, i) => {
      const pos = project(x, y, i);
      c.fillStyle = i % 3 ? "#adf6ff60" : "#82e7cb8a";
      c.beginPath();
      c.arc(pos.x, pos.y, i % 17 ? 0.6 + i % 7 * 0.16 : 2.1, 0, tau);
      c.fill();
    });
  }

  const signed = [[255,152,86], [118,60,50], [7,22,39], [9,104,131], [116,255,225]];
  const magnitude = [[7,22,39], [16,87,123], [35,158,153], [255,227,148]];
  const legends = {
    velocity: ["Upstream", "Downstream", "Negative velocity means upstream movement."],
    pressure: ["Lower", "Higher", "Fluid pressure is relative to the downstream edge, not chemical acid pressure."],
    shear: ["Gentle", "Strong", "Stress is smallest at the centerline and strongest at the mucus surface."],
    yield: ["Plug", "Shearing", "The plug moves together without internal shear. The dashed line marks its edge."],
    elastic: ["Negative", "Positive", "Stored stress can persist after the pressure changes, then relax or drive recoil."],
    viscosity: ["Thinner", "Thicker", "Viscous stress divided by shear rate. A plug has no finite apparent viscosity."]
  };

  function reading(f, x, y) {
    const {shear, apparent, locked, elastic, rate} = Motility.local(f, x, y);
    const gx = x * Motility.W, i = Math.floor(gx);
    const pressure = f.pressure[i] + (gx - i) * (f.pressure[i + 1] - f.pressure[i]);
    return {velocity: Motility.sample(f, x, y).u, pressure, shear: Math.abs(shear),
      viscosity: apparent, elastic, rate, yield: locked ? 0 : 1};
  }

  function plugDepth(f, x) {
    if (!f.threshold) return 0;
    const {shear, elastic} = Motility.local(f, x, 1);
    return Math.min(1, f.threshold / Math.abs(shear - elastic));
  }

  // Fixed nonlinear color scales keep a resting patch visibly quiet.
  function tint(layer, v) {
    if (layer === "velocity") return 0.5 + 0.5 * Math.tanh(v * 3.4);
    if (layer === "pressure") return 0.5 + 0.5 * Math.tanh(v * 1.8);
    if (layer === "shear") return Math.tanh(v * 1.25);
    if (layer === "elastic") return 0.5 + 0.5 * Math.tanh(v * 5);
    if (layer === "yield") return v ? 0.49 : 0.09;
    if (v == null) return 1;
    return v / (v + 1.6);
  }

  class FluidMap {
    constructor(canvas, redraw) {
      this.x = 0.46;
      this.y = 0.65;
      this.layer = document.getElementById("flow-layer");
      this.probe = document.querySelectorAll("#flow-probe b");
      this.compare = document.getElementById("flow-compare");
      this.summary = this.compare.querySelectorAll("b");
      this.note = document.getElementById("flow-note");
      this.texture = document.createElement("canvas");
      this.texture.width = Motility.W * 3;
      this.texture.height = Motility.H * 3;
      this.layer.onchange = () => { this.last = null; redraw(); };
      const point = e => {
        if (document.getElementById("flow-panel").hidden || !this.edge) return;
        this.x = Math.max(0, Math.min(0.999999, e.offsetX / canvas.clientWidth));
        this.y = Math.max(0, Math.min(1, e.offsetY / this.edge(this.x)));
        redraw();
      };
      canvas.addEventListener("pointerdown", point);
      canvas.addEventListener("pointermove", point);
    }

    paint(f) {
      const layer = this.layer.value, legend = document.getElementById("flow-key");
      const colors = ["velocity", "pressure", "elastic"].includes(layer) ? signed : magnitude;
      legend.classList.toggle("magnitude", colors === magnitude);
      legend.classList.toggle("zones", layer === "yield");
      legend.firstElementChild.textContent = legends[layer][0];
      legend.lastElementChild.textContent = legends[layer][1];
      let hint = legends[layer][2];
      if (f && layer === "yield" && !f.threshold) hint = "Yield is off. Raise the threshold and advance one hour to see plug zones.";
      if (f && layer === "elastic" && !f.relaxation) hint = "Stress memory is off. Raise it and advance one hour to store stress.";
      this.note.textContent = f ? `Point or tap to sample. ${hint} Values are model indices.` :
        "Play or step one hour to calculate the first flow field.";
      this.compare.hidden = !f;
      if (f) {
        // Hold geometry and pressure fixed. This reference never advances
        // the reactor or changes its stored stress.
        const reference = Motility.solve(f.before, f.after, f.viscosity, f.pressureDrop);
        this.summary[0].textContent = f.discharge.toFixed(3);
        this.summary[1].textContent = reference.discharge.toFixed(3);
      }
      const {width, height} = this.texture, ctx = this.texture.getContext("2d");
      const img = ctx.createImageData(width, height);
      for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
        const v = f ? reading(f, (i + 0.5) / width, (j + 0.5) / height)[layer] : 0;
        const a = tint(layer, v) * (colors.length - 1), k = Math.min(colors.length - 2, Math.floor(a));
        const offset = (j * width + i) * 4;
        for (let n = 0; n < 3; n++) {
          img.data[offset + n] = colors[k][n] + (a - k) * (colors[k + 1][n] - colors[k][n]);
        }
        img.data[offset + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      this.last = f;
    }

    draw({c, w, h}, patch, phase) {
      const f = Motility.at(patch.frames, phase);
      if (!this.textureReady || f !== this.last) {
        this.paint(f);
        this.textureReady = true;
      }
      const edge = this.edge = surface(patch, h, phase);
      for (let x = 0; x < w; x += 4) {
        const dx = Math.min(4, w - x);
        c.drawImage(this.texture, x * this.texture.width / w, 0, dx * this.texture.width / w,
          this.texture.height, x, 0, dx, edge((x + dx / 2) / w) + 4);
      }
      if (f) {
        // Short streaks join actual tracer positions. Never draw a line
        // across the whole lumen when a point crosses the periodic seam.
        const count = patch.tracers[0].length / 2;
        const prev = new Array(count);
        for (let k = 5; k >= 0; k--) {
          const t = phase - k * 0.03;
          if (t < 0 && !patch.priorTracers) continue;
          const path = t < 0 ? patch.priorTracers : patch.tracers;
          const at = t < 0 ? t + 1 : t;
          const boundary = surface({frames: t < 0 ? patch.priorFrames : patch.frames}, h, at);
          c.beginPath();
          tracers({tracers: path}, at, (x, y, i) => {
            const py = y * boundary(x), old = prev[i];
            if (old && Math.abs(old.x - x) < 0.5) {
              c.moveTo(w * old.x, old.y);
              c.lineTo(w * x, py);
            }
            prev[i] = {x, y: py};
          });
          c.strokeStyle = `rgba(225,255,248,${0.57 - 0.1 * k})`;
          c.lineWidth = 1.25;
          c.stroke();
        }
      }
      suspension(c, patch, phase, (x, y) => ({x: x * w, y: y * edge(x)}));
      mucus(c, w, h, edge);
      vectors(c, patch, w, edge, phase, 0.62 * h);
      if (f?.threshold && this.layer.value === "yield") {
        c.save();
        c.setLineDash([6, 5]);
        c.lineWidth = 1.6;
        c.strokeStyle = "#fff2cd";
        c.beginPath();
        for (let i = 0; i <= 4 * Motility.W; i++) {
          const u = i / (4 * Motility.W);
          c.lineTo(u * w, edge(u) * plugDepth(f, u));
        }
        c.stroke();
        c.restore();
      }
      const data = f && reading(f, this.x, this.y);
      const values = data && [data.velocity, data.pressure, data.shear, data.viscosity, data.elastic, data.rate];
      this.probe.forEach((b, i) => {
        const text = !values ? "--" : values[i] == null ? "Plug" : values[i].toFixed(3);
        if (b.textContent !== text) b.textContent = text;
      });
      if (!f) return;
      const depth = `${(100 * plugDepth(f, this.x)).toFixed(1)}%`;
      if (this.summary[2].textContent !== depth) this.summary[2].textContent = depth;
      const x = this.x * w, y = this.y * edge(this.x);
      c.strokeStyle = "#071627";
      c.lineWidth = 4;
      c.beginPath(); c.arc(x, y, 9, 0, tau); c.stroke();
      c.strokeStyle = "#f1fffa"; c.lineWidth = 2; c.stroke();
      c.fillStyle = "#f1fffa"; c.beginPath(); c.arc(x, y, 2.5, 0, tau); c.fill();
    }
  }

  return {surface, mucus, vectors, grain, particles, tracers, suspension, FluidMap};
})();
