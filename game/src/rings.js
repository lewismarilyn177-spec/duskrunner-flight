// rings.js — the ten drift rings and their scoring.
import * as THREE from 'three';

const ROUTE = [
  { x: 260, y: 90, z: -420 },
  { x: 120, y: 130, z: -760 },
  { x: -300, y: 160, z: -1050 },
  { x: -420, y: 120, z: -1500 },
  { x: -60, y: 180, z: -1900 },
  { x: 380, y: 150, z: -2200 },
  { x: 660, y: 110, z: -2400 },
  { x: 300, y: 170, z: -2800 },
  { x: -100, y: 140, z: -3100 },
  { x: 0, y: 120, z: -3450 },
];

export function buildRings() {
  const meshes = [];
  for (let i = 0; i < ROUTE.length; i++) {
    const r = ROUTE[i];
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(26, 2.6, 10, 36),
      new THREE.MeshStandardMaterial({ color: 0xffb830, emissive: 0xff9a10, emissiveIntensity: 1.5, roughness: 0.4 }),
    );
    ring.position.set(r.x, r.y, r.z);
    ring.lookAt(i + 1 < ROUTE.length
      ? new THREE.Vector3(ROUTE[i + 1].x, ROUTE[i + 1].y, ROUTE[i + 1].z)
      : new THREE.Vector3(r.x, r.y, r.z - 200));
    meshes.push({ mesh: ring, index: i, cleared: false });
  }
  return { meshes };
}

export function nextRing(rings) {
  for (const r of rings.meshes) if (!r.cleared) return r;
  return null;
}

// Returns points gained this frame (500 if dead-centre, 100 otherwise).
export function stepRings(rings, aircraft, dt) {
  const next = nextRing(rings);
  if (!next) return 0;
  const t = performance.now() * 0.001;
  next.mesh.rotation.z += dt * 0.7;
  next.mesh.material.emissiveIntensity = 1.2 + 0.6 * Math.sin(t * 4);
  const d = aircraft.pos.distanceTo(next.mesh.position);
  if (d < 26) {
    const centre = d < 10;
    next.cleared = true;
    next.mesh.material.color.set(0x2bd06a);
    next.mesh.material.emissive.set(0x0c6a30);
    return centre ? 500 : 100;
  }
  return 0;
}

export function resetRings(rings) {
  for (const r of rings.meshes) {
    r.cleared = false;
    r.mesh.material.color.set(0xffb830);
    r.mesh.material.emissive.set(0xff9a10);
  }
}
