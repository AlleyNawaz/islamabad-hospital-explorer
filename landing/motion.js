/**
 * Single Motion Controller for Architectural Atlas.
 *
 * Honors prefers-reduced-motion, exposes a unified Pause/Resume motion toggle
 * synchronized across the Hero and Interactive Atlas Exhibit, and reveals
 * the 4-stage technical workflow connectors once on scroll entry without ever
 * hiding readable content.
 */

export function createMotionController(options = {}) {
  const { onChange } = options;
  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let userOverride = null; // null | 'reduced' | 'full'

  function isReduced() {
    if (userOverride === 'reduced') return true;
    if (userOverride === 'full') return false;
    return mediaQuery.matches;
  }

  function syncDom() {
    const reduced = isReduced();
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';

    const toggleButtons = document.querySelectorAll('[data-motion-toggle]');
    for (const btn of toggleButtons) {
      btn.setAttribute('aria-pressed', reduced ? 'true' : 'false');
      btn.textContent = reduced ? 'Resume motion' : 'Pause motion';
    }

    const statusEl = document.getElementById('motion-live-status');
    if (statusEl) {
      statusEl.textContent = reduced ? 'Motion paused' : 'Motion enabled';
    }

    if (typeof onChange === 'function') {
      onChange(reduced);
    }
  }

  function toggle() {
    userOverride = isReduced() ? 'full' : 'reduced';
    syncDom();
  }

  function handleMediaChange() {
    if (userOverride === null) {
      syncDom();
    }
  }

  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', handleMediaChange);
  }

  const toggleButtons = document.querySelectorAll('[data-motion-toggle]');
  for (const btn of toggleButtons) {
    btn.addEventListener('click', toggle);
  }

  // Reveal workflow connectors once on entry (never hides step text)
  const pipelineEl = document.getElementById('workflow-pipeline');
  let pipelineObserver = null;
  if (pipelineEl) {
    if (isReduced() || typeof IntersectionObserver === 'undefined') {
      pipelineEl.classList.add('is-revealed');
    } else {
      pipelineObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              pipelineEl.classList.add('is-revealed');
              pipelineObserver.disconnect();
              break;
            }
          }
        },
        { threshold: 0.25 }
      );
      pipelineObserver.observe(pipelineEl);
    }
  }

  syncDom();

  return {
    isReduced,
    toggle,
    dispose() {
      if (typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', handleMediaChange);
      }
      if (pipelineObserver) pipelineObserver.disconnect();
    }
  };
}
