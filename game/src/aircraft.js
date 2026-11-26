// aircraft.js — the Puffin Mk.II: low-poly plane mesh plus arcade flight model.
import * as THREE from 'three';

export const AIRCRAFT_START = {
  x: -90, y: 3, z: -420,   // on Runway 09 (deck at y=1.2), facing +X (east, hdg 090)
};

// Build the mesh: fuselage, wings, tail, spinner and glowing panel lights.
export function buildAircraft() {
  const group = new THREE.Group();
  const body = new THREE.Group();          // everything that pitches/rolls with the plane
  group.add(body);

  const paint = new THREE.MeshStandardMaterial({ color: 0xe0e4ea, roughness: 0.5, metalness: 0.25, flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ color: 0xd64b3a, roughness: 0.6, flatShading: true });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.85 });

  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.7, 9, 8), paint);
  fuse.rotation.z = Math.PI / 2;
  fuse.userData.hideInCockpit = true;
  body.add(fuse);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 8), trim);
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 5.6;
  nose.userData.hideInCockpit = true;
  body.add(nose);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.28, 11), paint);
  wing.position.set(0.6, 0.5, 0);
  body.add(wing);
  const wingtipL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 1.2), trim);
  wingtipL.position.set(0.6, 0.5, 5.6);
  body.add(wingtipL);
  const wingtipR = wingtipL.clone();
  wingtipR.position.z = -5.6;
  body.add(wingtipR);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 3.4), paint);
  tail.position.set(-4.0, 0.7, 0);
  tail.userData.hideInCockpit = true;
  body.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.22), trim);
  fin.position.set(-4.0, 1.7, 0);
  fin.userData.hideInCockpit = true;
  body.add(fin);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), glass);
  canopy.scale.set(2.0, 0.8, 1.1);
  canopy.position.set(1.6, 1.0, 0);
  canopy.userData.hideInCockpit = true;
  body.add(canopy);

  // Lit instruments: a small glowing instrument panel and nav lights.
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6),
    new THREE.MeshBasicMaterial({ color: 0x66ffcc }));
  panel.position.set(2.9, 1.3, 0);
  panel.rotation.y = Math.PI / 2;
  panel.rotation.x = -0.5;
  body.add(panel);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3020 }));
  beacon.position.set(-4.0, 3.1, 0);
  body.add(beacon);
  const strobeL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x66ff66 }));
  strobeL.position.set(0.6, 0.5, 5.9);
  body.add(strobeL);
  const strobeR = strobeL.clone();
  strobeR.position.z = -5.9;
  body.add(strobeR);

  // Prop disc
  const prop = new THREE.Mesh(new THREE.CircleGeometry(1.9, 12),
    new THREE.MeshBasicMaterial({ color: 0x555566, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  prop.rotation.y = Math.PI / 2;
  prop.position.x = 6.4;
  prop.userData.hideInCockpit = true;
  body.add(prop);

  return {
    group, body, prop,
    pos: new THREE.Vector3(AIRCRAFT_START.x, AIRCRAFT_START.y, AIRCRAFT_START.z),
    yaw: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0.65,
    onGround: true,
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
