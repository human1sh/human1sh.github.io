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
      var texts = [];
      var all = stageSvg.querySelectorAll('text');
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (el.closest('#stage-hud, .hud-sync')) continue;
        var y = parseFloat(el.getAttribute('y') || '0');
        if (y >= 420 && el.getAttribute('text-anchor') === 'middle') {
          texts.push({ el: el, y: y });
        }
      }
      // Sort top-to-bottom so wrapped multi-line captions push lower siblings down cleanly
      texts.sort(function (a, b) { return a.y - b.y; });
      var pushDown = 0;
      for (var j = 0; j < texts.length; j++) {
        var item = texts[j];
        var tEl = item.el;
        if (pushDown > 0 && tEl.dataset.pushed !== '1') {
          tEl.setAttribute('y', String((item.y + pushDown).toFixed(1)));
          tEl.dataset.pushed = '1';
        }
        if (tEl.dataset.wrapped === '1') continue;
        var raw = (tEl.textContent || '').trim();
        if (!raw) continue;
        tEl.setAttribute('font-size', '14.5');
        if (raw.length <= 54) { tEl.dataset.wrapped = '1'; continue; }
        var words = raw.split(/\s+/);
        var lines = [];
        var line = '';
        for (var w = 0; w < words.length; w++) {
          var cand = line ? (line + ' ' + words[w]) : words[w];
          if (cand.length > 54 && line) { lines.push(line); line = words[w]; }
          else { line = cand; }
        }
        if (line) lines.push(line);
        if (lines.length <= 1) { tEl.dataset.wrapped = '1'; continue; }
        var x = tEl.getAttribute('x') || '300';
        tEl.textContent = '';
        for (var k = 0; k < lines.length; k++) {
          var ts = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
          ts.setAttribute('x', x);
          if (k > 0) ts.setAttribute('dy', '20');
          ts.textContent = lines[k];
          tEl.appendChild(ts);
        }
        pushDown += (lines.length - 1) * 22;
        tEl.dataset.wrapped = '1';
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
    function fitAnimationBox(hud, scaleY) {
      if (!stageSvg || !hud) return;
      // Skip VISTAR interactive basin map (keeps direct polygon hit-testing intact)
      if (stageSvg.querySelector('#dots')) return;
      // Collect foreground animation elements (skip defs, HUD, bg grid lines & full-canvas bg rects)
      var existing = stageSvg.querySelector('#anim-frame');
      var frame = existing;
      var toMove = [];
      for (var i = 0; i < stageSvg.children.length; i++) {
        var el = stageSvg.children[i];
        if (el === frame || el.id === 'stage-hud' || el.classList.contains('hud-sync') || el.tagName === 'defs') continue;
        if (el.tagName === 'line') {
          var x1 = parseFloat(el.getAttribute('x1') || '0');
          var x2 = parseFloat(el.getAttribute('x2') || '0');
          var y1 = parseFloat(el.getAttribute('y1') || '0');
          var y2 = parseFloat(el.getAttribute('y2') || '0');
          if (Math.abs(y1 - y2) < 1 && x1 <= 30 && x2 >= 570) continue;
        }
        if (el.tagName === 'rect') {
          var rw = parseFloat(el.getAttribute('width') || '0');
          var rh = parseFloat(el.getAttribute('height') || '0');
          if (rw >= 580 && rh >= 580) continue;
        }
        toMove.push(el);
      }
      if (!frame && toMove.length) {
        frame = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        frame.setAttribute('id', 'anim-frame');
        stageSvg.insertBefore(frame, hud);
      }
      if (!frame) return;
      for (var m = 0; m < toMove.length; m++) {
        frame.appendChild(toMove[m]);
      }
      if (!frame.children.length) return;
      // Reset transform before measuring natural bbox
      frame.removeAttribute('transform');
      var bb;
      try { bb = frame.getBBox(); } catch (e) { return; }
      if (!bb || bb.width < 10 || bb.height < 10) return;
      // Compute aligned HUD bottom edge in SVG user coordinates
      var hudRect = hud.querySelector('rect');
      var hudTy = parseFloat(hud.dataset.hudTy || '0') || 0;
      var hudBottom = hudRect ? (parseFloat(hudRect.getAttribute('y') || '12') + parseFloat(hudRect.getAttribute('height') || '136') + hudTy) : (148 + hudTy);
      // Standardized invisible box: x = 24..576 (w=552), y = (hudBottom+24)..576
      var boxX = 24, boxW = 552;
      var boxTop = Math.max(162, hudBottom + 24);
      var boxBot = 576;
      var boxH = Math.max(220, boxBot - boxTop);
      var sx = boxW / bb.width;
      var sy = boxH / bb.height;
      var sc = Math.max(0.70, Math.min(1.24, Math.min(sx, sy)));
      var cxTarget = boxX + boxW / 2;
      var cyTarget = boxTop + boxH / 2;
      var cxSrc = bb.x + bb.width / 2;
      var cySrc = bb.y + bb.height / 2;
      var tx = cxTarget - cxSrc * sc;
      var ty = cyTarget - cySrc * sc;
      frame.setAttribute('transform', 'translate(' + tx.toFixed(2) + ', ' + ty.toFixed(2) + ') scale(' + sc.toFixed(4) + ')');
    }
    function alignStageHud() {
      if (alignBusy || !stageSvg || !deckBody) return;
      if (window.innerWidth <= 900) return;
      var h = deckBody.querySelector('.step.on h2, .step.on h3');
      if (!h) return;
      var ctm = stageSvg.getScreenCTM();
      var scaleY = (ctm && ctm.d) ? ctm.d : 1;
      var huds = stageSvg.querySelectorAll('#stage-hud, .hud-sync');
      var activeHud = null;
      alignBusy = true;
      for (var i = 0; i < huds.length; i++) {
        var op = parseFloat(getComputedStyle(huds[i]).opacity || '1');
        if (op < 0.05) continue;
        alignOneHud(huds[i], h, scaleY);
        activeHud = huds[i];
      }
      wrapBottomSvgCaptions();
      if (activeHud) fitAnimationBox(activeHud, scaleY);
      alignBusy = false;
    }
    if (stageSvg && deckBody) {
      var alignTimer = 0;
      var scheduleAlign = function () {
        if (alignBusy) return;
        requestAnimationFrame(alignStageHud);
        clearTimeout(alignTimer);
        // Re-run right after 350ms CSS opacity fade-in so newly visible static HUDs lock on first visit
        alignTimer = setTimeout(alignStageHud, 400);
      };
      var mo = new MutationObserver(scheduleAlign);
      mo.observe(stageSvg, { childList: true });
      var staticHuds = stageSvg.querySelectorAll('.hud-sync');
      for (var s = 0; s < staticHuds.length; s++) {
        mo.observe(staticHuds[s], { attributes: true, attributeFilter: ['opacity'] });
      }
      var vLayer = stageSvg.querySelector('#v-anim-layer');
      if (vLayer) mo.observe(vLayer, { childList: true });
      mo.observe(deckBody, { attributes: true, subtree: true, attributeFilter: ['class'] });
      window.addEventListener('resize', scheduleAlign);
      setTimeout(alignStageHud, 60);
      setTimeout(alignStageHud, 400);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
