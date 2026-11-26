// main.js — bootstrap, game states, mission wiring and the frame loop.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildAircraft, stepAircraft, resetAircraft, AIRCRAFT_START } from './aircraft.js';
import { buildRings, nextRing, resetRings, stepRings } from './rings.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { EngineAudio } from './audio.js';
import { CameraRig } from './views.js';
import { Gauges } from './gauges.js';
import { Minimap } from './minimap.js';
import { FUEL_START } from './fuelDamage.js';
import {
  MISSIONS, buildMissionProps, createMission, stepMission, missionObjective,
  missionProgress, missionTouchdown, setMissionVisibility,
} from './missions.js';
import {
  createCondition, resetCondition, stepCondition, enginePower, authority,
  touchdownHit,
} from './fuelDamage.js';
import { isShotName, stageShot, MISSION_OF } from './shots.js';

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdfa882, 1100, 6200);

const world = buildWorld(scene);
const aircraft = buildAircraft();
scene.add(aircraft.group);
const rings = buildRings();
for (const r of rings.meshes) scene.add(r.mesh);
for (const line of aircraft.trails.lines) scene.add(line);
const missionProps = buildMissionProps(scene);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 14000);
const rig = new CameraRig(camera, aircraft);
const input = new Input(window);
const hud = new Hud(document);
const audio = new EngineAudio();
const gauges = new Gauges(document);
// Live objective blips for the scrolling minimap.
function objectiveTargets() {
  if (state !== STATE.FLY || !mission) return [];
  const p = (o) => ({ x: o.position.x, z: o.position.z });
  if (mission.id === 'rings') {
    const nr = nextRing(rings);
    return nr ? [{ ...p(nr.mesh), color: '#ffd257' }] : [];
  }
  if (mission.id === 'cargo') {
    if (mission.phase === 0) return [{ ...p(missionProps.pickup), color: '#ffb52e' }];
    return [{ ...p(missionProps.drop.children[0]), color: '#2bd06a' }];
  }
  if (mission.phase === 0) return [{ ...p(missionProps.holding), color: '#38e0ff' }];
  return [{ x: 30, z: -420, color: '#ffe066' }];   // Runway 09 threshold
}
const minimap = new Minimap(document, world, objectiveTargets);

const STATE = { MENU: 0, FLY: 1, DONE: 2 };
let state = STATE.MENU;
let score = 0;
let elapsed = 0;
let finishText = '';
let missionId = 'rings';
let mission = null;
let cond = createCondition();
let prevOnGround = true;
let cargoWeight = 1;   // crate aboard: 1 = clean, 0.8 = heavy (climb penalty)

export function probeState() {
  return {
    state, score, mission: missionId,
    fuel: Math.ceil(cond.fuel), dmg: Math.round(cond.damage),
    elapsed,
    ring: nextRing(rings) ? nextRing(rings).index : -1,
    alt: Math.round(aircraft.pos.y * 3.28084),
    spd: Math.round(aircraft.speed * 1.94384),
    hdg: Math.round((((90 - THREE.MathUtils.radToDeg(aircraft.yaw)) % 360) + 360) % 360),
    thr: aircraft.throttle,
    vs: Math.round(Math.sin(aircraft.pitch) * aircraft.speed * 196.85 / 10) * 10,
    cam: rig.mode,
  };
}

function selectMission(id) {
  missionId = id;
  const m = MISSIONS.find((x) => x.id === id);
  document.getElementById('mission-blurb').textContent = m.blurb;
  for (const btn of document.querySelectorAll('#mission-btns button')) {
    btn.classList.toggle('selected', btn.dataset.mission === id);
  }
}

function startFlight() {
  resetAircraft(aircraft);
  resetRings(rings);
  resetCondition(cond);
  cond._fuelMsgDone = false;
  cargoWeight = 1;
  score = 0; elapsed = 0; finishText = '';
  prevOnGround = true;
  mission = createMission(missionId, missionProps);
  mission.props = missionProps;
  setMissionVisibility(missionProps, missionId);
  const ringVisible = missionId === 'rings';
  for (const r of rings.meshes) r.mesh.visible = ringVisible;
  state = STATE.FLY;
  audio.start();
  document.getElementById('menu').style.display = 'none';
}

function endFlight(won, text) {
  state = STATE.DONE;
  audio.stop();
  finishText = text ?? (won ? 'MISSION COMPLETE — SCORE ' + score : 'SORTIE OVER — SCORE ' + score);
  hud.message(finishText);
  const menu = document.getElementById('menu');
  menu.querySelector('h2').textContent = finishText;
  menu.querySelector('button').textContent = 'FLY AGAIN';
  const starEl = document.getElementById('stars');
  const grade = String(finishText).split(' ')[0];
  const stars = { BUTTER: 3, FIRM: 2, HARD: 1 }[grade] ?? 0;
  starEl.textContent = stars > 0 ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
  menu.style.display = 'flex';
}

