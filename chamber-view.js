"use strict";

globalThis.ChamberView = (() => {
  const $ = id => document.getElementById(id);
  const {axis, xyz, tau} = Habitat;
  const surfaceVertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 point;
    layout(location=1) in vec2 coords;
    layout(location=2) in vec3 material;
    uniform vec4 camera;
    out vec3 pos;
    out vec2 uv;
    out vec3 layer;
    void main() {
      pos = point;
      uv = coords;
      layer = material;
      gl_Position = vec4((point.xy-camera.xy)*camera.zw, -3.*point.z, 1.);
    }`;
  const surfaceFragment = `#version 300 es
    precision highp float;
    in vec3 pos;
    in vec2 uv;
    in vec3 layer;
    out vec4 color;
    uniform sampler2D noiseMap;
    float noise(vec2 p) { return texture(noiseMap,p/128.).r; }
    void main() {
      vec3 normal = normalize(cross(dFdx(pos),dFdy(pos)));
      float diffuse = max(0.,dot(normal,normalize(vec3(-.42,.66,.75))));
      float rim = pow(1.-abs(normal.z),2.);
      float shine = pow(max(0.,dot(normal,normalize(vec3(-.22,.41,1.)))),26.);
      vec2 p = uv * vec2(56.,36.);
      float fleck = noise(p*4.);
      float rough = .48*noise(p) + .32*fleck + .20*noise(p*11.);
      vec3 base;
      if (layer.x > 3.5) {
        vec2 q = p + .74*noise(p*.46);
        float fiber = smoothstep(.65,.97,noise(q*vec2(1.1,11.)));
        float pores = smoothstep(.56,.87,noise(q*3.1)) * (.88-.54*layer.y);
        base = mix(vec3(.21,.096,.041),vec3(.87,.55,.245),smoothstep(.17,.84,rough));
        base *= (.87 + .26*noise(28.*q)) * (1.-pores);
        base += vec3(.27,.18,.079)*fiber;
        base *= .58 + .62*diffuse;
        base += .14*vec3(1.,.79,.51)*rim + shine*(.08+.18*fleck);
        base += layer.z * vec3(1.,.96,.08) * (.11 + 1.6 * rim);
      } else if (layer.x < .5) {
        float gel = smoothstep(.04,.54,layer.y+.14*(rough-.5));
        float folds = sin(uv.x*134.+3.2*rough+1.6*sin(uv.y*28.));
        base = mix(vec3(.042,.11,.15),vec3(.08,.28,.34),rough+.13*folds);
        base = mix(base,vec3(.12,.62,.48),gel*(.26+.54*fleck));
        base *= .59+.55*diffuse;
        base += vec3(.33,.84,.68)*smoothstep(.86,.99,fleck)*gel;
        base += vec3(.6,.39,.11)*layer.z*smoothstep(.7,.93,rough);
        base += .13*shine;
      } else {
        float bands = pow(.5+.5*cos(32.*uv.y+6.*rough),4.);
        vec3 tint = layer.x < 1.5 ? vec3(.13,.64,.55) :
          layer.x < 2.5 ? vec3(.29,.72,.78) : mix(vec3(.46,.15,.17),vec3(.91,.44,.34),rough);
        base = tint*(.67+.27*rough+.24*bands+.17*diffuse) + vec3(.13)*shine;
        if (layer.x < 2.5) {
          float thread = sin(uv.x*950.+9.*uv.y+noise(p*.28)*9.);
          float mesh = smoothstep(.92,.99,thread) * smoothstep(.15,.82,fleck);
          base += vec3(.25,.42,.36)*mesh;
        }
      }
      color = vec4(base,1.);
    }`;

  // Billboard impostors use the same physical depth buffer as both meshes.
  // An atlas keeps all species, shape variants and debris in one draw call.
  const spriteVertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 point;
    layout(location=1) in vec4 glyph;
    layout(location=2) in float breadth;
    uniform vec2 screen;
    out vec2 uv;
    out float alpha;
    void main() {
      vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
      vec2 p = (q-.5)*vec2(3.*glyph.x,1.8*breadth);
      float a = glyph.y;
      vec2 pixel = point.xy + mat2(cos(a),sin(a),-sin(a),cos(a))*p;
      gl_Position = vec4((2.*pixel/screen-1.)*vec2(1.,-1.), -3.*point.z, 1.);
      uv = (vec2(mod(glyph.z,16.),floor(glyph.z/16.))+mix(vec2(.004),vec2(.996),q))/16.;
      alpha = glyph.w;
    }`;
  const spriteFragment = `#version 300 es
    precision highp float;
    uniform sampler2D atlas;
    in vec2 uv;
    in float alpha;
    out vec4 color;
    void main() {
      color = texture(atlas,uv);
      color.a *= alpha;
      if (color.a < .045) discard;
    }`;

  function program(gl, vs, fs) {
    const pr = gl.createProgram();
    for (const [kind, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(pr, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
    return pr;
  }

  function attributes(gl, counts, instanced) {
    const vao = gl.createVertexArray(), buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const stride = counts.reduce((a, n) => a + n, 0) * 4;
    let offset = 0;
    counts.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, offset);
      if (instanced) gl.vertexAttribDivisor(i, 1);
      offset += n * 4;
    });
    return {vao, buffer};
  }

  // Both renderers consume exactly these swept sections. Neighbouring
  // regions share their boundary vertices, including at a flexure.
  function strips(scene, camera, meal, gpu, emit) {
    const {w, h, scale, roll} = camera;
    const slices = gpu ? 32 : 10;
    const count = Math.min(1152, Math.max(224, Math.ceil(scale * 0.48)));
    function sweep(p, layer, side) {
      const left = p ? Math.max(0, p.x - p.span) : 0, right = p ? Math.min(4, p.x + p.span) : 4;
      if (right <= left) return;
      const steps = Math.max(24, Math.ceil((right - left) * count / 4));
      let prior;
      for (let i = 0; i <= steps; i++) {
        const s = left + (right - left) * i / steps, a = axis(s);
        const center = camera.project(a), margin = 0.255 * scale;
        if (center.x < -margin || center.x > w + margin || center.y < -margin || center.y > h + margin) {
          prior = null;
          continue;
        }
        const bands = side ? 1 : slices, row = [];
        const edge = p ? Digesta.edge(p, s, 0) : 1;
        const gel = side ? scene.mucus(s) : null;
        for (let j = 0; j <= bands; j++) {
          const t = j / bands, turn = roll + (side ? side * 0.25 : p ? 0.75 - 0.5 * t : 0.5 * t - 0.25);
          let r = scene.radius(s, turn) * edge;
          if (side) {
            if (layer === 1) r += gel.outer * t;
            if (layer === 2) r += gel.outer + gel.inner * t;
            if (layer === 3) r += gel.outer + gel.inner + 0.018 * t;
          }
          const point = xyz(a, r, turn, roll);
          point.u = p ? (s - p.x) / p.span + p.id * 0.341 : s;
          point.v = side ? t : turn;
          point.layer = layer;
          point.detail = p ? p.bound ?? 1 : side ? 0 : scene.field("film", s, turn);
          point.accent = p ? Number(p.tags?.[meal] > 1e-7) : side ? 0 :
            Math.min(1, 18000 * scene.field("starch", s, turn));
          row.push(point);
        }
        if (prior) emit(prior, row);
        prior = row;
      }
    }
    sweep(null, 0, 0);
    for (const side of [-1, 1]) for (let layer = 1; layer <= 3; layer++) sweep(null, layer, side);
    for (const p of scene.solids.values()) sweep(p, 4, 0);
  }

  // Each slot is the same size and orientation as Microscope.drawCell.
  class Tiles {
    constructor(catalog, maxSize) {
      this.image = document.createElement("canvas");
      const scale = maxSize >= 4096 ? 1 : 0.5;
      this.image.width = 4096 * scale;
      this.image.height = 2560 * scale;
      this.w = 256 * scale;
      this.h = 160 * scale;
      const c = this.image.getContext("2d"), byShape = new Map();
      c.scale(scale, scale);
      this.ids = [];
      const tile = (i, draw) => {
        c.save();
        c.translate(i % 16 * 256 + 128, Math.floor(i / 16) * 160 + 80);
        draw();
        c.restore();
      };
      for (const s of catalog.present) {
        const key = `${s.group}:${s.shape}`;
        if (!byShape.has(key)) {
          const i = byShape.size;
          byShape.set(key, i);
          for (let variant = 0; variant < 4; variant++) {
            tile(i + 64 * variant, () => Microscope.drawCell(c, s, 0, 0, 85, 0, 1, {variant, length: 1, width: 1}));
          }
        }
        this.ids[s.id] = byShape.get(key);
      }
      tile(55, () => {
        c.scale(1, 0.65);
        const pit = c.createRadialGradient(-3, -2, 3, 0, 0, 54);
        pit.addColorStop(0, "#1f0f06f0"); pit.addColorStop(0.61, "#351906bd");
        pit.addColorStop(0.82, "#e9ad5d44"); pit.addColorStop(1, "#8f5e2300");
        c.fillStyle = pit; c.fillRect(-56, -56, 112, 112);
      });
      for (const [i, key] of ["f", "s"].entries()) {
        tile(56 + i, () => FlowView.grain(c, {key, id: i}, 0, 0, 49, 0));
      }
      for (const [i, color] of ["#5af6c8", "#aaa9f8", "#c5e8fa", "#ffba72", "#9fe2ec"].entries()) {
        tile(58 + i, () => {
          const round = i === 2 || i === 4;
          c.beginPath(); c.ellipse(0, 0, 49, round ? 49 : 18, 0, 0, tau);
          c.fillStyle = color + (i === 2 ? "16" : i === 3 ? "77" : "ab"); c.fill();
          c.strokeStyle = color; c.lineWidth = i === 2 ? 3 : 5; c.stroke();
          c.beginPath(); c.ellipse(-13, -8, 22, 5, -0.2, 0, tau); c.fillStyle = "#e6ffff80"; c.fill();
        });
      }
      tile(63, () => {
        c.lineCap = "round";
        for (let i = 0; i < 5; i++) {
          c.beginPath(); c.moveTo(-61 + i * 4, -9 + i * 2);
          c.bezierCurveTo(-32, 12 + i, 34, -19 + i, 62 - i * 3, 9 - i);
          c.strokeStyle = i % 2 ? "#a4642c" : "#ffdb94"; c.lineWidth = 2.8; c.stroke();
        }
      });
    }
    draw(c, p) {
      c.save();
      c.translate(p.x, p.y); c.rotate(p.angle); c.globalAlpha = p.alpha;
      if (p.look) c.scale(p.look.length, p.look.width);
      c.drawImage(this.image, (p.slot % 16) * this.w, Math.floor(p.slot / 16) * this.h, this.w, this.h,
        -1.5 * p.size, -0.9 * p.size, 3 * p.size, 1.8 * p.size);
      c.restore();
    }
  }

  class Surface {
    constructor(gl) {
      this.gl = gl;
      this.tube = program(gl, surfaceVertex, surfaceFragment);
      this.sprites = program(gl, spriteVertex, spriteFragment);
      this.mesh = attributes(gl, [3, 2, 3], false);
      this.quad = attributes(gl, [3, 4, 1], true);
      this.vertices = new Float32Array(262144);
      this.instances = new Float32Array(8192);
      this.noise = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.noise);
      let seed = 9871;
      const noise = Uint8Array.from({length: 128 * 128}, () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed >>> 24;
      });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, noise);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      this.atlas = gl.createTexture();
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
    }
    draw(scene, camera, sprites, tiles, meal, canvas) {
      const {gl, mesh, quad} = this;
      if (gl.canvas.width !== canvas.width || gl.canvas.height !== canvas.height) {
        gl.canvas.width = canvas.width; gl.canvas.height = canvas.height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.tube);
      gl.bindTexture(gl.TEXTURE_2D, this.noise);
      gl.uniform4f(gl.getUniformLocation(this.tube, "camera"), camera.x, camera.y,
        2 * camera.scale / camera.w, 2 * camera.scale / camera.h);
      let i = 0;
      const write = p => {
        if (i >= this.vertices.length) {
          const bigger = new Float32Array(i * 2);
          bigger.set(this.vertices);
          this.vertices = bigger;
        }
        const data = this.vertices;
        data[i++] = p.x; data[i++] = p.y; data[i++] = p.z; data[i++] = p.u;
        data[i++] = p.v; data[i++] = p.layer; data[i++] = p.detail; data[i++] = p.accent;
      };
      strips(scene, camera, meal, true, (a, b) => {
        // Repeated endpoints form zero-area triangles between strips.
        write(a[0]);
        for (let j = 0; j < a.length; j++) { write(a[j]); write(b[j]); }
        write(b.at(-1));
      });
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.vertices.subarray(0, i), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, i / 8);
      gl.useProgram(this.sprites);
      gl.bindTexture(gl.TEXTURE_2D, this.atlas);
      if (this.tiles !== tiles) {
        this.tiles = tiles;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tiles.image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      gl.uniform2f(gl.getUniformLocation(this.sprites, "screen"), camera.w, camera.h);
      gl.bindVertexArray(quad.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad.buffer);
      if (this.instances.length < sprites.length * 8) this.instances = new Float32Array(sprites.length * 16);
      const data = this.instances;
      i = 0;
      for (const p of sprites) {
        data[i++] = p.x; data[i++] = p.y; data[i++] = p.z; data[i++] = p.size * (p.look?.length ?? 1);
        data[i++] = p.angle; data[i++] = p.slot; data[i++] = p.alpha;
        data[i++] = p.size * (p.look?.width ?? 1);
      }
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, i), gl.DYNAMIC_DRAW);
      gl.enable(gl.BLEND);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sprites.length);
      gl.disable(gl.BLEND);
    }
  }

  function fallback(c, scene, camera, sprites, tiles, meal) {
    strips(scene, camera, meal, false, (a, b) => {
      const row = a.map(v => camera.project(v)), next = b.map(v => camera.project(v));
      for (let i = 1; i < a.length; i++) {
        const p = a[i], light = Math.sin(i * Math.PI / a.length);
        const color = [`hsl(${193 - 34 * p.detail} 53% ${12 + 9 * light + 22 * p.detail}%)`,
          "#379e94", "#7ac6cb", "#ab5b54",
          `hsl(${p.accent ? 48 : 31} 58% ${20 + 23 * light + 4 * Math.sin(p.u * 55)}%)`][p.layer];
        c.fillStyle = c.strokeStyle = color;
        c.lineWidth = 1;
        c.beginPath();
        for (const point of [row[i - 1], row[i], next[i], next[i - 1]]) c.lineTo(point.x, point.y);
        c.closePath(); c.fill(); c.stroke();
      }
    });
    for (const p of sprites) tiles.draw(c, p);
  }

  return class Cutaway {
    constructor(redraw) {
      const canvas = $("chamber-gl");
      const sync = () => {
        this.active = !!this.surface && this.requested;
        canvas.hidden = !this.active;
        $("cutaway").disabled = !this.surface;
        $("cutaway").setAttribute("aria-pressed", String(this.active));
        $("section").setAttribute("aria-pressed", String(!this.active));
        $("render-mode").textContent = this.active ? "WebGL 2" : this.surface ? "Canvas 2D" : "2D / WebGL unavailable";
      };
      const initialize = () => {
        try {
          const gl = canvas.getContext("webgl2", {alpha: true, antialias: true});
          this.surface = gl ? new Surface(gl) : null;
        } catch (e) {
          this.surface = null;
          console.warn("Cutaway unavailable, using Canvas 2D.", e);
        }
        sync();
      };
      this.requested = true;
      initialize();
      canvas.addEventListener("webglcontextlost", e => {
        e.preventDefault();
        this.surface = null;
        sync();
        redraw();
      });
      canvas.addEventListener("webglcontextrestored", () => { initialize(); redraw(); });
      $("cutaway").onclick = () => { this.requested = true; sync(); redraw(); };
      $("section").onclick = () => { this.requested = false; sync(); redraw(); };
      this.canvas = canvas;
    }

    prepare(model) {
      if (this.catalog !== model.catalog) {
        this.catalog = model.catalog;
        const gl = this.surface?.gl;
        this.tiles = new Tiles(this.catalog, gl?.getParameter(gl.MAX_TEXTURE_SIZE) ?? 2048);
      }
      return this.tiles.ids;
    }
    render(c, scene, camera, sprites, meal) {
      const canvas = c.canvas;
      if (this.canvas.parentElement !== canvas.parentElement) canvas.before(this.canvas);
      this.canvas.hidden = !this.active;
      sprites.sort((a, b) => a.z - b.z);
      if (this.active) this.surface.draw(scene, camera, sprites, this.tiles, meal, canvas);
      else fallback(c, scene, camera, sprites, this.tiles, meal);
    }
  };
})();
