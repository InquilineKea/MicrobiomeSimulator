"use strict";

globalThis.Microscope = (() => {
  const { groups } = Gut;
  const circle = Math.PI * 2;
  const sprites = new Map();
  const palette = ["#0c5748", "#103c7e", "#904013", "#8e283f", "#4f338d", "#51692a"];
  const stains = [
    groups.map(g => g.color),
    ["#7cf5af", "#78d4ff", "#ffdb76", "#ff9e77", "#d4adff", "#e0f3a4"],
    ["#23cfbe", "#658bfa", "#fd994b", "#ff709d", "#9c84ee", "#b9ce55"],
    ["#82ffe0", "#96bcff", "#ffd29b", "#ffb1b3", "#ccbfff", "#d3f891"]
  ];
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function surface(w, h, scale = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    return ctx;
  }
  function dot(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, circle);
    c.fill();
  }
  function glow(c, x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    dot(c, x, y, r, g);
  }
  function line(c, path, color, width) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(path);
  }
  // Paint large, reusable transparent sprites. Multiple strokes on a shared
  // centerline let the membrane follow curved and branching silhouettes.
  function sprite(s, variant) {
    const key = `${s.group}-${s.shape}-${variant}`;
    if (sprites.has(key)) return sprites.get(key);
    // A tile must not depend on which taxon or view requested it first.
    const rand = random(137 + s.group * 353 + variant * 2053 + s.shape.charCodeAt(0));
    const c = surface(300, 180);
    c.translate(150, 90);
    const color = stains[variant][s.group];
    const dark = palette[s.group];
    c.lineCap = c.lineJoin = "round";
    c.save();
    c.scale(1.6, 0.95);
    glow(c, 0, 0, 66, color + "29");
    c.restore();
    const bend = [-3, 7, -10, 1][variant];
    const forms = {
      rod: [39, `M-32 0 Q0 ${bend} 32 0`], long: [31, `M-36 1 Q0 ${bend} 36 1`],
      flagellum: [34, `M-34 1 Q-2 ${bend} 34 1`], curve: [32, `M-35 7 Q-1 ${bend - 23} 35 7`],
      fork: [23, `M-41 2 Q-18 ${bend} 8 0 Q23 -3 37 ${-20 + bend} M8 0 Q21 -2 40 15`],
      oval: [55, "M-17 0 Q0 2 17 0"],
      spiral: [12, "M-49 0 Q-35 -31 -23 0 T2 0 T27 0 T52 0"],
      pair: [43, "M-22 1h2 M22 -1h2"], chain: [30, "M-33 -3h1 M-2 3h1 M30 -3h1"]
    };
    const [base, d] = forms[s.shape];
    const diameter = base * [1, 0.91, 1.09, 1][variant];
    const body = new Path2D(d);
    const flagella = s.shape === "flagellum" ? [7, 4, 10, 6][variant] : s.shape === "curve" ? 2 + variant : 0;
    for (let i = 0; i < flagella; i++) {
      const dir = i % 2 ? 1 : -1;
      const y = (rand() - 0.5) * 95;
      const strand = new Path2D();
      strand.moveTo(-34, rand() * 14 - 7);
      strand.bezierCurveTo(-70, dir * (15 + rand() * 55), -78, -dir * 40 + y, -135, y);
      line(c, strand, color + "42", 1.5);
      line(c, strand, color + "c5", 0.55);
    }
    c.lineWidth = diameter;
    const inside = (x, y) => c.isPointInStroke(body, x + 150, y + 90);
    for (let i = 0; i < [640, 330, 950, 130][variant]; i++) {
      const x = (rand() - 0.5) * 114, y = (rand() - 0.5) * 74;
      if (!inside(x, y)) continue;
      const angle = Math.atan2(y, x * 0.23) + (rand() - 0.5) * 1.8;
      const len = 3 + rand() * (s.shape === "oval" ? 6 : 10);
      const dx = len * Math.cos(angle), dy = len * Math.sin(angle);
      if (inside(x + dx, y + dy)) continue;
      const p = new Path2D();
      p.moveTo(x, y);
      p.quadraticCurveTo(x + dx * 0.8 - dy * 0.2, y + dy * 0.7, x + dx, y + dy);
      line(c, p, color + "8c", 0.42 + rand() * 0.5);
      if (rand() > 0.6) dot(c, x + dx, y + dy, 0.63, color + "b5");
      c.lineWidth = diameter;
    }
    if (variant === 3) {
      line(c, body, color + "68", diameter + 12);
      line(c, body, dark + "99", diameter + 10);
    }
    line(c, body, color + "28", diameter + 4.5);
    line(c, body, color, diameter);
    line(c, body, "#ffffff94", diameter - 1.6);
    line(c, body, dark, diameter - 3.6);
    line(c, body, color + "b8", diameter - 5.5);
    line(c, body, dark, diameter - 8);
    const gel = c.createLinearGradient(0, -diameter * 0.51, 1, diameter * 0.49);
    gel.addColorStop(0, "#ffffff88");
    gel.addColorStop(0.22, color + "bf");
    gel.addColorStop(0.58, color + "54");
    gel.addColorStop(0.88, dark);
    gel.addColorStop(1, color);
    line(c, body, gel, diameter - 6);
    c.lineWidth = diameter - 6;
    for (let i = 0; i < 2100; i++) {
      const x = (rand() - 0.5) * 108, y = (rand() - 0.5) * 65;
      if (!inside(x, y)) continue;
      const radius = rand() ** 6 * 0.9 + 0.16;
      dot(c, x, y, radius, ["#ffffff50", color + "b0", "#00142266", "#ffffff85"][i % 4]);
    }
    c.lineWidth = Math.max(1, diameter - 12);
    for (let i = 0; i < [170, 85, 240, 125][variant]; i++) {
      const x = (rand() - 0.5) * 100, y = (rand() - 0.5) * 60;
      if (!inside(x, y)) continue;
      const r = 0.7 + rand() ** 3 * 2.1;
      dot(c, x, y, r + 0.5, dark + "ba");
      dot(c, x, y - 0.3, r, color + "de");
      dot(c, x - r * 0.2, y - r * 0.5, r * 0.53, "#ffffffab");
    }
    // A few irregular inclusions help distinguish neighbors at high zoom.
    for (let i = 0; i < 12 && diameter > 18; i++) {
      const x = (rand() - 0.5) * 84, y = (rand() - 0.5) * 26;
      if (!inside(x, y)) continue;
      const r = 1.6 + 2.7 * rand();
      dot(c, x, y, r + 0.6, dark + "de");
      dot(c, x, y, r, color + "94");
      dot(c, x - 0.27 * r, y - 0.35 * r, 0.43 * r, "#e4ffffbd");
    }
    c.translate(-0.7, -1.4);
    line(c, body, "#ffffff20", diameter * 0.25);
    sprites.set(key, c.canvas);
    return c.canvas;
  }
  function drawCell(c, s, x, y, size, angle, opacity = 1, look = Individuals.appearance(`${s.id}:0`)) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(look.length, look.width);
    c.globalAlpha = opacity;
    c.drawImage(sprite(s, look.variant), -size * 1.5, -size * 0.9, size * 3, size * 1.8);
    c.restore();
  }
  const contactColors = {hit: "#ffac72", blocked: "#69e6ff", bump: "#a2b7d0"};
  const contactLabels = {hit: "Strike", blocked: "Blocked", bump: "Bump"};
  function featured(events) {
    return events.find(e => e.outcome === "hit") || events.find(e => e.outcome === "blocked") || events[0];
  }
  // Follow the recorded neighborhood with the camera. Even in replay the
  // pair keeps its original approach angle, separation and nearby traffic.
  function drawContact(c, taxa, event, scene, w, h, phase) {
    // A diagnostic longitudinal section through the recorded tube. Keep
    // global axial distance and use the turning coordinate for depth.
    const frame = new Habitat.Frame(null, phase, scene.geometry);
    const poses = new Map(scene.cells.map(cell => [cell.id, frame.cell(cell)]));
    const a = poses.get(event.from), b = poses.get(event.to);
    const scale = Math.min(w / (0.17 + Math.abs(b.x - a.x)), h / (0.10 + Math.abs(b.y - a.y)));
    const centerX = (a.x + b.x) / 2, centerY = (a.y + b.y) / 2;
    const points = new Map(), time = (scene.hour - 1 + phase) * 2;
    const project = p => ({x: w / 2 + scale * (p.x - centerX), y: h / 2 - scale * (p.y - centerY)});
    FlowView.suspension(c, scene, phase, (u, v, i) => project(frame.point(scene.region + u, v, Haustra.angle(i))));
    for (const grain of scene.food) {
      const p = Currents.pose(grain, phase), s = scene.region + p.x;
      const pos = project(frame.point(s, p.y, grain.turn));
      FlowView.grain(c, grain, pos.x, pos.y, grain.radius * scale, p.angle + Habitat.axis(s).angle);
    }
    for (const cell of scene.cells) {
      const p = poses.get(cell.id);
      if (p.pose.departed) continue;
      const {x, y} = project(p);
      const size = scale * (0.014 + 1.8 * cell.radius);
      if (x < -size || x > w + size || y < -size || y > h + size) continue;
      points.set(cell.id, {x, y, size, angle: p.pose.angle + Habitat.axis(p.s).angle, look: Individuals.appearance(p.pose.uid)});
    }
    exchange(c, scene.cells, points, time, scale);
    for (const [id, p] of points) {
      if (id !== event.from && id !== event.to) drawCell(c, taxa[id], p.x, p.y, p.size, p.angle, 0.34, p.look);
    }
    for (const id of [event.from, event.to]) {
      const p = points.get(id);
      if (p) drawCell(c, taxa[id], p.x, p.y, p.size, p.angle, 1, p.look);
    }
    contacts(c, scene.events, points, phase);
  }
  function portrait(canvas, s, size, angle = -0.48, look) {
    canvas.width = 260;
    canvas.height = 170;
    const c = canvas.getContext("2d");
    drawCell(c, s, 133, 85, size || 161, angle, 1, look);
  }
  // Draw only at the local interface between two recorded neighbors. Never
  // translate, enlarge or rotate either cell to make an encounter happen.
  function contacts(c, events, points, phase) {
    for (const event of events) {
      const age = (phase - event.phase) / 0.17;
      if (age < -1 || age >= 1) continue;
      const a = points.get(event.from), b = points.get(event.to);
      if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), span = a.size + b.size;
      if (d > span * 0.87 || span < 12) continue;
      const f = a.size / span, r = Math.min(a.size, b.size);
      const color = contactColors[event.outcome];
      c.save();
      c.translate(a.x + f * dx, a.y + f * dy);
      c.rotate(Math.atan2(dy, dx));
      c.globalAlpha = (1 - age * age) ** 2;
      glow(c, 0, 0, r * 0.45, color + "c4");
      if (event.outcome !== "bump") {
        const blocked = event.outcome === "blocked";
        const tip = Math.min(0.42 * r, d * (1 - f)) * (blocked ? 0.47 : 0.85);
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(-Math.min(d * f, r * 0.38), 0);
        c.lineTo(tip, 0);
        c.lineWidth = Math.max(2, r * 0.057);
        c.strokeStyle = color;
        c.stroke();
        c.lineWidth *= 0.4;
        c.strokeStyle = "#fff7d5";
        c.stroke();
        if (blocked) {
          c.beginPath();
          c.arc(tip + r * 0.21, 0, r * 0.22, 2.1, 4.18);
          c.stroke();
        } else {
          for (let i = 0; i < 9; i++) {
            const s = r * (age + 1) * (0.09 + i % 4 * 0.055);
            dot(c, tip + Math.cos(i * 2.4) * s, Math.sin(i * 2.4) * s, 1.25, "#ffe399");
          }
        }
      }
      c.restore();
    }
  }

  // Illustrative paths of compatible byproducts, not extra model fluxes.
  // Density fades with distance; there is no permanent web of connectors.
  function exchange(c, cells, points, time, width) {
    for (const producer of cells) {
      const a = points.get(producer.id);
      if (!a) continue;
      const products = Object.keys(producer.made);
      if (!products.length) continue;
      for (const consumer of cells) {
        const b = points.get(consumer.id);
        if (!b || a === b) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= width * 0.28 || d < (a.size + b.size) * 0.27) continue;
        const key = products.find(k => consumer.taken[k] > 0);
        if (!key) continue;
        const flux = Math.min(producer.made[key], consumer.taken[key]);
        const strength = Math.min(1, Math.sqrt(flux * 60)) * (1 - (d / (width * 0.28)) ** 2);
        const seed = producer.id * 3.6 + consumer.id * 0.29;
        const bend = Math.sin(seed + time * 0.7) * 0.24;
        for (let i = 0; i < 5; i++) {
          const f = Currents.wrap(time * (0.28 + 0.12 * Math.cos(seed)) + 0.21 * i + seed);
          const arc = Math.sin(f * Math.PI);
          const offset = arc * (bend + 0.055 * Math.sin(i * 7 + time * 3));
          const x = a.x + dx * f - dy * offset, y = a.y + dy * f + dx * offset;
          c.globalAlpha = strength * arc;
          dot(c, x, y, i % 2 ? 5 : 3.5, "#60ffc535");
          dot(c, x, y, i % 2 ? 2.25 : 1.5, "#b4ffe2");
        }
      }
    }
    c.globalAlpha = 1;
  }

  return { portrait, drawCell, drawContact, featured, contactColors, contactLabels,
    contacts, exchange };
})();
