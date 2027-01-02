/* Mobile & Desktop Fullscreen toggle + gentle Android landscape prompt.
 * Non-intrusive: zero impact on gameplay, controls, or rendering. */

const ASKED_KEY = 'oba_fs_prompt_done';

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

function canFullscreen() {
  return !!(document.fullscreenEnabled || document.documentElement.webkitRequestFullscreen);
}

async function enterFullscreen() {
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' });
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    }
    if (Math.min(screen.width, screen.height) < 640 && screen.orientation?.lock) {
      await screen.orientation.lock('landscape').catch(() => {});
    }
  } catch {}
}

async function exitFullscreen() {
  try {
    if (document.exitFullscreen) await document.exitFullscreen();
    else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
  } catch {}
}

export function initFullscreenUX() {
  if (!canFullscreen()) return;
  document.documentElement.classList.add('fs-can');

  const btn = document.getElementById('fsToggle');
  const ask = document.getElementById('fsAsk');
  const yes = document.getElementById('fsAskYes');
  const no = document.getElementById('fsAskNo');

  const sync = () => {
    const on = isFullscreen();
    document.documentElement.classList.toggle('fs-on', on);
    if (btn) {
      btn.setAttribute('aria-pressed', String(on));
      btn.title = on ? 'Exit fullscreen' : 'Enter fullscreen';
      btn.textContent = on ? '⤓' : '⛶';
    }
    if (on && ask) {
      ask.hidden = true;
      ask.classList.remove('is-on');
    }
  };

  for (const evt of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(evt, sync);
  }
  sync();

  btn?.addEventListener('click', () => {
    if (isFullscreen()) void exitFullscreen();
    else void enterFullscreen();
  });

  const isTouch = matchMedia('(pointer: coarse)').matches;
  const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  if (isTouch && !standalone && !isFullscreen() && ask) {
    let seen = false;
    try { seen = sessionStorage.getItem(ASKED_KEY) === '1'; } catch {}
    if (!seen) {
      try { sessionStorage.setItem(ASKED_KEY, '1'); } catch {}
      setTimeout(() => {
        if (isFullscreen()) return;
        ask.hidden = false;
        requestAnimationFrame(() => ask.classList.add('is-on'));
        setTimeout(() => {
          ask.classList.remove('is-on');
          setTimeout(() => { ask.hidden = true; }, 320);
        }, 10000);
      }, 2200);
    }
  }

  yes?.addEventListener('click', () => {
    ask?.classList.remove('is-on');
    if (ask) ask.hidden = true;
    void enterFullscreen();
  });
  no?.addEventListener('click', () => {
    ask?.classList.remove('is-on');
    if (ask) ask.hidden = true;
  });
}
