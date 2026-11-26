// fuelDamage.js — fuel burn and damage that turn every sortie into decisions.
//
// Fuel drains faster the harder you push the throttle, so full-rich sprinting
// costs time you may need for the return leg. Damage comes from overspeed,
// stalls and hard touchdowns; a dented Puffin loses thrust and control
// authority, and 100% damage seizes the engine for good.

export const FUEL_START = 165;   // seconds of cruise-burn fuel

export function createCondition() {
  return {
    fuel: FUEL_START,
    damage: 0,        // 0..100
    overspeed: 0,     // seconds spent above VNE, for HUD warning
    stalling: false,
    engineOut: false,
    touchdownGrade: null,
  };
}

export function resetCondition(cond) {
  cond.fuel = FUEL_START;
  cond.damage = 0;
  cond.overspeed = 0;
  cond.stalling = false;
  cond.engineOut = false;
  cond.touchdownGrade = null;
}

// Thrust multiplier the airframe can still deliver.
export function enginePower(cond) {
  return cond.engineOut ? 0 : 1 - 0.45 * (cond.damage / 100);
}

// Control-authority multiplier (a bent airframe answers sluggishly).
export function authority(cond) {
  return 1 - 0.35 * (cond.damage / 100);
}

const VNE = 88;      // never-exceed speed, world units (~171 kt)
const STALL = 30;    // stall speed airborne

// One frame of fuel + wear. Returns a list of event strings for the HUD/audio.
export function stepCondition(cond, ac, dt) {
  const events = [];
  cond.fuel -= (0.45 + ac.throttle * 1.05) * dt * (ac.onGround ? 0.4 : 1);
  if (cond.fuel <= 0) { cond.fuel = 0; cond.engineOut = true; events.push('FUEL OUT'); }

  if (ac.speed > VNE) {
    cond.overspeed += dt;
    cond.damage = Math.min(100, cond.damage + 8 * dt);
    if (cond.overspeed > 0.6 && cond.overspeed - dt <= 0.6) events.push('OVERSPEED — EASE OFF');
  } else {
    cond.overspeed = Math.max(0, cond.overspeed - dt * 2);
  }
  if (!ac.onGround && ac.speed < STALL) {
    if (!cond.stalling) events.push('STALL — NOSE DOWN');
    cond.stalling = true;
    cond.damage = Math.min(100, cond.damage + 14 * dt);
  } else {
    cond.stalling = false;
  }
  if (cond.damage >= 100 && !cond.engineOut) {
    cond.engineOut = true;
    events.push('AIRFRAME FAILURE — ENGINE SEIZED');
  }
  return events;
}

// Vertical-speed damage at touchdown; returns the event line, or null for a
// gentle arrival. Grades: BUTTER / FIRM / HARD / WRECKED.
export function touchdownHit(cond, vsDown, speedKt) {
  let grade = null;
  if (vsDown < 1.5 && speedKt < 58) grade = 'BUTTER LANDING';
  else if (vsDown < 4 && speedKt < 66) grade = 'FIRM LANDING';
  else if (vsDown < 7 && speedKt < 74) grade = 'HARD LANDING';
  else grade = 'WRECKED ON TOUCHDOWN';
  cond.touchdownGrade = grade;
  const dmg = grade === 'BUTTER LANDING' ? 0
    : grade === 'FIRM LANDING' ? 4
    : grade === 'HARD LANDING' ? 18 : 46;
  if (dmg > 0) cond.damage = Math.min(100, cond.damage + dmg);
  return grade;
}
