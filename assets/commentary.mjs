/* Original Broadcast Commentary & Umpire Callout engine for OnlyBadminton Arena.
 * Zero physics/gameplay impact — pure event-driven visual lower-third toast & momentum state. */

const LINES = {
  smash: [
    'Thunderous smash! Pure power!',
    'Straight through the defence!',
    'Unstoppable bullet down the court!',
    'Perfect contact — massive smash!',
    'Too fast to read!',
  ],
  net: [
    'Razor-tight at the tape!',
    'Silk-soft hands at the net!',
    'Deadly hairpin touch!',
    'Just kissed the net cord!',
  ],
  dive: [
    'Full-stretch dive! Still alive!',
    'Incredible court coverage!',
    'Off the floor and back in play!',
  ],
  defence: [
    'Brick-wall defence!',
    'How did that come back?!',
    'Brilliant block under pressure!',
  ],
  rally: [
    'Electric rally! Listen to this arena!',
    'Breathless badminton from both sides!',
    'Tenacity personified — huge exchange!',
  ],
  streak: [
    'Point after point — total control!',
    'Running hot right now!',
    'Unanswered run on centre court!',
  ],
  turn: [
    'The momentum has swung!',
    'Huge answer — streak snapped!',
  ],
  gamePoint: [
    'Game point. Big serve coming.',
    'One point away from taking the game.',
  ],
  matchPoint: [
    'Match point! Tension on centre court.',
    'One rally from victory!',
  ],
  saved: [
    'Saved it! We play on!',
    'Ice in the veins — still alive!',
  ],
  level: [
    'All square! Nothing separates them.',
    'Deadlocked — who blinks first?',
  ],
  serviceOver: [
    'Service over.',
  ],
  loveAll: [
    'Love all. Play!',
  ],
  interval: [
    'Mid-game interval — catch a breath.',
  ],
  changeEnds: [
    'Change ends for the final push!',
  ],
  game: [
    'Game taken! Clinical finish.',
    'That is how you close out a game.',
  ],
  decider: [
    'One game all — we are going the distance!',
  ],
  match: [
    'Game, match, and the roar of centre court!',
    'What a performance from start to finish!',
  ],
  out: [
    'Long — drifted out.',
    'Just wide of the line.',
  ],
  fault: [
    'Caught the net.',
    'Just short of the tape.',
  ],
};

const TAGS = {
  smash: ['SMASH', 'gold'],
  net: ['NET TOUCH', 'emerald'],
  dive: ['DIVE SAVE', 'cyan'],
  defence: ['DEFENCE', 'cyan'],
  rally: ['MEGA RALLY', 'gold'],
  streak: ['HOT STREAK', 'emerald'],
  turn: ['MOMENTUM', 'gold'],
  gamePoint: ['GAME POINT', 'amber'],
  matchPoint: ['MATCH POINT', 'red'],
  saved: ['SAVED', 'emerald'],
  level: ['LEVEL', 'cyan'],
  serviceOver: ['UMPIRE', 'slate'],
  loveAll: ['UMPIRE', 'emerald'],
  interval: ['INTERVAL', 'amber'],
  changeEnds: ['ENDS', 'amber'],
  game: ['GAME', 'gold'],
  decider: ['DECIDER', 'red'],
  match: ['MATCH', 'gold'],
  out: ['OUT', 'slate'],
  fault: ['FAULT', 'slate'],
};

class CommentaryEngine {
  constructor() {
    this.bags = new Map();
    this.lastLine = '';
    this.lastAt = -99;
    this.lastBig = null;
    this.run = { side: null, count: 0 };
    this.told = new Set();
    this.hideTimer = null;
    try { this.enabled = localStorage.getItem('oba_commentary_on') !== '0'; } catch { this.enabled = true; }
  }

  setEnabled(on) {
    this.enabled = !!on;
    try { localStorage.setItem('oba_commentary_on', this.enabled ? '1' : '0'); } catch {}
    if (!this.enabled) this.hide();
  }

  reset() {
    this.lastAt = -99;
    this.lastBig = null;
    this.run = { side: null, count: 0 };
    this.told.clear();
    this.hide();
  }

