// minimap.js — a scrolling canvas map: island silhouettes, the runway,
// the aircraft's position and heading, and a pulsing objective blip.
// North-up, centred on the aircraft, ~2600 world units across.
const RANGE = 1300;   // half-width of the world window shown

export class Minimap {
  // targets: () => [{x, z, color}] — live objective blips.
  constructor(doc, world, targets) {
    this.canvas = doc.getElementById('minimap');
    this.ctx = this.canvas.getContext('2d');
    this.world = world;
    this.targets = targets;
  }

  update(ac) {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    const scale = (W / 2) / RANGE;
    const cx = W / 2, cy = H / 2;
    const tx = (wx) => cx + (wx - ac.pos.x) * scale;
    const tz = (wz) => cy + (wz - ac.pos.z) * scale;

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    // Circular map face.
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, W / 2 - 3, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(10,20,34,0.72)';
    ctx.fillRect(0, 0, W, H);
    // Sea tint + islands.
    ctx.fillStyle = 'rgba(38,84,128,0.55)';
    ctx.fillRect(4, 4, W - 8, H - 8);
    for (const isl of this.world.islands) {
      const x = tx(isl.x), z = tz(isl.z), r = isl.r * scale;
      ctx.fillStyle = 'rgba(224,207,154,0.85)';
      ctx.beginPath(); ctx.arc(x, z, r * 1.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5f9a4e';
      ctx.beginPath(); ctx.arc(x, z, r, 0, Math.PI * 2); ctx.fill();
      // summit dot for the tall alpine islands
      if (isl.peak > 70) {
        ctx.fillStyle = 'rgba(246,242,238,0.9)';
        ctx.beginPath(); ctx.arc(x, z, Math.max(1.5, r * 0.18), 0, Math.PI * 2); ctx.fill();
      }
    }

    // Runway line.
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx(-160), tz(-420));
    ctx.lineTo(tx(220), tz(-420));
    ctx.stroke();

    // Objective blips: pulsing rings.
    const t = performance.now() * 0.001;
    for (const b of this.targets()) {
      const x = tx(b.x), z = tz(b.z);
      if (x < -8 || x > W + 8 || z < -8 || z > H + 8) continue;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      const rr = 5 + Math.sin(t * 5) * 2;
      ctx.beginPath(); ctx.arc(x, z, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(x, z, 2, 0, Math.PI * 2); ctx.fill();
    }

    // Aircraft: a heading-pointed arrow at the centre.
    const s = Math.max(0.35, Math.min(1, ac.speed / 60));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-ac.yaw);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(9, 0); ctx.lineTo(-5, 5); ctx.lineTo(-2.5, 0); ctx.lineTo(-5, -5);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // Compass labels.
    ctx.fillStyle = 'rgba(207,234,255,0.85)';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, 14);
    ctx.fillText('S', cx, H - 6);
    ctx.textAlign = 'left';
    ctx.fillText('W', 8, cy + 3);
    ctx.textAlign = 'right';
    ctx.fillText('E', W - 8, cy + 3);
    ctx.restore();
    // Bezel ring.
    ctx.strokeStyle = 'rgba(255,210,150,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2 - 3, 0, Math.PI * 2); ctx.stroke();
  }
}
