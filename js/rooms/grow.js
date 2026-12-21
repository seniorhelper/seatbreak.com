import { shell, exitPortal } from "./common.js?v=14";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const grow = {
  id: `grow`,
  title: `The Midnight Greenhouse`,
  tier: `MEDIUM`,
  ages: `Ages 10+ · living plants`,
  color: `#8dff6a`,
  par: 600,
  tableScale: 8,
  learn: [
    `A Venus flytrap only snaps shut after two touches within about 20 seconds, so raindrops do not fool it`,
    `Plants bend toward light. That is called phototropism`,
    `Trees in places with seasons add one growth ring each year`,
    `Bees see ultraviolet, blue and green, but not red. Many flowers carry ultraviolet nectar guides`,
  ],
  intro: `Locked in the greenhouse after dark, and nothing in here opens with a key. Wake the plants up and let them open the hive door.`,
  build(t) {
    const { THREE: T, TX, mat, box, cyl, sph } = t;
    const toys = t.toys, fx = t.fx, g = t.group;
    const PI = Math.PI;
    const W = 6.4, D = 6.4, H = 3.6, N = -D / 2 + 0.01, E = W / 2 - 0.01;
    const s = {
      taps: 0, lastTap: -99, snapped: false, safe: false, water: false,
      lamp: 2, ring: 0, h: 0.5, tipX: 0, top: false, bulbOut: false,
      age: 0, box: false, uv: false, open: false, told: {}, clock: 0,
      stall: 0, lastPt: null, dirty: false, rebuild: 0,
    };
    const once = (k, text, mood = `happy`) => {
      if (!s.told[k]) { s.told[k] = 1; t.bolt(text, mood); }
    };
    const wp = (o) => o.getWorldPosition(new T.Vector3());
    t.setScene({ bg: new T.Color(`#06120f`) });

    /* ---------- glasshouse shell ---------- */
    const glassTex = (seed, moon) => {
      const c = document.createElement(`canvas`);
      c.width = 1024; c.height = 512;
      const x = c.getContext(`2d`);
      let a = seed;
      const r = () => ((a = (a * 16807) % 2147483647), a / 2147483647);
      const sky = x.createLinearGradient(0, 0, 0, 512);
      sky.addColorStop(0, `#0a1a3a`); sky.addColorStop(0.6, `#123a44`); sky.addColorStop(1, `#0c2a22`);
      x.fillStyle = sky; x.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 160; i++) {
        x.fillStyle = `rgba(255,255,240,${0.25 + r() * 0.6})`;
        x.fillRect(r() * 1024, r() * 250, 1.6, 1.6);
      }
      if (moon) {
        const m = x.createRadialGradient(760, 120, 10, 760, 120, 150);
        m.addColorStop(0, `rgba(255,250,220,0.95)`); m.addColorStop(0.25, `rgba(230,240,255,0.35)`); m.addColorStop(1, `rgba(200,220,255,0)`);
        x.fillStyle = m; x.fillRect(560, 0, 400, 320);
      }
      // garden silhouettes outside the glass
      for (let i = 0; i < 26; i++) {
        const bx = r() * 1024, bh = 120 + r() * 230;
        x.strokeStyle = `rgba(4,22,14,0.92)`; x.lineWidth = 4 + r() * 5;
        x.beginPath(); x.moveTo(bx, 512); x.quadraticCurveTo(bx + (r() - 0.5) * 80, 512 - bh * 0.6, bx + (r() - 0.5) * 120, 512 - bh); x.stroke();
        x.fillStyle = `rgba(6,34,20,0.9)`;
        for (let k = 0; k < 7; k++) {
          const ly = 512 - bh * (0.3 + k * 0.1), lx = bx + (r() - 0.5) * 70;
          x.beginPath(); x.ellipse(lx, ly, 26 + r() * 22, 9 + r() * 6, (r() - 0.5) * 1.6, 0, PI * 2); x.fill();
        }
      }
      // soft condensation
      for (let i = 0; i < 500; i++) {
        x.fillStyle = `rgba(210,255,235,${0.03 + r() * 0.05})`;
        x.beginPath(); x.arc(r() * 1024, 200 + r() * 312, 1 + r() * 2.4, 0, PI * 2); x.fill();
      }
      // white iron glazing bars
      x.strokeStyle = `#e9f2ea`; x.lineWidth = 9;
      for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 512); x.stroke(); }
      x.lineWidth = 7;
      for (const y of [4, 170, 340, 508]) { x.beginPath(); x.moveTo(0, y); x.lineTo(1024, y); x.stroke(); }
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
      return tex;
    };
    const wallMats = [];
    const glassWall = (seed, moon) => {
      const m = glassTex(seed, moon);
      const wm = mat(`#ffffff`, { map: m, rough: 0.25, metal: 0.1, emissive: `#ffffff`, emissiveMap: m, ei: 0.55 });
      wallMats.push(wm); return wm;
    };
    shell(t, {
      w: W, d: D, h: H,
      floor: mat(`#ffffff`, { map: TX.rep(TX.tiles(`#70806c`, `#4c5a4a`, 8, `grow`), 3, 3), rough: 0.6 }),
      wall: glassWall(11, false),
      wallN: glassWall(29, true),
      wallS: glassWall(47, false),
      ceil: glassWall(63, false),
      trim: `#e9f2ea`, trimH: 0.16, cornice: `#e9f2ea`,
    });

    const hemi = new T.HemisphereLight(`#cfe9ff`, `#20402a`, 0.85);
    const spot = new T.SpotLight(`#fff3d6`, 26, 11, 1.0, 0.65, 1.5);
    spot.position.set(0, H - 0.05, 0.4); spot.target.position.set(0, 0, -0.8);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -8e-4;
    const fill = new T.PointLight(`#8dff6a`, 4, 6, 1.8);
    fill.position.set(2.2, 1.8, -2.0);
    g.add(hemi, spot, spot.target, fill);

    const iron = fx.metal(`#e9f2ea`), brass = fx.metal(`#c9a24a`, { brushed: true }), dark = fx.metal(`#2c3a34`);
    const wood = fx.wood(`#7a5636`, { planks: true }), terra = mat(`#c0643a`, { rough: 0.85 }), soil = mat(`#3a2a1e`, { rough: 1 });
    const leafM = mat(`#3fae4a`, { rough: 0.6, side: T.DoubleSide }), stemM = mat(`#2f8f3c`, { rough: 0.6 });
    const glass = fx.glass(`#dff8ee`, 0.2); glass.depthWrite = false;
    const sign = (lines, w, border = `#8dff6a`, head = `#8dff6a`, size = 54) =>
      TX.label(lines, { w, size, weight: 700, colors: [head], color: `#f0fff4`, bg: `rgba(6,26,18,0.94)`, border, radius: 18, depthWrite: true });
    const onN = (o, x, y, off = 0) => { o.position.set(x, y, N + off); g.add(o); return o; };
    const onE = (o, z, y, off = 0) => { o.position.set(E - off, y, z); o.rotation.y = -PI / 2; g.add(o); return o; };
    const onW = (o, z, y, off = 0) => { o.position.set(-E + off, y, z); o.rotation.y = PI / 2; g.add(o); return o; };
    const leafGeo = (() => {
      const sh = new T.Shape();
      sh.moveTo(0, 0); sh.quadraticCurveTo(0.07, 0.05, 0, 0.17); sh.quadraticCurveTo(-0.07, 0.05, 0, 0);
      return new T.ShapeGeometry(sh, 8);
    })();
    // bake many small static parts into one mesh (keeps draw calls low for 72 FPS on Quest)
    const _o = new T.Object3D();
    const baked = (geo, pos, rot = [0, 0, 0], scl = [1, 1, 1]) => {
      const c = geo.clone(); _o.position.set(...pos); _o.rotation.set(...rot); _o.scale.set(...scl); _o.updateMatrix();
      c.applyMatrix4(_o.matrix); return c.index ? c.toNonIndexed() : c;
    };
    const fuse = (parts, material, shadow = true) => {
      const m = new T.Mesh(mergeGeometries(parts, false), material); m.castShadow = shadow; m.receiveShadow = true; return m;
    };

    /* ---------- 1. flytrap + seed safe (west) ---------- */
    const benchW = box(0.7, 0.9, 2.5, wood);
    benchW.position.set(-E + 0.36, 0.45, -0.85); g.add(benchW);
    t.block(-3.2, -2.45, -2.15, 0.45);

    const trap = new T.Group();
    trap.position.set(-E + 0.42, 0.9, -0.55); trap.rotation.y = PI / 2; g.add(trap);
    const tpot = cyl(0.2, 0.15, 0.24, terra, 20); tpot.position.y = 0.12; trap.add(tpot);
    const tsoil = cyl(0.185, 0.185, 0.02, soil, 20); tsoil.position.y = 0.235; trap.add(tsoil);
    const tstem = cyl(0.03, 0.04, 0.3, stemM, 10); tstem.position.y = 0.38; trap.add(tstem);
    const head = new T.Group(); head.position.set(0, 0.55, 0.02); trap.add(head);
    const lobeOut = mat(`#58c24a`, { rough: 0.55 }), lobeIn = mat(`#e4577a`, { rough: 0.5 }), tooth = mat(`#eaffd0`, { rough: 0.4 });
    const mkLobe = (up) => {
      const p = new T.Group();
      const o = new T.Mesh(new T.SphereGeometry(0.3, 28, 14, 0, PI * 2, 0, PI / 2), lobeOut);
      o.scale.set(1, 0.42, 0.8); o.rotation.x = up ? 0 : PI; o.castShadow = true;
      const i = new T.Mesh(new T.CircleGeometry(0.285, 28), lobeIn);
      i.scale.set(1, 0.8, 1); i.rotation.x = up ? PI / 2 : -PI / 2; i.position.y = up ? 0.004 : -0.004;
      p.add(o, i);
      const cone = new T.ConeGeometry(0.014, 0.11, 6), teeth = [];
      for (let k = 0; k < 13; k++) {
        const a = -PI * 0.08 + (k / 12) * PI * 1.16;
        teeth.push(baked(cone, [Math.cos(a) * 0.29, up ? -0.045 : 0.045, Math.sin(a) * 0.232], [up ? PI : 0, 0, 0]));
      }
      p.add(fuse(teeth, tooth, false));
      return p;
    };
    const lower = mkLobe(false); lower.position.z = 0.02; lower.rotation.x = 0.25;
    const upper = new T.Group(); upper.position.set(0, 0, -0.2);
    const upLobe = mkLobe(true); upLobe.position.z = 0.22; upper.add(upLobe);
    upper.rotation.x = -1.05;
    head.add(lower, upper);
    const hairs = [];
    for (const hx of [-0.11, 0, 0.11]) {
      const hgeo = new T.CylinderGeometry(0.004, 0.007, 0.09, 6); hgeo.translate(0, 0.045, 0);
      const h = new T.Mesh(hgeo, mat(`#fff7b0`, { emissive: `#ffe95a`, ei: 0.7 }));
      h.position.set(hx, 0.0, 0.04 + Math.abs(hx) * 0.3); lower.add(h); hairs.push(h);
    }
    const trapHit = new T.Mesh(new T.BoxGeometry(0.7, 0.6, 0.6), new T.MeshBasicMaterial({ visible: false }));
    trapHit.position.y = 0.05; head.add(trapHit);

    onW(sign([`VENUS FLYTRAP`, `One touch could be a raindrop.`, `Two touches within about`, `20 seconds means dinner. SNAP!`], 1.3, `#e4577a`, `#ff9bb5`), -0.55, 2.3, 0.03);

    // chain: trap -> pulley -> seed safe
    const chainM = fx.metal(`#9aa6a0`);
    const rod = (a, b) => {
      const d = b.clone().sub(a), m = cyl(0.008, 0.008, d.length(), chainM, 6);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
      g.add(m); return m;
    };
    const pul = new T.Vector3(-E + 0.08, 2.95, -0.55), safeTop = new T.Vector3(-E + 0.08, 2.05, 1.0);
    const chainA = rod(new T.Vector3(-E + 0.3, 1.72, -0.55), pul);
    rod(pul, new T.Vector3(pul.x, 2.95, 1.0)); rod(new T.Vector3(pul.x, 2.95, 1.0), safeTop);
    for (const z of [-0.55, 1.0]) { const w = cyl(0.05, 0.05, 0.03, brass, 14); w.rotation.z = PI / 2; w.position.set(pul.x, 2.95, z); g.add(w); }

    const safe = new T.Group(); onW(safe, 1.0, 1.7, 0.02);
    const sBody = box(0.62, 0.62, 0.3, dark); sBody.position.z = 0.15; safe.add(sBody);
    const sIn = box(0.52, 0.52, 0.02, mat(`#12201a`, { rough: 0.9 })); sIn.position.z = 0.29; safe.add(sIn);
    const sDoor = new T.Group(); sDoor.position.set(-0.31, 0, 0.31); safe.add(sDoor);
    const sLeaf = box(0.62, 0.62, 0.03, fx.metal(`#4f6a5c`, { brushed: true })); sLeaf.position.x = 0.31; sDoor.add(sLeaf);
    const sLab = TX.label([`SEED SAFE`, `opens when the trap shuts`], { w: 0.56, size: 64, weight: 800, colors: [`#ffd54a`], color: `#eafff0`, bg: `rgba(6,26,18,0.96)`, radius: 12, depthWrite: true });
    sLab.position.set(0.31, 0, 0.018); sDoor.add(sLab);
    const handle = new T.Group(); handle.position.set(0, -0.05, 0.36); handle.visible = false; safe.add(handle);
    handle.add(new T.Mesh(new T.TorusGeometry(0.1, 0.018, 8, 24), fx.metal(`#e03a3a`)));
    for (let k = 0; k < 2; k++) { const sp = box(0.2, 0.022, 0.018, fx.metal(`#e03a3a`)); sp.rotation.z = (k * PI) / 2; handle.add(sp); }
    t.addIA(handle, {
      label: `Take the tap handle`, hoverScale: 1.25,
      enabled: () => s.safe && !s.water && !t.inv.has(`tap`),
      onActivate: () => {
        handle.visible = false; t.inv.add(`tap`, `Tap Handle`, `🚰`);
        t.msg(`A red TAP HANDLE. The water main on the east wall is missing one, and thirsty plants cannot grow.`, `#7dffb0`, 10);
      },
    });

    const snap = () => {
      s.snapped = true; t.sfx.clunk(); t.sfx.pop();
      t.anim(0.22, (e) => { upper.rotation.x = -1.05 + e * 1.3; }).then(() => {
        t.burst(wp(head), `#b6ff6a`, 36, 1.2);
        chainA.scale.y = 0.97;
        t.sfx.mech();
        t.anim(0.9, (e) => { sDoor.rotation.y = -e * 1.9; t.shadowsDirty(); }).then(() => { s.safe = true; handle.visible = true; });
        t.msg(`SNAP! Two touches in a row told the trap it was real food. The closing jaw yanked the chain, and the SEED SAFE swung open.`, `#7dffb0`, 12);
      });
    };
    t.addIA(head, {
      label: `Touch a trigger hair`, hoverScale: 1.06, repeat: true, dwell: 0.9,
      enabled: () => !s.snapped,
      onActivate: () => {
        const gap = s.clock - s.lastTap;
        t.sfx.tick();
        hairs.forEach((h, i) => t.anim(0.5, (e) => { h.rotation.z = Math.sin(e * 18 + i) * 0.5 * (1 - e); }));
        if (s.taps > 0 && gap <= 20) return snap();
        if (s.taps > 0) t.msg(`Too slow. After about 20 seconds the trap forgets the first touch. Touch a hair, then touch again quickly.`, `#ff9d9d`, 9);
        else t.msg(`The trap felt ONE touch and stays open. It is counting… one touch could just be a raindrop. Touch again soon!`, `#ffd54a`, 9);
        s.taps++; s.lastTap = s.clock;
      },
    });

    // sunflower that follows the lamp + moss ball
    const sun = new T.Group(); sun.position.set(-E + 0.42, 0.9, -1.8); g.add(sun);
    const spot2 = cyl(0.16, 0.12, 0.2, terra, 18); spot2.position.y = 0.1; sun.add(spot2);
    const sst = cyl(0.016, 0.02, 0.7, stemM, 8); sst.position.y = 0.55; sun.add(sst);
    const sHead = new T.Group(); sHead.position.y = 0.92; sun.add(sHead);
    const sDisc = cyl(0.085, 0.085, 0.03, mat(`#5a3a16`, { rough: 0.9 }), 20); sDisc.rotation.x = PI / 2; sHead.add(sDisc);
    const petalM = mat(`#ffd21f`, { rough: 0.5, side: T.DoubleSide });
    {
      const ps = [];
      for (let k = 0; k < 14; k++) { const a = (k / 14) * PI * 2; ps.push(baked(leafGeo, [Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.005], [0, 0, a - PI / 2], [0.75, 0.8, 1])); }
      sHead.add(fuse(ps, petalM, false));
    }
    t.addIA(sHead, {
      label: `Young sunflower`, hoverScale: 1.1, repeat: true,
      onActivate: () => once(`sun`, `Young sunflowers follow the light across the sky. Slide the grow lamp and watch this one turn its head.`),
    });
    const moss = toys.slime({
      label: `Moss ball`, color: `#4f9e3a`, r: 0.11,
      onSquish: (n) => { if (n === 5) once(`moss`, `Squish! Moss has no true roots. It soaks up water straight through its tiny leaves.`); },
    });
    moss.position.set(-E + 0.42, 0.925, -1.3); moss.rotation.y = PI / 2; g.add(moss);

    /* ---------- 2. water main (east) ---------- */
    const pipe = cyl(0.05, 0.05, H, fx.metal(`#7f9a8c`, { rust: 0.25 }), 12); pipe.position.set(E - 0.1, H / 2, -1.9); g.add(pipe);
    const main = new T.Group(); onE(main, -1.9, 1.25, 0.16);
    const vBody = cyl(0.11, 0.11, 0.16, brass, 18); vBody.rotation.x = PI / 2; main.add(vBody);
    const stem = box(0.035, 0.035, 0.08, dark); stem.position.z = 0.1; main.add(stem);
    const wheel = new T.Group(); wheel.position.z = 0.14; wheel.visible = false; main.add(wheel);
    wheel.add(new T.Mesh(new T.TorusGeometry(0.1, 0.018, 8, 24), fx.metal(`#e03a3a`)));
    for (let k = 0; k < 2; k++) { const sp = box(0.2, 0.022, 0.018, fx.metal(`#e03a3a`)); sp.rotation.z = (k * PI) / 2; wheel.add(sp); }
    onE(sign([`WATER MAIN`, `No handle, no water.`, `No water, no growing.`], 0.8, `#59c8ff`, `#9de4ff`, 50), -1.9, 1.85, 0.03);
    const mistPipe = cyl(0.035, 0.035, W - 0.4, fx.metal(`#7f9a8c`), 10); mistPipe.rotation.z = PI / 2; mistPipe.position.set(0, H - 0.25, -2.6); g.add(mistPipe);
    const mists = [-1.4, 0, 1.5, 2.4].map((x) => {
      const m = fx.steam({ size: 0.3 }); m.position.set(x, H - 0.45, -2.6); m.rotation.x = PI; m.visible = false; g.add(m);
      const nz = cyl(0.03, 0.02, 0.07, brass, 8); nz.position.set(x, H - 0.31, -2.6); g.add(nz);
      return m;
    });
    t.addIA(main, {
      label: `Water main`, hoverScale: 1.06, enabled: () => !s.water,
      onActivate: () => {
        if (!t.inv.has(`tap`)) { t.sfx.wrong(); return t.msg(`The water main has a bare square stem. It needs a tap handle. Maybe a plant is guarding one.`, `#ffd54a`, 9); }
        t.inv.remove(`tap`); s.water = true; wheel.visible = true; t.sfx.mech(); t.sfx.splash();
        t.anim(1.2, (e) => { wheel.rotation.z = -e * PI * 3; });
        mists.forEach((m) => (m.visible = true));
        t.msg(`Water hisses through the misters, and a green shoot pops up in the big pot. It grows toward LIGHT. Steer it with the grow lamp dial, through all three rings.`, `#7dffb0`, 14);
      },
    });

    /* ---------- 3. vine + grow lamp (north, center) ---------- */
    const VZ = N + 0.32;
    const pot = cyl(0.3, 0.22, 0.42, terra, 24); pot.position.set(0, 0.21, VZ); g.add(pot);
    const psoil = cyl(0.28, 0.28, 0.03, soil, 24); psoil.position.set(0, 0.42, VZ); g.add(psoil);
    t.block(-0.4, 0.4, -3.2, -2.55);
    // trellis
    {
      const bars = [], vb = new T.BoxGeometry(0.03, 2.7, 0.02), hb = new T.BoxGeometry(1.66, 0.03, 0.02);
      for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) bars.push(baked(vb, [x, 1.75, N + 0.12]));
      for (let y = 0.6; y <= 3.05; y += 0.35) bars.push(baked(hb, [0, y, N + 0.13]));
      g.add(fuse(bars, iron));
    }
    const RINGS = [[-0.6, 1.15], [0.6, 1.85], [0, 2.5]];
    const ringM = RINGS.map(() => mat(`#ffb13d`, { emissive: `#ff8a00`, ei: 0.9, rough: 0.3 }));
    RINGS.forEach(([x, y], i) => {
      const r = new T.Mesh(new T.TorusGeometry(0.17, 0.022, 10, 28), ringM[i]); r.position.set(x, y, VZ); g.add(r);
      const n = TX.label(String(i + 1), { w: 0.14, size: 90, weight: 900, color: `#10281c`, bg: `#ffd54a`, radius: 40, depthWrite: true });
      n.position.set(x + 0.28, y, VZ); g.add(n);
    });
    // latch box at the top of the trellis
    const latch = new T.Group(); onN(latch, 0, 3.12, 0.02);
    const lBody = box(0.4, 0.3, 0.26, dark); lBody.position.z = 0.13; latch.add(lBody);
    const lDoor = new T.Group(); lDoor.position.set(0, -0.15, 0.27); latch.add(lDoor);
    const lLeaf = box(0.4, 0.3, 0.02, brass); lLeaf.position.y = 0.15; lDoor.add(lLeaf);
    const uvM = mat(`#b57bff`, { emissive: `#8a3dff`, ei: 1.4, rough: 0.2 });
    const bulb = new T.Group(); bulb.visible = false; g.add(bulb);
    const bGlass = sph(0.07, uvM, 18); bulb.add(bGlass);
    const bCap = cyl(0.035, 0.03, 0.06, fx.metal(`#b8bcc4`), 12); bCap.position.y = 0.085; bulb.add(bCap);
    const bStr = cyl(0.004, 0.004, 1, chainM, 4); bulb.add(bStr);
    t.addIA(bulb, {
      label: `Take the UV bulb`, hoverScale: 1.3, enabled: () => s.bulbOut && !s.uv && !t.inv.has(`uv`),
      onActivate: () => {
        bulb.visible = false; t.inv.add(`uv`, `UV Bulb`, `💡`);
        t.msg(`An ULTRAVIOLET bulb. The BEE LIGHT box on the east wall has an empty socket, but its lid is locked to the age of a tree.`, `#c9a0ff`, 12);
      },
    });
    // lamp rail
    const rail = box(2.1, 0.04, 0.04, dark); rail.position.set(0, H - 0.18, -2.25); g.add(rail);
    const lamp = new T.Group(); lamp.position.set(0, H - 0.2, -2.25); g.add(lamp);
    const lArm = cyl(0.012, 0.012, 0.3, dark, 6); lArm.position.y = -0.15; lamp.add(lArm);
    const lShade = new T.Mesh(new T.ConeGeometry(0.2, 0.2, 20, 1, true), fx.metal(`#d94f9c`)); lShade.material.side = T.DoubleSide; lShade.position.y = -0.36; lamp.add(lShade);
    const lGlow = sph(0.07, mat(`#ffd9f2`, { emissive: `#ff7ad9`, ei: 2 }), 14); lGlow.position.y = -0.42; lamp.add(lGlow);
    const lLight = new T.PointLight(`#ff9ae0`, 5, 4.5, 1.6); lLight.position.y = -0.5; lamp.add(lLight);
    const lHalo = t.halo(new T.Vector3(0, -0.42, 0), `#ff9ae0`, 0.7, 0.5, lamp);
    const lampX = () => -0.8 + s.lamp * 0.4;
    const knobL = toys.knob({
      label: `Grow lamp dial`, steps: 5, value: 2, color: `#ff7ad9`,
      onChange: (v) => { s.lamp = v; once(`lamp`, `The grow lamp slides along its rail. Plants lean toward light, so the shoot will chase it.`); },
    });
    onN(knobL, 1.12, 1.15, 0.04);
    onN(sign([`GROW LAMP`, `◀ slide ▶`], 0.42, `#ff7ad9`, `#ffb3e6`, 58), 1.12, 1.42, 0.03);
    onW(sign([`PHOTOTROPISM`, `Plants bend toward light.`, `The shaded side of a stem`, `grows faster, so it leans over.`], 1.2, `#8dff6a`, `#b6ff9a`, 50), -2.2, 2.62, 0.03);

    // the vine itself
    const vine = new T.Mesh(new T.BufferGeometry(), stemM); vine.castShadow = true; vine.visible = false; g.add(vine);
    const bud = sph(0.035, mat(`#9dff7a`, { emissive: `#4fd83a`, ei: 0.6 }), 12); bud.visible = false; g.add(bud);
    const leaves = new T.Group(); g.add(leaves);
    const pts = [new T.Vector3(0, 0.42, VZ), new T.Vector3(0, 0.5, VZ)];
    const bloom = new T.Group(); bloom.visible = false; g.add(bloom);
    {
      const bp = [];
      for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2; bp.push(baked(leafGeo, [Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.01], [0, 0, a - PI / 2])); }
      bloom.add(fuse(bp, mat(`#ff8fc7`, { rough: 0.5, side: T.DoubleSide, emissive: `#ff4fa0`, ei: 0.25 }), false));
    }
    bloom.add(sph(0.035, mat(`#ffe95a`, { emissive: `#ffd21f`, ei: 0.6 }), 10));
    const rebuildVine = () => {
      if (pts.length < 2) return;
      const curve = new T.CatmullRomCurve3(pts.concat([new T.Vector3(s.tipX, s.h, VZ)]), false, `catmullrom`, 0.4);
      vine.geometry.dispose();
      vine.geometry = new T.TubeGeometry(curve, Math.min(260, pts.length * 4), 0.024, 6, false);
      vine.visible = true;
    };
    const addLeaf = (p, i) => {
      const l = new T.Mesh(leafGeo, leafM); l.position.copy(p); l.position.z += 0.02;
      l.rotation.z = i % 2 ? -1.1 : 1.1; l.rotation.y = i % 2 ? -0.5 : 0.5; l.scale.setScalar(0.01); l.castShadow = true; leaves.add(l);
      t.anim(0.8, (e) => l.scale.setScalar(0.01 + e * (0.8 + (i % 3) * 0.15)));
    };
    const reachTop = () => {
      s.top = true; bloom.position.set(s.tipX, s.h + 0.03, VZ + 0.03); bloom.visible = true; bloom.scale.setScalar(0.01);
      t.sfx.solve();
      t.anim(1.0, (e) => bloom.scale.setScalar(0.01 + e * 1.6)).then(() => {
        t.sfx.creak();
        t.anim(0.7, (e) => { lDoor.rotation.x = e * 1.9; });
        bulb.position.set(0, 3.0, N + 0.5); bulb.visible = true; bStr.visible = true;
        t.anim(1.1, (e) => {
          const y = 3.0 - e * 0.95; bulb.position.y = y;
          bStr.scale.y = Math.max(0.01, 3.1 - y); bStr.position.y = (3.1 - y) / 2 + 0.1;
        }).then(() => { s.bulbOut = true; });
        t.burst(new T.Vector3(0, 3.0, N + 0.4), `#c9a0ff`, 40, 1.2);
        t.msg(`The vine bloomed and nudged the roof latch. A glowing bulb drops down on a string. Take it!`, `#7dffb0`, 12);
      });
    };

    /* ---------- 4. tree slice + bee light (east) ---------- */
    const RINGCOUNT = 7;
    const slice = t.screen(512, 512, 0.95, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.fillStyle = `#8a8f7a`; x.beginPath(); x.arc(256, 256, 252, 0, PI * 2); x.fill();
      for (let k = 0; k < 90; k++) { const a = (k / 90) * PI * 2; x.fillStyle = k % 2 ? `#6f7563` : `#a3a892`; x.beginPath(); x.arc(256 + Math.cos(a) * 244, 256 + Math.sin(a) * 244, 9, 0, PI * 2); x.fill(); }
      x.fillStyle = `#ecd0a0`; x.beginPath(); x.arc(256, 256, 236, 0, PI * 2); x.fill();
      for (let i = 1; i <= RINGCOUNT; i++) {
        x.strokeStyle = `#6a3a14`; x.lineWidth = 12; x.beginPath();
        x.ellipse(256 + i * 1.5, 256, i * 30, i * 30 - i * 0.8, 0.2, 0, PI * 2); x.stroke();
      }
      x.fillStyle = `#4a2c14`; x.beginPath(); x.arc(256, 256, 8, 0, PI * 2); x.fill();
      x.strokeStyle = `rgba(90,55,25,0.5)`; x.lineWidth = 3; x.beginPath(); x.moveTo(256, 256); x.lineTo(470, 215); x.stroke();
    }, { transparent: true });
    onE(slice, -0.55, 1.55, 0.03);
    onE(sign([`HOW OLD WAS THIS TREE?`, `Each dark ring is one year of growth.`, `Count the dark rings. The gray bark is not a ring.`], 1.25, `#ffd54a`, `#ffd54a`, 50), -0.55, 2.3, 0.03);

    const beeBox = new T.Group(); onE(beeBox, 0.75, 1.55, 0.02);
    const bb = box(0.6, 0.5, 0.26, dark); bb.position.z = 0.13; beeBox.add(bb);
    const socket = cyl(0.05, 0.05, 0.06, mat(`#0b0f0d`, { rough: 0.6 }), 14); socket.rotation.x = PI / 2; socket.position.set(0, 0, 0.27); beeBox.add(socket);
    const lid = box(0.6, 0.5, 0.025, brass); lid.position.z = 0.285; beeBox.add(lid);
    const lidLab = TX.label([`BEE LIGHT`, `Set the dial to`, `the age of the tree`], { w: 0.52, size: 52, weight: 800, colors: [`#c9a0ff`], color: `#1a1024`, bg: `#f1e6c8`, radius: 12, depthWrite: true });
    lidLab.position.z = 0.016; lid.add(lidLab);
    const fitted = sph(0.075, uvM, 18); fitted.position.set(0, 0, 0.36); fitted.visible = false; beeBox.add(fitted);
    const ageScr = t.screen(256, 128, 0.4, (x, w, h) => {
      x.fillStyle = `#0b1410`; x.fillRect(0, 0, w, h);
      x.strokeStyle = s.box ? `#7dffb0` : `#ffd54a`; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8);
      x.fillStyle = s.box ? `#7dffb0` : `#ffffff`; x.font = `900 84px ui-monospace, monospace`; x.textAlign = `center`; x.textBaseline = `middle`;
      x.fillText(String(s.age), w / 2, h / 2 + 4);
    }, { transparent: false });
    onE(ageScr, 0.45, 1.05, 0.03);
    const knobA = toys.knob({
      label: `Tree age dial`, steps: 10, color: `#ffd54a`,
      onChange: (v) => {
        s.age = v; ageScr.redraw();
        if (!s.box && v === RINGCOUNT) {
          s.box = true; ageScr.redraw(); t.sfx.solve();
          t.anim(0.9, (e) => { lid.position.y = e * 0.56; });
          t.msg(`Seven dark rings, seven years. The BEE LIGHT lid slides away and shows an empty bulb socket.`, `#7dffb0`, 11);
        }
      },
    });
    onE(knobA, 0.98, 1.05, 0.04);
    t.addIA(beeBox, {
      label: `Bee light socket`, hoverScale: 1.04, enabled: () => s.box && !s.uv,
      onActivate: () => {
        if (!t.inv.has(`uv`)) { t.sfx.wrong(); return t.msg(`An empty socket. It needs a special bulb. Something high on the trellis is holding one.`, `#ffd54a`, 9); }
        t.inv.remove(`uv`); fitted.visible = true; uvOn();
      },
    });

    /* ---------- 5. flowers, bee vision, hive door (north) ---------- */
    const planter = box(1.75, 0.75, 0.5, wood); planter.position.set(2.2, 0.375, N + 0.3); g.add(planter);
    const pso = box(1.65, 0.03, 0.4, soil); pso.position.set(2.2, 0.755, N + 0.3); g.add(pso);
    t.block(1.3, 3.2, -3.2, -2.55);
    const FLOWERS = [
      { x: 1.55, c: `#3d7bff`, d: `4`, uv: true, h: 0.62 },
      { x: 1.98, c: `#ffd21f`, d: `7`, uv: true, h: 0.82 },
      { x: 2.42, c: `#e0202c`, d: `2`, uv: false, h: 0.7 },
      { x: 2.85, c: `#a04dff`, d: `9`, uv: true, h: 0.58 },
    ];
    const uvBits = [];
    FLOWERS.forEach((f) => {
      const st = cyl(0.014, 0.018, f.h, stemM, 8); st.position.set(f.x, 0.76 + f.h / 2, N + 0.3); g.add(st);
      for (const sd of [-1, 1]) { const l = new T.Mesh(leafGeo, leafM); l.position.set(f.x, 0.86 + f.h * 0.3, N + 0.3); l.rotation.z = sd * 1.2; g.add(l); }
      const hd = new T.Group(); hd.position.set(f.x, 0.78 + f.h, N + 0.34); g.add(hd);
      const pm = mat(f.c, { rough: 0.5, side: T.DoubleSide });
      const fp = [];
      for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2; fp.push(baked(leafGeo, [Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0], [0, 0, a - PI / 2], [1.25, 0.95, 1])); }
      hd.add(fuse(fp, pm, false));
      const c = cyl(0.05, 0.05, 0.02, mat(`#3a2a10`, { rough: 0.9 }), 16); c.rotation.x = PI / 2; c.position.z = 0.012; hd.add(c);
      if (f.uv) {
        const guide = new T.Mesh(new T.RingGeometry(0.06, 0.15, 8, 1), new T.MeshBasicMaterial({ color: `#e9d0ff`, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
        guide.position.z = 0.02; hd.add(guide);
        const dg = TX.label(f.d, { w: 0.2, size: 120, weight: 900, color: `#f4e6ff`, glow: `#b45cff` });
        dg.position.set(0, 0, 0.05); dg.material.opacity = 0; dg.visible = false; hd.add(dg);
        uvBits.push({ guide, dg });
      } else {
        const dg = TX.label(f.d, { w: 0.15, size: 120, weight: 900, color: `#ffe9e9` });
        dg.position.set(0, 0, 0.03); hd.add(dg);
      }
    });
    onN(sign([`BEE VISION`, `Bees see ultraviolet, blue and green.`, `They cannot see red: a pure red`, `flower looks dark to a bee.`, `Many flowers wear ultraviolet`, `NECTAR GUIDES that people cannot see.`], 1.5, `#c9a0ff`, `#d9bfff`, 48), 2.2, 2.55, 0.03);
    onN(sign([`Even the red one has a number…`, `but would a bee follow it?`], 1.3, `#e0202c`, `#ffb0b0`, 46), 2.2, 0.38, 0.56);

    function uvOn() {
      s.uv = true; t.sfx.zap(); t.sfx.solve();
      t.anim(1.6, (e) => {
        hemi.intensity = 0.85 - e * 0.5; hemi.color.setRGB(0.81 - e * 0.35, 0.91 - e * 0.55, 1);
        spot.intensity = 26 - e * 17; fill.color.set(`#a070ff`);
        wallMats.forEach((m) => { m.emissiveIntensity = 0.55 - e * 0.27; m.emissive.setRGB(1 - e * 0.3, 1 - e * 0.45, 1); });
        lLight.intensity = 5 - e * 3;
        uvBits.forEach((b) => { b.guide.material.opacity = e * 0.55; b.dg.visible = true; b.dg.material.opacity = e; });
      });
      t.msg(`The room turns violet, the way a bee sees it. Glowing NECTAR GUIDES appear on some flowers. The hive door wants the numbers a bee would follow, left to right.`, `#c9a0ff`, 14);
    }

    // hive door
    const DX = -2.2;
    const hexShape = (r) => { const sh = new T.Shape(); for (let k = 0; k < 6; k++) { const a = PI / 6 + (k * PI) / 3; k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath(); return sh; };
    const frame = new T.Mesh(new T.ExtrudeGeometry((() => { const o = hexShape(1.0); o.holes.push(hexShape(0.85)); return o; })(), { depth: 0.12, bevelEnabled: false }), fx.metal(`#d9a520`, { brushed: true }));
    frame.position.set(DX, 1.15, N); g.add(frame);
    const portal = exitPortal(t, 1.5, 1.7, `#ffd54a`, `#8dff6a`); {
      const pg = new T.ShapeGeometry(hexShape(0.86)), pp = pg.attributes.position, pu = pg.attributes.uv;
      for (let k = 0; k < pp.count; k++) pu.setXY(k, pp.getX(k) / 1.72 + 0.5, pp.getY(k) / 1.72 + 0.5);
      portal.geometry.dispose(); portal.geometry = pg;
    }
    portal.position.set(DX, 1.15, N + 0.03); portal.visible = false; g.add(portal);
    const combM = mat(`#f0b429`, { rough: 0.45, metal: 0.2, emissive: `#6a4200`, ei: 0.4 });
    const halves = [-1, 1].map((sd) => {
      const grp = new T.Group(); grp.position.set(DX, 1.15, N + 0.06); g.add(grp);
      const sh = new T.Shape();
      const R = 0.85, v = []; for (let k = 0; k < 6; k++) { const a = PI / 6 + (k * PI) / 3; v.push([Math.cos(a) * R, Math.sin(a) * R]); }
      // v: 0 right-top,1 top,2 left-top,3 left-bottom,4 bottom,5 right-bottom
      const poly = sd > 0 ? [v[1], v[0], v[5], v[4]] : [v[1], v[2], v[3], v[4]];
      poly.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath();
      const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }), combM); m.castShadow = true; grp.add(m);
      const cells = [], ringG = new T.RingGeometry(0.11, 0.15, 6);
      for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) {
        const cx = sd * (0.2 + c * 0.34 + (r % 2) * 0.17), cy = -0.62 + r * 0.31;
        if (Math.abs(cx) + Math.abs(cy) * 0.55 > 0.78) continue;
        cells.push(baked(ringG, [cx, cy, 0.052]));
      }
      if (cells.length) grp.add(fuse(cells, mat(`#8a5a00`, { rough: 0.6 }), false));
      return grp;
    });
    onN(sign([`HIVE DOOR`, `Code: the nectar guides a bee`, `would follow, left to right.`], 1.25, `#ffd54a`, `#ffd54a`, 48), DX, 2.6, 0.03);
    const pad = t.keypad({
      code: `479`, size: 1.35, color: `#ffd54a`, title: `HIVE DOOR`, bodyColor: `#3a2a10`,
      enabled: () => !s.open,
      onSolve: () => {
        s.open = true; portal.visible = true; t.sfx.solve(); t.sfx.creak();
        t.msg(`The honeycomb splits down the middle. You are out, and you never needed a key. The plants did it all!`, `#7dffb0`, 10);
        t.burst(new T.Vector3(DX, 1.3, N + 0.4), `#ffd54a`, 110, 2);
        t.anim(1.5, (e) => { halves[0].position.x = DX - e * 0.95; halves[1].position.x = DX + e * 0.95; t.shadowsDirty(); })
          .then(() => setTimeout(() => t.escape(), 800));
      },
      onWrong: () => t.msg(
        s.uv ? `Wrong code. Use only the GLOWING nectar guides, left to right. A bee cannot see the red flower.` : `Wrong code. The real numbers are hidden in ultraviolet. You need the bee light first.`,
        `#ff9d9d`, 9),
    });
    onN(pad, -1.08, 1.05, 0.04);

    // wind chime + extras
    const chime = toys.bell({
      label: `Wind chime`, color: `#9de4ff`,
      onRing: () => once(`chime`, `Ting! Some flowers only release their pollen when a bee buzzes at just the right pitch. It is called buzz pollination.`),
    });
    onE(chime, 2.1, 1.7, 0.05);
    const drawer = toys.drawer({ label: `Potting bench drawer`, w: 0.5, h: 0.2, d: 0.4, color: `#6f4f33` });
    drawer.position.set(-E + 0.72, 0.55, -0.1); drawer.rotation.y = PI / 2; g.add(drawer);
    const packet = TX.label([`SEED PACKET`, `Most seeds sprout in the dark.`, `They need water, warmth and air,`, `then they grow up toward the light.`], { w: 0.44, size: 52, weight: 700, colors: [`#ffd54a`], color: `#f0fff4`, bg: `rgba(6,26,18,0.95)`, border: `#ffd54a`, radius: 14, depthWrite: true });
    packet.rotation.x = -0.9; packet.position.set(0, 0.08, 0.02); drawer.userData.inside.add(packet);
    const vent = box(1.2, 0.03, 0.9, glass, { cast: false }); vent.position.set(1.9, H - 0.03, 1.5); g.add(vent);
    const cord = toys.cord({
      label: `Roof vent cord`, color: `#8dff6a`, length: 1.7,
      onPull: (n) => {
        t.sfx.creak();
        t.anim(0.8, (e) => { vent.rotation.z = (n % 2 ? e : 1 - e) * 0.5; });
        once(`vent`, `That opens the roof vent. A greenhouse stays warm because the glass lets sunlight in and stops the warm air from blowing away.`);
      },
    });
    cord.position.set(2.45, H - 0.02, 1.5); g.add(cord);
    t.secret([`★ SECRET ★`, `The tallest trees on Earth, coast redwoods,`, `grow taller than a 30-story building.`], 2.3).position.set(-0.2, 3.3, N + 0.04);
    t.lightSwitch(new T.Vector3(-E + 0.03, 1.3, 2.2), PI / 2);
    t.dust(70, [6, 2.8, 6], `#d8ff7a`, [0, 1.7, 0]);
    t.blob(0, VZ, 0.5, 0.35); t.blob(2.2, N + 0.3, 1.0, 0.3); t.blob(-E + 0.36, -1.3, 1.3, 0.3);

    // background greenery: one instanced mesh of leaves for ferns, baskets and corner shrubs
    {
      const spots = [
        // x, y, z, radius, count, droop
        [2.75, 0.05, 2.6, 0.55, 46, 0.2], [-2.7, 0.05, 2.7, 0.6, 50, 0.2], [0.2, 0.05, 2.95, 0.4, 30, 0.2],
        [2.85, 0.05, 1.5, 0.35, 26, 0.2], [-1.3, 2.75, 1.4, 0.42, 40, 1], [1.5, 2.75, 1.2, 0.42, 40, 1],
        [-2.2, 2.8, -1.4, 0.36, 34, 1], [2.6, 2.85, 0.3, 0.36, 34, 1],
      ];
      const total = spots.reduce((a, b) => a + b[4], 0);
      const inst = new T.InstancedMesh(leafGeo, mat(`#ffffff`, { rough: 0.65, side: T.DoubleSide }), total);
      const m4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(), col = new T.Color();
      let n = 0, sd = 7;
      const rnd = () => ((sd = (sd * 16807) % 2147483647), sd / 2147483647);
      for (const [x, y, z, rad, cnt, droop] of spots) {
        if (droop === 1) {
          const bk = cyl(0.2, 0.12, 0.2, terra, 14); bk.position.set(x, y, z); g.add(bk);
          const hang = cyl(0.006, 0.006, H - y - 0.1, chainM, 4); hang.position.set(x, (H + y) / 2 + 0.05, z); g.add(hang);
        } else {
          const pt = cyl(0.26, 0.2, 0.34, terra, 16); pt.position.set(x, 0.17, z); g.add(pt);
        }
        for (let k = 0; k < cnt; k++) {
          const a = rnd() * PI * 2, tilt = droop === 1 ? 1.5 + rnd() * 1.1 : 0.25 + rnd() * 1.0, sc = (2.2 + rnd() * 2.6) * rad;
          eu.set(tilt, a, 0, `YXZ`); q.setFromEuler(eu);
          m4.compose(new T.Vector3(x + Math.sin(a) * 0.05, y + (droop === 1 ? 0.1 : 0.34), z + Math.cos(a) * 0.05), q, new T.Vector3(sc, sc * 1.5, sc));
          inst.setMatrixAt(n, m4);
          col.setHSL(0.3 + rnd() * 0.08, 0.55 + rnd() * 0.2, 0.26 + rnd() * 0.16); inst.setColorAt(n, col); n++;
        }
      }
      inst.castShadow = false; inst.receiveShadow = true; inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      g.add(inst);
      t.block(2.4, 3.2, 2.2, 3.2); t.block(-3.2, -2.3, 2.3, 3.2);
    }

    /* ---------- per-frame ---------- */
    const GATES = RINGS.map((r) => r[1]), TOPY = 2.93;
    t.onUpdate((dt, time) => {
      s.clock += dt;
      // lamp glide + sunflower
      const lx = lampX();
      lamp.position.x += Math.max(-dt * 1.2, Math.min(dt * 1.2, lx - lamp.position.x));
      lHalo.material.opacity = 0.42 + Math.sin(time * 1.3) * 0.05;
      const want = Math.atan2(lamp.position.x - sun.position.x, 1.6) ;
      sHead.rotation.y += (want - sHead.rotation.y) * Math.min(1, dt * 1.5);
      sHead.rotation.x = -0.35;
      if (!s.snapped) upper.rotation.x = -1.05 + Math.sin(time * 0.9) * 0.03;
      if (!s.water || s.top) return;
      // vine growth
      const before = s.h, bx = s.tipX;
      s.tipX += Math.max(-dt * 0.45, Math.min(dt * 0.45, lamp.position.x - s.tipX));
      const gate = s.ring < 3 ? GATES[s.ring] : TOPY;
      if (s.h < gate) s.h = Math.min(gate, s.h + dt * 0.15);
      else if (s.ring < 3) {
        if (Math.abs(s.tipX - RINGS[s.ring][0]) < 0.2) {
          ringM[s.ring].color.set(`#7dffb0`); ringM[s.ring].emissive.set(`#2fff7a`);
          t.sfx.note([523, 659, 784][s.ring], 0.5);
          t.burst(new T.Vector3(RINGS[s.ring][0], gate, VZ + 0.05), `#b6ff6a`, 24, 0.9);
          s.ring++; s.stall = 0;
          if (s.ring === 3) t.msg(`Through all three rings! The vine makes its last climb to the roof latch.`, `#7dffb0`, 8);
        } else {
          s.stall += dt;
          if (s.stall > 2.5) once(`stall` + s.ring, `The vine stopped below ring ${s.ring + 1}. It only climbs where the light pulls it. Turn the grow lamp dial to slide the light over that ring.`, `thinking`);
        }
      } else return reachTop();
      const tip = new T.Vector3(s.tipX, s.h, VZ);
      bud.visible = true; bud.position.copy(tip);
      const last = pts[pts.length - 1];
      if (tip.distanceTo(last) > 0.06) {
        pts.push(tip.clone());
        if (pts.length % 4 === 0) addLeaf(tip, pts.length / 4);
        s.dirty = true;
      }
      s.rebuild -= dt;
      if ((s.dirty || s.h !== before || s.tipX !== bx) && s.rebuild <= 0) { rebuildVine(); s.rebuild = 0.12; s.dirty = false; t.shadowsDirty(); }
    });

    t.addSeat(new T.Vector3(0, 0, 1.0), 0, { label: `Middle of the greenhouse` });
    t.addSeat(new T.Vector3(-1.5, 0, -0.9), PI / 2, { label: `Flytrap bench` });
    t.addSeat(new T.Vector3(1.6, 0, -0.4), -PI / 2, { label: `Tree slice and bee light` });
    t.addSeat(new T.Vector3(1.4, 0, -1.2), 0, { label: `Flower bed` });

    return {
      hint() {
        if (!s.snapped) return `Read the VENUS FLYTRAP sign on the left wall. How many touches does a flytrap need, and how quickly?`;
        if (!s.water) return t.inv.has(`tap`) ? `You are holding the tap handle. The water main is the brass valve on the right wall.` : `The seed safe on the left wall is open. Take the red tap handle from inside it.`;
        if (!s.top) return `The shoot grows toward light. Use the GROW LAMP dial to slide the lamp over ring ${Math.min(3, s.ring + 1)}. Ring 1 is on the left, ring 2 on the right, ring 3 in the middle.`;
        if (!s.box) return `Look at the tree slice on the right wall and count its dark rings. Set the tree age dial to that number.`;
        if (!s.uv) return t.inv.has(`uv`) ? `Fit the UV bulb into the BEE LIGHT socket on the right wall.` : `Take the glowing bulb hanging from the top of the trellis.`;
        return `Read the BEE VISION sign. Which flower color can a bee NOT see? Leave that flower's number out and read the glowing ones from left to right.`;
      },
      answer() {
        if (!s.snapped) return `Look at the flytrap and touch a trigger hair twice, with less than 20 seconds between touches.`;
        if (!s.water) return `Take the tap handle from the seed safe, then look at the water main on the right wall to fit it.`;
        if (!s.top) return `Turn the grow lamp dial: left for ring 1, right for ring 2, middle for ring 3. Then let the vine climb to the top.`;
        if (!s.box) return `The tree slice has 7 dark rings. Set the tree age dial to 7.`;
        if (!s.uv) return `Take the hanging bulb, then look at the open BEE LIGHT box to fit it.`;
        return `The code is 4 7 9. (Blue, yellow and violet glow. Bees cannot see the red flower's 2.)`;
      },
      idle: () =>
        !s.snapped ? `Make the flytrap snap shut.` : !s.water ? `Turn the water back on.` : !s.top ? `Guide the vine through the three rings.`
          : !s.box ? `Work out the age of the tree.` : !s.uv ? `Light the bee light.` : `Crack the hive door code.`,
    };
  },
};
