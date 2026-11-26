// hud.js — DOM heads-up display: altitude, speed, heading tape, V/S, throttle,
// fuel, damage, mission goal and progress.
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export class Hud {
  constructor(doc) {
    this.doc = doc;
    this.el = {
      alt: doc.getElementById('alt-box'),
      spd: doc.getElementById('spd-box'),
      vsi: doc.getElementById('vsi-box'),
      hdgRead: doc.getElementById('hdg-readout'),
      hdgStrip: doc.getElementById('hdg-strip'),
      goal: doc.getElementById('goal-box'),
      prog: doc.getElementById('prog-box'),
      score: doc.getElementById('score-box'),
      fuel: doc.getElementById('fuel-box'),
      dmg: doc.getElementById('dmg-box'),
      thr: doc.getElementById('throttle-box'),
      msg: doc.getElementById('msg'),
      help: doc.getElementById('help-card'),
    };
    // Build a 720-degree heading tape (two wraps) so it can scroll freely.
    let html = '';
    for (let w = 0; w < 2; w++) {
      for (let d = 0; d < 360; d += 10) {
        const label = d % 90 === 0 ? CARDINALS[d / 45] : (d < 100 ? '0' + d : '' + d);
        html += `<span style="display:inline-block;width:40px;text-align:center">${label}</span>`;
      }
    }
    this.el.hdgStrip.innerHTML = html;
  }

  message(text, ttl = 0) {
    this.el.msg.textContent = text;
    if (ttl > 0) {
      clearTimeout(this._msgTimer);
      this._msgTimer = setTimeout(() => { this.el.msg.textContent = ''; }, ttl * 1000);
    }
  }

  help() {
    const h = this.el.help;
    h.style.display = h.style.display === 'none' ? 'block' : 'none';
    clearTimeout(this._helpTimer);
    if (h.style.display === 'block') {
      this._helpTimer = setTimeout(() => { h.style.display = 'none'; }, 6000);
    }
  }

  update(s, cond, mission, rings, objective, progress) {
    this.el.alt.textContent = `ALT ${String(Math.max(0, s.alt)).padStart(4, '0')} FT`;
    this.el.spd.textContent = `SPD ${String(s.spd).padStart(3, '0')} KT`;
    const vs = s.vs || 0;
    const vstr = vs > 0 ? `+${vs}` : `${vs}`;
    this.el.vsi.textContent = `V/S ${vstr} FPM`;
    const hdg = s.hdg;
    this.el.hdgRead.textContent = `HDG ${String(hdg).padStart(3, '0')}° ${CARDINALS[Math.round(hdg / 45) % 8]}`;
    // Scroll tape: each 10° tick is 40px; centre of the 260px window.
    this.el.hdgStrip.style.transform = `translateX(${130 - hdg * 4 - 1440 * (hdg > 180 ? 1 : 0)}px)`;
    this.el.goal.textContent = mission ? objective : '';
    this.el.prog.textContent = mission ? `${mission.name} · ${progress}` : '';
    this.el.score.textContent = `SCORE ${s.score}`;
    const fuel = Math.max(0, Math.ceil(cond.fuel));
    this.el.fuel.textContent = `FUEL ${fuel}s`;
    this.el.fuel.style.color = fuel < 35 ? '#ff9a6a' : '#ffd98a';
    const dmg = Math.round(cond.damage);
    this.el.dmg.textContent = cond.engineOut ? 'ENG OUT' : `DMG ${dmg}%`;
    this.el.dmg.style.color = dmg >= 50 ? '#ff6a5a' : dmg > 0 ? '#ffd98a' : '#9fdcff';
    this.el.thr.textContent = `THR ${Math.round(s.thr !== undefined ? s.thr * 100 : 65)}%`;
  }
}