  pick(topic) {
    const pool = LINES[topic];
    if (!pool?.length) return '';
    let bag = this.bags.get(topic);
    if (!bag?.length) {
      bag = [...pool];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.length > 1 && bag[bag.length - 1] === this.lastLine) {
        bag.unshift(bag.pop());
      }
      this.bags.set(topic, bag);
    }
    const line = bag.pop();
    this.lastLine = line;
    return line;
  }

  el() {
    return document.getElementById('bcCommentary');
  }

  show(topic, customText = null, durationMs = 2400) {
    if (!this.enabled) return;
    const el = this.el();
    if (!el) return;
    const [label, tone] = TAGS[topic] || ['LIVE', 'emerald'];
    const text = customText || this.pick(topic);
    if (!text) return;
    const tagEl = el.querySelector('.bc-comm-tag');
    const txtEl = el.querySelector('.bc-comm-text');
    if (tagEl) tagEl.textContent = label;
    if (txtEl) txtEl.textContent = text;
    el.dataset.tone = tone;
    el.hidden = false;
    el.classList.remove('is-in');
    void el.offsetWidth;
    el.classList.add('is-in');
    this.lastAt = performance.now() / 1000;
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.hide(), durationMs);
  }

  hide() {
    const el = this.el();
    if (!el) return;
    el.classList.remove('is-in');
    el.hidden = true;
  }

  onMatchStart() {
    this.reset();
    this.show('loveAll', 'Love all. Play!', 2200);
  }

  onHit({ side, shot, speedKmh = 0, diving = false }) {
    const now = performance.now() / 1000;
    const prevBig = this.lastBig;
    this.lastBig = null;
    if (shot === 'smash' && speedKmh >= 240) {
      this.lastBig = { side, topic: 'smash' };
    } else if (shot === 'net') {
      this.lastBig = { side, topic: 'net' };
    }
    if (now - this.lastAt < 5.2) return;
    if (prevBig?.topic === 'smash' && prevBig.side !== side) {
      this.show(diving ? 'dive' : 'defence', null, 2000);
    } else if (diving) {
      this.show('dive', null, 1900);
    } else if (this.lastBig?.topic === 'smash' && speedKmh >= 290) {
      this.show('smash', `${speedKmh} km/h thunderbolt!`, 2000);
    }
  }

  onPoint({ winner, reason = '', previousServer, server, points, gamesWon, gameComplete, matchComplete, gamePoint, matchPoint, interval, changeEnds, rally = 0, prevGamePoint = false }) {
    const brokeStreak = this.run.side !== null && this.run.side !== winner && this.run.count >= 4;
    this.run = {
      side: winner,
      count: this.run.side === winner ? this.run.count + 1 : 1,
    };

    if (matchComplete) {
      this.show('match', null, 3400);
      return;
    }
    if (gameComplete) {
      this.told.clear();
      this.run = { side: null, count: 0 };
      const topic = gamesWon[0] === gamesWon[1] ? 'decider' : 'game';
      this.show(topic, null, 2800);
      return;
    }
    if (changeEnds) {
      this.show('changeEnds', null, 2600);
      return;
    }
    if (interval) {
      this.show('interval', null, 2600);
      return;
    }
    if (matchPoint && !this.told.has('mp' + winner)) {
      this.told.add('mp' + winner);
      this.show('matchPoint', null, 2800);
      return;
    }
    if (gamePoint && !this.told.has('gp' + winner)) {
      this.told.add('gp' + winner);
      this.show('gamePoint', null, 2600);
      return;
    }
    if (prevGamePoint) {
      this.show('saved', null, 2200);
      return;
    }
    if (rally >= 14) {
      this.show('rally', `${rally}-shot rally! ${this.pick('rally')}`, 2500);
      return;
    }
    if (brokeStreak) {
      this.show('turn', null, 2200);
      return;
    }
    if (this.run.count >= 4 && this.run.count % 2 === 0) {
      this.show('streak', `${this.run.count} points in a row!`, 2200);
      return;
    }
    if (points[0] === points[1] && points[0] >= 18) {
      this.show('level', `${points[0]} all — pressure peaks!`, 2200);
      return;
    }
    if (previousServer !== server) {
      const sPts = server === 0 ? points[0] : points[1];
      const rPts = server === 0 ? points[1] : points[0];
      this.show('serviceOver', `Service over · ${sPts}–${rPts}`, 1900);
      return;
    }
    const rLow = String(reason).toLowerCase();
    if (rLow.includes('out')) {
      this.show('out', null, 1800);
    } else if (rLow.includes('net') || rLow.includes('fault')) {
      this.show('fault', null, 1800);
    }
  }
}

export const commentary = new CommentaryEngine();
