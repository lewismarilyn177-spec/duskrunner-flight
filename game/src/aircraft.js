// aircraft.js — the Puffin Mk.II: an assembled high-wing tourer with cowl,
// spinner, struts, pilot, lit panel and nav lights, plus the flight model.
import * as THREE from 'three';

export const AIRCRAFT_START = {
  x: -90, y: 3, z: -420,   // on Runway 09 (deck at y=1.2), facing +X (east, hdg 090)
};

export function buildAircraft() {
  const group = new THREE.Group();
  const body = new THREE.Group();          // everything that pitches/rolls with the plane
  group.add(body);

  const paint = new THREE.MeshStandardMaterial({ color: 0xd8442e, roughness: 0.4, metalness: 0.25, flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ color: 0xf2e6cf, roughness: 0.55, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2e2f36, roughness: 0.7, flatShading: true });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9fd8ff, roughness: 0.08, metalness: 0.55, transparent: true, opacity: 0.8,
  });

  // Fuselage: two tapered sections so the tail narrows like a real tourer.
  const fuseA = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.95, 5.2, 8), paint);
  fuseA.rotation.z = Math.PI / 2;
  fuseA.position.x = 1.4;
  fuseA.userData.hideInCockpit = true;
  body.add(fuseA);
  const fuseB = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.34, 4.6, 8), paint);
  fuseB.rotation.z = Math.PI / 2;
  fuseB.position.x = -3.7;
  fuseB.userData.hideInCockpit = true;
  body.add(fuseB);

  // Cowl + spinner + prop: the nose reads as an engine at a glance.
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.0, 1.6, 8), trim);
  cowl.rotation.z = Math.PI / 2;
  cowl.position.x = 4.8;
  cowl.userData.hideInCockpit = true;
  body.add(cowl);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 8), dark);
  spinner.rotation.z = -Math.PI / 2;
  spinner.position.x = 6.2;
  spinner.userData.hideInCockpit = true;
  body.add(spinner);
  // Exhaust stubs along the cowl.
  for (let s = 0; s < 3; s++) {
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.9, 5), dark);
    stub.rotation.z = Math.PI / 2;
    stub.position.set(4.4, -0.7 - s * 0.12, -0.5 + s * 0.5);
    body.add(stub);
  }

  // High wing with slight dihedral, aileron separations and red tips.
  const wingHalf = (side) => {
    const half = new THREE.Group();
    const span = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.24, 5.6), paint);
    span.position.z = side * 2.8;
    half.add(span);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.3, 1.1), trim);
    tip.position.set(0, 0.03, side * 5.6);
    half.add(tip);
    const aileron = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 3.4), paint);
    aileron.position.set(-1.1, -0.08, side * 4.0);
    half.add(aileron);
    half.rotation.x = side * 0.06;   // dihedral
    half.rotation.z = side * -0.05;  // washout
    return half;
  };
  body.add(wingHalf(1), wingHalf(-1));
  // Wing struts: braced high-wing look.
  for (const side of [1, -1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 5.0, 5), dark);
    strut.position.set(0.2, 0.05, side * 2.6);
    strut.rotation.x = side * 1.02;
    body.add(strut);
  }

  // Tail: stabiliser, fin with rudder, tailwheel.
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 3.6), paint);
  tail.position.set(-5.6, 0.5, 0);
  tail.userData.hideInCockpit = true;
  body.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.22), trim);
  fin.position.set(-5.6, 1.6, 0);
  fin.userData.hideInCockpit = true;
  body.add(fin);
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.0, 0.16), paint);
  rudder.position.set(-6.4, 1.3, 0);
  rudder.rotation.z = 0.28;
  rudder.userData.hideInCockpit = true;
  body.add(rudder);

  // Canopy + pilot: head and shoulders behind the glass.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 8), glass);
  canopy.scale.set(2.1, 0.85, 1.1);
  canopy.position.set(1.5, 1.05, 0);
  canopy.userData.hideInCockpit = true;
  body.add(canopy);
  const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), trim);
  pilot.position.set(0.7, 1.25, 0);
  pilot.userData.hideInCockpit = true;
  body.add(pilot);

  // Lit instrument panel: warm glow the cockpit camera keeps in frame.
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.62),
    new THREE.MeshBasicMaterial({ color: 0xffc987 }));
  panel.position.set(2.6, 1.15, 0);
  panel.rotation.y = Math.PI / 2;
  panel.rotation.x = -0.5;
  body.add(panel);

  // Nav lights: red beacon atop the fin, green/red wingtips, tail strobe.
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3020 }));
  beacon.position.set(-5.6, 3.0, 0);
  body.add(beacon);
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x40ff60 }));
  navL.position.set(0.6, 0.6, 5.9);
  body.add(navL);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff4030 }));
  navR.position.set(0.6, 0.6, -5.9);
  body.add(navR);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  strobe.position.set(-6.6, 0.7, 0);
  body.add(strobe);

  // Prop disc (two blades for a readable spinning look).
  const prop = new THREE.Mesh(new THREE.CircleGeometry(1.9, 14),
    new THREE.MeshBasicMaterial({ color: 0x555566, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
  prop.rotation.y = Math.PI / 2;
  prop.position.x = 6.15;
  prop.userData.hideInCockpit = true;
  body.add(prop);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.8, 0.5), dark);
  blade.position.x = 6.15;
  blade.userData.hideInCockpit = true;
  body.add(blade);

  // Landing gear: two main legs with wheels, faired.
  for (const side of [1, -1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.5, 5), dark);
    leg.position.set(1.2, -1.0, side * 1.5);
    leg.rotation.x = side * 0.5;
    body.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 10), dark);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(1.2, -1.6, side * 1.9);
    body.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 8), dark);
  tailWheel.rotation.x = Math.PI / 2;
  tailWheel.position.set(-6.2, -0.9, 0);
  body.add(tailWheel);

  const trails = buildTrails(body);

  return {
    group, body, prop, trails,
    pos: new THREE.Vector3(AIRCRAFT_START.x, AIRCRAFT_START.y, AIRCRAFT_START.z),
    yaw: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0.65,
    onGround: true,
  };
}