document.getElementById('start-btn').addEventListener('click', startFlight);
for (const btn of document.querySelectorAll('#mission-btns button')) {
  btn.addEventListener('click', () => selectMission(btn.dataset.mission));
}
window.addEventListener('keydown', (e) => {
  if (state !== STATE.FLY && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    selectMission(MISSIONS[Number(e.code.slice(-1)) - 1].id);
  }
  if (state !== STATE.FLY && e.code === 'Enter') startFlight();
  if (state === STATE.FLY && e.code === 'KeyC') rig.toggle();
  if (state === STATE.FLY && e.code === 'KeyH') hud.help();
  if ((state === STATE.DONE || state === STATE.FLY) && e.code === 'KeyR') startFlight();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
// Screenshot/automation probe hook.
window.__skyhavenProbe = probeState;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state === STATE.FLY) {
    elapsed += dt;
    const wear = stepCondition(cond, aircraft, dt);
    if (cond.fuel <= 0 && cond.engineOut && !cond._fuelMsgDone) {
      cond._fuelMsgDone = true;
      hud.message('FUEL OUT — GLIDE IT HOME', 3);
    }
    for (const w of wear) hud.message(w, 1.6);
    if (cond.engineOut && cond.damage >= 100) {
      endFlight(false, 'AIRFRAME WRECKED — SCORE ' + score);
    } else if (cond.fuel <= 0 && aircraft.pos.y < 6) {
      endFlight(false, 'FUEL OUT — SCORE ' + score + ' — PRESS R');
    }
    stepAircraft(aircraft, input.keys, dt, {
      power: enginePower(cond),
      authority: authority(cond),
      weight: cargoWeight,
    });
    audio.setThrottle(aircraft.throttle);
    aircraft.trails.update(aircraft, !aircraft.onGround, dt);

    // Ground contact: sea is a ditch, deck/grass is a graded touchdown,
    // a mountain face is a crash.
    const gY = world.groundHeight(aircraft.pos.x, aircraft.pos.z);
    if (prevOnGround === false && !aircraft.onGround && aircraft.pos.y <= gY) {
      const vsDown = Math.max(0, -Math.sin(aircraft.pitch) * aircraft.speed);
      const kt = aircraft.speed * 1.94384;
      const onDeck = Math.abs(aircraft.pos.z + 420) <= 17
        && aircraft.pos.x >= -160 && aircraft.pos.x <= 220;
      if (gY <= 0) {
        endFlight(false, 'DITCHED IN THE SEA — SCORE ' + score);
      } else if (!onDeck && (gY > 8 || vsDown > 4)) {
        endFlight(false, 'TERRAIN — SCORE ' + score + ' — PRESS R');
      } else {
        aircraft.pos.y = gY;
        aircraft.onGround = true;
        const grade = touchdownHit(cond, vsDown, kt);
        // Visible impact feedback: sea splash, wreck fireball, or touchdown sparks.
        world.burst(aircraft.pos.x, Math.max(gY, 1) + 1.5, aircraft.pos.z,
          gY <= 0 ? 0xbfe8ff : grade === 'WRECKED ON TOUCHDOWN' ? 0xff7030 : 0xffd9a0,
          gY <= 0 ? 34 : 24, gY <= 0 ? 30 : 24, gY <= 0 ? 34 : 26);
        if (mission.id === 'landing' && mission.phase >= 1 && onDeck && grade !== 'WRECKED ON TOUCHDOWN') {
          const td = missionTouchdown(mission, grade, kt);
          score += td.score;
          endFlight(true, `${grade} +${td.score} — SCORE ${score}`);
        } else if (grade === 'WRECKED ON TOUCHDOWN') {
          endFlight(false, 'WRECKED ON TOUCHDOWN — SCORE ' + score);
        } else {
          hud.message(`${grade} — SPEED ${Math.round(kt)} KT`, 2);
          audio.blip(440);
        }
      }
    }
    prevOnGround = aircraft.onGround;

    // Mission logic.
    const mr = stepMission(mission, rings, aircraft, world, dt);
    if (mr.gained > 0) {
      score += mr.gained;
      hud.message(mr.msg, 1.8);
      if (mr.blip) audio.blip(mr.blip);
      if (mission.id === 'cargo' && mission.phase === 1) cargoWeight = 0.8;
    }
    if (mission.id === 'rings') {
      const gained = stepRings(rings, aircraft, dt);
      if (gained > 0) {
        score += gained;
        hud.message(gained >= 500 ? 'PERFECT RING! +500' : 'RING CLEARED! +100', 1.4);
        audio.blip(gained >= 500 ? 880 : 660);
      }
      if (nextRing(rings) === null) endFlight(true, 'ALL RINGS CLEARED — SCORE ' + score);
    }
  }
  rig.update(dt, state === STATE.FLY);
  hud.update(probeState(), cond, mission, rings, missionObjective(mission), missionProgress(mission, rings));
  world.animate(clock.elapsedTime);
  const ps = probeState();
  gauges.setVisible(rig.mode === 'cockpit' && state === STATE.FLY);
  gauges.update({
    spdKt: ps.spd, altFt: ps.alt, hdg: ps.hdg, thr: aircraft.throttle,
    vsFpm: ps.vs, roll: aircraft.roll, pitch: aircraft.pitch,
    fuelFrac: Math.max(0, cond.fuel) / FUEL_START, dmg: cond.damage,
  });
  minimap.update(aircraft);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
// Screenshot staging: ?shot=<name> runs the real loop from a staged state.
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName && isShotName(shotName)) {
  selectMission(MISSION_OF[shotName]);
  startFlight();
  stageShot({ aircraft, rig }, shotName);
  let stagedFrames = 0;
  const tick = () => {
    stagedFrames += 1;
    if (stagedFrames === 40) { window.__shotReady = true; console.log('SHOT-READY'); }
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

selectMission(shotName && isShotName(shotName) ? MISSION_OF[shotName] : 'rings');
frame();
