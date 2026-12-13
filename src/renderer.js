/* Lagoon Frenzy: Gone Fishing — 2D Pond Canvas Renderer */
(function (root) {
  'use strict';

  function drawCanvasLabel(ctx, x, y, text, textColor = '#ffffff', fontSize = 11, badgeColor = 'rgba(20, 36, 58, 0.88)') {
    ctx.save();
    ctx.font = `800 ${fontSize}px "Nunito", -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const metrics = ctx.measureText(text);
    const padX = 7;
    const boxW = metrics.width + padX * 2;
    const boxH = fontSize + 7;

    ctx.fillStyle = badgeColor;
    ctx.beginPath();
    ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, 6);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawPricePill(ctx, x, y, text, affordable, small = false) {
    const w = small ? 68 : 82;
    const h = small ? 20 : 23;
    ctx.save();
    const grad = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2);
    if (affordable) {
      grad.addColorStop(0, '#5ec4ff');
      grad.addColorStop(0.5, '#0284c7');
      grad.addColorStop(1, '#034c8c');
    } else {
      grad.addColorStop(0, '#64748b');
      grad.addColorStop(1, '#334155');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 11);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = affordable ? '#fde047' : '#94a3b8';
    ctx.stroke();

    ctx.fillStyle = affordable ? '#fff8b8' : '#cbd5e1';
    ctx.font = `800 ${small ? 10.5 : 11.5}px "Nunito", -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawBackdropAndAmbience(ctx, geom, sprites, backdrop, ambience) {
    const { cx, cy, rx, ry, w, h } = geom;
    const bgImg = sprites.pond_bg;
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.drawImage(bgImg, 0, 0, w, h);
    } else {
      const grassGrad = ctx.createRadialGradient(cx, cy, rx * 0.7, cx, cy, Math.max(w, h) * 0.75);
      grassGrad.addColorStop(0, '#4ea82f');
      grassGrad.addColorStop(1, '#194d0b');
      ctx.fillStyle = grassGrad;
      ctx.fillRect(0, 0, w, h);
    }

    if (backdrop && backdrop.isActive()) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(1, rx));
      const cutGrad = ctx.createRadialGradient(0, 0, rx * 0.58, 0, 0, rx * 0.96);
      cutGrad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
      cutGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.65)');
      cutGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cutGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (ambience === 'sunset') {
      ctx.save();
      const sunGrad = ctx.createLinearGradient(0, 0, w, h);
      sunGrad.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
      sunGrad.addColorStop(0.5, 'rgba(217, 119, 6, 0.14)');
      sunGrad.addColorStop(1, 'rgba(124, 45, 18, 0.24)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (ambience === 'night') {
      ctx.save();
      ctx.fillStyle = 'rgba(6, 20, 48, 0.42)';
      ctx.fillRect(0, 0, w, h);
      const bioGrad = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx * 0.95);
      bioGrad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      bioGrad.addColorStop(0.6, 'rgba(16, 185, 129, 0.16)');
      bioGrad.addColorStop(1, 'rgba(6, 20, 48, 0)');
      ctx.fillStyle = bioGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawWaterEffects(ctx, geom, gameState, ambience, t) {
    const { cx, cy, rx, ry } = geom;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
    ctx.clip();

    if (gameState.frenzyActiveTimer > 0) {
      const fGrad = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx * 0.95);
      fGrad.addColorStop(0, 'rgba(253, 224, 71, 0.30)');
      fGrad.addColorStop(1, 'rgba(245, 158, 11, 0.05)');
      ctx.fillStyle = fGrad;
      ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    }

    const beamColor = gameState.frenzyActiveTimer > 0
      ? 'rgba(254, 240, 138, 0.28)'
      : (ambience === 'sunset'
        ? 'rgba(253, 224, 71, 0.20)'
        : (ambience === 'night' ? 'rgba(45, 212, 191, 0.18)' : 'rgba(224, 242, 254, 0.16)'));

    for (let s = 0; s < 3; s++) {
      const beamX = cx - rx * 0.45 + s * (rx * 0.45) + Math.sin(t * 0.6 + s) * 22;
      const grad = ctx.createLinearGradient(beamX - 30, cy - ry, beamX + 40, cy + ry);
      grad.addColorStop(0, beamColor);
      grad.addColorStop(1, 'rgba(224, 242, 254, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(beamX - 35, cy - ry);
      ctx.lineTo(beamX + 35, cy - ry);
      ctx.lineTo(beamX + 95, cy + ry);
      ctx.lineTo(beamX - 15, cy + ry);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = gameState.frenzyActiveTimer > 0
      ? 'rgba(253, 224, 71, 0.42)'
      : (ambience === 'night' ? 'rgba(94, 234, 212, 0.28)' : 'rgba(186, 230, 253, 0.22)');
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.sin(t + i) * 18,
        cy + Math.cos(t * 0.8 + i) * 12,
        rx * (0.38 + i * 0.2),
        ry * (0.38 + i * 0.2),
        0, 0, Math.PI * 2
      );
      ctx.stroke();
    }

    for (const b of gameState.bubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = ambience === 'night' ? 'rgba(94, 234, 212, 0.45)' : 'rgba(224, 242, 254, 0.35)';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFactories(ctx, geom, gameState, sprites, canFactoryRun, t) {
    const { w, h } = geom;
    const padR = Math.min(w, h) * 0.082;
    for (const b of gameState.buildings) {
      b.x = w * b.xRatio;
      b.y = h * b.yRatio;
      b.padR = padR;

      ctx.save();
      if (b.level === 0) {
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 4, padR * 0.92, padR * 0.56, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(246, 224, 166, 0.38)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(120, 74, 21, 0.65)';
        ctx.stroke();

        drawCanvasLabel(ctx, b.x, b.y - 11, b.shortName, '#fff8dc', 11);
        drawCanvasLabel(ctx, b.x, b.y + 4, b.recipeBadge, '#fef08a', 9.5, 'rgba(30, 41, 59, 0.82)');
        drawPricePill(ctx, b.x, b.y + 22, `Build $${b.baseCost}`, gameState.coins >= b.baseCost, false);
      } else {
        const isReady = canFactoryRun(b);
        const facImg = sprites.factory;
        const sprW = Math.round(padR * 1.85);
        const sprH = Math.round(padR * 1.85);

        if (isReady) {
          const pulse = 1 + Math.sin(t * 6) * 0.07;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y + 8, padR * 1.08 * pulse, padR * 0.64 * pulse, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#4ade80';
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.ellipse(b.x, b.y + 8, padR * 0.95, padR * 0.55, 0, 0, Math.PI * 2);
          ctx.fillStyle = b.roofColor + '50';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = b.roofColor;
          ctx.stroke();
        }

        if (facImg && facImg.complete && facImg.naturalWidth > 0) {
          const bounceY = b.busy ? Math.sin(t * 10) * 2.5 : 0;
          ctx.drawImage(facImg, b.x - sprW / 2, b.y - sprH * 0.62 + bounceY, sprW, sprH);
        }

        const headerText = isReady ? `READY: ${b.shortName} Lv.${b.level}` : `${b.shortName} Lv.${b.level}`;
        drawCanvasLabel(ctx, b.x, b.y - sprH * 0.58, headerText, isReady ? '#dcfce7' : '#ffef7a', 10.5, isReady ? '#15803d' : b.roofColor);

        if (b.busy) {
          const pct = Math.min(1, b.progress / b.processTime);
          const barW = 68;
          const barH = 10;
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.roundRect(b.x - barW / 2, b.y + 18, barW, barH, 5);
          ctx.fill();
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.roundRect(b.x - barW / 2 + 1.5, b.y + 19.5, (barW - 3) * pct, barH - 3, 3.5);
          ctx.fill();
        } else {
          const upgCost = Math.round(b.baseCost * (b.level * 1.1));
          drawPricePill(ctx, b.x, b.y + 26, `Up $${upgCost}`, gameState.coins >= upgCost, true);
        }
      }
      ctx.restore();
    }
  }

  function drawRipplesAndWarnings(ctx, gameState, t) {
    for (const rp of gameState.ripples) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.6, 0, 0, Math.PI * 2);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    for (const warn of gameState.bearWarnings) {
      const pct = 1 - warn.timer / warn.maxTimer;
      const rad = 18 + Math.sin(t * 14) * 5 + pct * 20;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(warn.x, warn.y, rad, rad * 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ef4444';
      ctx.stroke();
      drawCanvasLabel(ctx, warn.x, warn.y - 24, `Bear Splash ${warn.timer.toFixed(1)}s`, '#fecaca', 10.5, 'rgba(127, 29, 29, 0.92)');
      ctx.restore();
    }
  }

  function drawFoods(ctx, gameState, sprites) {
    for (const f of gameState.foods) {
      ctx.save();
      if (f.type === 'mackerel') {
        const salImg = sprites.salmon;
        if (salImg && salImg.complete && salImg.naturalWidth > 0) {
          ctx.drawImage(salImg, f.x - 14, f.y - 14, 28, 28);
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, 7, 0, Math.PI * 2);
          ctx.fillStyle = '#38bdf8';
          ctx.fill();
        }
      } else {
        const radGrad = ctx.createRadialGradient(f.x - 1.5, f.y - 1.5, 1, f.x, f.y, 6);
        radGrad.addColorStop(0, '#fef08a');
        radGrad.addColorStop(0.6, '#facc15');
        radGrad.addColorStop(1, '#a16207');
        ctx.beginPath();
        ctx.arc(f.x, f.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = radGrad;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawAnimals(ctx, gameState, sprites, animalsData) {
    for (const a of gameState.animals) {
      const data = animalsData[a.type];
      if (!data) continue;
      const bobY = Math.sin(a.bobPhase) * 3.5;
      const spr = sprites[data.spriteKey];
      const drawR = data.size * 1.55 * (a.popScale || 1);

      ctx.save();
      ctx.translate(a.x, a.y + bobY);

      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.32)';
      ctx.lineWidth = 1.6;
      const wakeDir = -a.facing;
      ctx.beginPath();
      ctx.moveTo(wakeDir * drawR * 0.25, 4);
      ctx.lineTo(wakeDir * drawR * 0.62, -4);
      ctx.moveTo(wakeDir * drawR * 0.25, 4);
      ctx.lineTo(wakeDir * drawR * 0.62, 12);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.ellipse(0, drawR * 0.36, drawR * 0.42, drawR * 0.18, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 22, 46, 0.42)';
      ctx.fill();

      ctx.save();
      ctx.scale(a.facing, 1);
      if (spr && spr.complete && spr.naturalWidth > 0) {
        ctx.drawImage(spr, -drawR / 2, -drawR / 2, drawR, drawR);
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, data.size * 0.8, data.size * 0.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = data.color;
        ctx.fill();
      }
      ctx.restore();

      if (data.role === 'producer') {
        const hpW = 36;
        const pct = Math.max(0, Math.min(1, a.hunger / 100));
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.beginPath();
        ctx.roundRect(-hpW / 2, -drawR * 0.52, hpW, 6, 3);
        ctx.fill();
        ctx.fillStyle = pct > 0.5 ? '#4ade80' : (pct > 0.25 ? '#facc15' : '#ef4444');
        ctx.beginPath();
        ctx.roundRect(-hpW / 2 + 1, -drawR * 0.52 + 1, (hpW - 2) * pct, 4, 2);
        ctx.fill();

        if (a.hunger < 35) {
          drawCanvasLabel(ctx, 0, -drawR * 0.68, data.foodType === 'mackerel' ? 'Hungry (Mackerel)' : 'Hungry', '#fef08a', 10);
        }
      }
      ctx.restore();
    }
  }

  function drawDropsAndBonuses(ctx, gameState, itemsData, t) {
    for (const bns of gameState.bonusChests) {
      const bobY = Math.sin(bns.bob) * 4;
      ctx.save();
      ctx.translate(bns.x, bns.y + bobY);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#fde047');
      g.addColorStop(1, '#d97706');
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bns.emoji, 0, 1);
      drawCanvasLabel(ctx, 0, -28, `${bns.label} (+$${bns.rewardCoins})`, '#fef08a', 10);
      ctx.restore();
    }

    for (const d of gameState.drops) {
      const item = itemsData[d.itemKey];
      if (!item) continue;
      if (d.life < 4.5 && Math.floor(t * 10) % 2 === 0) continue;
      const bobY = Math.sin(d.bob) * 3.2;
      ctx.save();
      ctx.translate(d.x, d.y + bobY);

      const orbGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, 19);
      orbGrad.addColorStop(0, '#ffffff');
      orbGrad.addColorStop(0.35, item.rim || '#fef08a');
      orbGrad.addColorStop(1, item.color || '#ca8a04');

      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fillStyle = orbGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.emoji, 0, 1);
      ctx.restore();
    }
  }

  function drawBears(ctx, gameState, sprites) {
    for (const bear of gameState.bears) {
      ctx.save();
      ctx.translate(bear.x, bear.y);
      const bScale = bear.hitScale || 1;
      ctx.scale(bScale, bScale);

      ctx.beginPath();
      ctx.ellipse(0, 18, 28, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = bear.caged ? 'rgba(250, 204, 21, 0.5)' : 'rgba(239, 68, 68, 0.5)';
      ctx.fill();

      const bearImg = bear.caged ? sprites.bear_caged : sprites.bear_swim;
      const bSize = 66;
      ctx.save();
      ctx.scale(bear.facing, 1);
      if (bearImg && bearImg.complete && bearImg.naturalWidth > 0) {
        ctx.drawImage(bearImg, -bSize / 2, -bSize / 2, bSize, bSize);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fillStyle = '#78350f';
        ctx.fill();
      }
      ctx.restore();

      if (bear.clicks > 0 && !bear.caged) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.strokeRect(-24, -24, 48, 48);
        for (let bIdx = 1; bIdx <= bear.clicks; bIdx++) {
          const bx = -24 + (bIdx * 48) / 5;
          ctx.beginPath();
          ctx.moveTo(bx, -24);
          ctx.lineTo(bx, 24);
          ctx.stroke();
        }
      }

      drawCanvasLabel(
        ctx,
        0,
        -36,
        bear.caged ? 'Tap or swipe to store' : `Cage (${bear.clicks}/${bear.maxClicks})`,
        bear.caged ? '#bbf7d0' : '#fecaca',
        11
      );
      ctx.restore();
    }
  }

  function drawParticlesAndOverlays(ctx, gameState, reducedMotion, t) {
    for (const p of gameState.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ft of gameState.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      drawCanvasLabel(ctx, ft.x, ft.y, ft.text, ft.color, 12.5);
      ctx.restore();
    }

    if (gameState.hoverTarget && !gameState.paused) {
      const ht = gameState.hoverTarget;
      ctx.save();
      ctx.beginPath();
      ctx.arc(ht.x, ht.y, ht.r + Math.sin(t * 9) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = ht.color || 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }

    if (gameState.swipeTrail.length > 1 && !reducedMotion) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < gameState.swipeTrail.length; i++) {
        const prev = gameState.swipeTrail[i - 1];
        const curr = gameState.swipeTrail[i];
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.strokeStyle = gameState.frenzyActiveTimer > 0
          ? `rgba(253, 224, 71, ${Math.max(0, curr.life * 0.85)})`
          : `rgba(125, 211, 252, ${Math.max(0, curr.life * 0.78)})`;
        ctx.lineWidth = Math.max(1.5, curr.life * 9);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPondScene({
    canvas,
    geom,
    gameState,
    profile,
    sprites,
    backdrop,
    animalsData,
    itemsData,
    canFactoryRun,
    reducedMotion,
    modalOpen
  }) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { cx, cy, w, h } = geom;
    const t = performance.now() * 0.001;
    const ambience = profile.ambience || 'day';

    ctx.clearRect(0, 0, w, h);
    ctx.save();

    if (gameState.shakeTrauma > 0.01) {
      const mag = gameState.shakeTrauma * gameState.shakeTrauma * 9;
      ctx.translate((Math.random() - 0.5) * 2 * mag, (Math.random() - 0.5) * 2 * mag);
    }

    drawBackdropAndAmbience(ctx, geom, sprites, backdrop, ambience);
    drawWaterEffects(ctx, geom, gameState, ambience, t);
    drawFactories(ctx, geom, gameState, sprites, canFactoryRun, t);
    drawRipplesAndWarnings(ctx, gameState, t);
    drawFoods(ctx, gameState, sprites);
    drawAnimals(ctx, gameState, sprites, animalsData);
    drawDropsAndBonuses(ctx, gameState, itemsData, t);
    drawBears(ctx, gameState, sprites);
    drawParticlesAndOverlays(ctx, gameState, reducedMotion, t);

    ctx.restore();

    if (gameState.paused && !modalOpen) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 24, 46, 0.48)';
      ctx.fillRect(0, 0, w, h);
      drawCanvasLabel(ctx, cx, cy, 'PAUSED — Tap Pond or Press P / Esc to Resume', '#fff3a1', 15, 'rgba(43, 23, 4, 0.94)');
      ctx.restore();
    }
  }

  const exportsObj = { drawPondScene, drawCanvasLabel, drawPricePill };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.LagoonRenderer = exportsObj;
  }
})(typeof window !== 'undefined' ? window : globalThis);
