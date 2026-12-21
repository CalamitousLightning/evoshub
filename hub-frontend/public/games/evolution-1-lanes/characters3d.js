/*
 * EVOLUTION 1: THE RUNNER (lanes) — 3D character builder.
 * Stylised, chunky characters (big head, simple readable face) built from code, so there are no model files to download.
 * Each one has the same joints, so the game's run / jump / slide / grapple poses work for every character:
 *   P.legL / P.legR   { th (thigh), sh (shin) }          P.armL / P.armR  { sh (shoulder), el (elbow), tip (hand) }
 *   P.head            P.tailLg / P.tailRg  (hanging pieces that stream backwards: scarf, ponytail, shirt tails)
 * The right arm carries the grapple launcher; P.armR.tip is where the dart and rope start.
 * Faces point down +z. The runner is seen from behind in the game and from every side in the shop.
 */
export const DEFAULT_LOOK = { style: 'cap', skin: '#8a5a3c', hair: '#15110f', cap: '#d62828', top: '#f4b400', topStyle: 'hoodie', pants: '#2b4570', shoes: '#f8f9fa', sole: '#d9dee5', accent: '#38e1ff', pack: '#2e8b57', sleeves: 'long' };

export function buildCharacter(THREE, look) {
  const L = Object.assign({}, DEFAULT_LOOK, look || {});
  const mats = [], geos = [];
  const mat = (c, o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.74, metalness: 0.03 }, o || {})); mats.push(m); return m; };
  const glowM = (c, k) => mat(c, { emissive: c, emissiveIntensity: k || 1.3, roughness: 0.4 });
  const keep = (g) => { geos.push(g); return g; };
  const shade = (hex, f) => new THREE.Color(hex).multiplyScalar(f).getStyle();
  const caps = (r, len, m) => new THREE.Mesh(keep(new THREE.CapsuleGeometry(r, len, 6, 14)), m);
  const ball = (r, m, sx, sy, sz) => { const b = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 22, 16)), m); b.scale.set(r * (sx || 1), r * (sy || 1), r * (sz || 1)); return b; };
  const cyl = (rt, rb, h, m, seg) => new THREE.Mesh(keep(new THREE.CylinderGeometry(rt, rb, h, seg || 14)), m);
  const put = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  function rbox(w, h, d, m, x, y, z, r) {                 // rounded box
    const sh = new THREE.Shape(), hw = w / 2, hh = h / 2; r = Math.min(r || 0.03, hw, hh);
    sh.moveTo(-hw + r, -hh); sh.lineTo(hw - r, -hh); sh.quadraticCurveTo(hw, -hh, hw, -hh + r); sh.lineTo(hw, hh - r); sh.quadraticCurveTo(hw, hh, hw - r, hh);
    sh.lineTo(-hw + r, hh); sh.quadraticCurveTo(-hw, hh, -hw, hh - r); sh.lineTo(-hw, -hh + r); sh.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    const g = keep(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 6 }));
    g.translate(0, 0, -d / 2); const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o;
  }

  const style = L.style, helmet = style === 'astro' || style === 'robot' || style === 'ninja';
  const skinM = mat(L.skin, { roughness: 0.86 }), topM = mat(L.top), topD = mat(shade(L.top, 0.72)), pantsM = mat(L.pants), pantsD = mat(shade(L.pants, 0.7));
  const shoeM = mat(L.shoes), soleM = mat(L.sole), accM = mat(L.accent), glowAcc = glowM(L.accent, 1.5), hairM = mat(L.hair || '#111', { roughness: 0.95 });
  const robot = style === 'robot', astro = style === 'astro';
  const metalM = mat('#aab6c3', { metalness: 0.7, roughness: 0.3 }), darkM = mat('#1d2430', { roughness: 0.5, metalness: 0.4 });
  const gloveM = L.glove ? mat(L.glove) : robot ? darkM : style === 'ninja' ? mat('#0d0f13') : skinM;

  const player = new THREE.Group(), hip = new THREE.Group(); hip.position.y = 0.95; player.add(hip);
  const P = {};

  // ---- legs: thigh + shin + chunky sneaker (total length matches the game's hip height) ----
  function leg(side) {
    const th = new THREE.Group(); th.position.set(side * 0.13, 0, 0);
    const thigh = caps(0.105, 0.26, pantsM); thigh.position.y = -0.22; th.add(thigh);
    if (astro) th.add(put(ball(0.07, accM, 1, 0.8, 0.6), 0, -0.45, 0.07));
    const sh = new THREE.Group(); sh.position.y = -0.45; th.add(sh);
    const calf = caps(0.09, 0.24, robot ? pantsD : pantsM); calf.position.y = -0.2; sh.add(calf);
    if (style === 'ninja') sh.add(put(rbox(0.17, 0.12, 0.17, mat('#0d0f13'), 0, -0.28, 0, 0.03), 0, -0.28, 0));
    const boot = new THREE.Group(); boot.position.set(0, -0.39, 0.06); sh.add(boot);
    boot.add(ball(0.13, shoeM, 1, 0.68, 1.5));
    boot.add(put(rbox(0.22, 0.06, 0.37, soleM, 0, 0, 0, 0.025), 0, -0.075, 0.06));
    if (!robot) boot.add(put(rbox(0.12, 0.03, 0.05, mat('#ffffff'), 0, 0, 0, 0.01), 0, 0.045, 0.19));   // laces
    hip.add(th); return { th, sh };
  }
  P.legL = leg(-1); P.legR = leg(1);

  // ---- torso ----
  const torso = caps(0.2, 0.3, robot ? metalM : topM); torso.position.y = 0.42; torso.scale.set(1.2, 1, 0.85); hip.add(torso);
  hip.add(put(rbox(0.44, 0.08, 0.28, style === 'ninja' ? accM : darkM, 0, 0, 0, 0.03), 0, 0.15, 0));                         // belt
  hip.add(put(rbox(0.07, 0.07, 0.04, metalM, 0, 0, 0, 0.015), 0, 0.15, 0.15));                                                 // buckle
  const ts = L.topStyle;
  if (ts === 'hoodie') {
    hip.add(put(ball(0.17, topD, 1.25, 0.8, 0.85), 0, 0.72, -0.12));                                                         // hood
    hip.add(put(rbox(0.26, 0.12, 0.05, topD, 0, 0, 0, 0.03), 0, 0.28, 0.17));                                               // pocket
  } else if (ts === 'jacket') {
    hip.add(put(rbox(0.035, 0.42, 0.02, accM, 0, 0, 0, 0.01), 0, 0.42, 0.175));                                              // zip
    hip.add(put(ball(0.16, topD, 1.3, 0.55, 0.9), 0, 0.71, -0.01));                                                           // collar
    hip.add(put(rbox(0.1, 0.03, 0.02, accM, 0, 0, 0, 0.01), -0.14, 0.5, 0.17));
  } else if (ts === 'wrap') {
    hip.add(put(rbox(0.46, 0.05, 0.3, accM, 0, 0, 0, 0.02), 0, 0.3, 0));
    hip.add(put(rbox(0.36, 0.03, 0.02, mat('#2a2e38'), 0, 0, 0, 0.01), 0, 0.5, 0.17));
  } else if (ts === 'suit') {
    hip.add(put(rbox(0.22, 0.15, 0.04, glowAcc, 0, 0, 0, 0.03), 0, 0.46, 0.175));                                           // chest panel
    hip.add(put(rbox(0.38, 0.5, 0.2, mat('#d9dee6'), 0, 0, 0, 0.05), 0, 0.46, -0.24));                                        // life-support pack
    hip.add(put(rbox(0.3, 0.06, 0.04, accM, 0, 0, 0, 0.02), 0, 0.52, -0.35));
  } else if (ts === 'robot') {
    hip.add(put(ball(0.07, glowAcc, 1, 1, 0.5), 0, 0.46, 0.17));                                                              // core
    hip.add(put(rbox(0.3, 0.07, 0.03, darkM, 0, 0, 0, 0.015), 0, 0.3, 0.17));
    hip.add(put(rbox(0.28, 0.3, 0.1, darkM, 0, 0, 0, 0.04), 0, 0.45, -0.2));                                                  // back vents
    for (let i = 0; i < 3; i++) hip.add(put(rbox(0.2, 0.02, 0.02, glowAcc, 0, 0, 0, 0.008), 0, 0.38 + i * 0.07, -0.265));
  }
  if (L.pack) {
    hip.add(put(rbox(0.34, 0.42, 0.2, mat(L.pack), 0, 0, 0, 0.05), 0, 0.46, -0.25));
    hip.add(put(rbox(0.24, 0.12, 0.05, mat(shade(L.pack, 0.7)), 0, 0, 0, 0.02), 0, 0.36, -0.37));
    hip.add(put(rbox(0.035, 0.38, 0.035, darkM, 0, 0, 0, 0.012), -0.15, 0.48, 0.02), put(rbox(0.035, 0.38, 0.035, darkM, 0, 0, 0, 0.012), 0.15, 0.48, 0.02));
  }
  hip.add(put(caps(0.085, 0.1, robot ? metalM : skinM), 0, 0.74, 0.01));                                                       // neck

  // ---- head ----
  const head = new THREE.Group(); head.position.set(0, 0.99, 0.02); hip.add(head); P.head = head;
  const dark = mat('#1a1410', { roughness: 0.6 }), white = mat('#fbfbf6', { roughness: 0.4 });
  function face(eyeY) {
    [-1, 1].forEach((s) => {
      head.add(put(ball(0.052, white, 1, 1.15, 0.5), s * 0.1, eyeY, 0.232));
      head.add(put(ball(0.03, dark, 1, 1.1, 0.5), s * 0.1, eyeY - 0.004, 0.258));
      const br = caps(0.016, 0.07, hairM); br.rotation.z = Math.PI / 2 + s * 0.12; br.position.set(s * 0.1, eyeY + 0.09, 0.235); head.add(br);
      head.add(put(ball(0.048, skinM, 0.6, 1, 0.7), s * 0.252, 0, 0));                                                        // ears
    });
    head.add(put(ball(0.04, skinM, 0.8, 1, 0.9), 0, eyeY - 0.07, 0.262));                                                    // nose
    const smile = new THREE.Mesh(keep(new THREE.TorusGeometry(0.065, 0.011, 6, 14, Math.PI)), mat('#3a1c14'));
    smile.rotation.z = Math.PI; smile.position.set(0, eyeY - 0.09, 0.247); head.add(smile);                                  // smile
  }
  P.tailLg = new THREE.Group(); P.tailRg = new THREE.Group(); hip.add(P.tailLg, P.tailRg);
  function flap(g, x, y, z, w, len, m) {                                                                                       // a strip that hangs from (x,y,z)
    g.position.set(x, y, z); const s = rbox(w, len, 0.02, m, 0, -len / 2, 0, 0.012); g.add(s); return s;
  }

  if (style === 'cap' || style === 'ponytail' || style === 'afro' || style === 'astro') {
    head.add(ball(0.27, skinM, 0.95, 1.05, 0.95)); face(0.03);
  }
  if (style === 'cap') {
    const capM = mat(L.cap);
    head.add(put(ball(0.274, hairM, 0.97, 0.66, 0.97), 0, 0.12, -0.03));                                                      // hair under the cap
    head.add(put(ball(0.285, capM, 1, 0.62, 1), 0, 0.15, -0.015));                                                             // cap dome
    const brim = rbox(0.3, 0.035, 0.2, capM, 0, 0.1, -0.29, 0.02); brim.rotation.x = -0.18; head.add(brim);                   // worn backwards
    head.add(put(rbox(0.05, 0.05, 0.02, white, 0, 0, 0, 0.01), 0, 0.25, -0.2));
    flap(P.tailLg, -0.11, 0.66, -0.2, 0.07, 0.24, topD); flap(P.tailRg, 0.11, 0.66, -0.2, 0.07, 0.2, topD);                  // hoodie strings
  } else if (style === 'ponytail') {
    head.add(put(ball(0.274, hairM, 0.97, 0.7, 0.97), 0, 0.11, -0.03));
    const band = new THREE.Mesh(keep(new THREE.TorusGeometry(0.262, 0.024, 8, 26)), mat(L.band)); band.rotation.x = Math.PI / 2; band.position.set(0, 0.1, -0.015); head.add(band);
    head.add(put(ball(0.07, mat(L.band)), 0, 0.2, -0.27));
    P.tailLg.position.set(0, 1.2, -0.3); P.tailLg.add(put(caps(0.07, 0.3, hairM), 0, -0.2, 0));
    flap(P.tailRg, 0.11, 0.66, -0.2, 0.07, 0.2, topD);
  } else if (style === 'afro') {
    head.add(put(ball(0.37, hairM, 1.05, 0.92, 1), 0, 0.14, -0.05));
    head.add(put(rbox(0.13, 0.09, 0.025, mat(L.shades, { metalness: 0.4, roughness: 0.2 }), 0, 0, 0, 0.03), -0.1, 0.04, 0.262));
    head.add(put(rbox(0.13, 0.09, 0.025, mat(L.shades, { metalness: 0.4, roughness: 0.2 }), 0, 0, 0, 0.03), 0.1, 0.04, 0.262));
    head.add(put(rbox(0.07, 0.02, 0.02, mat(L.shades), 0, 0, 0, 0.008), 0, 0.06, 0.262));
    flap(P.tailLg, -0.12, 0.7, -0.13, 0.08, 0.3, accM); flap(P.tailRg, 0.12, 0.7, -0.13, 0.08, 0.26, accM);                  // jacket tails
  } else if (style === 'ninja') {
    head.add(ball(0.285, mat('#0d0f13'), 0.97, 1.06, 0.97));
    head.add(put(rbox(0.34, 0.1, 0.03, skinM, 0, 0, 0, 0.04), 0, 0.04, 0.245));
    [-1, 1].forEach((s) => { head.add(put(ball(0.034, white, 1, 0.9, 0.5), s * 0.09, 0.04, 0.262)); head.add(put(ball(0.02, dark, 1, 1, 0.5), s * 0.09, 0.04, 0.276)); });
    const hb = new THREE.Mesh(keep(new THREE.TorusGeometry(0.283, 0.026, 8, 26)), accM); hb.rotation.x = Math.PI / 2; hb.position.set(0, 0.16, -0.005); head.add(hb);
    P.tailLg.position.set(0, 1.12, -0.28); P.tailLg.add(rbox(0.07, 0.4, 0.02, accM, 0, -0.2, 0, 0.012));
    flap(P.tailRg, 0.0, 0.72, -0.14, 0.12, 0.62, mat(L.scarf));                                                                 // long scarf
  } else if (style === 'astro') {
    head.add(put(ball(0.272, hairM, 0.97, 0.55, 0.97), 0, 0.12, -0.03));
    const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(0.37, 24, 18)), mat('#bfe6ff', { transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.3, depthWrite: false }));
    dome.position.y = 0.03; head.add(dome);
    const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(0.33, 0.05, 10, 26)), mat('#d9dee6')); ring.rotation.x = Math.PI / 2; ring.position.y = -0.26; head.add(ring);
    [-1, 1].forEach((s) => head.add(put(ball(0.035, glowAcc), s * 0.34, -0.1, 0.02)));
    P.tailLg.position.set(0, 0.62, -0.36); P.tailLg.add(put(cyl(0.025, 0.025, 0.4, mat('#394150'), 8), 0, -0.2, 0));              // hose
    flap(P.tailRg, 0.11, 0.66, -0.34, 0.06, 0.2, accM);
  } else if (style === 'robot') {
    head.add(rbox(0.5, 0.44, 0.44, metalM, 0, 0, 0, 0.14));
    head.add(put(rbox(0.4, 0.17, 0.04, darkM, 0, 0, 0, 0.05), 0, 0.03, 0.225));
    [-1, 1].forEach((s) => head.add(put(rbox(0.09, 0.07, 0.03, glowAcc, 0, 0, 0, 0.02), s * 0.09, 0.03, 0.25)));
    head.add(put(rbox(0.2, 0.025, 0.03, darkM, 0, 0, 0, 0.01), 0, -0.1, 0.225));
    [-1, 1].forEach((s) => { const e = cyl(0.07, 0.07, 0.06, accM, 14); e.rotation.z = Math.PI / 2; e.position.set(s * 0.27, 0, 0); head.add(e); });
    head.add(put(cyl(0.012, 0.012, 0.16, metalM, 8), 0.12, 0.3, 0)); head.add(put(ball(0.035, glowAcc), 0.12, 0.39, 0));
    P.tailLg.position.set(0, 1.02, -0.26); P.tailLg.add(put(cyl(0.02, 0.02, 0.35, darkM, 8), 0, -0.18, 0));
    flap(P.tailRg, 0.11, 0.66, -0.2, 0.06, 0.2, glowAcc);
  }

  // ---- arms (right arm carries the grapple launcher) ----
  function arm(side, gaunt) {
    const sh = new THREE.Group(); sh.position.set(side * 0.29, 0.65, 0); hip.add(sh);
    const slM = robot ? metalM : topM;
    sh.add(ball(0.125, slM, 1.05, 1, 0.95));
    const upper = caps(0.082, 0.2, slM); upper.position.y = -0.16; sh.add(upper);
    const el = new THREE.Group(); el.position.y = -0.34; sh.add(el);
    const lower = caps(0.072, 0.2, L.sleeves === 'short' ? skinM : (robot ? darkM : topM)); lower.position.y = -0.16; el.add(lower);
    if (style === 'astro' || style === 'ninja') el.add(put(rbox(0.13, 0.06, 0.12, accM, 0, 0, 0, 0.025), 0, -0.26, 0));          // cuff
    el.add(put(ball(0.082, gloveM, 1, 1, 1.05), 0, -0.36, 0));
    const tip = new THREE.Object3D(); tip.position.y = -0.39; el.add(tip);
    if (gaunt) {
      el.add(put(rbox(0.19, 0.15, 0.13, darkM, 0, 0, 0, 0.025), 0, -0.2, 0.075));
      el.add(put(rbox(0.085, 0.12, 0.11, mat('#3b2f26'), 0, 0, 0, 0.02), 0, -0.3, 0.035));
      const barrel = cyl(0.045, 0.065, 0.34, metalM, 12); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, -0.19, 0.22); el.add(barrel);
      const muzzle = new THREE.Mesh(keep(new THREE.TorusGeometry(0.055, 0.018, 8, 16)), glowAcc); muzzle.position.set(0, -0.19, 0.39); el.add(muzzle);
      el.add(put(ball(0.047, glowAcc, 1, 1, 0.55), 0, -0.19, 0.405));
      el.add(put(rbox(0.12, 0.025, 0.12, glowAcc, 0, 0, 0, 0.01), 0, -0.105, 0.11));
    }
    return { sh, el, tip };
  }
  P.armL = arm(-1, false); P.armR = arm(1, true);

  return {
    player, hip, P, look: L,
    dispose() { geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); },
  };
}

// The same run cycle the game uses, for the shop preview (runs on the spot).
export function poseDemo(c, t) {
  const P = c.P, hip = c.hip, ph = t / 125, sA = Math.sin(ph), bob = Math.abs(Math.cos(ph)) * 0.07;
  P.legL.th.rotation.x = sA * 0.95; P.legR.th.rotation.x = -sA * 0.95;
  P.legL.sh.rotation.x = Math.max(0, -sA) * 1.35 + 0.1; P.legR.sh.rotation.x = Math.max(0, sA) * 1.35 + 0.1;
  P.armL.sh.rotation.set(-sA * 0.95, 0, -0.08); P.armR.sh.rotation.set(sA * 0.95, 0, 0.08);
  P.armL.el.rotation.x = -0.95; P.armR.el.rotation.x = -0.95;
  P.head.rotation.x = -0.05;
  const wv = Math.sin(t / 90) * 0.15;
  P.tailLg.rotation.x = 0.7 + wv; P.tailRg.rotation.x = 0.7 - wv;
  hip.position.y = 0.95 + bob; hip.rotation.set(0.14, sA * 0.14, 0);
}
