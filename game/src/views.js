// views.js — chase and cockpit cameras for the flight rig.
import * as THREE from 'three';

export class CameraRig {
  constructor(camera, aircraft) {
    this.camera = camera;
    this.ac = aircraft;
    this.mode = 'chase';           // 'chase' | 'cockpit'
    this.pos = new THREE.Vector3(-120, 12, -400);
    this._look = new THREE.Vector3();
    this.hidden = [];
    this.kept = [];
    aircraft.body.traverse((m) => {
      if (!m.isMesh) return;
      (m.userData.hideInCockpit ? this.hidden : this.kept).push(m);
    });
  }

  toggle() {
    this.mode = this.mode === 'chase' ? 'cockpit' : 'chase';
  }

  update(dt, flying) {
    const ac = this.ac;
    if (this.mode === 'cockpit') {
      // Sit at the canopy, computed in the plane's own frame; hide the
      // fuselage parts that would block the view, keep wings and panel glow.
      for (const m of this.hidden) m.visible = false;
      for (const m of this.kept) m.visible = true;
      this.camera.position.copy(ac.group.localToWorld(new THREE.Vector3(2.2, 1.9, 0)));
      // Aim at a point ahead on the ground so terrain and horizon stay in frame
      // even when the nose is pitched up for a climb.
      const flat = new THREE.Vector3(Math.cos(ac.yaw), 0, -Math.sin(ac.yaw)).multiplyScalar(420);
      const ahead = this.camera.position.clone().add(flat).add(new THREE.Vector3(0, -140, 0));
      this.camera.up.set(0, 1, 0).applyQuaternion(ac.group.quaternion);
      this.camera.lookAt(ahead);
    } else {
      for (const m of this.hidden) m.visible = true;
      // Chase: offset behind and above, smoothly following the tail.
      const back = new THREE.Vector3(-16, 7, 0).applyEuler(ac.group.rotation);
      const want = ac.group.position.clone().add(back);
      const k = 1 - Math.exp(-dt * 4.5);
      this.pos.lerp(want, flying ? k : 1);
      this.camera.position.copy(this.pos);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(ac.group.position.clone().add(new THREE.Vector3(24, 2, 0).applyEuler(ac.group.rotation)));
    }
  }
}
