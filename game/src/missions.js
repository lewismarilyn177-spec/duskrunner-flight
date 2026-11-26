// missions.js — three sortie types with different goals, one file per concern.
//
// 1. DRIFT RING RUN — thread all ten rings over the archipelago.
// 2. CARGO HAUL — pick up the amber crate ring, deliver it to the island pad.
//    Flying heavy saps climb, so throttle discipline decides the leg.
// 3. TOUCHDOWN TRIAL — climb, cross the holding ring, land back on Runway 09
//    gently: touchdown vertical speed and speed grade the arrival.
import * as THREE from 'three';

export const MISSIONS = [
  {
    id: 'rings',
    name: 'DRIFT RING RUN',
    blurb: 'Thread all ten drift rings over the islands before the fuel clock runs out.',
  },
  {
    id: 'cargo',
    name: 'CARGO HAUL',
    blurb: 'Scoop the amber crate ring over Amber Cay, then deliver it to the green pad on Lantern Isle before the fuel runs dry.',
  },
  {
    id: 'landing',
    name: 'TOUCHDOWN TRIAL',
    blurb: 'Climb out, cross the blue holding ring, then come back and grease Runway 09 — speed and sink rate are graded.',
  },
];

const CARGO_PICKUP = { x: 420, y: 70, z: -1300 };    // over Amber Cay
const CARGO_DROP = { x: 700, y: 55, z: -2300 };      // over Lantern Isle
const HOLDING_RING = { x: 260, y: 150, z: -760 };

function makeMarker(pos, color, radius, tube) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(radius, tube, 10, 36),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4 }),
  );
  mesh.position.set(pos.x, pos.y, pos.z);
  mesh.rotation.y = Math.PI / 2;
  return mesh;
}

function makePad(pos, color) {
  const group = new THREE.Group();
  const ring = makeMarker(pos, color, 30, 3);
  group.add(ring);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(3, 3, 260, 8, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
  );
  beam.position.set(pos.x, pos.y - 130, pos.z);
  group.add(beam);
  return group;
}

export function buildMissionProps(scene) {
  const pickup = makeMarker(CARGO_PICKUP, 0xffb52e, 28, 3);
  const drop = makePad(CARGO_DROP, 0x2bd06a);
  const holding = makeMarker(HOLDING_RING, 0x38e0ff, 28, 3);
  scene.add(pickup, drop, holding);
  return { pickup, drop, holding };
}

// State machine per mission id. step() returns {gained, msg, blip, done, won}.
export function createMission(id, props) {
  const def = MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
  const base = { id: def.id, name: def.name, phase: 0, msgTtl: 0 };
  if (id === 'rings') {
    return { ...base, label: 'RING', total: 10 };
  }
  if (id === 'cargo') {
    return { ...base, label: 'CARGO', phase: 0, dropped: false };
  }
  return { ...base, label: 'TOUCHDOWN', crossed: false };
}

export function missionObjective(ms) {
  if (!ms) return '';
  if (ms.id === 'rings') return 'THREAD THE DRIFT RINGS';
  if (ms.id === 'cargo') return ms.phase === 0 ? 'FLY THROUGH THE AMBER CRATE RING' : 'DELIVER TO THE GREEN PAD';
  if (ms.phase === 0) return 'CROSS THE BLUE HOLDING RING';
  return 'LAND ON RUNWAY 09 — GENTLY';
}

// Progress readout for the HUD box.
export function missionProgress(ms, rings) {
  if (!ms) return '';
  if (ms.id === 'rings') {
    const done = rings.meshes.filter((r) => r.cleared).length;
    return `RING ${done}/${ms.total}`;
  }
  if (ms.id === 'cargo') return ms.phase === 0 ? 'PICKUP 0/1' : 'DELIVER 0/1';
  return ms.crossed ? 'APPROACH & LAND' : 'HOLDING RING 0/1';
}

export function stepMission(ms, rings, ac, world, dt) {
  const t = performance.now() * 0.001;
  const res = { gained: 0, msg: null, blip: 0, done: false, won: false };
  if (!ms) return res;
  const pulse = (mesh) => {
    mesh.rotation.z += dt * 0.7;
    mesh.material.emissiveIntensity = 1.0 + 0.5 * Math.sin(t * 4);
  };

  if (ms.id === 'rings') {
    // The ring course runs in main.js via stepRings; nothing extra here.
    return res;
  }

  if (ms.id === 'cargo') {
    if (ms.phase === 0) {
      pulse(ms.props.pickup);
      if (ac.pos.distanceTo(ms.props.pickup.position) < 28) {
        ms.phase = 1;
        res.gained = 400;
        res.msg = 'CRATE SECURED — SHE FLIES HEAVY NOW';
        res.blip = 880;
      }
    } else if (!ms.dropped) {
      pulse(ms.props.drop.children[0]);
      if (ac.pos.distanceTo(ms.props.drop.children[0].position) < 32) {
        ms.dropped = true;
        res.gained = 900;
        res.msg = 'CARGO DELIVERED!';
        res.blip = 990;
        res.done = true;
        res.won = true;
      }
    }
    return res;
  }

  if (ms.id === 'landing') {
    if (ms.phase === 0) {
      pulse(ms.props.holding);
      if (ac.pos.distanceTo(ms.props.holding.position) < 28) {
        ms.phase = 1;
        res.gained = 300;
        res.msg = 'CLEARED TO LAND — RUNWAY 09';
        res.blip = 880;
      }
    }
    return res;
  }
  return res;
}

// Called once when the wheels touch. Uses fuelDamage's grade; awards score.
export function missionTouchdown(ms, grade, speedKt) {
  if (!ms || ms.id !== 'landing' || ms.phase < 1) return null;
  if (ms.landed) return null;
  ms.landed = true;
  const score = grade === 'BUTTER LANDING' ? 1200
    : grade === 'FIRM LANDING' ? 800
    : grade === 'HARD LANDING' ? 300 : 0;
  return { score, grade };
}

// Show/hide mission markers depending on the active sortie.
export function setMissionVisibility(props, id) {
  props.pickup.visible = id === 'cargo';
  props.drop.visible = id === 'cargo';
  props.holding.visible = id === 'landing';
}
