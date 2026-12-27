/* CAD models exported from 3D Builds designs (plateforme.json, portique.json, convoyeur.json), shared by index.html and projet.html.
   Each entry is one solid shape: integer points and triangle corners, both delta-encoded, and the copies placed in
   the assembly (sRGB colour, column-major matrix). The CAD axes are z-up: (x, y, z) becomes (x, z, -y) here.
   Copies are merged per colour into a few meshes. Thin, dense panels are redrawn: their exported mesh is too coarse
   to read. Gratings become boxes with a bar texture; wire-mesh guards become see-through boxes with a mesh texture. */
const CadModel = (() => {
  const PANEL_TILE = 160;                   // model units covered by one panel texture tile
  // per model: the colour of its panels, how to draw them, and material tweaks by colour
  const STYLES = {
    plateforme: {
      panelColor: 0xb3bbc0, panel: 'grate',
      look: { 0xb3bbc0: { roughness: .58, metalness: .5 }, 0xf4b81c: { roughness: .5, metalness: .15 }, 0x5a6f86: { roughness: .45, metalness: .4 } },
    },
    portique: {
      panelColor: 0xb9bfc3, panel: 'wire', sheetColor: 0xcfd3d6,
      look: { 0xb9bfc3: { roughness: .35, metalness: .7 }, 0xcfd3d6: { roughness: .3, metalness: .75 } },
    },
    convoyeur: {
      look: { 0xc9ced3: { roughness: .32, metalness: .75 }, 0xaeb5bb: { roughness: .36, metalness: .7 }, 0x2f74b8: { roughness: .6, metalness: 0 }, 0xf1efe6: { roughness: .7, metalness: 0 } },
    },
  };

  function textures(T, anisotropy) {
    const tex = draw => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      draw(c.getContext('2d'), 128, 128);
      const t = new T.CanvasTexture(c);
      t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = anisotropy; t.encoding = T.sRGBEncoding;
      return t;
    };
    return {
      grate: tex((g, w, h) => {
        g.fillStyle = '#16191d'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#aeb6bc'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 4, h);      // bearing bars
        g.fillStyle = '#8d959c'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 3);      // cross bars
      }),
      wire: tex((g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = 'rgba(200,206,211,.05)'; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(214,219,223,.85)';
        for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h);
        for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2);
      }),
    };
  }

  // decode(buffer) → shapes, from a detailed model (*.hd.bin): "PCM1", the header's length, a JSON header, then per
  // shape its points quantised to 16 bits over the shape's box, normals in 8 bits and triangle corners.
  // A dense panel (grating, wire mesh) comes as its box alone, flagged `panel`: it is drawn textured, as below.
  function decode(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x314d4350) throw new Error('not a PCM1 model');
    const hl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl)));
    const base = 8 + hl + (4 - (8 + hl) % 4) % 4;
    return head.shapes.map(s => {
      const q = new Uint16Array(buf, base + s.p, s.nv * 3), n8 = new Int8Array(buf, base + s.n, s.nv * 3);
      const pts = new Float32Array(s.nv * 3), nrm = new Float32Array(s.nv * 3);
      for (let i = 0; i < pts.length; i++) { const a = i % 3; pts[i] = s.lo[a] + q[i] * s.step[a]; nrm[i] = n8[i] / 127; }
      const idx = s.w ? new Uint32Array(buf, base + s.i, s.ni) : new Uint16Array(buf, base + s.i, s.ni);
      return { pts, idx, nrm, panel: !!s.panel, copies: s.copies.map(c => ({ color: c.c, matrix: c.m })) };
    });
  }

  // load(url, onProgress) → shapes of a detailed model; the file is gzip-compressed and may be served as is
  async function load(url, onProgress) {
    if (!('DecompressionStream' in window)) throw new Error('no DecompressionStream');
    const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
    const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      parts.push(value); got += value.length;
      if (total && onProgress) onProgress(Math.min(.99, got / total));
    }
    let blob = new Blob(parts);
    const magic = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    if (magic[0] === 0x1f && magic[1] === 0x8b) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
    return decode(await blob.arrayBuffer());
  }

  // build(T, data, parent, { style, span, cx, cz, anisotropy }) → { parts, box, panels }
  // The model is scaled to `span` along x, centred on (cx, cz) and stands on y = 0; box is its extent in the parent's axes.
  function build(T, data, parent, { style, span, cx = 0, cz = 0, anisotropy = 1 }) {
    const { panelColor, panel, sheetColor, look } = STYLES[style];
    const M = (c, o) => {
      const m = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .5, metalness: .3, flatShading: true }, o));
      m.color.convertSRGBToLinear();
      return m;
    };
    const tx = textures(T, anisotropy);
    const PANELS = {
      grate: () => M(0xffffff, { map: tx.grate, roughness: .6, metalness: .45 }),
      wire: () => M(0xffffff, { map: tx.wire, transparent: true, depthWrite: false, side: T.DoubleSide, roughness: .5, metalness: .5, flatShading: false }),
    };
    // every shape as typed arrays: points, triangle corners and, for a detailed model, normals
    const shapes = data.map(o => o.pts ? o : (() => {
      const p = o.points, pts = new Float32Array(p.length);
      for (let i = 0, x = 0, y = 0, z = 0; i < p.length; i += 3) { pts[i] = x += p[i]; pts[i + 1] = y += p[i + 1]; pts[i + 2] = z += p[i + 2]; }
      const idx = new Uint32Array(o.corners.length);
      for (let i = 0, k = 0; i < idx.length; i++) idx[i] = k += o.corners[i];
      return { pts, idx, nrm: null, copies: o.copies };
    })());
    const smooth = shapes.length > 0 && shapes.every(o => o.nrm);
    const buckets = new Map(), m4 = new T.Matrix4(), n3 = new T.Matrix3(), v = new T.Vector3();
    const bucket = key => { if (!buckets.has(key)) buckets.set(key, { nv: 0, ni: 0, uv: false, list: [] }); return buckets.get(key); };
    let parts = 0;
    for (let o of shapes) {
      const { pts } = o;
      // a panel: the panel colour, a dense mesh, and thin along one axis
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < pts.length; i++) { const a = i % 3; if (pts[i] < lo[a]) lo[a] = pts[i]; if (pts[i] > hi[a]) hi[a] = pts[i]; }
      const ext = hi.map((h, a) => h - lo[a]), thin = ext.indexOf(Math.min(...ext));
      const isPanel = o.panel || o.copies[0].color === panelColor && o.idx.length / 3 > 500 && ext.every((e, a) => a === thin || e > 4 * ext[thin]);
      if (isPanel) {
        const bx = new T.BoxGeometry(ext[0], ext[1], ext[2]);
        bx.translate((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
        const bp = bx.attributes.position.array, uv = new Float32Array(bp.length / 3 * 2);
        const [ua, va] = [0, 1, 2].filter(a => a !== thin);
        for (let i = 0, j = 0; i < bp.length; i += 3) { uv[j++] = bp[i + ua] / PANEL_TILE; uv[j++] = bp[i + va] / PANEL_TILE; }
        o = { pts: bp, idx: bx.index.array, nrm: bx.attributes.normal.array, uv, copies: o.copies };
      }
      // a full guard sheet (detailed model): flat, large, a few mm thick; it hides with the panels
      const big = ext.filter((e, a) => a !== thin && e > 400).length === 2;
      const isSheet = !isPanel && o.copies[0].color === sheetColor && big && ext[thin] < 5;
      for (const cp of o.copies) {
        const b = bucket(isPanel ? 'panel' : isSheet ? 'sheet' : cp.color);
        b.list.push([o, cp.matrix]); b.nv += o.pts.length / 3; b.ni += o.idx.length; if (o.uv) b.uv = true;
        parts++;
      }
    }
    // fill each colour's buffers; the CAD axes are z-up: (x, y, z) becomes (x, z, -y)
    for (const b of buckets.values()) {
      const pos = new Float32Array(b.nv * 3), nor = smooth ? new Float32Array(b.nv * 3) : null, idx = new Uint32Array(b.ni), uv = b.uv ? new Float32Array(b.nv * 2) : null;
      let pv = 0, pi = 0;
      for (const [o, mat] of b.list) {
        m4.fromArray(mat); n3.getNormalMatrix(m4);
        const p = o.pts, n = o.nrm, base = pv;
        for (let i = 0; i < p.length; i += 3, pv++) {
          v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(m4); pos[pv * 3] = v.x; pos[pv * 3 + 1] = v.z; pos[pv * 3 + 2] = -v.y;
          if (nor) { v.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(n3).normalize(); nor[pv * 3] = v.x; nor[pv * 3 + 1] = v.z; nor[pv * 3 + 2] = -v.y; }
        }
        if (uv && o.uv) uv.set(o.uv, base * 2);
        for (let i = 0; i < o.idx.length; i++) idx[pi++] = base + o.idx[i];
      }
      Object.assign(b, { pos, nor, idx, uvs: uv });
    }
    // scale and place
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const b of buckets.values()) for (let i = 0; i < b.pos.length; i++) { const a = i % 3; if (b.pos[i] < lo[a]) lo[a] = b.pos[i]; if (b.pos[i] > hi[a]) hi[a] = b.pos[i]; }
    const s = span / (hi[0] - lo[0]);
    const off = [cx - s * (lo[0] + hi[0]) / 2, -s * lo[1], cz - s * (lo[2] + hi[2]) / 2];
    const panels = [];
    for (const [c, b] of buckets) {
      const pos = b.pos;
      for (let i = 0; i < pos.length; i++) pos[i] = pos[i] * s + off[i % 3];
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setIndex(new T.BufferAttribute(b.idx, 1));
      if (b.uvs) g.setAttribute('uv', new T.BufferAttribute(b.uvs, 2));
      if (b.nor) g.setAttribute('normal', new T.BufferAttribute(b.nor, 3)); else g.computeVertexNormals();
      g.computeBoundingSphere();
      // the light preview shares vertices across sharp edges: flat shading keeps its faces crisp;
      // a detailed model brings normals split at its creases, so curved faces render smooth
      const mat = c === 'panel' ? PANELS[panel]() : M(c === 'sheet' ? sheetColor : c, Object.assign({ flatShading: !smooth }, look[c === 'sheet' ? sheetColor : c]));
      const mesh = new T.Mesh(g, mat);
      mesh.castShadow = !mat.transparent; mesh.receiveShadow = true;
      if (mat.transparent) mesh.renderOrder = 3;
      if (c === 'panel' || c === 'sheet') panels.push(mesh);
      parent.add(mesh);
    }
    const box = { x0: lo[0] * s + off[0], x1: hi[0] * s + off[0], h: (hi[1] - lo[1]) * s, z0: lo[2] * s + off[2], z1: hi[2] * s + off[2] };
    return { parts, box, panels };
  }

  return { build, decode, load, STYLES };
})();
