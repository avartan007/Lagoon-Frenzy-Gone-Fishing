/* Lagoon Frenzy: Gone Fishing — Accessible Modal Controllers */
(function (root) {
  'use strict';

  function createModalController(ctx) {
    const {
      data,
      save,
      sfx,
      gameState,
      getProfile,
      setProfile,
      getBackdrop,
      prefersReducedMotion,
      formatTime,
      showToast,
      getUpgradeLevel,
      getWarehouseUsed,
      getWarehouseCapacity,
      getBoatDuration,
      getBoatSaleBonusMult,
      getHeliDuration,
      getHeliCostMult,
      getItemImportCost,
      performEquipmentUpgrade,
      saveProfile,
      saveActiveSession,
      getSavedSessionMetadata,
      clearSavedSession,
      resumeSavedSession,
      exportSaveBundleString,
      parseSaveBundleString,
      applySaveBundle,
      startPondLevel,
      completeBoatArrival,
      completeHeliArrival,
      dispatchBoatWithCoins,
      syncProfileVisualsAndAudio,
      ensureWebglBackdrop,
      updatePauseButtonUI,
      updateAudioButtonUI,
      updatePondHud,
      drawPondScene,
      showMapScreen
    } = ctx;

    const {
      SPRITE_URLS,
      ANIMALS_DATA,
      ITEMS_DATA,
      UPGRADE_DEFS,
      CAREER_LEVELS,
      AWARDS_LIST,
      DEFAULT_PROFILE
    } = data;

    const { MAX_SAVE_STRING_LENGTH, escapeHtml } = save;

    let lastFocusedBeforeModal = null;
    let pausedBeforeModal = false;

    function isModalOpen() {
      return !document.getElementById('modalOverlay').classList.contains('hidden');
    }

    function showModal(title, htmlContent) {
      if (!isModalOpen()) {
        lastFocusedBeforeModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        pausedBeforeModal = gameState.paused;
      }
      gameState.paused = true;
      document.getElementById('modalTitle').textContent = title;
      document.getElementById('modalBody').innerHTML = htmlContent;
      const overlay = document.getElementById('modalOverlay');
      overlay.classList.remove('hidden');
      const card = overlay.firstElementChild;
      if (card && window.gsap && !prefersReducedMotion()) {
        window.gsap.killTweensOf(card);
        window.gsap.fromTo(card, { y: 16, scale: 0.96, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.22, ease: 'power3.out' });
      }
      const closeBtn = document.getElementById('btnCloseModal');
      if (closeBtn) closeBtn.focus();
    }

    function closeModal() {
      const overlay = document.getElementById('modalOverlay');
      const card = overlay ? overlay.firstElementChild : null;
      const finishClose = () => {
        if (overlay) overlay.classList.add('hidden');
        if (!gameState.levelCompleteTriggered) {
          gameState.paused = pausedBeforeModal;
        }
        pausedBeforeModal = false;
        updatePauseButtonUI();
        updatePondHud();
        if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
          lastFocusedBeforeModal.focus();
          lastFocusedBeforeModal = null;
        }
      };
      if (card && window.gsap && !prefersReducedMotion() && !overlay.classList.contains('hidden')) {
        window.gsap.killTweensOf(card);
        window.gsap.to(card, { y: 10, scale: 0.97, opacity: 0, duration: 0.15, ease: 'power2.out', onComplete: finishClose });
      } else {
        finishClose();
      }
    }

    function openConfirmModal({
      title,
      message,
      detailHtml = '',
      confirmLabel = 'Confirm',
      confirmClass = 'glossy-red-btn',
      cancelLabel = 'Cancel',
      onConfirm,
      onCancel
    }) {
      showModal(title, `
        <div class="flex flex-col gap-3.5 text-xs sm:text-sm">
          <p class="font-semibold text-[#261403] leading-relaxed">${escapeHtml(message)}</p>
          ${detailHtml ? `<div class="p-3 rounded-xl bg-[#ffffff] border-2 border-[#b5894c] text-xs text-[#3d2105] space-y-1">${detailHtml}</div>` : ''}
          <div class="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button id="btnConfirmCancel" type="button" class="glossy-blue-btn px-4 py-2 rounded-xl text-xs font-semibold">${escapeHtml(cancelLabel)}</button>
            <button id="btnConfirmProceed" type="button" class="${confirmClass} px-4 py-2 rounded-xl text-xs font-semibold">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      `);
      const body = document.getElementById('modalBody');
      const cancelBtn = body.querySelector('#btnConfirmCancel');
      const proceedBtn = body.querySelector('#btnConfirmProceed');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          if (typeof onCancel === 'function') onCancel();
          else closeModal();
        });
        cancelBtn.focus();
      }
      if (proceedBtn) {
        proceedBtn.addEventListener('click', () => {
          if (typeof onConfirm === 'function') onConfirm();
        });
      }
    }

    function confirmAndImportSaveString(rawStr, sourceLabel) {
      const parsed = parseSaveBundleString(rawStr);
      if (!parsed) {
        showToast(`Invalid ${sourceLabel}. Please check and try again.`);
        return false;
      }
      const incomingProf = parsed.profile;
      const incomingSess = parsed.session;
      const checkpointLine = incomingSess
        ? `<div><b>Incoming Checkpoint:</b> ${incomingSess.mode === 'endless' ? 'Endless Pond' : `Island ${escapeHtml(incomingSess.currentLevelNum)}`} | ${escapeHtml(formatTime(incomingSess.elapsedTime))} | $${escapeHtml(incomingSess.coins)}</div>`
        : '<div><b>Incoming Checkpoint:</b> None included (keeps current checkpoint if any)</div>';
      openConfirmModal({
        title: 'Overwrite Local Save?',
        message: `Importing this ${sourceLabel} will replace your current browser save profile${incomingSess ? ' and active checkpoint' : ''}.`,
        detailHtml: `
          <div><b>Incoming Angler:</b> ${escapeHtml(incomingProf.playerName)}</div>
          <div><b>Incoming Progress:</b> Island ${escapeHtml(incomingProf.unlockedLevel)} / ${CAREER_LEVELS.length} | ${escapeHtml(incomingProf.stars)} Stars</div>
          ${checkpointLine}
        `,
        confirmLabel: 'Overwrite & Import',
        confirmClass: 'glossy-amber-btn',
        onCancel: () => openSaveLoadModal(),
        onConfirm: () => {
          const ok = applySaveBundle(parsed);
          sfx.fanfare();
          closeModal();
          if (ok) {
            showToast(`${sourceLabel} imported. Click Continue Saved Game to resume.`);
          }
        }
      });
      return true;
    }

    function requestRestartLevel() {
      if (gameState.screen === 'pond' && !gameState.levelCompleteTriggered && gameState.elapsedTime > 3) {
        const modeTitle = gameState.mode === 'endless' ? 'Endless Pond' : `Island ${gameState.currentLevelNum}`;
        openConfirmModal({
          title: 'Restart Current Island?',
          message: 'Restarting will discard your current pond progress and overwrite the active checkpoint.',
          detailHtml: `<div><b>Active Session:</b> ${escapeHtml(modeTitle)} | Timer ${escapeHtml(formatTime(gameState.elapsedTime))} | $${escapeHtml(gameState.coins)}</div>`,
          confirmLabel: 'Restart Island',
          confirmClass: 'glossy-amber-btn',
          onConfirm: () => {
            closeModal();
            startPondLevel(gameState.currentLevelNum, gameState.mode);
          }
        });
        return;
      }
      startPondLevel(gameState.currentLevelNum, gameState.mode);
    }

    function openBoatMarketModal() {
      const profile = getProfile();
      const boatLv = getUpgradeLevel('boatLevel');
      const shedLv = getUpgradeLevel('warehouseLevel');
      const bonusMult = getBoatSaleBonusMult();
      const bonusPct = Math.round((bonusMult - 1) * 100);
      const boatCoinCost = boatLv < 5 ? UPGRADE_DEFS.boatLevel.coinCosts[boatLv] : 0;
      const boatStarCost = boatLv < 5 ? UPGRADE_DEFS.boatLevel.starCosts[boatLv] : 0;
      const shedCoinCost = shedLv < 5 ? UPGRADE_DEFS.warehouseLevel.coinCosts[shedLv] : 0;

      const warehouseEntries = Object.entries(gameState.warehouse).filter(([, q]) => q > 0);
      let totalWarehouseValue = 0;
      warehouseEntries.forEach(([k, q]) => {
        totalWarehouseValue += Math.round((ITEMS_DATA[k]?.price || 0) * bonusMult) * q;
      });

      const activeTransitBanner = gameState.boat.active ? `
        <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-emerald-900/95 border-2 border-yellow-300 text-white">
          <div class="text-xs sm:text-sm font-semibold">
            Speedboat is sailing to market — arrives in <b>${escapeHtml(Math.ceil(gameState.boat.timer))}s</b> with <b>+$${escapeHtml(gameState.boat.pendingCoins)}</b>.
          </div>
          <button id="btnInstantBoatReturn" type="button" ${gameState.coins < 25 ? 'disabled' : ''} class="glossy-amber-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold">
            Instant Return ($25)
          </button>
        </div>
      ` : '';

      const upgradeBannerHtml = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#f7e7c4] p-3 rounded-xl border-2 border-[#8c5d25]">
          <div class="flex flex-col justify-between gap-1.5 p-2.5 rounded-lg bg-[#ffffff] border border-[#b5894c]">
            <div>
              <div class="font-semibold text-xs sm:text-sm text-[#261403]">Speedboat Engine (Lv.${boatLv}/5)</div>
              <div class="text-xs font-semibold text-[#0369a1]">${UPGRADE_DEFS.boatLevel.levels[boatLv - 1]}</div>
              ${boatLv < 5 ? `<div class="text-xs text-[#5a340b]">Next: <b>${UPGRADE_DEFS.boatLevel.levels[boatLv]}</b></div>` : ''}
            </div>
            <div class="flex flex-wrap items-center gap-1.5 mt-1">
              ${boatLv < 5 ? `
                <button id="btnModalBoatUpgCoin" type="button" ${gameState.coins < boatCoinCost ? 'disabled' : ''} class="glossy-green-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold">Upgrade ($${boatCoinCost})</button>
                <button id="btnModalBoatUpgStar" type="button" ${profile.stars < boatStarCost ? 'disabled' : ''} class="glossy-blue-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold">Use ${boatStarCost} Stars</button>
              ` : `<span class="text-xs font-semibold text-emerald-700">Max Level Reached</span>`}
            </div>
          </div>
          <div class="flex flex-col justify-between gap-1.5 p-2.5 rounded-lg bg-[#ffffff] border border-[#b5894c]">
            <div>
              <div class="font-semibold text-xs sm:text-sm text-[#261403]">Pier Warehouse Shed (Lv.${shedLv}/5)</div>
              <div class="text-xs font-semibold text-[#0369a1]">Capacity: ${getWarehouseUsed()} / ${getWarehouseCapacity()} Slots</div>
              ${shedLv < 5 ? `<div class="text-xs text-[#5a340b]">Next: <b>${UPGRADE_DEFS.warehouseLevel.levels[shedLv]}</b></div>` : ''}
            </div>
            <div class="flex flex-wrap items-center gap-1.5 mt-1">
              ${shedLv < 5 ? `
                <button id="btnModalShedUpgCoin" type="button" ${gameState.coins < shedCoinCost ? 'disabled' : ''} class="glossy-green-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold">Upgrade ($${shedCoinCost})</button>
              ` : `<span class="text-xs font-semibold text-emerald-700">Max Level Reached</span>`}
            </div>
          </div>
        </div>
      `;

      const rowsHtml = warehouseEntries.length === 0
        ? `<div class="p-4 text-center text-[#5a340b] font-semibold bg-[#fffdf7] rounded-xl border border-[#c9a96e]">Your Pier Warehouse is empty. Collect Caviar, Pearls, or Caged Bears from the pond first.</div>`
        : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-2">` +
          warehouseEntries.map(([k, q]) => {
            const it = ITEMS_DATA[k];
            const unitPrice = Math.round(it.price * bonusMult);
            const val = unitPrice * q;
            const iconHtml = (it.spriteKey && SPRITE_URLS[it.spriteKey])
              ? `<img src="${SPRITE_URLS[it.spriteKey]}" class="w-8 h-8 object-contain" alt="${escapeHtml(it.name)}" />`
              : `<span class="w-8 h-8 rounded-lg bg-[#f7e7c4] border border-[#b5894c] flex items-center justify-center text-[#78440e]"><svg width="18" height="18" class="ui-icon" aria-hidden="true"><use href="#ico-package"/></svg></span>`;
            return `
              <div class="flex items-center justify-between p-2.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
                <div class="flex items-center gap-2.5">
                  ${iconHtml}
                  <div>
                    <div class="font-semibold text-[#261403]">${it.name} (x${q})</div>
                    <div class="text-xs font-medium text-[#5a340b] tabular-nums">$${unitPrice} each = <b>$${val}</b></div>
                  </div>
                </div>
                <button type="button" data-sell-item="${k}" ${gameState.boat.active ? 'disabled' : ''} class="glossy-green-btn px-3 py-1.5 rounded-lg text-xs font-semibold">Sell (+$${val})</button>
              </div>
            `;
          }).join('') + `</div>`;

      const animalCounts = {};
      gameState.animals.forEach((a) => {
        animalCounts[a.type] = (animalCounts[a.type] || 0) + 1;
      });
      const animalRows = Object.entries(animalCounts).map(([type, count]) => {
        const ad = ANIMALS_DATA[type];
        const sellVal = Math.round(ad.sellPrice * bonusMult);
        return `
          <div class="flex items-center justify-between p-2.5 rounded-xl bg-[#fff8dc] border border-[#b5894c]">
            <div class="flex items-center gap-2">
              <img src="${SPRITE_URLS[ad.spriteKey] || ''}" class="w-7 h-7 object-contain" alt="${ad.name}" />
              <span class="text-xs font-semibold text-[#261403]">${ad.name} in Pond (x${count})</span>
            </div>
            <button type="button" data-sell-animal="${type}" ${gameState.boat.active ? 'disabled' : ''} class="glossy-blue-btn px-3 py-1.5 rounded-lg text-xs font-semibold">Sell 1 (+$${sellVal})</button>
          </div>
        `;
      }).join('');

      showModal('Speedboat Market & Pier Upgrades', `
        <div class="flex flex-col gap-3">
          ${activeTransitBanner}
          ${upgradeBannerHtml}
          <div class="flex flex-wrap items-center justify-between gap-2 bg-[#e6c88a] p-3 rounded-xl border-2 border-[#8c5d25]">
            <div class="flex items-center gap-3">
              <img src="${SPRITE_URLS.boat}" class="w-11 h-11 object-contain" alt="Speedboat" />
              <div>
                <div class="font-semibold text-[#261403]">Market Cargo Manifest (VIP Bonus: +${bonusPct}%)</div>
                <div class="text-xs font-medium text-[#5a340b] tabular-nums">Trip Time: <b>${getBoatDuration()}s</b> | Cargo Value: <b>$${totalWarehouseValue}</b></div>
              </div>
            </div>
            <button id="btnSellAllWarehouse" type="button" ${totalWarehouseValue === 0 || gameState.boat.active ? 'disabled' : ''} class="glossy-green-btn px-4 py-2 rounded-xl text-sm font-semibold">
              Ship Entire Cargo (+$${totalWarehouseValue})
            </button>
          </div>
          ${rowsHtml}
          ${animalRows ? `<div class="font-semibold text-xs text-[#5a340b] mt-1">Sell Live Pond Animals</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${animalRows}</div>` : ''}
        </div>
      `);

      const modalBody = document.getElementById('modalBody');
      modalBody.querySelector('#btnInstantBoatReturn')?.addEventListener('click', () => {
        if (gameState.coins < 25 || !gameState.boat.active) return;
        gameState.coins -= 25;
        completeBoatArrival();
        if (!gameState.levelCompleteTriggered) openBoatMarketModal();
      });
      modalBody.querySelector('#btnModalBoatUpgCoin')?.addEventListener('click', () => {
        if (performEquipmentUpgrade('boatLevel', 'coins')) openBoatMarketModal();
      });
      modalBody.querySelector('#btnModalBoatUpgStar')?.addEventListener('click', () => {
        if (performEquipmentUpgrade('boatLevel', 'stars')) openBoatMarketModal();
      });
      modalBody.querySelector('#btnModalShedUpgCoin')?.addEventListener('click', () => {
        if (performEquipmentUpgrade('warehouseLevel', 'coins')) openBoatMarketModal();
      });
      modalBody.querySelector('#btnSellAllWarehouse')?.addEventListener('click', () => {
        if (totalWarehouseValue <= 0 || gameState.boat.active) return;
        gameState.warehouse = {};
        dispatchBoatWithCoins(totalWarehouseValue);
        closeModal();
      });
      modalBody.querySelectorAll('[data-sell-item]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (gameState.boat.active) return;
          const k = btn.dataset.sellItem;
          const q = gameState.warehouse[k] || 0;
          if (q <= 0) return;
          const earned = q * Math.round((ITEMS_DATA[k]?.price || 0) * bonusMult);
          delete gameState.warehouse[k];
          dispatchBoatWithCoins(earned);
          closeModal();
        });
      });
      modalBody.querySelectorAll('[data-sell-animal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (gameState.boat.active) return;
          const type = btn.dataset.sellAnimal;
          const idx = gameState.animals.findIndex((a) => a.type === type);
          if (idx !== -1) {
            gameState.animals.splice(idx, 1);
            dispatchBoatWithCoins(Math.round(ANIMALS_DATA[type].sellPrice * bonusMult));
            closeModal();
          }
        });
      });
    }

    function openHelicopterModal() {
      const profile = getProfile();
      const heliLv = getUpgradeLevel('heliLevel');
      const heliCoinCost = heliLv < 5 ? UPGRADE_DEFS.heliLevel.coinCosts[heliLv] : 0;
      const heliStarCost = heliLv < 5 ? UPGRADE_DEFS.heliLevel.starCosts[heliLv] : 0;
      const discPct = Math.round((1 - getHeliCostMult()) * 100);

      const activeFlightBanner = gameState.heli.active ? `
        <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-900/95 border-2 border-yellow-300 text-white">
          <div class="text-xs sm:text-sm font-semibold">
            Helicopter in flight delivering <b>x${escapeHtml(gameState.heli.pendingQty)} ${escapeHtml(ITEMS_DATA[gameState.heli.pendingItem]?.name || '')}</b> — lands in <b>${escapeHtml(Math.ceil(gameState.heli.timer))}s</b>.
          </div>
          <button id="btnInstantHeliLand" type="button" ${gameState.coins < 20 ? 'disabled' : ''} class="glossy-green-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold">
            Instant Delivery ($20)
          </button>
        </div>
      ` : '';

      const upgradeCardHtml = `
        <div class="flex flex-wrap items-center justify-between gap-2 bg-[#f7e7c4] p-3 rounded-xl border-2 border-[#8c5d25]">
          <div class="flex items-center gap-3">
            <img src="${SPRITE_URLS.heli}" class="w-12 h-12 object-contain" alt="Helicopter" />
            <div>
              <div class="font-semibold text-[#261403]">Supply Helicopter Rotor (Lv.${heliLv}/5)</div>
              <div class="text-xs font-semibold text-[#0369a1]">Flight Time: ${getHeliDuration()}s | Bulk Discount: -${discPct}%</div>
              ${heliLv < 5 ? `<div class="text-xs font-medium text-[#5a340b]">Next: <b>${UPGRADE_DEFS.heliLevel.levels[heliLv]}</b></div>` : ''}
            </div>
          </div>
          <div class="flex items-center gap-1.5">
            ${heliLv < 5 ? `
              <button id="btnModalHeliUpgCoin" type="button" ${gameState.coins < heliCoinCost ? 'disabled' : ''} class="glossy-green-btn px-3 py-1.5 rounded-xl text-xs font-semibold">Upgrade ($${heliCoinCost})</button>
              <button id="btnModalHeliUpgStar" type="button" ${profile.stars < heliStarCost ? 'disabled' : ''} class="glossy-blue-btn px-3 py-1.5 rounded-xl text-xs font-semibold">Use ${heliStarCost} Stars</button>
            ` : `<span class="text-xs font-semibold text-emerald-700">Max Level (Lv.5)</span>`}
          </div>
        </div>
      `;

      const importKeys = ['butter', 'jar', 'sushi_supply', 'gold_bar', 'chemical'];
      const cardsHtml = importKeys.map((k) => {
        const it = ITEMS_DATA[k];
        const unitCost = getItemImportCost(k);
        const iconHtml = (it.spriteKey && SPRITE_URLS[it.spriteKey])
          ? `<img src="${SPRITE_URLS[it.spriteKey]}" class="w-8 h-8 object-contain" alt="${escapeHtml(it.name)}" />`
          : `<span class="w-8 h-8 rounded-lg bg-[#f7e7c4] border border-[#b5894c] flex items-center justify-center text-[#78440e]"><svg width="18" height="18" class="ui-icon" aria-hidden="true"><use href="#ico-package"/></svg></span>`;
        return `
          <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
            <div class="flex items-center gap-2.5">
              ${iconHtml}
              <div>
                <div class="font-semibold text-[#261403]">${it.name}</div>
                <div class="text-xs font-medium text-[#5a340b] tabular-nums">Cost: <b>$${unitCost}</b> | In Storage: <b>${gameState.warehouse[k] || 0}</b></div>
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-import-key="${k}" data-import-qty="1" ${gameState.coins < unitCost || gameState.heli.active ? 'disabled' : ''} class="glossy-blue-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold">Buy x1 ($${unitCost})</button>
              <button type="button" data-import-key="${k}" data-import-qty="3" ${gameState.coins < unitCost * 3 || gameState.heli.active ? 'disabled' : ''} class="glossy-amber-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold">Buy x3 ($${unitCost * 3})</button>
              <button type="button" data-import-key="${k}" data-import-qty="5" ${gameState.coins < unitCost * 5 || gameState.heli.active ? 'disabled' : ''} class="glossy-green-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold">Buy x5 ($${unitCost * 5})</button>
            </div>
          </div>
        `;
      }).join('');

      showModal('Supply Helicopter Dock — Import & Upgrade', `
        <div class="flex flex-col gap-3">
          ${activeFlightBanner}
          ${upgradeCardHtml}
          <div class="flex flex-col gap-2">${cardsHtml}</div>
        </div>
      `);

      const modalBody = document.getElementById('modalBody');
      modalBody.querySelector('#btnInstantHeliLand')?.addEventListener('click', () => {
        if (gameState.coins < 20 || !gameState.heli.active) return;
        gameState.coins -= 20;
        completeHeliArrival();
        if (!gameState.levelCompleteTriggered) openHelicopterModal();
      });
      modalBody.querySelector('#btnModalHeliUpgCoin')?.addEventListener('click', () => {
        if (performEquipmentUpgrade('heliLevel', 'coins')) openHelicopterModal();
      });
      modalBody.querySelector('#btnModalHeliUpgStar')?.addEventListener('click', () => {
        if (performEquipmentUpgrade('heliLevel', 'stars')) openHelicopterModal();
      });
      modalBody.querySelectorAll('[data-import-key]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (gameState.heli.active) return;
          const k = btn.dataset.importKey;
          const q = parseInt(btn.dataset.importQty, 10);
          const totalCost = getItemImportCost(k) * q;
          if (gameState.coins < totalCost) return;
          if (getWarehouseUsed() + q > getWarehouseCapacity()) {
            showToast('Pier Warehouse is full. Upgrade your Shed or sell cargo first.');
            return;
          }
          gameState.coins -= totalCost;
          gameState.heli.active = true;
          gameState.heli.duration = getHeliDuration();
          gameState.heli.timer = gameState.heli.duration;
          gameState.heli.pendingItem = k;
          gameState.heli.pendingQty = q;
          sfx.splash();
          closeModal();
          showToast(`Helicopter dispatched for x${q} ${ITEMS_DATA[k].name}`);
        });
      });
    }

    function openUpgradeShopModal() {
      const profile = getProfile();
      const inPond = gameState.screen === 'pond';
      const rows = Object.values(UPGRADE_DEFS).map((u) => {
        const curLv = getUpgradeLevel(u.key);
        const isMax = curLv >= 5;
        const starCost = isMax ? 0 : u.starCosts[curLv];
        const coinCost = isMax ? 0 : u.coinCosts[curLv];
        return `
          <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
            <div class="max-w-md">
              <div class="font-semibold text-[#261403]">${u.name} <span class="text-xs px-2 py-0.5 rounded bg-amber-300 text-[#261403]">Lv.${curLv}/5</span></div>
              <div class="text-xs font-medium text-[#5a340b]">${u.desc}</div>
              <div class="text-xs font-semibold text-[#0369a1] mt-0.5">Current: ${u.levels[curLv - 1]} ${!isMax ? `→ Next: ${u.levels[curLv]}` : '(Maxed)'}</div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              ${isMax ? `<button type="button" disabled class="glossy-green-btn px-4 py-2 rounded-xl text-xs font-semibold">Max Level</button>` : `
                ${inPond ? `<button type="button" data-upg-coin="${u.key}" ${gameState.coins < coinCost ? 'disabled' : ''} class="glossy-amber-btn px-3.5 py-2 rounded-xl text-xs font-semibold">Upgrade ($${coinCost})</button>` : ''}
                <button type="button" data-upg-star="${u.key}" ${profile.stars < starCost ? 'disabled' : ''} class="glossy-green-btn px-3.5 py-2 rounded-xl text-xs font-semibold">${starCost} Stars</button>
              `}
            </div>
          </div>
        `;
      }).join('');

      showModal('Harbor Equipment Upgrade Shop', `
        <div class="flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2 bg-[#e6c88a] p-3.5 rounded-xl border-2 border-[#8c5d25]">
            <span class="font-semibold text-[#261403] text-xs sm:text-sm">Upgrade your Speedboat, Helicopter, Warehouse & Feeder using ${inPond ? 'Pond Coins or ' : ''}Career Stars.</span>
            <div class="flex items-center gap-2">
              ${inPond ? `<span class="px-3 py-1 rounded-full bg-[#3d2105] text-[#ffef7a] font-semibold text-xs tabular-nums">$${escapeHtml(gameState.coins)}</span>` : ''}
              <span class="px-3.5 py-1 rounded-full bg-[#0369a1] text-[#fef08a] font-semibold text-xs sm:text-sm tabular-nums">${escapeHtml(profile.stars)} Stars</span>
            </div>
          </div>
          <div class="flex flex-col gap-2.5">${rows}</div>
        </div>
      `);

      const modalBody = document.getElementById('modalBody');
      modalBody.querySelectorAll('[data-upg-star]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (performEquipmentUpgrade(btn.dataset.upgStar, 'stars')) openUpgradeShopModal();
        });
      });
      modalBody.querySelectorAll('[data-upg-coin]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (performEquipmentUpgrade(btn.dataset.upgCoin, 'coins')) openUpgradeShopModal();
        });
      });
    }

    function openSaveLoadModal() {
      const profile = getProfile();
      if (gameState.screen === 'pond' && !gameState.levelCompleteTriggered) saveActiveSession(false);
      const snap = getSavedSessionMetadata();
      const saveCode = exportSaveBundleString();
      const savedTimeStr = escapeHtml(snap && snap.savedAt ? new Date(snap.savedAt).toLocaleTimeString() : 'None');
      const checkpointDesc = snap
        ? `<b>${snap.mode === 'endless' ? 'Endless Pond' : `Island ${escapeHtml(snap.currentLevelNum)}`}</b> | Timer: <b>${escapeHtml(formatTime(snap.elapsedTime))}</b> | Coins: <b>$${escapeHtml(snap.coins)}</b> | Animals: <b>${escapeHtml((snap.animals || []).length)}</b> (Saved locally at ${savedTimeStr})`
        : 'No active mid-level pond checkpoint yet. Start any island and your pond state saves automatically.';

      showModal('Client-Side Save & Continue Manager', `
        <div class="flex flex-col gap-3 text-xs sm:text-sm">
          <div class="p-3.5 rounded-xl bg-[#e6c88a] border-2 border-[#8c5d25] flex flex-col gap-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="font-semibold text-base text-[#261403]">Local Browser Save</div>
                <div class="text-xs font-medium text-[#3d2105]">${checkpointDesc}</div>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                ${gameState.screen === 'pond' ? `<button id="btnManualSaveNow" type="button" class="glossy-green-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold">Save Checkpoint Now</button>` : ''}
                <button id="btnResumeCheckpointNow" type="button" class="glossy-amber-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold">
                  ${snap ? 'Resume Saved Checkpoint' : `Play Island ${escapeHtml(profile.unlockedLevel || 1)}`}
                </button>
              </div>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c] flex flex-col gap-2">
            <div class="font-semibold text-[#261403]">Cross-Device Save Code (Laptop, iPad & Mobile)</div>
            <p class="text-xs text-[#5a340b]">Copy this Base64 save string to transfer unlocked islands, stars, upgrades, and your mid-level checkpoint to another device:</p>
            <div class="flex items-center gap-2">
              <input id="saveCodeOutput" type="text" readonly value="${escapeHtml(saveCode)}" aria-label="Exported save code" class="flex-1 px-3 py-1.5 rounded-lg border-2 border-[#8c5a20] bg-[#fff8e7] text-[#261403] text-base font-mono" />
              <button id="btnCopySaveCode" type="button" class="glossy-blue-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap">Copy Code</button>
            </div>
            <div class="flex items-center gap-2 mt-1">
              <input id="saveCodeInput" type="text" placeholder="Paste save code from another device..." aria-label="Import save code" class="flex-1 px-3 py-1.5 rounded-lg border-2 border-[#8c5a20] bg-[#ffffff] text-[#261403] text-base font-mono" />
              <button id="btnLoadSaveCode" type="button" class="glossy-green-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap">Load Code</button>
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c] flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="font-semibold text-[#261403]">Offline Backup File (.json)</div>
              <div class="text-xs text-[#5a340b]">Download a permanent JSON snapshot to your device or restore a local backup.</div>
            </div>
            <div class="flex items-center gap-2">
              <button id="btnDownloadSaveJson" type="button" class="glossy-blue-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold">Download .JSON</button>
              <label class="glossy-amber-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer relative">
                Upload .JSON
                <input id="inputUploadSaveJson" type="file" accept=".json,application/json" class="sr-only" />
              </label>
            </div>
          </div>
        </div>
      `);

      const body = document.getElementById('modalBody');
      body.querySelector('#btnManualSaveNow')?.addEventListener('click', () => {
        saveProfile(true);
        saveActiveSession(true, true);
        openSaveLoadModal();
      });
      body.querySelector('#btnResumeCheckpointNow')?.addEventListener('click', () => {
        closeModal();
        resumeSavedSession();
      });
      body.querySelector('#btnCopySaveCode')?.addEventListener('click', () => {
        const out = body.querySelector('#saveCodeOutput');
        out.select();
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value);
        else document.execCommand('copy');
        sfx.coin();
        showToast('Save code copied to clipboard');
      });
      body.querySelector('#btnLoadSaveCode')?.addEventListener('click', () => {
        const val = body.querySelector('#saveCodeInput').value;
        if (!val) {
          showToast('Paste a Save Code first.');
          return;
        }
        confirmAndImportSaveString(val, 'Save Code');
      });
      body.querySelector('#btnDownloadSaveJson')?.addEventListener('click', () => {
        const payload = JSON.stringify({
          magic: 'LAGOON_FRENZY_V2',
          exportedAt: new Date().toISOString(),
          profile: getProfile(),
          session: getSavedSessionMetadata()
        }, null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `lagoon_frenzy_save_${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        sfx.coin();
        showToast('Downloaded Save File (.json).');
      });
      body.querySelector('#inputUploadSaveJson')?.addEventListener('change', (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        if (file.size > MAX_SAVE_STRING_LENGTH) {
          ev.target.value = '';
          showToast('Save file is too large (max 512 KB).');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          confirmAndImportSaveString(String(reader.result || ''), 'JSON backup');
        };
        reader.readAsText(file);
      });
    }

    function openGuideModal() {
      showModal('Aquatic Almanac, Recipes & Hotkeys', `
        <div class="flex flex-col gap-3 text-xs sm:text-sm">
          <div class="p-3.5 rounded-xl bg-[#e6c88a] border-2 border-[#8c5d25]">
            <h4 class="font-semibold text-base text-[#261403] mb-1">How to Play (Mobile, iPad & Desktop)</h4>
            <p class="font-medium text-[#3d2105]">Tap or click the lagoon water (or press <code>Space</code>) to scatter pellets. <b>Swipe across the pond</b> to collect floating Caviar, Pearls, Treasure Chests, and Golden Starfish—and swipe across Bears to cage them after the red splash warning. Built factories glow <b>green (READY)</b> whenever you have their ingredients in the Pier Warehouse.</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
              <div class="font-semibold text-[#261403] mb-1.5">Shore Factory Recipes</div>
              <ul class="space-y-1.5 text-xs font-medium text-[#3d2105]">
                <li><b>Incubator:</b> Red Caviar → Live Salmon</li>
                <li><b>Refinery:</b> Red Caviar → Refined Red ($110)</li>
                <li><b>Salting Plant:</b> Refined Red → Salted Barrel ($210)</li>
                <li><b>Bakery:</b> Barrel + Butter (Heli) → Caviar Sandwich ($380)</li>
                <li><b>Cannery:</b> Black Caviar + Jar (Heli) → Luxury Jar ($890)</li>
                <li><b>Jewelry Studio:</b> Pearl + Gold Bar (Heli) → Pearl Necklace ($2,400)</li>
                <li><b>Sushi &amp; Relics:</b> Caviar + Rice → Sushi ($1,850) or Chest + Vial → Ticket ($3,600)</li>
              </ul>
            </div>

            <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
              <div class="font-semibold text-[#261403] mb-1.5">Desktop Keyboard Shortcuts & Rules</div>
              <ul class="space-y-1.5 text-xs font-medium text-[#3d2105]">
                <li><b>1–6:</b> Spawn Salmon, Sturgeon, Clam, Shark, Seahorse, Dolphin.</li>
                <li><b>Space / M / F:</b> Feed Pellets, Toss Mackerel, Activate 2x Golden Frenzy.</li>
                <li><b>B / H:</b> Open Speedboat Market (B) or Helicopter Import (H).</li>
                <li><b>P / R / S / Esc:</b> Pause (P), Restart Island (R), Quick-Save (S), Close Modal (Esc).</li>
                <li><b>Coast Guard Rescue:</b> If all fish are lost with under $100 and empty stock, a free care package prevents soft-locks.</li>
              </ul>
            </div>
          </div>
        </div>
      `);
    }

    function openAwardsModal() {
      const profile = getProfile();
      const cards = AWARDS_LIST.map((aw) => {
        const earned = !!profile.awards[aw.id];
        return `
          <div class="flex items-center gap-3 p-3 rounded-xl border-2 ${earned ? 'bg-[#ffffff] border-[#b45309]' : 'bg-[#f4e8cd] border-[#9e7339] opacity-80'}">
            <div class="w-11 h-11 rounded-full shrink-0 flex items-center justify-center ${earned ? 'bg-[#fde047] border-2 border-[#b45309] text-[#261403]' : 'bg-[#e6d5b3] border border-[#9e7339] text-[#5a340b]'}" aria-hidden="true">
              <svg width="20" height="20" class="ui-icon" aria-hidden="true"><use href="${earned ? '#ico-trophy' : '#ico-lock'}"/></svg>
            </div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-semibold text-[#261403]">${escapeHtml(aw.title)}</span>
                <span class="px-2 py-0.5 rounded-full text-xs font-semibold ${earned ? 'bg-[#dcfce7] text-[#14532d]' : 'bg-[#e6d5b3] text-[#4a2806]'}">${earned ? 'Unlocked' : 'Locked'}</span>
              </div>
              <div class="text-xs font-medium text-[#5a340b] mt-0.5">${escapeHtml(aw.desc)}</div>
            </div>
          </div>
        `;
      }).join('');
      showModal('Royal Aquarium Awards & Trophies', `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${cards}</div>`);
    }

    function openOptionsModal() {
      const profile = getProfile();
      const volPct = Math.round((profile.audio?.volume ?? 0.75) * 100);
      showModal('Game Options & Audio Controls', `
        <div class="flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
            <div>
              <div class="font-semibold text-[#261403]">Save & Load / Cross-Device Transfer</div>
              <div class="text-xs font-medium text-[#5a340b]">Manage local browser checkpoints, portable Base64 codes, and JSON backups.</div>
            </div>
            <button id="btnModalOpenSaveManager" type="button" class="glossy-green-btn px-4 py-2 rounded-xl text-xs font-semibold">Open Save Manager</button>
          </div>

          <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c] flex flex-col gap-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="font-semibold text-[#261403]">Audio Mixer (SFX & Tropical BGM)</div>
                <div class="text-xs font-medium text-[#5a340b]">Toggle sound effects or marimba music independently.</div>
              </div>
              <div class="flex items-center gap-1.5">
                <button id="btnToggleSfx" type="button" class="${sfx.sfxEnabled ? 'glossy-green-btn' : 'glossy-blue-btn'} px-3 py-1.5 rounded-xl text-xs font-semibold">SFX: ${sfx.sfxEnabled ? 'ON' : 'OFF'}</button>
                <button id="btnToggleBgm" type="button" class="${sfx.bgmEnabled ? 'glossy-green-btn' : 'glossy-blue-btn'} px-3 py-1.5 rounded-xl text-xs font-semibold">Music: ${sfx.bgmEnabled ? 'ON' : 'OFF'}</button>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <label for="rngMasterVolume" class="text-xs font-semibold text-[#261403] whitespace-nowrap">Volume (<span id="lblMasterVol">${volPct}%</span>)</label>
              <input id="rngMasterVolume" type="range" min="0" max="100" value="${volPct}" class="flex-1 accent-[#0284c7]" />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
            <div>
              <div class="font-semibold text-[#261403]">WebGL 3D Ocean Shader (Three.js)</div>
              <div class="text-xs font-medium text-[#5a340b]">Real-time wave caustics, sun-glitter &amp; 3D sparkles (turn OFF for battery saver).</div>
            </div>
            <button id="btnToggleWebgl" type="button" class="${profile.graphics?.webglWater !== false ? 'glossy-green-btn' : 'glossy-blue-btn'} px-3.5 py-1.5 rounded-xl text-xs font-semibold">${profile.graphics?.webglWater !== false ? '3D Water: ON' : '3D Water: OFF'}</button>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
            <div>
              <div class="font-semibold text-[#261403]">Unlock All ${CAREER_LEVELS.length} Islands (6 Acts) + 60 Bonus Stars</div>
              <div class="text-xs font-medium text-[#5a340b]">Jump directly to Sunken Atlantis or Poseidon's Odyssey and test Lv.5 fleet upgrades.</div>
            </div>
            <button id="btnUnlockAllSandbox" type="button" class="glossy-amber-btn px-4 py-2 rounded-xl text-xs font-semibold">Unlock All 36 & +60 Stars</button>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
            <div>
              <div class="font-semibold text-[#261403]">Reset Local Browser Save</div>
              <div class="text-xs font-medium text-[#5a340b]">Reset career stars, upgrades, and unlocked islands back to Island 1.</div>
            </div>
            <button id="btnResetProfile" type="button" class="glossy-red-btn px-4 py-2 rounded-xl text-xs font-semibold">Reset Save</button>
          </div>
        </div>
      `);

      const body = document.getElementById('modalBody');
      body.querySelector('#btnModalOpenSaveManager')?.addEventListener('click', openSaveLoadModal);
      body.querySelector('#btnToggleWebgl')?.addEventListener('click', () => {
        const cur = getProfile();
        cur.graphics = cur.graphics || { webglWater: true };
        cur.graphics.webglWater = cur.graphics.webglWater === false;
        if (cur.graphics.webglWater) ensureWebglBackdrop();
        const bd = getBackdrop();
        if (bd) bd.setEnabled(cur.graphics.webglWater);
        saveProfile();
        drawPondScene();
        openOptionsModal();
      });
      body.querySelector('#btnToggleSfx')?.addEventListener('click', () => {
        const cur = getProfile();
        cur.audio.sfxEnabled = !cur.audio.sfxEnabled;
        sfx.configure(cur.audio);
        updateAudioButtonUI();
        saveProfile();
        openOptionsModal();
      });
      body.querySelector('#btnToggleBgm')?.addEventListener('click', () => {
        const cur = getProfile();
        cur.audio.bgmEnabled = !cur.audio.bgmEnabled;
        sfx.configure(cur.audio);
        updateAudioButtonUI();
        saveProfile();
        openOptionsModal();
      });
      body.querySelector('#rngMasterVolume')?.addEventListener('input', (ev) => {
        const cur = getProfile();
        const pct = parseInt(ev.target.value, 10);
        cur.audio.volume = pct / 100;
        sfx.configure(cur.audio);
        const lbl = body.querySelector('#lblMasterVol');
        if (lbl) lbl.textContent = `${pct}%`;
        saveProfile();
      });
      body.querySelector('#btnUnlockAllSandbox')?.addEventListener('click', () => {
        const cur = getProfile();
        cur.unlockedLevel = CAREER_LEVELS.length;
        cur.stars += 60;
        sfx.fanfare();
        saveProfile();
        showToast(`All ${CAREER_LEVELS.length} Islands unlocked + 60 Stars added.`);
        closeModal();
      });
      body.querySelector('#btnResetProfile')?.addEventListener('click', () => {
        const cur = getProfile();
        openConfirmModal({
          title: 'Reset Local Browser Save?',
          message: 'This will permanently erase your career stars, unlocked islands, harbor upgrades, awards, and active checkpoint in this browser.',
          detailHtml: `
            <div><b>Current Profile:</b> ${escapeHtml(cur.playerName)} | Island ${escapeHtml(cur.unlockedLevel)} / ${CAREER_LEVELS.length} | ${escapeHtml(cur.stars)} Stars</div>
            <div class="text-[#5a340b]">Tip: Export a Save Code or .JSON backup in Save Manager first if you want a copy.</div>
          `,
          confirmLabel: 'Yes, Reset Save',
          confirmClass: 'glossy-red-btn',
          onCancel: () => openOptionsModal(),
          onConfirm: () => {
            setProfile(JSON.parse(JSON.stringify(DEFAULT_PROFILE)));
            syncProfileVisualsAndAudio();
            clearSavedSession();
            saveProfile(true);
            showToast('Local save profile reset to Island 1.');
            closeModal();
          }
        });
      });
    }

    function openLevelCompleteModal(medal, bonusStars) {
      const profile = getProfile();
      const nextLvl = gameState.currentLevelNum + 1;
      const hasNext = nextLvl <= CAREER_LEVELS.length;
      const medalStyle = medal === 'Gold'
        ? 'bg-[#fde047] border-[#b45309] text-[#261403]'
        : (medal === 'Silver'
          ? 'bg-[#e2e8f0] border-[#475569] text-[#1e293b]'
          : 'bg-[#fdba74] border-[#9a3412] text-[#431407]');

      showModal('Island Complete', `
        <div class="flex flex-col items-center text-center gap-3 py-2">
          <div id="victoryMedalIcon" class="w-16 h-16 rounded-full border-2 flex items-center justify-center shadow-md ${medalStyle}" aria-hidden="true">
            <svg width="32" height="32" class="ui-icon" style="width:32px;height:32px;" aria-hidden="true"><use href="#ico-trophy"/></svg>
          </div>
          <h4 class="text-2xl font-bold text-[#261403]">Island ${escapeHtml(gameState.currentLevelNum)} Complete — ${escapeHtml(medal)} Medal</h4>
          <p class="text-sm font-medium text-[#5a340b] tabular-nums">Your Time: <b>${escapeHtml(formatTime(gameState.elapsedTime))}</b> (Gold Target: ${escapeHtml(formatTime(gameState.goldTargetTime))})</p>
          <div class="px-4 py-2 rounded-full bg-amber-300 border-2 border-amber-600 font-semibold text-[#261403] tabular-nums">
            +${escapeHtml(bonusStars)} Career Stars Earned (Total: ${escapeHtml(profile.stars)} Stars)
          </div>
          <div class="flex flex-wrap items-center justify-center gap-3 mt-2">
            <button id="btnWinMap" type="button" class="glossy-blue-btn px-5 py-2.5 rounded-full text-sm font-semibold">Island Map</button>
            <button id="btnWinShop" type="button" class="glossy-amber-btn px-5 py-2.5 rounded-full text-sm font-semibold">Upgrade Shop</button>
            <button id="btnWinCopySummary" type="button" class="glossy-blue-btn px-4 py-2.5 rounded-full text-sm font-semibold">Copy Run Summary</button>
            ${hasNext ? `<button id="btnWinNext" type="button" class="glossy-green-btn px-6 py-2.5 rounded-full text-sm font-semibold">Play Island ${nextLvl}</button>` : ''}
          </div>
        </div>
      `);

      const body = document.getElementById('modalBody');
      const medalEl = body.querySelector('#victoryMedalIcon');
      if (medalEl && window.gsap && !prefersReducedMotion()) {
        window.gsap.fromTo(medalEl, { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.26, ease: 'power3.out' });
      }
      body.querySelector('#btnWinMap')?.addEventListener('click', () => {
        closeModal();
        showMapScreen();
      });
      body.querySelector('#btnWinShop')?.addEventListener('click', openUpgradeShopModal);
      body.querySelector('#btnWinCopySummary')?.addEventListener('click', () => {
        const summary = `Lagoon Frenzy: Gone Fishing — Island ${gameState.currentLevelNum} Complete (${medal} Medal, ${formatTime(gameState.elapsedTime)}) | ${profile.stars} Career Stars`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(summary).catch(() => {});
        }
        sfx.coin();
        showToast('Run summary copied to clipboard');
      });
      body.querySelector('#btnWinNext')?.addEventListener('click', () => {
        closeModal();
        startPondLevel(nextLvl, 'career');
      });
    }

    return {
      isModalOpen,
      showModal,
      closeModal,
      openConfirmModal,
      confirmAndImportSaveString,
      requestRestartLevel,
      openBoatMarketModal,
      openHelicopterModal,
      openUpgradeShopModal,
      openSaveLoadModal,
      openGuideModal,
      openAwardsModal,
      openOptionsModal,
      openLevelCompleteModal
    };
  }

  const exported = { createModalController };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  } else {
    root.LagoonModals = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
