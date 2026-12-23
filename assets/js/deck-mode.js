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

    // Dynamically lock LHS #stage-hud / .hud-sync legend title beside RHS h2 on ANY viewport size
    // AND wrap wide bottom SVG caption lines strictly inside the 552px HUD box width at matching font size.
    var stageSvg = document.querySelector('.stage > svg');
    var deckBody = document.querySelector('.deck-body');
    var alignBusy = false;
    function wrapBottomSvgCaptions() {
      if (!stageSvg) return;
      var texts = stageSvg.querySelectorAll('text');
      for (var i = 0; i < texts.length; i++) {
        var el = texts[i];
        if (el.closest('#stage-hud, .hud-sync')) continue;
        if (el.dataset.wrapped === '1') continue;
        var y = parseFloat(el.getAttribute('y') || '0');
        var anchor = el.getAttribute('text-anchor');
        if (y < 420 || anchor !== 'middle') continue;
        var raw = (el.textContent || '').trim();
        if (!raw) continue;
        el.setAttribute('font-size', '15');
        if (raw.length <= 54) { el.dataset.wrapped = '1'; continue; }
        var words = raw.split(/\s+/);
        var lines = [];
        var line = '';
        for (var w = 0; w < words.length; w++) {
          var cand = line ? (line + ' ' + words[w]) : words[w];
          if (cand.length > 54 && line) { lines.push(line); line = words[w]; }
          else { line = cand; }
        }
        if (line) lines.push(line);
        if (lines.length <= 1) { el.dataset.wrapped = '1'; continue; }
        var x = el.getAttribute('x') || '300';
        el.textContent = '';
        for (var k = 0; k < lines.length; k++) {
          var ts = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
          ts.setAttribute('x', x);
          if (k > 0) ts.setAttribute('dy', '21');
          ts.textContent = lines[k];
          el.appendChild(ts);
        }
        el.dataset.wrapped = '1';
      }
    }
    function alignOneHud(hud, h, scaleY) {
      var hudText = hud ? hud.querySelector('text') : null;
      if (!hud || !hudText || !h) return;
      var cur = parseFloat(hud.dataset.hudTy || '0') || 0;
      var dyPx = h.getBoundingClientRect().top - hudText.getBoundingClientRect().top;
      if (Math.abs(dyPx) < 1) return;
      var next = cur + dyPx / scaleY;
      hud.dataset.hudTy = next.toFixed(2);
      hud.setAttribute('transform', 'translate(0, ' + next.toFixed(2) + ')');
    }
    function alignStageHud() {
      if (alignBusy || !stageSvg || !deckBody) return;
      if (window.innerWidth <= 900) return;
      var h = deckBody.querySelector('.step.on h2, .step.on h3');
      if (!h) return;
      var ctm = stageSvg.getScreenCTM();
      var scaleY = (ctm && ctm.d) ? ctm.d : 1;
      var huds = stageSvg.querySelectorAll('#stage-hud, .hud-sync');
      alignBusy = true;
      for (var i = 0; i < huds.length; i++) {
        var op = parseFloat(getComputedStyle(huds[i]).opacity || '1');
        if (op < 0.05) continue;
        alignOneHud(huds[i], h, scaleY);
      }
      wrapBottomSvgCaptions();
      alignBusy = false;
    }
    if (stageSvg && deckBody) {
      var mo = new MutationObserver(function () {
        if (!alignBusy) requestAnimationFrame(alignStageHud);
      });
      mo.observe(stageSvg, { childList: true });
      var staticHuds = stageSvg.querySelectorAll('.hud-sync');
      for (var s = 0; s < staticHuds.length; s++) {
        mo.observe(staticHuds[s], { attributes: true, attributeFilter: ['opacity'] });
      }
      var vLayer = stageSvg.querySelector('#v-anim-layer');
      if (vLayer) mo.observe(vLayer, { childList: true });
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
