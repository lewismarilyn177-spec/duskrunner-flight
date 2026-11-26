// gauges.js — a drawn analog instrument panel: round gauges with real needles,
// a pitching/rolling artificial horizon, throttle arc and fuel ribbon. The
// panel is a single 2D canvas shown in the cockpit view; every needle is
// driven by live flight state each frame.
const TAU = Math.PI * 2;

function drawGaugeFace(ctx, x, y, r, label) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  g.addColorStop(0, '#3a3327');
  g.addColorStop(0.75, '#1d1a14');
  g.addColorStop(1, '#0c0a08');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#b89b6a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#e8d9b0';
  ctx.font = '10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.62);
}

function needle(ctx, x, y, r, ang, color, width, tail = 0.18) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(ang) * r * tail, y - Math.sin(ang) * r * tail);
  ctx.lineTo(x + Math.cos(ang) * r * 0.86, y + Math.sin(ang) * r * 0.86);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, width * 0.9, 0, TAU); ctx.fill();
}

function ticks(ctx, x, y, r, from, to, n, majorEvery) {
  ctx.strokeStyle = '#d8c9a0';
  ctx.font = '9px monospace';
  ctx.fillStyle = '#c9b78a';
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const ang = from + (to - from) * t;
    const major = i % majorEvery === 0;
    const len = major ? 9 : 5;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * (r - 4), y + Math.sin(ang) * (r - 4));
    ctx.lineTo(x + Math.cos(ang) * (r - 4 - len), y + Math.sin(ang) * (r - 4 - len));
    ctx.stroke();
  }
}

export class Gauges {
  constructor(doc) {
    this.canvas = doc.getElementById('gauges');
    this.ctx = this.canvas.getContext('2d');
    this.dial = doc.getElementById('fuel-dial');
    this.dctx = this.dial.getContext('2d');
    this.sm = {};          // eased needle state, so needles sweep instead of snap
    this.visible = false;
  }

