/* Pro Career OVR Rating (65-99) across 4 athlete attributes:
 * Power, Control, Speed, Stamina + Training Points earned every 3 matches. */

const KEY = 'oba_ovr_v1';
const STATS = [
  { id: 'power', label: 'Power', desc: 'Smash peak & punch' },
  { id: 'control', label: 'Control', desc: 'Net & drop precision' },
  { id: 'speed', label: 'Speed', desc: 'Court recovery pace' },
  { id: 'stamina', label: 'Stamina', desc: 'Long rally endurance' },
];

function loadOVR() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && raw.stats) return raw;
  } catch {}
  return {
    matches: 0,
    wins: 0,
    trainPoints: 1,
    stats: { power: 65, control: 65, speed: 65, stamina: 65 },
  };
}

class CareerOVR {
  constructor() {
    this.state = loadOVR();
    this.save();
  }

  get ovr() {
    const s = this.state.stats;
    return Math.min(99, Math.round((s.power + s.control + s.speed + s.stamina) / 4));
  }

  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch {}
    this.paintBadge();
  }

  onMatchEnd(won) {
    this.state.matches += 1;
    if (won) this.state.wins += 1;
    if (this.state.matches % 3 === 0) {
      this.state.trainPoints += 1;
    }
    this.save();
  }

  upgrade(statId) {
    if (this.state.trainPoints <= 0) return false;
    const cur = this.state.stats[statId];
    if (cur == null || cur >= 99) return false;
    this.state.stats[statId] = Math.min(99, cur + 2);
    this.state.trainPoints -= 1;
    this.save();
    return true;
  }

  paintBadge() {
    const badge = document.getElementById('bcOvrVal');
    if (badge) badge.textContent = `${this.ovr} OVR`;
  }

  renderModal() {
    const el = document.getElementById('bcOvrModal');
    if (!el) return;
    const nextTrainIn = 3 - (this.state.matches % 3);
    const rows = STATS.map((st) => {
      const val = this.state.stats[st.id];
      const pct = Math.round(((val - 60) / 39) * 100);
      return `<div class="bc-stat-row">
        <div><b>${st.label}</b><small>${st.desc}</small></div>
        <div class="bc-stat-bar"><i style="width:${pct}%"></i></div>
        <strong>${val}</strong>
        <button type="button" data-train-stat="${st.id}" ${this.state.trainPoints > 0 && val < 99 ? '' : 'disabled'}>+2</button>
      </div>`;
    }).join('');
    el.querySelector('.bc-modal-body').innerHTML = `
      <div class="bc-ovr-hero"><span class="bc-ovr-num">${this.ovr}</span><div><b>OVERALL RATING</b><small>${this.state.matches} matches · ${this.state.wins} wins</small></div></div>
      <div class="bc-train-banner">Training Points: <b>${this.state.trainPoints}</b> · Next in ${nextTrainIn} match${nextTrainIn === 1 ? '' : 'es'}</div>
      <div class="bc-stat-list">${rows}</div>
    `;
    el.querySelectorAll('[data-train-stat]').forEach((b) => {
      b.addEventListener('click', () => {
        if (this.upgrade(b.dataset.trainStat)) this.renderModal();
      });
    });
  }

  open() {
    this.renderModal();
    const el = document.getElementById('bcOvrModal');
    if (el) el.hidden = false;
  }

  close() {
    const el = document.getElementById('bcOvrModal');
    if (el) el.hidden = true;
  }
}

export const careerOVR = new CareerOVR();
