// world.js — the golden-hour archipelago: layered sky dome, sun halo, glittering
// sea, alpine heightfield islands with vertex-coloured bands, drifting clouds
// and lit Runway 09. One warm palette across sky, sea and terrain.
import * as THREE from 'three';

// Deterministic PRNG so every run shows the same recognisable coastline.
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
  { x: 0, z: -420, r: 130, peak: 34, seed: 11, name: 'Havenrock' },
  { x: -360, z: -950, r: 200, peak: 78, seed: 23, name: 'Gullspire' },
  { x: 420, z: -1300, r: 170, peak: 64, seed: 31, name: 'Amber Cay' },
  { x: -80, z: -1900, r: 240, peak: 92, seed: 47, name: 'Driftmoor' },
  { x: 700, z: -2300, r: 150, peak: 58, seed: 59, name: 'Lantern Isle' },
  { x: -520, z: -2600, r: 190, peak: 84, seed: 67, name: 'Pale Harbor' },
  { x: 180, z: -3100, r: 220, peak: 96, seed: 71, name: 'Wreckwind' },
];

// Smooth 2D value noise, seeded per island; the same function drives both the
// terrain mesh and collision so what you see is what you hit.
function makeNoise(seed) {
  const rand = mulberry(seed);
  const grid = [];
  const N = 24;
  for (let i = 0; i < N * N; i++) grid.push(rand());
  const at = (ix, iz) => grid[((iz % N + N) % N) * N + ((ix % N + N) % N)];
  const fade = (t) => t * t * (3 - 2 * t);
  return (x, z) => {
    const fx = x * 0.085, fz = z * 0.085;
    const ix = Math.floor(fx), iz = Math.floor(fz);
    const tx = fade(fx - ix), tz = fade(fz - iz);
    const a = at(ix, iz), b = at(ix + 1, iz), c = at(ix, iz + 1), d = at(ix + 1, iz + 1);
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  };
}

const NOISES = ISLANDS.map((isl) => makeNoise(isl.seed));

// The Runway 09 corridor is kept flat on Havenrock.
function onRunwayStrip(x, z) {
  return Math.abs(z + 420) <= 42 && x >= -160 && x <= 220;
}

// Height of island i's terrain at world (x, z); shared by mesh and collision.
function islandHeight(i, x, z) {
  const isl = ISLANDS[i];
  const d = Math.hypot(x - isl.x, z - isl.z) / isl.r;
  if (d >= 1.28) return -8;                       // sea floor beyond the shore
  const falloff = Math.max(0, 1 - (d / 1.1) ** 2.1);
  const n = NOISES[i](x - isl.x, z - isl.z);
  const ridge = 0.32 + 0.68 * n;
  const detail = 0.5 * NOISES[i](x * 2.7 + 40, z * 2.7 - 17) * falloff;
  let h = isl.peak * falloff * ridge + isl.peak * 0.14 * detail;
  if (d < 0.14) h += isl.peak * 0.18 * (1 - d / 0.14);   // summit push
  if (onRunwayStrip(x, z)) h = 0;
  // Shoreline beach: flatten the last metres into the water.
  if (d > 0.97) h *= Math.max(0, (1.28 - d) / 0.31) * 0.55;
  return h;
}

export function terrainHeight(x, z) {
  for (let i = 0; i < ISLANDS.length; i++) {
    const isl = ISLANDS[i];
    if (Math.hypot(x - isl.x, z - isl.z) < isl.r * 1.28) return islandHeight(i, x, z);
  }
  return -8;
}

const PAL = {
  sand: new THREE.Color(0xe4cd96),
  grass: new THREE.Color(0x5fa050),
  forest: new THREE.Color(0x356339),
  rock: new THREE.Color(0x7a6f62),
  snow: new THREE.Color(0xf7f3ef),
};

