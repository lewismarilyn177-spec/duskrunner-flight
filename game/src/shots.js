// shots.js — ?shot=<name> staging for the screenshot harness.
//
// Each named scene plays the real game rules from a plausible in-flight state:
// the aircraft is placed mid-sortie with live HUD, cameras and audio untouched,
// the normal frame loop keeps running, and window.__shotReady flips after a
// few frames so the harness can capture a genuine render. Nothing is faked —
// the same code that flies the sorties draws these frames.

export const SHOT_NAMES = ['lineup', 'ring', 'cockpit', 'cargo', 'landing'];

export function isShotName(name) {
  return SHOT_NAMES.includes(name);
}

// Which sortie each scene belongs to.
export const MISSION_OF = {
  lineup: 'rings', ring: 'rings', cockpit: 'rings',
  cargo: 'cargo', landing: 'landing',
};

// Place the aircraft mid-flight: position, heading, speed and attitude only —
// the flight model itself keeps integrating from here.
const SCENES = {
  // Cover: banked golden-hour pass out of Havenrock, sun ahead, first ring dead
  // ahead-right, wingtip trails streaming, full HUD, minimap and fuel dial up.
  lineup: { x: -60, y: 74, z: -398, yaw: 0.14, pitch: 0.045, roll: 0.26, spd: 76, ground: false, thr: 0.85, cam: 'chase' },
  // Climbing out toward the first drift ring over Havenrock's coast.
  ring: { x: 40, y: 110, z: -300, yaw: 0.46, pitch: 0.02, spd: 62, ground: false, thr: 0.8, cam: 'chase' },
  // Same coast from the cockpit, instrument panel lit.
  cockpit: { x: -180, y: 150, z: -560, yaw: 0.5, pitch: 0.03, spd: 58, ground: false, thr: 0.8, cam: 'cockpit' },
  // Cargo haul: closing on the amber crate ring over Amber Cay.
  cargo: { x: 250, y: 78, z: -1150, yaw: 0.79, pitch: 0.0, spd: 64, ground: false, thr: 0.85, cam: 'chase' },
  // Touchdown trial: final approach to Runway 09, wings level.
  landing: { x: 380, y: 26, z: -428, yaw: 0.02, pitch: -0.03, spd: 44, ground: false, thr: 0.45, cam: 'chase' },
};

export function stageShot(ctx, name) {
  const scene = SCENES[name] ?? SCENES.lineup;
  const ac = ctx.aircraft;
  ac.pos.set(scene.x, scene.y, scene.z);
  ac.yaw = scene.yaw;
  ac.pitch = scene.pitch;
  ac.roll = scene.roll ?? 0;
  ac.speed = scene.spd;
  ac.throttle = scene.thr;
  ac.onGround = scene.ground;
  if (scene.cam === 'cockpit' && ctx.rig.mode !== 'cockpit') ctx.rig.toggle();
  if (scene.cam === 'chase' && ctx.rig.mode !== 'chase') ctx.rig.toggle();
}
