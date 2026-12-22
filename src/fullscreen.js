// Fullscreen: every [data-fs-toggle] button and Alt+Enter. Safari still uses the prefixed names.
import { sfx } from './sfx.js';

const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

function syncButtons() {
  const label = isFullscreen() ? 'Exit Fullscreen (Esc / Alt+Enter)' : 'Enter Fullscreen (Alt+Enter)';
  for (const button of document.querySelectorAll('[data-fs-toggle]')) {
    button.title = label;
    button.setAttribute('aria-label', label);
    button.classList.toggle('active', isFullscreen());
  }
}

/** `onBlocked` is called when the browser refuses. */
export function bindFullscreen(onBlocked) {
  const toggle = async () => {
    sfx.select();
    const page = document.documentElement;
    try {
      if (isFullscreen()) await (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
      else await (page.requestFullscreen ?? page.webkitRequestFullscreen).call(page);
    } catch {
      onBlocked();
    }
  };
  document.querySelectorAll('[data-fs-toggle]').forEach((button) => button.addEventListener('click', toggle));
  window.addEventListener('keydown', (e) => {
    if (!e.altKey || e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) toggle();
  });
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, syncButtons);
  syncButtons();
}