export function buildWorld(scene) {
  // ---- Sky dome: multi-stop golden-hour gradient with a baked sun halo. ----
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(0x2a4d8f) },
      upper: { value: new THREE.Color(0x7d9bd4) },
      glow: { value: new THREE.Color(0xffa06a) },
      horizon: { value: new THREE.Color(0xffd9a5) },
      sunDir: { value: new THREE.Vector3(0.72, 0.13, -0.22).normalize() },
    },
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 zenith, upper, glow, horizon, sunDir; varying vec3 vP;
      void main(){
        vec3 dir = normalize(vP);
        float h = dir.y;
        vec3 c = h > 0.18 ? mix(upper, zenith, pow(min((h-0.18)/0.82,1.0),0.8))
               : h > 0.0  ? mix(horizon, upper, smoothstep(0.0,0.18,h))
                          : mix(horizon*0.92, horizon, smoothstep(-0.25,0.0,h));
        float s = max(dot(dir, sunDir), 0.0);
        c += glow * (pow(s, 5.0)*0.4 + pow(s, 60.0)*0.8) * smoothstep(-0.1, 0.25, h+0.05);
        c += vec3(1.0,0.9,0.7) * pow(s, 350.0) * 1.4;
        // Soft horizontal haze bands near the horizon.
        c += glow * 0.10 * sin(h*40.0) * smoothstep(0.25,0.0,abs(h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 20), skyMat));

  // ---- Lights: low warm sun, cool sky bounce. ----
  const sun = new THREE.DirectionalLight(0xffc48a, 2.2);
  sun.position.set(1500, 330, -460);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x9db8e8, 0x4a3c38, 0.95));
  const fill = new THREE.DirectionalLight(0xff9d6a, 0.4);
  fill.position.set(-900, 220, 800);
  scene.add(fill);

  // Visible sun disc with an additive halo sprite.
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(340, 40),
    new THREE.MeshBasicMaterial({ color: 0xfff2cf, fog: false }),
  );
  sunDisc.position.set(4300, 520, -1300);
  sunDisc.lookAt(0, 300, 0);
  scene.add(sunDisc);
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 128;
  const hctx = haloCanvas.getContext('2d');
  const grad = hctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,210,150,0.9)');
  grad.addColorStop(0.35, 'rgba(255,160,90,0.35)');
  grad.addColorStop(1, 'rgba(255,150,80,0)');
  hctx.fillStyle = grad;
  hctx.fillRect(0, 0, 128, 128);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(haloCanvas), transparent: true, opacity: 0.6, fog: false,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.set(2400, 2400, 1);
  halo.position.copy(sunDisc.position);
  scene.add(halo);

  // ---- Sea: depth-gradient shader with an animated sun-glitter streak. ----
  const seaUniforms = {
    time: { value: 0 },
    fogColor: { value: new THREE.Color(0xdfa882) },
    fogNear: { value: 1100 },
    fogFar: { value: 6200 },
    deep: { value: new THREE.Color(0x1d5a86) },
    shallow: { value: new THREE.Color(0x36a09a) },
    glitter: { value: new THREE.Color(0xffc48a) },
    sunDir: { value: new THREE.Vector3(0.72, 0.09, -0.22).normalize() },
    islands: { value: ISLANDS.map((i) => new THREE.Vector3(i.x, 0, i.z)) },
    radii: { value: ISLANDS.map((i) => i.r * 1.35) },
  };
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(16000, 16000, 1, 1),
    new THREE.ShaderMaterial({
      uniforms: seaUniforms,
      fog: false,
      vertexShader: `
        uniform float time; varying vec3 vW; varying float vWv;
        void main(){
          vec4 w = modelMatrix * vec4(position,1.0);
          vW = w.xyz;
          w.y += sin(w.x*0.02 + time*0.9) * 1.2 + cos(w.z*0.017 + time*0.7) * 1.2;
          vec4 mv = viewMatrix * w;
          vWv = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float time; uniform vec3 deep, shallow, glitter, sunDir, fogColor;
        uniform float fogNear, fogFar;
        uniform vec3 islands[${ISLANDS.length}]; uniform float radii[${ISLANDS.length}];
        varying vec3 vW; varying float vWv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        void main(){
          float sh = 0.0;
          for (int i = 0; i < ${ISLANDS.length}; i++) {
            float d = length(vW.xz - islands[i].xz) / radii[i];
            sh = max(sh, smoothstep(1.0, 0.55, d));
          }
          vec3 c = mix(deep, shallow, sh * 0.75);
          // distance haze: the far sea takes on the sunset sky's sheen
          c = mix(c, vec3(0.72, 0.56, 0.48), smoothstep(500.0, 5000.0, vWv) * 0.72);
          // sun-glitter streak: sparkle noise weighted by alignment with the sun
          vec3 v = normalize(cameraPosition - vW);
          vec3 sdir = normalize(sunDir + vec3(0.0, 0.9, 0.0));
          float align_ = pow(max(dot(reflect(-sdir, vec3(0.0,1.0,0.0)), v), 0.0), 6.0);
          float sp = hash(floor(vW.xz * 0.6) + floor(time * 6.0) * 0.13);
          float twinkle = step(0.965, sp) * align_ * 2.2;
          float band = sin(vW.x*0.03 + time*1.4) * sin(vW.z*0.026 - time*1.1);
          c += glitter * (twinkle + align_ * 0.16 + max(band,0.0) * align_ * 0.22);
          // shoreline foam
          c += vec3(0.9,0.93,0.9) * smoothstep(0.82, 1.0, sh) * (0.35 + 0.2*sin(time*2.0 + vW.x*0.09 + vW.z*0.08));
          float fogF = smoothstep(fogNear, fogFar, vWv);
          gl_FragColor = vec4(mix(c, fogColor, fogF), 1.0);
        }`,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -2;
  scene.add(sea);

  // ---- Alpine heightfield islands with vertex-coloured altitude bands. ----
  const sway = [];          // palm crowns that rock in the trade wind
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true, vertexColors: true,
  });
  const SEG = 44;
  for (let i = 0; i < ISLANDS.length; i++) {
    const isl = ISLANDS[i];
    const span = isl.r * 2.6;
    const geo = new THREE.PlaneGeometry(span, span, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let v = 0; v < pos.count; v++) {
      const wx = isl.x + pos.getX(v), wz = isl.z + pos.getZ(v);
      const h = islandHeight(i, wx, wz);
      pos.setY(v, Math.max(h, -8));
      // band the colours by height with a dithered boundary so flat-shaded
      // facets read as strata rather than hard contour rings
      const jitter = (NOISES[i](wx * 3.1, wz * 3.1) - 0.5) * 4;
      const hh = h + jitter;
      if (hh < 1.4) c.copy(PAL.sand);
      else if (hh < 10) c.copy(PAL.grass);
      else if (hh < isl.peak * 0.58) c.copy(PAL.forest);
      else if (hh < isl.peak * 0.78) c.copy(PAL.rock);
      else c.copy(PAL.snow);
      const d = Math.hypot(wx - isl.x, wz - isl.z) / isl.r;
      if (d > 1.02) c.lerp(PAL.sand, Math.min(1, (d - 1.02) / 0.14));
      c.multiplyScalar(0.94 + 0.12 * NOISES[i](wx * 1.7 + 9, wz * 1.7));
      colors[v * 3] = c.r; colors[v * 3 + 1] = c.g; colors[v * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const isle = new THREE.Mesh(geo, terrainMat);
    isle.position.set(isl.x, 0, isl.z);
    scene.add(isle);

    // Rock spires on the big alpine islands for silhouette variety.
    if (isl.peak > 70) {
      const rand = mulberry(isl.seed * 7 + 3);
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x6f675e, roughness: 1, flatShading: true });
      for (let k = 0; k < 5; k++) {
        const ang = rand() * Math.PI * 2, rr = isl.r * (0.15 + rand() * 0.45);
        const sx = isl.x + Math.cos(ang) * rr, sz = isl.z + Math.sin(ang) * rr;
        const sh = terrainHeight(sx, sz);
        if (sh < 6) continue;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(6 + rand() * 8, 18 + rand() * 22, 6), rockMat);
        spire.position.set(sx, sh + 8, sz);
        spire.rotation.y = rand() * Math.PI;
        scene.add(spire);
      }
    }

    // Palms near the beaches (kept off the runway island's strip).
    const rand = mulberry(isl.seed * 13 + 5);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c42, roughness: 1, flatShading: true });
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x5c9448, roughness: 0.9, flatShading: true });
    const palms = isl.peak > 60 ? 9 : 6;
    for (let k = 0; k < palms; k++) {
      let ang = rand() * Math.PI * 2;
      if (isl.r === 130) {
        ang = (rand() < 0.5 ? 1 : -1) * (0.5 + rand() * 0.7) + (rand() < 0.5 ? 0 : Math.PI);
        if (Math.abs(Math.sin(ang)) * isl.r < 52) ang += 0.7;
      }
      const rr = isl.r * (0.9 + rand() * 0.16);
      const px = isl.x + Math.cos(ang) * rr, pz = isl.z + Math.sin(ang) * rr;
      if (terrainHeight(px, pz) > 3.5) continue;
      const lean = (rand() - 0.5) * 0.5;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 13, 5), trunkMat);
      trunk.position.set(px, 6, pz);
      trunk.rotation.z = lean;
      scene.add(trunk);
      const crown = new THREE.Group();
      for (let f = 0; f < 5; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(1.7, 6.5, 4), frondMat);
        frond.position.y = 12.6;
        frond.rotation.z = 1.15;
        frond.rotation.y = (f / 5) * Math.PI * 2;
        const holder = new THREE.Group();
        holder.rotation.y = (f / 5) * Math.PI * 2;
        frond.position.set(Math.sin(1.15) * 3 * 0, 0, 0);
        frond.translateY(2.6);
        holder.add(frond);
        holder.position.set(px, 12.5, pz);
        crown.add(holder);
      }
      crown.position.set(px + Math.sin(lean) * -13, 0, pz);
      crown.rotation.y = rand() * Math.PI;
      sway.push(crown);
      scene.add(crown);
    }
  }

  // ---- Drifting cumulus layers: soft warm-lit puffs at three bands. ----
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf9e7d6, transparent: true, opacity: 0.92, fog: true });
  const cloudMatHigh = cloudMat.clone();
  cloudMatHigh.color.set(0xf3e6ee);
  cloudMatHigh.opacity = 0.8;
  const crand = mulberry(20261126);
  for (let n = 0; n < 54; n++) {
    const puff = new THREE.Group();
    const blobs = 3 + Math.floor(crand() * 4);
    for (let b = 0; b < blobs; b++) {
      const s = 26 + crand() * 44;
      const blob = new THREE.Mesh(new THREE.SphereGeometry(s, 7, 5), n % 5 === 0 ? cloudMatHigh : cloudMat);
      blob.position.set((crand() - 0.5) * 90, (crand() - 0.5) * 16, (crand() - 0.5) * 46);
      blob.scale.y = 0.4;
      puff.add(blob);
    }
    const band = crand();
    puff.position.set(
      -3400 + crand() * 6800,
      band < 0.55 ? 260 + crand() * 120 : band < 0.85 ? 430 + crand() * 90 : 590 + crand() * 160,
      -3600 + crand() * 6800,
    );
    puff.userData.speed = 2 + crand() * 4;
    clouds.add(puff);
  }
  scene.add(clouds);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c42, roughness: 1, flatShading: true });
  // ---- Runway 09: a long deck on Havenrock heading east, lit edge lamps. ----
  const runway = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 34),
    new THREE.MeshStandardMaterial({ color: 0x3a3b42, roughness: 0.85 }),
  );
  deck.rotation.x = -Math.PI / 2;
  runway.add(deck);
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 40),
    new THREE.MeshStandardMaterial({ color: 0x4a4b52, roughness: 0.9 }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(-138, 0.1, 22);
  runway.add(apron);
  for (let i = 0; i < 10; i++) {
    const dash = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 1.4),
      new THREE.MeshBasicMaterial({ color: 0xeeeeee }),
    );
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(-110 + i * 24, 0.2, 0);
    runway.add(dash);
  }
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 13; i++) {
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(1.2, 6, 6),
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
  // Windsock so the airfield reads as an airfield at a glance.
  const sockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 12, 5), trunkMat);
  sockPole.position.set(-150, 6, -18);
  runway.add(sockPole);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(2.2, 7, 6),
    new THREE.MeshStandardMaterial({ color: 0xff7847, roughness: 0.8, flatShading: true }));
  sock.rotation.z = Math.PI / 2;
  sock.position.set(-144.5, 11, -18);
  runway.add(sock);
  runway.position.set(0, 1.2, -420);
  scene.add(runway);

  // ---- Impact particles: splash / spark / explosion bursts. ----
  const bursts = [];
  function burst(x, y, z, color, count, speed, gravity) {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      vel.push(new THREE.Vector3(
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.9 + speed * 0.15,
        (Math.random() - 0.5) * speed,
      ));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({
      color, size: 7, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    bursts.push({ pts, vel, life: 1.3, gravity });
  }

  return {
    islands: ISLANDS,
    runway,
    crashHeight(x, z) {
      // The runway corridor is deck, not terrain: no collision there.
      if (onRunwayStrip(x, z)) return -6;
      return terrainHeight(x, z);
    },
    groundHeight(x, z) {
      if (onRunwayStrip(x, z)) return 3;
      return this.crashHeight(x, z);
    },
    animate(t) {
      seaUniforms.time.value = t;
      for (const puff of clouds.children) {
        puff.position.x += puff.userData.speed * 0.016;
        if (puff.position.x > 3600) puff.position.x = -3600;
      }
      for (const s of sway) s.rotation.z = Math.sin(t * 1.5 + s.position.x * 0.043) * 0.08;
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life -= 0.016;
        const arr = b.pts.geometry.attributes.position.array;
        for (let p = 0; p < b.vel.length; p++) {
          arr[p * 3] += b.vel[p].x * 0.016;
          arr[p * 3 + 1] += b.vel[p].y * 0.016;
          arr[p * 3 + 2] += b.vel[p].z * 0.016;
          b.vel[p].y -= b.gravity * 0.016;
        }
        b.pts.geometry.attributes.position.needsUpdate = true;
        b.pts.material.opacity = Math.max(0, b.life / 1.3);
        if (b.life <= 0) {
          scene.remove(b.pts);
          bursts.splice(i, 1);
        }
      }
      halo.material.rotation = 0;
    },
    burst,
  };
}
