// world.js — the sunset archipelago: gradient sky dome, sun, sea, islands, runway 09.
import * as THREE from 'three';

// Deterministic island field so every run shows the same recognisable coastline.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ISLANDS = [
  { x: 0, z: -420, r: 130, name: 'Havenrock' },
  { x: -360, z: -950, r: 200, name: 'Gullspire' },
  { x: 420, z: -1300, r: 170, name: 'Amber Cay' },
  { x: -80, z: -1900, r: 240, name: 'Driftmoor' },
  { x: 700, z: -2300, r: 150, name: 'Lantern Isle' },
  { x: -520, z: -2600, r: 190, name: 'Pale Harbor' },
  { x: 180, z: -3100, r: 220, name: 'Wreckwind' },
];

export function buildWorld(scene) {
  // Gradient sky dome (BackSide shader sphere — fog alone renders black).
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      top: { value: new THREE.Color(0x1a2a6e) },
      mid: { value: new THREE.Color(0xff9a5c) },
      bot: { value: new THREE.Color(0xffd9a0) },
    },
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;
      void main(){ float h = normalize(vP).y;
        vec3 c = h > 0.0 ? mix(mid, top, pow(min(h*1.6,1.0),0.7)) : mix(mid, bot, min(-h*3.0,1.0));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 24, 16), skyMat);
  scene.add(sky);

  // Low sun for long shadows and a sunset glow.
  const sun = new THREE.DirectionalLight(0xffc48a, 2.2);
  sun.position.set(-1400, 500, -1200);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x88aaff, 0x2e2a3a, 0.9));
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(320, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false }),
  );
  sunDisc.position.set(-4200, 900, -6000);
  sunDisc.lookAt(0, 300, 0);
  scene.add(sunDisc);

  // Sea: big lit plane with a simple moving shimmer via two overlaid grids.
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(16000, 16000),
    new THREE.MeshStandardMaterial({ color: 0x1d4f7e, roughness: 0.35, metalness: 0.4 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -4;
  scene.add(sea);

  // Islands: cone-ish noise-displaced discs with beach rings and hills.
  const islandMat = new THREE.MeshStandardMaterial({ color: 0x5fa855, roughness: 0.9, flatShading: true, emissive: 0x25421c });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9c08a, roughness: 1, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6d6a63, roughness: 1, flatShading: true });
  const heights = [];
  const rand = mulberry(20261126);
  for (const isl of ISLANDS) {
    const geo = new THREE.CircleGeometry(isl.r, 22);
    const pos = geo.attributes.position;
    const h = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), pz = pos.getY(i);
      const d = Math.hypot(px, pz) / isl.r;
      const bump = (0.55 + 0.45 * Math.sin(px * 0.07 + isl.x) * Math.cos(pz * 0.06 + isl.z)) * (1 - d * 0.7);
      const peak = Math.max(0, 55 * bump + (d < 0.35 ? 18 * (1 - d / 0.35) : 0));
      pos.setZ(i, peak);
      h[i] = peak;
    }
    geo.computeVertexNormals();
    const isle = new THREE.Mesh(geo, islandMat);
    isle.rotation.x = -Math.PI / 2;
    isle.position.set(isl.x, 0, isl.z);
    scene.add(isle);
    heights.push(isl);

    const sand = new THREE.Mesh(new THREE.RingGeometry(isl.r * 0.98, isl.r * 1.22, 22), sandMat);
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(isl.x, 0.4, isl.z);
    scene.add(sand);

    // Rock spires for silhouette variety; none on the runway island.
    for (let k = 0; k < 4; k++) {
      if (isl.r === 130) break;
      const ang = rand() * Math.PI * 2, rr = isl.r * (0.2 + rand() * 0.5);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(9 + rand() * 9, 24 + rand() * 26, 6), rockMat);
      spire.position.set(isl.x + Math.cos(ang) * rr, 12, isl.z + Math.sin(ang) * rr);
      scene.add(spire);
    }
    // Palms near the beach; on the runway island, kept off the +X runway strip.
    for (let k = 0; k < 7; k++) {
      let ang = rand() * Math.PI * 2;
      if (isl.r === 130) {
        // runway strip is |z| < 40 around the island centre line: pick |sin| large
        ang = (rand() < 0.5 ? 1 : -1) * (0.5 + rand() * 0.7) + (rand() < 0.5 ? 0 : Math.PI);
        if (Math.abs(Math.sin(ang)) * isl.r * 0.8 < 42) ang += 0.6;
      }
      const rr = isl.r * (0.75 + rand() * 0.15);
      const px = isl.x + Math.cos(ang) * rr, pz = isl.z + Math.sin(ang) * rr;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 14, 5), rockMat);
      trunk.position.set(px, 7, pz);
      scene.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(6, 7, 6), islandMat);
      crown.position.set(px, 16, pz);
      scene.add(crown);
    }
  }

  // Runway 09: a long deck on Havenrock heading east (+X), lit edge lamps.
  const runway = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 34),
    new THREE.MeshStandardMaterial({ color: 0x33343a, roughness: 0.8 }),
  );
  deck.rotation.x = -Math.PI / 2;
  runway.add(deck);
  for (let i = 0; i < 10; i++) {
    const dash = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 1.4),
      new THREE.MeshBasicMaterial({ color: 0xe8e8e8 }),
    );
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(-110 + i * 24, 0.2, 0);
    runway.add(dash);
  }
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 13; i++) {
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(1.1, 6, 6),
        new THREE.MeshBasicMaterial({ color: side < 0 ? 0x66ff88 : 0xff8866 }),
      );
      lamp.position.set(-120 + i * 20, 1, side * 17);
      runway.add(lamp);
    }
  }
  const threshold = new THREE.Mesh(new THREE.PlaneGeometry(6, 30), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
  threshold.rotation.x = -Math.PI / 2;
  threshold.position.set(-124, 0.2, 0);
  runway.add(threshold);
  runway.position.set(0, 1.2, -420);
  runway.rotation.y = 0; // runway axis along +X
  scene.add(runway);

  return {
    islands: ISLANDS,
    runway,
    crashHeight(x, z) {
      // The runway corridor is deck, not terrain: no collision there.
      if (Math.abs(z + 420) <= 40 && x >= -160 && x <= 220) return -6;
      for (const isl of ISLANDS) {
        const d = Math.hypot(x - isl.x, z - isl.z);
        if (d < isl.r) {
          const bump = (0.55 + 0.45 * Math.sin(x * 0.07 + isl.x) * Math.cos(z * 0.06 + isl.z)) * (1 - (d / isl.r) * 0.7);
          return Math.max(0, 55 * bump);
        }
      }
      return -6;
    },
    // What the wheels would rest on here: deck (3), island surface, or the sea.
    groundHeight(x, z) {
      if (Math.abs(z + 420) <= 40 && x >= -160 && x <= 220) return 3;
      return this.crashHeight(x, z);
    },
    animate(t) {
      sea.material.color.setHSL(0.56, 0.6, 0.3 + 0.03 * Math.sin(t * 0.6));
    },
  };
}
