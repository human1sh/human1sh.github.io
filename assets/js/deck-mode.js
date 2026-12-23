/* Keyboard (← / →) and touch-swipe navigation for single-screen project decks,
 * plus a matching "Figures ↓" button at the bottom of #ev-canonical-section.
 */
(function () {
  'use strict';

  function init() {
    var prev = document.getElementById('btn-prev');
    var next = document.getElementById('btn-next');
    var story = document.getElementById('story');
    var nav = document.querySelector('.deck-nav');
    var evSec = document.getElementById('ev-canonical-section');
    var gallery = document.getElementById('gallery-s');

    if (prev && next && story) {
      if (nav && !document.querySelector('.deck-key-hint')) {
        var hint = document.createElement('span');
        hint.className = 'deck-key-hint';
        hint.textContent = 'Use ← / → keys, swipe, or stage tabs above';
        nav.parentNode.insertBefore(hint, nav.nextSibling);
      }

      document.addEventListener('keydown', function (e) {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
        var r = story.getBoundingClientRect();
        if (r.bottom < 80 || r.top > window.innerHeight - 80) return;
        if (e.key === 'ArrowLeft' && !prev.disabled) {
          e.preventDefault();
          prev.click();
        } else if (e.key === 'ArrowRight' && !next.disabled) {
          e.preventDefault();
          next.click();
        }
      });

      var sx = 0, sy = 0;
      story.addEventListener('touchstart', function (e) {
        if (!e.touches || !e.touches.length) return;
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }, { passive: true });
      story.addEventListener('touchend', function (e) {
        if (!e.changedTouches || !e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - sx;
        var dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0 && !next.disabled) next.click();
          else if (dx > 0 && !prev.disabled) prev.click();
        }
      }, { passive: true });
    }

    // Add matching right-aligned "Figures ↓" button at the bottom of Technical Reference
    if (evSec && gallery && !evSec.querySelector('.ev-ref-actions')) {
      var actions = document.createElement('div');
      actions.className = 'ev-ref-actions';
      var btn = document.createElement('a');
      btn.className = 'ev-ref-btn';
      btn.href = '#gallery-s';
      btn.textContent = 'Figures ↓';
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        gallery.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      actions.appendChild(btn);
      evSec.appendChild(actions);
    }

    // Dynamically lock LHS #stage-hud legend title vertically beside RHS h2 on ANY viewport size
    var stageSvg = document.querySelector('.stage > svg');
    var deckBody = document.querySelector('.deck-body');
    var alignBusy = false;
    function alignStageHud() {
      if (alignBusy || !stageSvg || !deckBody) return;
      if (window.innerWidth <= 900) return;
      var hud = stageSvg.querySelector('#stage-hud');
      var hudText = hud ? hud.querySelector('text') : null;
      var h = deckBody.querySelector('.step.on h2, .step.on h3');
      if (!hud || !hudText || !h) return;
      var ctm = stageSvg.getScreenCTM();
      var scaleY = (ctm && ctm.d) ? ctm.d : 1;
      var cur = parseFloat(hud.dataset.hudTy || '0') || 0;
      var dyPx = h.getBoundingClientRect().top - hudText.getBoundingClientRect().top;
      if (Math.abs(dyPx) < 1) return;
      var next = cur + dyPx / scaleY;
      alignBusy = true;
      hud.dataset.hudTy = next.toFixed(2);
      hud.setAttribute('transform', 'translate(0, ' + next.toFixed(2) + ')');
      alignBusy = false;
    }
    if (stageSvg && deckBody) {
      var mo = new MutationObserver(function () {
        if (!alignBusy) requestAnimationFrame(alignStageHud);
      });
      mo.observe(stageSvg, { childList: true });
      mo.observe(deckBody, { attributes: true, subtree: true, attributeFilter: ['class'] });
      window.addEventListener('resize', function () { requestAnimationFrame(alignStageHud); });
      setTimeout(alignStageHud, 60);
      setTimeout(alignStageHud, 250);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
