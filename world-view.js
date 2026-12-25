"use strict";

// Lumen and Microscope are two layouts for this one camera. No screen
// coordinates, visibility flags or level-of-detail state enter the model.
globalThis.WorldView = (() => {
  const $ = id => document.getElementById(id);
  const {axis, nearest, clamp, mix, tau} = Habitat;
  const noise = n => Currents.wrap(Math.sin(n * 127.1 + 68.7) * 43758.5453);
  const zoomText = z => `${z < 10 ? +z.toFixed(1) : Math.round(z)}x`;
  const location = p => `${Colon.regions[Math.min(3, Math.floor(p.s))]} / ${p.s.toFixed(3)}`;
  const anchors = [0.42, 1.52, 2.45, 3.47];

  function miniMap(camera) {
    const c = $("overview").firstElementChild.getContext("2d");
    c.clearRect(0, 0, 240, 130);
    c.beginPath();
    for (let i = 0; i <= 120; i++) {
      const p = axis(i / 30);
      c.lineTo(120 + 90 * p.x, 54 - 73 * p.y);
    }
    c.lineWidth = 15; c.strokeStyle = "#437277"; c.lineCap = "round"; c.stroke();
    const {w, h, scale, x, y} = camera;
    c.strokeStyle = "#6cffe0"; c.lineWidth = 2;
    c.strokeRect(120 + 90 * (x - w / (2 * scale)), 54 - 73 * (y + h / (2 * scale)),
      90 * w / scale, 73 * h / scale);
  }

  function badge(c, name, x, y, active = false) {
    const width = c.measureText(name).width + 18;
    c.beginPath(); c.roundRect(x - width / 2, y - 12, width, 24, 6);
    c.fillStyle = "#071621ee"; c.fill();
    c.strokeStyle = active ? "#61e8bc" : "#53808c8c"; c.lineWidth = 1; c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = active ? "#8afddd" : "#e2edf5";
    c.fillText(name, x, y);
    return width;
  }

  class World {
    constructor(canvas, inspect, getModel, phase) {
      this.canvas = canvas;
      this.get = getModel;
      this.phase = phase;
      this.inspect = inspect;
      this.camera = new Habitat.Camera();
      this.cutaway = new ChamberView(() => this.redraw());
      this.labels = true;
      this.paths = false;
      this.useCatalog(getModel().catalog);
      this.bind(canvas);
      this.bind($("cross-section"));
      $("lens-in").onclick = () => this.setZoom(this.zoom * 1.5);
      $("lens-out").onclick = () => this.setZoom(this.zoom / 1.5);
      $("lens-range").oninput = e => this.setZoom(180 ** (+e.target.value / 1000));
      $("scope-angle").oninput = $("chamber-angle").oninput = e => {
        this.camera.roll = +e.target.value / 360;
        this.redraw();
      };
      for (const button of $("lens").querySelectorAll("[data-aim]")) {
        button.onclick = () => this.aim(button.dataset.aim);
      }
      $("release-lens").onclick = () => { this.unlock(); this.redraw(); };
    }
    get zoom() { return this.camera.zoom; }
    useCatalog(catalog) {
      this.examples = catalog.links.filter(l => l.ref);
      this.cohort = new Individuals.Cohort(this.get());
      this.camera.home();
      this.region = 0;
      this.tracking = null;
      this.last = null;
      this.pointer = null;
      this.selected = null;
      this.status = "";
      this.moving = null;
      this.hits = [];
    }
    resize() {
      const canvas = this.canvas;
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      const d = Math.min(2, devicePixelRatio);
      canvas.width = Math.round(canvas.clientWidth * d);
      canvas.height = Math.round(canvas.clientHeight * d);
      canvas.getContext("2d").setTransform(d, 0, 0, d, 0, 0);
    }
    redraw() {
      if (!$("simulation").hidden) this.draw(this.time);
      else if (!$("colon").hidden && this.atlas?.layer === 4) this.atlas.draw(this.atlas.motion);
    }
    unlock() {
      this.camera.lock = null;
      this.moving = null;
      this.status = "";
      if (this.atlas) this.atlas.tracking = null;
      this.tracking = null;
      if (this.atlas?.nearest) {
        $("follow-stool").setAttribute("aria-pressed", "false");
        $("follow-stool").textContent = `Follow #${this.atlas.nearest.id}`;
      }
    }
    home() {
      this.unlock();
      this.camera.home();
      this.redraw();
    }
    setZoom(z, x, y) {
      if (x != null && this.camera.lock && Math.hypot(x - this.camera.w / 2, y - this.camera.h / 2) < 32) {
        x = y = undefined;
      } else if (x != null) this.unlock();
      this.moving = null;
      this.camera.zoomAt(z, x, y);
      if (z <= 1) this.unlock();
      this.redraw();
    }
    fly(p, zoom, lock = null, roll = this.camera.roll) {
      this.unlock();
      this.camera.lock = lock;
      this.pointer = null;
      const cam = this.camera;
      const move = this.moving = {x: cam.x, y: cam.y, z: cam.zoom, roll: cam.roll};
      const start = performance.now();
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const tick = now => {
        if (this.moving !== move) return;
        const f = reduced ? 1 : clamp((now - start) / 520, 0, 1), t = f * f * (3 - 2 * f);
        cam.zoom = move.z * (zoom / move.z) ** t;
        // Interpolate screen distance, not raw world distance: the target
        // must stay in frame throughout a large change of magnification.
        const pan = zoom >= move.z ? 1 - (1 - t) * move.z / cam.zoom : t * zoom / cam.zoom;
        cam.x = mix(move.x, p.x, pan); cam.y = mix(move.y, p.y, pan);
        cam.roll = Currents.wrap(move.roll + Currents.delta(roll - move.roll) * t);
        if (f === 1) this.moving = null;
        this.redraw();
        if (f < 1) requestAnimationFrame(tick);
      };
      tick(start);
    }
    segment(index) {
      this.region = index;
      this.fly(axis(index + 0.5), 2.25);
    }
    focusCell(uid) {
      const scene = new Habitat.Frame(this.get(), this.phase());
      const cell = this.cohort.byUid.get(uid);
      if (!cell || !scene.model.mass[cell.id]) return;
      const pose = scene.cell(cell)?.pose;
      if (!pose || pose.departed) return;
      const roll = Currents.wrap(pose.turn - (pose.attached ? 0.249 : 0.5));
      const pos = scene.cell(cell, roll);
      this.selected = uid;
      this.fly(pos, cell.portion ? 32 : cell.observer ? 23 : 16, {kind: "cell", id: cell.id, uid}, roll);
    }
    aim(kind) {
      const frame = new Habitat.Frame(this.get(), this.phase());
      const {roll} = this.camera, s = this.region + 0.5;
      if (kind === "whole") return this.fly({x: 0, y: -0.14}, 1);
      if (kind === "cell") {
        const center = this.camera;
        const score = p => Math.hypot(p.x - center.x, p.y - center.y) + (Math.floor(p.s) === this.region ? 0 : 4);
        let best = Infinity, chosen;
        for (const cell of this.cohort.cells) {
          const pos = frame.cell(cell, roll);
          const distance = score(pos) + (cell.life ? 0 : 8);
          if (pos.pose.departed || cell.uid === this.selected || distance >= best || frame.occluded(pos, roll)) continue;
          best = distance;
          chosen = cell;
        }
        if (chosen) this.focusCell(chosen.uid);
        return;
      }
      if (kind === "stool") {
        const p = [...frame.solids.values()].sort((a, b) => Math.abs(a.x - s) - Math.abs(b.x - s))[0];
        if (!p) return;
        const lock = {kind, id: p.id};
        this.fly(this.target(frame, lock), 7, lock);
      } else if (kind === "liquid") {
        // Seek actual open lumen, not a fixed point potentially inside stool.
        let best = -Infinity, point;
        for (let i = 1; i < 40; i++) {
          const u = this.region + i / 40;
          const r = Math.max(0, ...[...frame.solids.values()].map(p => Digesta.edge(p, u, 0)));
          const gap = 1 - r - 0.45 * Math.abs(u - s);
          if (gap > best) {
            best = gap;
            point = frame.point(u, 0.5 * (1 + r), roll + 0.25, roll);
          }
        }
        this.fly(point, 7);
      } else {
        if (kind === "mucus") {
          const anchor = this.cohort.cells.find(c => {
            const p = Currents.pose(c, frame.phase);
            return p.region === this.region && !p.departed && p.attached;
          });
          if (anchor) return this.focusCell(anchor.uid);
        }
        const key = kind === "pocket" ? "pocket" : "colony";
        const field = frame.parts[this.region].end[key];
        const index = field.indexOf(Math.max(...field));
        const u = this.region + (Math.floor(index / Haustra.sectors) + 0.5) / Motility.W;
        this.site(u, index % Haustra.sectors / Haustra.sectors, kind);
      }
    }
    site(s, turn, kind = "mucus") {
      const scene = new Habitat.Frame(this.get(), this.phase());
      const roll = Currents.wrap(turn - 0.244);
      const lock = {kind, s, turn};
      this.fly(scene.point(s, 1, turn, roll), kind === "mucus" ? 19 : 6.5, lock, roll);
    }
    target(scene, lock) {
      const {roll} = this.camera;
      if (lock.kind === "cell") {
        const cell = this.cohort.byUid.get(lock.uid);
        if (!cell || !scene.model.mass[cell.id]) return;
        const p = scene.cell(cell, roll);
        if (p && !p.pose.departed) return p;
      } else if (lock.kind === "stool") {
        if (!scene.solids.has(lock.id)) lock.id = scene.model.colon.passage.resolve(lock.id);
        const p = scene.solids.get(lock.id);
        if (p) {
          const s = clamp(p.x, 0, 4);
          return scene.point(s, Digesta.edge(p, s, 0), roll + 0.365, roll);
        }
      } else return scene.point(lock.s, 1, lock.turn, roll);
    }
    bind(canvas) {
      const pins = new Map();
      const active = () => canvas === this.canvas || !$("lumen-panel").hidden;
      const relative = e => {
        const rect = canvas.getBoundingClientRect();
        return {x: e.clientX - rect.left, y: e.clientY - rect.top};
      };
      let down, span;
      const distance = () => {
        const [a, b] = pins.values();
        return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      };
      canvas.addEventListener("wheel", e => {
        if (!active() || e.ctrlKey) return;
        e.preventDefault();
        const {x, y} = relative(e);
        const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
        this.setZoom(this.zoom * Math.exp(clamp(-delta * 0.002, -0.7, 0.7)), x, y);
      }, {passive: false});
      canvas.addEventListener("pointerdown", e => {
        if (!active() || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        const p = relative(e);
        pins.set(e.pointerId, p);
        down = pins.size === 1 ? p : null;
        if (pins.size === 2) span = distance();
      });
      canvas.addEventListener("pointermove", e => {
        if (!active()) return;
        const p = relative(e), prior = pins.get(e.pointerId);
        this.pointer = p;
        if (prior) {
          pins.set(e.pointerId, p);
          if (pins.size === 2) {
            const [a, b] = pins.values(), next = distance();
            this.setZoom(this.zoom * next / span, (a.x + b.x) / 2, (a.y + b.y) / 2);
            span = next;
            return;
          }
          if (down && Math.hypot(p.x - down.x, p.y - down.y) < 4) return;
          down = null;
          this.unlock();
          this.camera.x -= (p.x - prior.x) / this.camera.scale;
          this.camera.y += (p.y - prior.y) / this.camera.scale;
          this.camera.bound();
        }
        this.redraw();
      });
      canvas.addEventListener("pointerup", e => {
        if (!pins.delete(e.pointerId) || !active() || !down) return;
        const p = relative(e);
        down = null;
        const hit = this.pick(p);
        if (hit?.id != null) {
          if (this.camera.lock?.uid !== hit.uid) this.unlock();
          this.selected = hit.uid;
          this.inspect(hit.id, hit);
        } else if (hit?.site) {
          this.site(hit.site.s, hit.site.turn);
        } else if (hit?.index != null) {
          this.segment(hit.index);
        } else {
          const aim = this.camera.unproject(p.x, p.y);
          const n = nearest(aim.x, aim.y);
          if (Math.abs(n.side) < 0.192) this.fly(aim, Math.min(180, this.zoom * 2.5));
        }
      });
      canvas.addEventListener("pointercancel", e => { pins.delete(e.pointerId); down = null; });
      canvas.addEventListener("pointerleave", () => {
        this.pointer = null;
        if (active()) this.redraw();
      });
      canvas.addEventListener("keydown", e => {
        if (!active()) return;
        if (["+", "=", "-"].includes(e.key)) this.setZoom(this.zoom * (e.key === "-" ? 1 / 1.4 : 1.4));
        else if (e.key === "0") this.home();
        else if (e.key.startsWith("Arrow")) {
          this.unlock();
          this.camera.x += 52 * ((e.key === "ArrowRight") - (e.key === "ArrowLeft")) / this.camera.scale;
          this.camera.y += 52 * ((e.key === "ArrowUp") - (e.key === "ArrowDown")) / this.camera.scale;
          this.camera.bound();
          this.redraw();
        } else return;
        e.preventDefault();
      });
    }
    pick(p) {
      if (!p) return;
      return this.hits.find(b => b.box && Math.abs(p.x - b.box.x) < b.box.width / 2 && Math.abs(p.y - b.box.y) < 13) ||
        this.hits.find(b => {
          const dx = p.x - b.x, dy = p.y - b.y, a = Math.cos(b.angle), d = Math.sin(b.angle);
          const rx = b.size * (b.look?.length ?? 1) * 0.48 + 3;
          const ry = b.size * (b.look?.width ?? 1) * 0.22 + 3;
          return ((a * dx + d * dy) / rx) ** 2 + ((a * dy - d * dx) / ry) ** 2 < 1;
        });
    }

    draw(time = 0) {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      if (!w || !h) return;
      const c = this.canvas.getContext("2d");
      c.clearRect(0, 0, w, h);
      this.render({c, w, h}, this.get(), this.phase(), time, true);
    }
    drawLumen(box, model, region, phase, time, tracking) {
      this.region = region;
      this.render(box, model, phase, time, false);
      const local = this.last.parts[this.region];
      LumenView.indicators({...local, t: this.last.t});
      LumenView.track(model.system.patches, this.region, phase, tracking, this.meal);
    }
    trackPortion(cam, tracking) {
      if (tracking != null && tracking !== this.tracking) {
        this.status = "";
        cam.lock = {kind: "stool", id: tracking};
        this.moving = null;
        cam.zoom = Math.max(3, cam.zoom);
      } else if (this.tracking != null && tracking == null && cam.lock?.kind === "stool") {
        cam.lock = null;
        this.status = "";
      }
      this.tracking = tracking;
    }
    render({c, w, h}, model, phase, time, immersive) {
      this.time = time;
      const cam = this.camera, scene = this.last = new Habitat.Frame(model, phase);
      const dock = $(immersive ? "scope-dock" : "lens-dock");
      if ($("lens").parentElement !== dock) dock.append($("lens"));
      cam.resize(w, h, immersive ? 175 : 0);
      this.trackPortion(cam, this.atlas.tracking);
      if (cam.lock && !this.moving) {
        const target = this.target(scene, cam.lock);
        if (target) {
          cam.x = target.x; cam.y = target.y;
        } else {
          const stored = cam.lock.kind === "stool" && model.colon.passage.reservoir.some(p => p.id === cam.lock.id);
          this.status = stored ? `Stool #${cam.lock.id} in rectal storage` :
            cam.lock.kind === "cell" ? this.cohort.ended(cam.lock.uid) : "Portion left the lumen";
          if (!stored || this.tracking == null) cam.lock = null;
        }
      }
      if (!this.moving && cam.zoom > 1.25) {
        const target = cam.lock && this.target(scene, cam.lock);
        const region = target ? Math.min(3, Math.floor(target.s)) : nearest(cam.x, cam.y).region;
        if (region !== this.region) {
          this.region = region;
          this.atlas.index = region;
          if (!immersive) {
            this.atlas.update(time);
            return;
          }
        }
      }
      const slots = this.cutaway.prepare(model);
      const sprites = [], points = new Map();
      this.hits = [];
      this.populate(scene, sprites, points, slots);
      this.cutaway.render(c, scene, cam, sprites, this.meal);
      this.overlay(c, scene, points, time, immersive);
      if (immersive) miniMap(cam);
    }

    populate(scene, sprites, points, slots) {
      const cam = this.camera, {scale, w, h, roll, zoom} = cam;
      const {model, phase} = scene;
      const visible = (p, d) => p.x >= -d && p.x <= w + d && p.y >= -d && p.y <= h + d;
      const emit = (pos, size, angle, slot, alpha = 1, surface = false) => {
        if (size < 0.6 || alpha < 0.025) return;
        const p = cam.project(pos);
        if (!visible(p, 1.5 * size) || (!surface && scene.occluded(pos, roll))) return;
        const sprite = {...p, size, angle, slot, alpha};
        sprites.push(sprite);
        return sprite;
      };
      const detail = clamp((zoom - 2) / 6, 0, 1);
      const family = this.cohort.byUid.get(this.selected)?.life?.family;
      const drawIndividual = (cell, alpha) => {
        const {id, uid, portion} = cell;
        const relative = family && cell.life?.family === family;
        if (uid === this.selected || relative) alpha = 1;
        if (cell.life?.dormant) alpha *= 0.56;
        if (alpha < 0.06) return;
        const pos = scene.cell(cell, roll);
        if (!pos) return;
        const p = pos.pose;
        if (p.departed || (p.attached && pos.z > 0) || (portion && pos.z < 0)) return;
        // Embedded representatives show through the transparent part of
        // the mucus, but not through overlying solid material.
        if (p.attached) pos.z = 0.001;
        // Keep the flat glyph just above its curved supporting surface.
        // Test its center first so another portion can still obscure it.
        if (portion) {
          if (scene.front(pos.s, pos.side, roll)?.p.id !== portion) return;
          pos.z += 0.006;
        }
        const angle = p.angle + axis(pos.s).angle;
        const weight = Math.sqrt(model.mass[id] / (0.5 + model.mass[id]));
        const width = portion ? 0.008 : cell.observer ? 0.007 + 0.009 * weight : 0.011 + 0.017 * weight;
        const size = Math.max(3, scale * width);
        const sprite = emit(pos, size, angle, slots[id], alpha, !!portion);
        if (sprite) {
          const look = Individuals.look(cell);
          sprite.slot += 64 * look.variant;
          Object.assign(sprite, {id, uid, look, s: pos.s, carrier: p.carrier, attached: p.attached, cell, portion, pose: p, relative});
          this.hits.push(sprite);
          // Only the original taxon representative owns ledger links.
          if (!cell.observer && !portion) points.set(id, sprite);
        }
      };
      for (const cell of this.cohort.cells) drawIndividual(cell, cell.observer ? clamp((zoom - 1.4 - cell.slot * 0.28) / 2, 0, 1) : 1);
      for (const cell of this.cohort.surface) drawIndividual(cell, clamp(zoom - 1 - 3 * cell.detail, 0, 1));
      for (const [region, {patch, frame, node}] of scene.parts.entries()) {
        for (const grain of patch.food) {
          const p = Currents.pose(grain, phase);
          emit(scene.point(region + p.x, p.y, grain.turn, roll), 1.7 * grain.radius * scale,
            p.angle + axis(region + p.x).angle, grain.key === "f" ? 56 : 57);
        }
        const gas = frame?.gasPath || node.haustra.tracers;
        for (let i = 0; i < gas.length; i++) {
          const x = Currents.wrap(gas[i] + (frame ? scene.t * frame.gasShift[i] : 0));
          const load = node.space.free[Haustra.bin(x)];
          if (load > 0.001) emit(scene.point(region + x, 0.83 + noise(i) * 0.13, Haustra.angle(i), roll),
            scale * Math.min(0.031, (0.042 + 0.048 * noise(i)) * Math.sqrt(load)), 0, 60);
        }
        for (const p of frame?.flakes || []) {
          const s = region + p.x + p.dx * scene.t;
          if (s < 0 || s > 4) continue;
          emit(scene.point(s, p.y + p.dy * scene.t, 0.21, roll), scale * (0.009 + p.gel * 0.09),
            axis(s).angle, 61);
        }
        FlowView.tracers(patch, phase, (x, y, i) => {
          const pos = scene.point(region + x, y, Haustra.angle(i), roll);
          const v = frame && $("show-flow").checked ? Motility.sample(frame, x, y).u : 0;
          emit(pos, Math.max(1.25, scale * (0.0018 + 0.0018 * noise(i))), axis(pos.s).angle, 62, 0.56);
          if (Math.abs(v) > 0.01 && i % 4 === 0) {
            emit(pos, scale * Math.min(0.037, Math.abs(v) * 0.13), axis(pos.s).angle, v < 0 ? 63 : 58, 0.34);
          }
        });
        if (zoom < 1.25) continue;
        for (let i = 0; i < Motility.W; i++) {
          const s = region + (i + 0.5) / Motility.W;
          if (!visible(cam.project(axis(s)), 0.235 * scale)) continue;
          for (let j = 0; j < Haustra.sectors; j++) {
            const turn = j / Haustra.sectors;
            if (Math.cos(tau * (turn - roll)) < 0) continue;
            const k = (region * Motility.W + i) * Haustra.sectors + j;
            const cover = scene.field("colony", s, turn), quiet = scene.field("resting", s, turn);
            const count = cover * (7 + 19 * detail);
            const local = scene.point(s, 0.97, turn, roll);
            if (!visible(cam.project(local), 0.068 * scale)) continue;
            for (let n = 0; n < count; n++) {
              const seed = 47 * k + n;
              const u = clamp(s + (noise(seed) - 0.5) * 0.025, 0, 4);
              const th = turn + (noise(seed + 31) - 0.5) * 0.07;
              const embedded = noise(seed + 45);
              const pos = scene.point(u, 0.986, th, roll, embedded * 0.92);
              if (pos.z > 0) continue;
              pos.z += scene.mucus(u).outer * embedded;
              if (Math.abs(pos.side) >= scene.radius(u, th) * 0.97) pos.z = 0.0005;
              const mark = emit(pos, scale * (0.0027 + 0.0037 * noise(seed + 20)), 6 * noise(seed + 15),
                n < count * quiet / cover ? 59 : 58, Math.min(1, count - n));
              if (mark && mark.size > 5) this.hits.push(Object.assign(mark,
                {site: {s, turn, cover, quiet, i, j, region}}));
            }
          }
        }
      }
      for (const p of scene.solids.values()) {
        const point = (fraction, turn) => {
          const s = p.x + fraction * p.span;
          if (s <= 0 || s >= 4 || Math.cos(tau * (turn - roll)) > 0) return;
          const pos = scene.point(s, Digesta.edge(p, s, 0), turn, roll);
          pos.z += 0.001;
          return pos;
        };
        if (detail) for (let i = 0; i < 1060; i++) {
          const seed = p.id * 1093 + i, q = point(noise(seed) * 1.96 - 0.98, noise(seed + 106));
          if (!q) continue;
          const pore = i >= 440;
          const size = pore ? (0.003 + 0.014 * noise(seed + 10) ** 2) * (p.pores ?? Digesta.porosity(p)) :
            0.007 + noise(seed + 10) * 0.031;
          emit(q, scale * size, axis(q.s).angle + noise(seed + 35) * 1.8 - 0.9,
            pore ? 55 : 63, (pore ? 0.9 : 0.76) * detail, true);
        }
      }
      this.hits.sort((a, b) => b.z - a.z);
    }

    overlay(c, scene, points, time, immersive) {
      const cam = this.camera, {w, h, zoom, roll} = cam;
      const selected = this.hits.find(p => p.uid && p.uid === this.selected);
      c.save();
      if (zoom < 1.65) {
        c.font = `600 ${w < 500 ? 10 : 12}px "Segoe UI",sans-serif`;
        anchors.forEach((s, index) => {
          const p = cam.project(axis(s));
          const name = `${index + 1}  ${Colon.regions[index]}`;
          const side = index === 0 ? -1 : 1;
          const x = clamp(p.x + (w > 630 ? side * 0.48 * cam.scale : 0), 54, w - 54);
          const y = clamp(p.y + (w > 630 ? 0 : index === 1 ? -45 : 35), 16, h - 16);
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(x, y); c.strokeStyle = "#a3d5db99"; c.stroke();
          const width = badge(c, name, x, y, this.region === index);
          this.hits.unshift({index, box: {width, x, y}});
        });
      } else {
        if (this.paths) {
          for (const link of this.examples) {
            const a = points.get(link.from), b = points.get(link.to);
            if (!a || !b) continue;
            c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
            c.strokeStyle = "#7cffe5ba"; c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
          }
        } else {
          for (const {patch} of scene.parts) {
            Microscope.exchange(c, Currents.visible(patch, scene.phase), points, time, cam.scale);
          }
          Microscope.contacts(c, scene.model.current.contacts, points, scene.phase);
        }
        c.font = 'italic 12px "Segoe UI",sans-serif';
        const boxes = [];
        const candidates = this.hits.filter(b => b.uid && !b.portion && b !== selected)
          .sort((a, b) => Number(!!b.relative) - Number(!!a.relative) || b.size - a.size);
        if (selected) candidates.unshift(selected);
        const highlighted = candidates.filter(b => b === selected || b.relative);
        for (const b of candidates) {
          const chosen = this.selected === b.uid;
          if (chosen || b.relative) {
            c.save();
            if (!chosen) c.setLineDash([4, 4]);
            c.beginPath(); c.ellipse(b.x, b.y, 6 + b.size * b.look.length * 0.64,
              6 + b.size * b.look.width * 0.39, b.angle, 0, tau);
            c.strokeStyle = chosen ? "#acffdeee" : "#ffc778e5"; c.stroke();
            c.restore();
          }
          if (b.cell.life?.dormant && b.size > 18) {
            c.save();
            c.textAlign = "left"; c.font = 'bold 12px "Segoe UI",sans-serif';
            const x = b.x + 0.33 * b.size, y = b.y - 0.28 * b.size;
            c.lineWidth = 3; c.strokeStyle = "#071621"; c.strokeText("zz", x, y);
            c.fillStyle = "#c3dafa"; c.fillText("zz", x, y);
            c.restore();
          }
          if (!chosen && (!this.labels || b.size < 19 || boxes.length >= 9)) continue;
          const name = scene.model.catalog.species[b.id].short + (chosen || b.relative ? ` #${b.uid}` : "");
          const half = c.measureText(name).width / 2 + 10, x = b.x;
          if (x < half || x > w - half) continue;
          const offset = (chosen || b.relative ? 0.6 : 0.43) * b.size + 17;
          const y = [b.y + offset, b.y - offset].find(y => y >= 20 && y <= h - 20 &&
            !boxes.some(r => Math.abs(y - r.y) < 26 && Math.abs(x - r.x) < half + r.width / 2) &&
            !highlighted.some(r => r !== b && Math.abs(x - r.x) < half + r.size * 0.6 &&
              Math.abs(y - r.y) < 15 + r.size * 0.6));
          if (y == null) continue;
          b.box = {x, y, width: badge(c, name, x, y, chosen)};
          boxes.push(b.box);
        }
      }
      c.restore();
      const hit = this.pick(this.pointer);
      c.canvas.style.cursor = hit ? "pointer" : zoom > 1 ? "grab" : "zoom-in";
      $("lens-level").textContent = $("zoom").textContent = zoomText(zoom);
      $("lens-range").value = 1000 * Math.log(zoom) / Math.log(180);
      $("scope-angle").value = $("chamber-angle").value = Math.round(roll * 360);
      $("release-lens").hidden = !cam.lock;
      $("lens").querySelector('[data-aim="stool"]').disabled = !scene.solids.size;
      const cursor = this.pointer || {x: w / 2, y: h / 2};
      const q = cam.unproject(cursor.x, cursor.y), n = nearest(q.x, q.y);
      const front = scene.front(n.s, n.side, roll);
      const turn = roll + Math.asin(clamp(n.side / Currents.radius, -1, 1)) / tau;
      const gel = scene.mucus(n.s), r = scene.radius(n.s, turn);
      const p = front?.p;
      const gelType = Math.abs(n.side) > r + gel.outer ? "Inner mucus" : "Outer mucus";
      const material = p ? `Stool #${p.id} / ${Math.round(p.wet * 100)}% water / ${Math.round((p.pores ?? Digesta.porosity(p)) * 100)}% open pores` :
        Math.abs(n.side) > r + gel.outer + gel.inner ? "Wall" : Math.abs(n.side) > r * 0.86 ? gelType : "Liquid";
      const following = cam.lock?.kind === "cell" && this.cohort.byUid.get(cam.lock.uid);
      const tracked = following && scene.cell(following, roll);
      const life = following?.life;
      const cycle = life ? ` / G${life.generation} ${Individuals.stage(life)} / Energy ${Math.round(100 * life.energy)}% / Cycle ${Math.round(100 * life.cycle)}%` : "";
      const tracking = tracked ? `Following ${scene.model.catalog.species[following.id].short} #${following.uid}${selected?.uid === following.uid ? "" : " (obscured)"} / ${location(tracked)} / ${scene.state(following, tracked)}${cycle}` : "";
      let site = hit?.site;
      if (!site && !this.pointer && cam.lock?.turn != null) {
        const {s, turn} = cam.lock;
        site = {region: Math.floor(s), i: Haustra.bin(Currents.wrap(s)), j: Math.round(turn * Haustra.sectors),
          cover: scene.field("colony", s, turn), quiet: scene.field("resting", s, turn)};
      }
      const siteInfo = site ? `${Colon.regions[site.region]} / Wall ${site.i + 1}:${site.j + 1} / Active ${Math.round((site.cover - site.quiet) * 100)}% / Resting ${Math.round(site.quiet * 100)}%` : "";
      const cellInfo = hit?.id != null && hit.uid !== following?.uid ? `${scene.model.catalog.species[hit.id].name} / #${hit.uid} / ${scene.state(hit.cell, hit)} / ${location(hit)}` : null;
      const message = cellInfo || siteInfo || this.status || tracking || (zoom < 1.25 ? "Select a region or zoom into the colon. Drag to pan. Click a cell to inspect it." :
        `${location(n)} / ${material} / Diameter ${(r / Currents.radius).toFixed(2)}x / EPS ${Math.round(100 * scene.field("film", n.s, turn))}% / Pocket starch ${scene.field("starch", n.s, turn).toFixed(4)}`);
      const label = $(immersive ? "scope-position" : "lumen-probe");
      if (label.textContent !== message) label.textContent = message;
    }
  }
  return World;
})();
