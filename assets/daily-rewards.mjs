/* Daily Missions & 7-Day Reward Streak for OnlyBadminton Arena.
 * Persists in localStorage under 'oba_daily_v1'. Zero gameplay/physics side effects. */

const KEY = 'oba_daily_v1';
const STREAK_REWARDS = [45, 65, 90, 115, 150, 195, 290];
const MISSION_TEMPLATES = [
  { id: 'play2', label: 'Play 2 matches', goal: 2, reward: 20 },
  { id: 'smash5', label: 'Hit 5 smashes', goal: 5, reward: 25 },
  { id: 'win2', label: 'Win 2 matches', goal: 2, reward: 30 },
];

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function loadState() {
  const today = todayKey();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && raw.day === today) return raw;
    const prevStreak = raw?.streak || 0;
    const prevClaimed = !!raw?.streakClaimed;
    const nextStreak = prevClaimed ? (prevStreak % 7) : Math.max(0, prevStreak - 1);
    return {
      day: today,
      coins: raw?.coins ?? 25,
      streak: nextStreak,
      streakClaimed: false,
      progress: { play2: 0, smash5: 0, win2: 0 },
      claimed: {},
    };
  } catch {
    return {
      day: today,
      coins: 25,
      streak: 0,
      streakClaimed: false,
      progress: { play2: 0, smash5: 0, win2: 0 },
      claimed: {},
    };
  }
}

class DailyRewards {
  constructor() {
    this.state = loadState();
    this.save();
  }

  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch {}
    this.paintBadge();
  }

  ensureToday() {
    if (this.state.day !== todayKey()) {
      this.state = loadState();
      this.save();
    }
  }

  addProgress(id, amount = 1) {
    this.ensureToday();
    const tpl = MISSION_TEMPLATES.find((m) => m.id === id);
    if (!tpl) return;
    this.state.progress[id] = Math.min(tpl.goal, (this.state.progress[id] || 0) + amount);
    this.save();
  }

  onSmash() {
    this.addProgress('smash5', 1);
  }

  onMatchEnd(won) {
    this.addProgress('play2', 1);
    if (won) this.addProgress('win2', 1);
  }

  claimStreak() {
    this.ensureToday();
    if (this.state.streakClaimed) return false;
    const dayIdx = this.state.streak % 7;
    this.state.coins += STREAK_REWARDS[dayIdx];
    this.state.streak = dayIdx + 1;
    this.state.streakClaimed = true;
    this.save();
    return true;
  }

  claimMission(id) {
    this.ensureToday();
    const tpl = MISSION_TEMPLATES.find((m) => m.id === id);
    if (!tpl || this.state.claimed[id] || (this.state.progress[id] || 0) < tpl.goal) return false;
    this.state.coins += tpl.reward;
    this.state.claimed[id] = true;
    this.save();
    return true;
  }

  hasUnclaimed() {
    if (!this.state.streakClaimed) return true;
    return MISSION_TEMPLATES.some((m) => !this.state.claimed[m.id] && (this.state.progress[m.id] || 0) >= m.goal);
  }

  paintBadge() {
    const dot = document.getElementById('dailyDot');
    if (dot) dot.hidden = !this.hasUnclaimed();
    const bal = document.getElementById('bcCoinsVal');
    if (bal) bal.textContent = String(this.state.coins);
  }

  renderModal() {
    this.ensureToday();
    const el = document.getElementById('bcDailyModal');
    if (!el) return;
    const dayIdx = this.state.streakClaimed ? Math.max(0, (this.state.streak - 1) % 7) : (this.state.streak % 7);
    const streakHtml = STREAK_REWARDS.map((amt, i) => {
      const done = i < this.state.streak;
      const active = !this.state.streakClaimed && i === dayIdx;
      return `<div class="bc-day ${done ? 'is-done' : ''} ${active ? 'is-active' : ''}"><small>D${i + 1}</small><b>+${amt}</b></div>`;
    }).join('');
    const missionsHtml = MISSION_TEMPLATES.map((m) => {
      const val = this.state.progress[m.id] || 0;
      const done = val >= m.goal;
      const claimed = !!this.state.claimed[m.id];
      return `<div class="bc-mission"><div><b>${m.label}</b><small>${val}/${m.goal}</small></div><button type="button" data-claim-mission="${m.id}" ${done && !claimed ? '' : 'disabled'}>${claimed ? 'CLAIMED' : done ? `CLAIM +${m.reward}` : `+${m.reward}`}</button></div>`;
    }).join('');
    el.querySelector('.bc-modal-body').innerHTML = `
      <div class="bc-daily-top"><span>Coins Balance</span><b>✦ ${this.state.coins}</b></div>
      <h3>7-Day Reward Streak</h3>
      <div class="bc-streak-grid">${streakHtml}</div>
      <button type="button" class="bc-primary-btn" id="bcClaimStreak" ${this.state.streakClaimed ? 'disabled' : ''}>${this.state.streakClaimed ? 'COME BACK TOMORROW' : `CLAIM DAY ${dayIdx + 1} (+${STREAK_REWARDS[dayIdx]} COINS)`}</button>
      <h3>Daily Missions</h3>
      <div class="bc-missions">${missionsHtml}</div>
    `;
    el.querySelector('#bcClaimStreak')?.addEventListener('click', () => {
      if (this.claimStreak()) this.renderModal();
    });
    el.querySelectorAll('[data-claim-mission]').forEach((b) => {
      b.addEventListener('click', () => {
        if (this.claimMission(b.dataset.claimMission)) this.renderModal();
      });
    });
  }

  open() {
    this.renderModal();
    const el = document.getElementById('bcDailyModal');
    if (el) el.hidden = false;
  }

  close() {
    const el = document.getElementById('bcDailyModal');
    if (el) el.hidden = true;
  }
}

export const dailyRewards = new DailyRewards();