  // Round fuel dial, always drawn: the one instrument that lives outside the cockpit.
  drawFuelDial(s) {
    const ctx = this.dctx;
    const W = this.dial.width, H = this.dial.height;
    const cx = W / 2, cy = H / 2, R = W / 2 - 6;
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.2, cx, cy, R);
    g.addColorStop(0, '#3a3327'); g.addColorStop(1, '#0c0a08');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b89b6a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    ctx.strokeStyle = '#403728'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(cx, cy, R - 12, a0, a1); ctx.stroke();
    const f = Math.max(0, Math.min(1, s.fuelFrac));
    ctx.strokeStyle = f < 0.22 ? '#ff5a3a' : f < 0.45 ? '#ffb347' : '#7fd48a';
    ctx.beginPath(); ctx.arc(cx, cy, R - 12, a0, a0 + (a1 - a0) * f); ctx.stroke();
    needle(ctx, cx, cy, R - 20, a0 + (a1 - a0) * f, '#ffcf70', 3);
    ctx.fillStyle = '#e8d9b0'; ctx.textAlign = 'center';
    ctx.font = '10px monospace';
    ctx.fillText('FUEL', cx, cy + R * 0.42);
    ctx.font = '700 13px monospace';
    ctx.fillText(`${Math.round(f * 100)}%`, cx, cy + 4);
  }

  setVisible(v) {
    this.visible = v;
    this.canvas.style.display = v ? 'block' : 'none';
  }

  // s: {spdKt, altFt, hdg, thr, vsFpm, roll, pitch, fuelFrac, dmg}
  update(s) {
    // Ease every needle toward its target so the panel reads as a live instrument.
    const ease = (k, v) => (this.sm[k] = this.sm[k] === undefined ? v : this.sm[k] + (v - this.sm[k]) * 0.2);
    s = {
      ...s,
      spdKt: ease('spd', s.spdKt), altFt: ease('alt', s.altFt), hdg: s.hdg,
      thr: ease('thr', s.thr), fuelFrac: ease('fuel', s.fuelFrac), dmg: s.dmg,
      roll: s.roll, pitch: s.pitch, vsFpm: s.vsFpm,
    };
    this.drawFuelDial(s);
    if (!this.visible) return;
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);
    // Panel backdrop: a soft dark board with a warm top light.
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(24,20,14,0.85)');
    bg.addColorStop(1, 'rgba(10,9,7,0.92)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(6, 4, W - 12, H - 8, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(184,155,106,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const R = 52;
    const cy = 78;

    // --- Airspeed indicator (0–200 kt, sweep from 135° to 405°). ---
    let x = 86, y = cy;
    drawGaugeFace(ctx, x, y, R, 'AIRSPEED');
    ticks(ctx, x, y, R, Math.PI * 0.75, Math.PI * 2.25, 10, 2);
    ctx.fillStyle = '#e8d9b0';
    for (let i = 0; i <= 5; i++) {
      const ang = Math.PI * 0.75 + (Math.PI * 1.5) * (i / 5);
      ctx.fillText(String(i * 40), x + Math.cos(ang) * (R - 24), y + Math.sin(ang) * (R - 24) + 3);
    }
    const spdT = Math.min(s.spdKt, 200) / 200;
    needle(ctx, x, y, R - 10, Math.PI * 0.75 + Math.PI * 1.5 * spdT, '#ffb347', 3.5);

    // --- Altimeter: needle per 100 ft, sub-dial marker per 1000. ---
    x = 86 + (R + 24) * 2 + 4; y = cy;
    drawGaugeFace(ctx, x, y, R, 'ALTITUDE ×100FT');
    ticks(ctx, x, y, R, -Math.PI / 2, Math.PI * 1.5, 10, 1);
    ctx.fillStyle = '#e8d9b0';
    for (let i = 0; i <= 9; i++) {
      const ang = -Math.PI / 2 + TAU * (i / 10);
      ctx.fillText(String(i), x + Math.cos(ang) * (R - 22), y + Math.sin(ang) * (R - 22) + 3);
    }
    const altT = (Math.max(0, s.altFt) % 1000) / 1000;
    needle(ctx, x, y, R - 12, -Math.PI / 2 + TAU * altT, '#ffb347', 3.5);
    const altK = Math.max(0, s.altFt) / 10000;
    needle(ctx, x, y, R * 0.45, -Math.PI / 2 + TAU * (altK % 1), '#e8d9b0', 4.5);

    // --- Artificial horizon: sky/ground card rotating with roll, offset by pitch. ---
    x = 86 + (R + 24) + 2; y = cy;
    drawGaugeFace(ctx, x, y, R, 'HORIZON');
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R - 8, 0, TAU); ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(-s.roll);
    const pitchOff = Math.max(-R, Math.min(R, (s.pitch / 0.7) * R * 0.8));
    ctx.translate(0, pitchOff);
    ctx.fillStyle = '#6fa8d8';
    ctx.fillRect(-R * 1.6, -R * 2.2, R * 3.2, R * 2.2);
    ctx.fillStyle = '#8a6a44';
    ctx.fillRect(-R * 1.6, 0, R * 3.2, R * 2.2);
    ctx.strokeStyle = '#f2e8d0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-R * 1.6, 0); ctx.lineTo(R * 1.6, 0); ctx.stroke();
    // pitch ladder
    ctx.lineWidth = 1.5;
    for (const p of [-0.35, -0.175, 0.175, 0.35]) {
      const yy = -(p / 0.7) * R * 0.8;
      ctx.beginPath(); ctx.moveTo(-16, yy); ctx.lineTo(16, yy); ctx.stroke();
    }
    ctx.restore();
    // fixed aircraft symbol
    ctx.strokeStyle = '#ffcf70'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 26, y); ctx.lineTo(x - 8, y); ctx.lineTo(x - 3, y + 5);
    ctx.moveTo(x + 26, y); ctx.lineTo(x + 8, y); ctx.lineTo(x + 3, y + 5);
    ctx.stroke();

    // --- Engine: throttle arc gauge. ---
    x = 86 + (R + 24) * 3 + 6; y = cy;
    drawGaugeFace(ctx, x, y, R, 'THROTTLE');
    ctx.strokeStyle = '#5a4c38'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(x, y, R - 16, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
    ctx.strokeStyle = s.thr > 0.9 ? '#ff6a4a' : '#ffb347';
    ctx.beginPath(); ctx.arc(x, y, R - 16, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * s.thr); ctx.stroke();
    ctx.fillStyle = '#ffe9c0';
    ctx.font = '700 16px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(s.thr * 100)}%`, x, y + 2);
    ctx.font = '9px monospace';
    ctx.fillText('RPM', x, y + 18);

    // --- Fuel ribbon + damage lamp strip on the right. ---
    const fx = 86 + (R + 24) * 4 + 8;
    const fh = R * 1.7;
    ctx.fillStyle = '#14110c';
    ctx.beginPath(); ctx.roundRect(fx, cy - fh / 2, 26, fh, 6); ctx.fill();
    ctx.strokeStyle = '#b89b6a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(fx, cy - fh / 2, 26, fh, 6); ctx.stroke();
    const ff = Math.max(0, Math.min(1, s.fuelFrac));
    ctx.fillStyle = ff < 0.22 ? '#ff5a3a' : ff < 0.45 ? '#ffb347' : '#7fd48a';
    ctx.beginPath(); ctx.roundRect(fx + 3, cy + fh / 2 - 3 - (fh - 6) * ff, 20, (fh - 6) * ff, 4); ctx.fill();
    ctx.fillStyle = '#e8d9b0'; ctx.font = '10px monospace';
    ctx.fillText('FUEL', fx + 13, cy + fh / 2 + 16);
    // damage lamp
    const lampC = s.dmg >= 50 ? '#ff4020' : s.dmg > 0 ? '#ffb347' : '#2c2a24';
    ctx.fillStyle = lampC;
    ctx.beginPath(); ctx.arc(fx + 13, cy - fh / 2 - 18, 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b89b6a';
    ctx.beginPath(); ctx.arc(fx + 13, cy - fh / 2 - 18, 8, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#e8d9b0';
    ctx.fillText('ENG', fx + 13, cy - fh / 2 - 32);

    // --- Compass strip along the bottom. ---
    ctx.fillStyle = 'rgba(232,217,176,0.85)';
    ctx.font = '11px monospace';
    const hdg = ((Math.round(s.hdg) % 360) + 360) % 360;
    ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°  ·  V/S ${s.vsFpm >= 0 ? '+' : ''}${s.vsFpm} FPM`,
      W / 2, H - 12);
  }
}
