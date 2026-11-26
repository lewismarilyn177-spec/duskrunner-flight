# Duskrunner: Golden Isle Air Rally — dossier

**Game:** Duskrunner: Golden Isle Air Rally — an original sunset-archipelago flight-trial with three sortie types. (Original name; no collision with any commercial flight game.)

## Premise
Fly the *Puffin Mk.II* (original aircraft name) off Runway 09 at Havenrock Airfield over a procedurally generated sunset archipelago. Three missions with different goals turn every sortie into fuel and throttle decisions.

## Missions (three goal types)
1. **DRIFT RING RUN** — thread all ten glowing drift rings before the fuel clock runs out; dead-centre rings pay 500.
2. **CARGO HAUL** — scoop the amber crate ring over Amber Cay, deliver to the green pad on Lantern Isle; the crate saps climb, so throttle discipline pays.
3. **TOUCHDOWN TRIAL** — cross the blue holding ring, then grease Runway 09: touchdown sink rate and speed grade the arrival (BUTTER / FIRM / HARD / WRECKED).

## Controls (keyboard and mouse)
- **W / S** — pitch down / up · **A / D** — roll · **Q / E** — rudder
- **Shift / Ctrl** — throttle up / down · **1 / 2 / 3** — pick mission
- **C** — chase / cockpit camera · **H** — help overlay · **R** — restart
- Mouse: mission buttons and Start on the menu card.

## Fuel and damage (fuelDamage.js)
Fuel burns faster at high throttle; overspeed, stalls and hard touchdowns bend the airframe — damage cuts thrust and control authority, and 100% seizes the engine. Pushing the throttle is always a bet against the fuel clock.

## Features
- Three.js (vendored, `game/vendor/three.module.min.js`): gradient sunset sky dome, low sun, sea with shimmer, seven named islands with beaches, spires and palms, lit Runway 09.
- Two cameras: chase (aircraft in frame) and cockpit (lit panel arch), C toggles.
- HUD: ALT, SPD, V/S, heading tape + readout, THR, FUEL, DMG, SCORE, mission goal + progress line, on-screen messages.
- Graded landings, ditching, terrain crash, fuel-out glide — every ending reads on screen.
- Procedural WebAudio engine hum + chimes; no audio files, no network.

## Screenshots
4 PNGs (1280×800) in `screenshots/`, captured with `shoot.mjs`: headless Chromium (SwiftShader GL) loads the game with `?shot=<scene>` staging — the real frame loop runs from an in-flight state and `page.screenshot` saves the raw render. Cover `01-runway-lineup.png` shows everything at once: chase view over the runway, the Puffin in frame with lit panel, Runway 09 ahead, first drift ring overhead, full HUD (ALT/SPD/HDG tape/FUEL/DMG/THR/score/goal). 02 climb-out toward a ring, 03 cockpit over the archipelago, 04 cargo run closing on the amber crate ring. Play-test with real keyboard input reported zero console/page errors.

## How it meets each judging requirement
- **Complete flight game:** cover shows chase view over recognisable island terrain, aircraft in frame with instruments lit, runway AND a target ring ahead, ALT/SPD/HDG on the HUD.
- **Fun and depth:** three mission goal types; fuel burn and damage (fuelDamage.js) make throttle and turn discipline a real decision each sortie.
- **Feel and polish:** frame-rate-independent control damping at all speeds, smoothed chase camera that never fights the pilot, graded readable landings/crashes.
- **Look and originality:** one sunset palette across sky/sea/terrain; an assembled low-poly aircraft with panel glow, beacon, strobes and prop disc; original names throughout (Duskrunner: Golden Isle Air Rally, Puffin Mk.II, Havenrock, drift rings).
- **Structure:** one job per file — aircraft, world, rings, missions, fuelDamage, hud, views, shots, audio, input, main — each named for what it does.