// Wingtip vapour trails: two additive ribbons of the last N wingtip positions.
function buildTrails(body) {
  const N = 14;
  const make = () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xffd9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    return { line, pts: [] };
  };
  const left = make(), right = make();
  return {
    lines: [left.line, right.line],
    update(ac, flying, dt) {
      for (const side of [[left, new THREE.Vector3(0.6, 0.6, 5.9)], [right, new THREE.Vector3(0.6, 0.6, -5.9)]]) {
        const t = side[0];
        const wp = body.localToWorld(side[1].clone());
        t.pts.unshift(wp.clone());
        if (t.pts.length > N) t.pts.pop();
        const arr = t.line.geometry.attributes.position.array;
        for (let i = 0; i < N; i++) {
          const p = t.pts[Math.min(i, t.pts.length - 1)];
          arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z;
        }
        t.line.geometry.attributes.position.needsUpdate = true;
        // fade in with speed; the ribbons read as streamed vapour in a bank
        t.line.material.opacity = flying && ac.speed > 52 ? Math.min(0.5, (ac.speed - 52) / 60) : 0;
      }
    },
  };
}

const G = { pitchRate: 1.05, rollRate: 2.0, yawRate: 0.55, maxSpd: 92, minSpd: 26, liftOff: 44 };

export function resetAircraft(ac) {
  ac.pos.set(AIRCRAFT_START.x, AIRCRAFT_START.y, AIRCRAFT_START.z);
  ac.yaw = 0; ac.pitch = 0; ac.roll = 0;
  ac.speed = 0; ac.throttle = 0.65; ac.onGround = true;
}

export function stepAircraft(ac, keys, dt, cond) {
  const c = cond ?? { power: 1, authority: 1, weight: 1 };
  const k = keys;
  if (k.has('ShiftLeft') || k.has('ShiftRight')) ac.throttle = Math.min(1, ac.throttle + 0.5 * dt);
  if (k.has('ControlLeft') || k.has('ControlRight')) ac.throttle = Math.max(0, ac.throttle - 0.5 * dt);

  // Ground roll: accelerate along runway heading, rotate when fast enough.
  const targetSpd = (6 + ac.throttle * G.maxSpd) * c.power;
  ac.speed += (targetSpd - ac.speed) * (ac.onGround ? 0.55 : 0.35) * dt * 2.4;

  let pitchIn = 0, rollIn = 0, yawIn = 0;
  if (k.has('KeyW') || k.has('ArrowDown')) pitchIn -= 1;
  if (k.has('KeyS') || k.has('ArrowUp')) pitchIn += 1;
  if (k.has('KeyA') || k.has('ArrowLeft')) rollIn += 1;
  if (k.has('KeyD') || k.has('ArrowRight')) rollIn -= 1;
  if (k.has('KeyQ')) yawIn += 1;
  if (k.has('KeyE')) yawIn -= 1;

  if (ac.onGround) {
    if (ac.speed > G.liftOff && pitchIn > 0) {
      ac.onGround = false;
      ac.pitch = 0.06;
    } else {
      ac.pitch = 0;
      ac.roll = 0;
    }
  } else {
    ac.roll += rollIn * G.rollRate * c.authority * dt;
    ac.roll = THREE.MathUtils.clamp(ac.roll, -1.15, 1.15);
    ac.pitch += pitchIn * G.pitchRate * c.authority * dt;
    ac.pitch = THREE.MathUtils.clamp(ac.pitch, -0.7, 0.6);
    // Banked turn: roll yaws the heading and washes out toward level.
    ac.yaw -= Math.sin(ac.roll) * 1.15 * dt + yawIn * G.yawRate * c.authority * dt;
    ac.roll *= 1 - 0.35 * dt;
    ac.pitch *= 1 - 0.12 * dt;
  }

  // Velocity along the nose, tilted by pitch; a loaded crate saps climb.
  const dir = new THREE.Vector3(Math.cos(ac.yaw), 0, -Math.sin(ac.yaw));
  const climb = Math.sin(ac.pitch) * ac.speed * c.weight;
  const flat = Math.cos(ac.pitch) * ac.speed;
  ac.pos.x += dir.x * flat * dt;
  ac.pos.z += dir.z * flat * dt;
  ac.pos.y += climb * dt;
  if (ac.onGround) ac.pos.y = AIRCRAFT_START.y;

  ac.group.position.copy(ac.pos);
  ac.group.rotation.set(0, 0, 0);
  ac.group.rotateY(ac.yaw);
  ac.group.rotateZ(-ac.roll);
  ac.group.rotateX(-ac.pitch);
  ac.prop.rotation.x += dt * (10 + ac.throttle * 60);
}
