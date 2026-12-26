/* CAD models exported from 3D Builds designs (plateforme.json, portique.json), shared by index.html and projet.html.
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
      panelColor: 0xb9bfc3, panel: 'wire',
      look: { 0xb9bfc3: { roughness: .35, metalness: .7 }, 0xcfd3d6: { roughness: .3, metalness: .75 } },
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

  // build(T, data, parent, { style, span, cx, cz, anisotropy }) → { parts, box, panels }
  // The model is scaled to `span` along x, centred on (cx, cz) and stands on y = 0; box is its extent in the parent's axes.
  function build(T, data, parent, { style, span, cx = 0, cz = 0, anisotropy = 1 }) {
    const { panelColor, panel, look } = STYLES[style];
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
    const buckets = new Map(), m4 = new T.Matrix4(), v = new T.Vector3();
    const bucket = key => { if (!buckets.has(key)) buckets.set(key, { pos: [], idx: [], uv: [] }); return buckets.get(key); };
    let parts = 0;
    for (const o of data) {
      const p = o.points;
      let pts = new Float32Array(p.length);
      for (let i = 0, x = 0, y = 0, z = 0; i < p.length; i += 3) { pts[i] = x += p[i]; pts[i + 1] = y += p[i + 1]; pts[i + 2] = z += p[i + 2]; }
      let idx = []; let k = 0;
      for (const d of o.corners) idx.push(k += d);
      // a panel: the panel colour, a dense mesh, and thin along one axis
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < pts.length; i++) { const a = i % 3; lo[a] = Math.min(lo[a], pts[i]); hi[a] = Math.max(hi[a], pts[i]); }
      const ext = hi.map((h, a) => h - lo[a]), thin = ext.indexOf(Math.min(...ext));
      const isPanel = o.copies[0].color === panelColor && idx.length / 3 > 500 && ext.every((e, a) => a === thin || e > 4 * ext[thin]);
      let uv = null;
      if (isPanel) {
        const bx = new T.BoxGeometry(ext[0], ext[1], ext[2]);
        bx.translate((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
        pts = bx.attributes.position.array; idx = Array.from(bx.index.array); uv = [];
        const [ua, va] = [0, 1, 2].filter(a => a !== thin);
        for (let i = 0; i < pts.length; i += 3) uv.push(pts[i + ua] / PANEL_TILE, pts[i + va] / PANEL_TILE);
      }
      for (const cp of o.copies) {
        const b = bucket(isPanel ? 'panel' : cp.color), base = b.pos.length / 3;
        m4.fromArray(cp.matrix);
        for (let i = 0; i < pts.length; i += 3) { v.set(pts[i], pts[i + 1], pts[i + 2]).applyMatrix4(m4); b.pos.push(v.x, v.z, -v.y); }
        for (const i of idx) b.idx.push(base + i);
        if (uv) for (const u of uv) b.uv.push(u);
        parts++;
      }
    }
    // scale and place
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const b of buckets.values()) for (let i = 0; i < b.pos.length; i++) { const a = i % 3; lo[a] = Math.min(lo[a], b.pos[i]); hi[a] = Math.max(hi[a], b.pos[i]); }
    const s = span / (hi[0] - lo[0]);
    const off = [cx - s * (lo[0] + hi[0]) / 2, -s * lo[1], cz - s * (lo[2] + hi[2]) / 2];
    const panels = [];
    for (const [c, b] of buckets) {
      const pos = new Float32Array(b.pos.length);
      for (let i = 0; i < pos.length; i++) pos[i] = b.pos[i] * s + off[i % 3];
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setIndex(new T.BufferAttribute(new Uint32Array(b.idx), 1));
      if (b.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      g.computeVertexNormals();
      g.computeBoundingSphere();
      // CAD meshes share vertices across sharp edges: flat shading keeps every face crisp
      const mat = c === 'panel' ? PANELS[panel]() : M(c, look[c]);
      const mesh = new T.Mesh(g, mat);
      mesh.castShadow = !mat.transparent; mesh.receiveShadow = true;
      if (mat.transparent) mesh.renderOrder = 3;
      if (c === 'panel') panels.push(mesh);
      parent.add(mesh);
    }
    const box = { x0: lo[0] * s + off[0], x1: hi[0] * s + off[0], h: (hi[1] - lo[1]) * s, z0: lo[2] * s + off[2], z1: hi[2] * s + off[2] };
    return { parts, box, panels };
  }

  return { build, STYLES };
})();
