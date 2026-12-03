class AutoTrainer {

  constructor(mainApp) {
      this.mainApp = mainApp;
      this.isRunning = false;
      this.pace = 'normal'; // 'normal' | 'fast' | 'turbo' | 'hyper' | 'warp'
      this.overlapMode = false;
      this.metaEvolutionMode = false;
      this.episodeTrialLimit = 32;
      this.episodeCount = 0;
      this._episodeStartTrials = 0;
      this._episodeStartHits = 0;
      this._episodeStartCross = 0;
      this._episodeStartTimeouts = 0;
      this.bestMetaGenome = null;
      this.bestMetaFitness = -Infinity;
      this.evolutionLog = [];
      this.timelineBuckets = [];
      this._bucketAcc = { trials: 0, hits: 0, crossHits: 0, wrongBulbs: 0, timeouts: 0, stepsSum: 0, respMsSum: 0 };

      this.maxConcurrentTrials = 2;
      this.pairs = [];
      this.activeTrials = [];
      this.recentTrials = [];
      this.currentTrial = null;
      this.phase = 'idle'; // 'idle' | 'ready' | 'walking' | 'feedback'
      this.nextActionAt = 0;
      this.nextOverlapAt = 0;
      this.pendingFeedback = [];
      this._lastPairId = null;
      this._focusStreak = 0;

      this.totalTrials = 0;
      this.totalHits = 0;
      this.totalCrossHits = 0;
      this.totalWrongBulbs = 0;
      this.totalTimeouts = 0;
      this.recentOutcomeWindow = [];
      this.responseTimesMs = [];
      this.epochHistory = [];
      this._epochSize = 10;
      this._epochAcc = { trials: 0, hits: 0, crossHits: 0, wrongBulbs: 0, timeouts: 0, stepsSum: 0, respMsSum: 0 };
      this.beforeSnapshot = null;
      this.lastEventSummary = '';
      this.onStateChange = null;
    }

  getSpeedMultiplier() {
      if (!this.isRunning) return 1.0;
      if (this.pace === 'warp') return 0.05;
      if (this.pace === 'hyper') return 0.11;
      if (this.pace === 'turbo') return 0.24;
      if (this.pace === 'fast') return 0.55;
      return 1.0;
    }

  _getDelays() {
      const s = this.getSpeedMultiplier();
      return {
        firstFeedbackMs: Math.round(300 * s),
        secondFeedbackGapMs: Math.round(240 * s),
        betweenTrialsMs: Math.round(520 * s),
        overlapGapMs: Math.round(360 * s)
      };
    }
  setPace(pace) {
      if (pace === 'normal' || pace === 'fast' || pace === 'turbo' || pace === 'hyper' || pace === 'warp') {
        this.pace = pace;
        this._notify();
      }
    }
  _arePairsValid() {
    if (!this.pairs || this.pairs.length === 0) return false;
    const buttons = this.mainApp.buttonInstances || [];
    const bulbs = this.mainApp.bulbInstances || [];
    if (buttons.length === 0 || bulbs.length === 0) return false;
    if (this.pairs.length !== buttons.length) return false;
    const btnSet = new Set(buttons);
    const bulbSet = new Set(bulbs);
    return this.pairs.every((p) => btnSet.has(p.button) && bulbSet.has(p.targetBulb));
  }

  assignRandomPairs() {
      const buttons = this.mainApp.buttonInstances || [];
      const bulbs = this.mainApp.bulbInstances || [];
      this.pairs = [];
      this._lastPairId = null;

      if (buttons.length === 0 || bulbs.length === 0) {
        this._notify();
        return;
      }

      const usedBulbs = new Set();

      for (let i = 0; i < buttons.length; i++) {
        const btn = buttons[i];
        const btnHex = btn.colorHex !== undefined ? btn.colorHex : (btn.color ? btn.color.getHex() : null);

        // Prefer an unused bulb of the SAME color, or any bulb of the SAME color, else fallback
        let targetBulb = bulbs.find((b) => !usedBulbs.has(b) && (b.colorHex === btnHex || (b.color && b.color.getHex() === btnHex)));
        if (!targetBulb) {
          targetBulb = bulbs.find((b) => b.colorHex === btnHex || (b.color && b.color.getHex() === btnHex));
        }
        if (!targetBulb) {
          targetBulb = bulbs[i % bulbs.length];
        }
        usedBulbs.add(targetBulb);

        const bulbIdx = bulbs.indexOf(targetBulb);
        const colorHexStr = btn.color ? '#' + btn.color.getHexString() : '#ff5555';
        const bulbHexStr = targetBulb.color ? '#' + targetBulb.color.getHexString() : colorHexStr;

        this.pairs.push({
          id: i,
          buttonIndex: i,
          bulbIndex: bulbIdx >= 0 ? bulbIdx : (i % bulbs.length),
          button: btn,
          targetBulb,
          colorHex: btnHex,
          colorName: btn.colorName || colorHexStr,
          buttonColor: colorHexStr,
          bulbColor: bulbHexStr,
          attempts: 0,
          hits: 0,
          wrongBulbs: 0,
          timeouts: 0,
          recentResults: [],
          consecutiveFails: 0,
          consecutiveFastHits: 0,
          bestSteps: Infinity,
          lastSteps: null
        });
      }

      this._notify();
    }
  rebindBulbs(oldBulbs, newBulbs) {
    if (!Array.isArray(oldBulbs) || !Array.isArray(newBulbs) || this.pairs.length === 0) return;
    for (const pair of this.pairs) {
      const idx = oldBulbs.indexOf(pair.targetBulb);
      if (idx >= 0 && newBulbs[idx]) {
        pair.targetBulb = newBulbs[idx];
        pair.bulbIndex = idx;
        if (this.currentTrial && this.currentTrial.pair === pair && this.mainApp.activeTargetBulb === oldBulbs[idx]) {
          this.mainApp.activeTargetBulb = newBulbs[idx];
        }
      }
    }
    this._notify();
  }

  onDevicesChanged() {
      this.activeTrials = [];
      this.recentTrials = [];
      this.currentTrial = null;
      this.pendingFeedback = [];
      this.mainApp.activeTargetBulb = null;
      this.assignRandomPairs();
      if (this.isRunning) {
        if (this.pairs.length === 0) {
          this.stop();
        } else {
          this.phase = 'ready';
          this.nextActionAt = performance.now() + 450;
        }
      }
      this._notify();
    }

  resetStats() {
      this.totalTrials = 0;
      this.totalHits = 0;
      this.totalCrossHits = 0;
      this.totalWrongBulbs = 0;
      this.totalTimeouts = 0;
      this.recentOutcomeWindow = [];
      this.responseTimesMs = [];
      this.epochHistory = [];
      this.timelineBuckets = [];
      this._epochAcc = { trials: 0, hits: 0, crossHits: 0, wrongBulbs: 0, timeouts: 0, stepsSum: 0, respMsSum: 0 };
      this._bucketAcc = { trials: 0, hits: 0, crossHits: 0, wrongBulbs: 0, timeouts: 0, stepsSum: 0, respMsSum: 0 };
      this.recentTrials = [];
      this.beforeSnapshot = null;
      this.lastEventSummary = '';
      for (const p of this.pairs) {
        p.attempts = 0;
        p.hits = 0;
        p.wrongBulbs = 0;
        p.timeouts = 0;
        p.recentResults = [];
        p.consecutiveFails = 0;
        p.consecutiveFastHits = 0;
        p.bestSteps = Infinity;
        p.lastSteps = null;
      }
      const cfg = this.mainApp?.getTrainingConfig ? this.mainApp.getTrainingConfig() : {};
      this.curriculumLimit = (cfg.curriculumEnabled && this.pairs.length > 2) ? 2 : this.pairs.length;
      this._notify();
    }
  rerollTargets() {
      this.activeTrials = [];
      this.recentTrials = [];
      this.currentTrial = null;
      this.pendingFeedback = [];
      this.mainApp.activeTargetBulb = null;
      this.assignRandomPairs();
      if (this.isRunning) {
        this.phase = 'ready';
        this.nextActionAt = performance.now() + 300;
        this.mainApp.updateStatusHUD(`🤖 Auto-Train: Picked ${this.pairs.length} new button → bulb target pairs!`);
      }
      this._notify();
    }

  start() {
      if (!this._arePairsValid()) {
        this.assignRandomPairs();
      }
      if (this.pairs.length === 0) {
        this.mainApp.updateStatusHUD('Cannot start Auto-Train: need at least one button and one bulb.');
        return false;
      }

      if (!this.beforeSnapshot && this.totalTrials === 0 && this.mainApp?.trainingLab?.captureDenseSnapshot) {
        this.beforeSnapshot = this.mainApp.trainingLab.captureDenseSnapshot('before_session');
      }

      this.isRunning = true;
      this.activeTrials = [];
      this.recentTrials = [];
      this.currentTrial = null;
      this.pendingFeedback = [];
      this.phase = 'ready';
      this.nextActionAt = performance.now() + 180;
      this.nextOverlapAt = this.nextActionAt + this._getDelays().overlapGapMs;
      this.lastEventSummary = `Target pairs locked (${this.pairs.length} buttons)`;
      this.mainApp.updateStatusHUD(`🤖 Auto-Train started — training ${this.pairs.length} button → bulb pairs...`);
      this._notify();
      return true;
    }
  stop() {
      if (!this.isRunning && this.phase === 'idle') return;
      this.isRunning = false;
      this.phase = 'idle';
      this.activeTrials = [];
      this.currentTrial = null;
      this.pendingFeedback = [];
      this.mainApp.activeTargetBulb = null;
      this.mainApp.updateStatusHUD('⏹ Auto-Train stopped.');
      this._notify();
    }
  toggle() {
    if (this.isRunning) {
      this.stop();
      return false;
    }
    return this.start();
  }

  isPairStabilized(pair) {
    if (!pair || pair.attempts < 3) return false;
    if (pair.consecutiveFastHits >= 2) return true;
    if (pair.recentResults.length >= 4) {
      const hits = pair.recentResults.reduce((s, v) => s + (v ? 1 : 0), 0);
      return hits / pair.recentResults.length >= 0.75;
    }
    return false;
  }

  getStabilizedCount() {
    let count = 0;
    for (const p of this.pairs) {
      if (this.isPairStabilized(p)) count++;
    }
    return count;
  }

  _pickNextPair(excludePairIds = null) {
      if (!this.pairs || this.pairs.length === 0) return null;
      const activeSlice = (this.curriculumLimit && this.curriculumLimit < this.pairs.length)
        ? this.pairs.slice(0, this.curriculumLimit)
        : this.pairs;
      if (activeSlice.length === 1) return activeSlice[0];

      const pool = excludePairIds && excludePairIds.size < activeSlice.length
        ? activeSlice.filter((p) => !excludePairIds.has(p.id))
        : activeSlice;

      const lastPair = !excludePairIds && this._lastPairId !== null
        ? pool.find((p) => p.id === this._lastPairId)
        : null;

      if (lastPair && !this.isPairStabilized(lastPair)) {
        const streakCap = lastPair.lastOutcomeWasHit ? 3 : 2;
        if ((this._focusStreak || 0) < streakCap && (lastPair.lastOutcomeWasHit || Math.random() < 0.72)) {
          return lastPair;
        }
      }

      const weights = pool.map((p) => {
        const isLast = this._lastPairId === p.id;
        let w = 1.0;

        if (p.attempts === 0) {
          w = 3.8;
        } else {
          const recent = p.recentResults;
          const acc = recent.length > 0
            ? recent.reduce((sum, ok) => sum + (ok ? 1 : 0), 0) / recent.length
            : 0.5;
          w = 0.60 + (1.0 - acc) * 2.6;
          if (this.isPairStabilized(p)) {
            w *= 0.36;
          }
          if (p.consecutiveFails >= 2) {
            w *= 1.35;
          }
        }

        if (isLast) {
          w *= 0.16;
        }

        return Math.max(0.05, w);
      });

      const total = weights.reduce((a, b) => a + b, 0);
      let roll = Math.random() * total;
      for (let i = 0; i < pool.length; i++) {
        roll -= weights[i];
        if (roll <= 0) return pool[i];
      }
      return pool[pool.length - 1];
    }
  _launchTrial(isOverlap = false) {
      if (!this._arePairsValid()) {
        this.assignRandomPairs();
      }

      const activeIds = new Set(this.activeTrials.map((t) => t.pair.id));
      const pair = this._pickNextPair(isOverlap ? activeIds : null);
      if (!pair) {
        if (!isOverlap) this.stop();
        return null;
      }

      if (this._lastPairId === pair.id) {
        this._focusStreak = (this._focusStreak || 0) + 1;
      } else {
        this._focusStreak = 1;
      }
      this._lastPairId = pair.id;

      const btn = pair.button;
      const targetBulb = pair.targetBulb;

      const startPos = btn.anchorNeuron ? btn.anchorNeuron.position : btn.group.position;
      const targetPos = targetBulb.anchorNeuron ? targetBulb.anchorNeuron.position : targetBulb.group.position;
      const dist = startPos.distanceTo(targetPos);
      const estMinSteps = Math.max(4, Math.round((dist / 0.16) * 1.15));

      const maxSteps = this.mainApp.maxSteps !== undefined ? this.mainApp.maxSteps : 180;
      const fastCutoff = Math.max(6, Math.round(estMinSteps * 1.85 + 6));
      const slowCutoff = Math.max(fastCutoff + 12, Math.round(estMinSteps * 3.4 + 16));
      const failPad = Math.min(28, pair.consecutiveFails * 6);
      const patienceLimit = Math.min(
        Math.max(20, maxSteps - 6),
        Math.max(40, Math.round(estMinSteps * 4.4 + 24 + failPad))
      );
      const stepDur = Math.max(4, (this.mainApp.speed || 95) * this.getSpeedMultiplier());
      const patienceMs = Math.max(1800, patienceLimit * stepDur * 1.65 + 900);

      const explorationBoost = 1.0 + Math.min(3.2, pair.consecutiveFails * 0.45);

      btn.pressActive = true;
      btn.pressStartTime = performance.now();
      btn.pressFrames = 0;
      if (this.mainApp.devices && this.pace !== 'hyper' && this.pace !== 'warp') {
        this.mainApp.devices.playClickSound();
      }

      this.mainApp.activeTargetBulb = targetBulb;
      const walker = this.mainApp.startWalkerFromButton(btn, {
        origin: 'auto',
        explorationBoost,
        preserveWarmth: this.activeTrials.length > 0
      });

      if (!walker) {
        if (this.activeTrials.length === 0) {
          this.mainApp.activeTargetBulb = null;
          this.phase = 'ready';
          this.nextActionAt = performance.now() + 450;
        }
        return null;
      }

      const now = performance.now();
      this.totalTrials++;
      const trial = {
        pair,
        walker,
        startTime: now,
        fastCutoff,
        slowCutoff,
        patienceLimit,
        patienceMs,
        isOverlap
      };
      this.activeTrials.push(trial);
      this.currentTrial = trial;
      this.recentTrials.push({
        pair,
        targetBulb,
        startTime: now,
        satisfied: false
      });
      if (this.recentTrials.length > 10) {
        this.recentTrials.shift();
      }

      this.phase = 'walking';
      this.lastEventSummary = `Btn #${pair.buttonIndex + 1} → Bulb #${pair.bulbIndex + 1}${isOverlap ? ' (Overlap)' : ''}`;
      this.mainApp.updateStatusHUD(
        `🤖 Auto-Train #${this.totalTrials}: ${pair.colorName || 'Btn'} seeking matching bulb${this.activeTrials.length > 1 ? ` (${this.activeTrials.length} active)` : ''}...`
      );
      this._notify();
      return trial;
    }
  _recordRecent(pair, isHit) {
    pair.recentResults.push(Boolean(isHit));
    if (pair.recentResults.length > 6) {
      pair.recentResults.shift();
    }
  }

  _evaluateCompletedTrial(trial, now) {
      if (!trial) return;

      const { pair, walker } = trial;
      const outcome = walker.outcome || 'timeout';
      const reachedBulb = walker.reachedBulb || null;
      const steps = walker.history ? walker.history.length : 0;
      const responseMs = Math.round(now - trial.startTime);
      const pathNeurons = walker.history ? walker.history.slice() : null;
      const cfg = this.mainApp?.getTrainingConfig ? this.mainApp.getTrainingConfig() : {};
      const paceScale = this.getSpeedMultiplier();

      pair.attempts++;
      pair.lastSteps = steps;
      this.responseTimesMs.push(responseMs);
      if (this.responseTimesMs.length > 120) this.responseTimesMs.shift();

      this._epochAcc.trials++;
      this._epochAcc.stepsSum += steps;
      this._epochAcc.respMsSum += responseMs;
      this._bucketAcc.trials++;
      this._bucketAcc.stepsSum += steps;
      this._bucketAcc.respMsSum += responseMs;

      const meshes = this.mainApp?.meshes || [];
      let meanSize = 0.48;
      if (meshes.length > 0) {
        let sum = 0;
        for (const m of meshes) sum += (m.userData.targetStrength ?? m.userData.strength ?? 0.48);
        meanSize = sum / meshes.length;
      }
      const bloatRatio = Math.max(0, meanSize - (cfg.targetMeanStrength ?? 0.50));
      const bloatSens = cfg.bloatDampStrength ?? 5.0;

      const btnHex = pair.colorHex;
      const reachedHex = reachedBulb ? (reachedBulb.colorHex !== undefined ? reachedBulb.colorHex : reachedBulb.color?.getHex?.()) : null;
      const isSameColorBulb = Boolean(reachedBulb && btnHex !== null && reachedHex === btnHex);
      const isDirectHit = Boolean(outcome === 'bulb' && (reachedBulb === pair.targetBulb || isSameColorBulb));

      const optimalWindowMs = Math.max(120, trial.slowCutoff * Math.max(4, (this.mainApp.speed || 95) * paceScale) * 1.2);
      let crossMatch = null;
      if (outcome === 'bulb' && reachedBulb && !isDirectHit) {
        for (let i = this.recentTrials.length - 1; i >= 0; i--) {
          const rt = this.recentTrials[i];
          const rtHex = rt.pair?.colorHex;
          const matchesCrossColor = reachedHex !== null && rtHex === reachedHex;
          if (!rt.satisfied && (rt.targetBulb === reachedBulb || matchesCrossColor) && (now - rt.startTime) <= optimalWindowMs) {
            crossMatch = rt;
            break;
          }
        }
      }

      const isCrossHit = Boolean(crossMatch);
      const isAnyHit = isDirectHit || isCrossHit;
      const adaptive = this._computeAdaptiveScaling(pair, isAnyHit, steps, trial, cfg);
      const rewardDelay = this.overlapMode ? 0 : (cfg.rewardDelayMs ?? 280) * paceScale;
      const punishDelay = this.overlapMode ? 0 : (cfg.punishDelayMs ?? 280) * paceScale;
      let appliedIntensity = 1.0;

      if (isAnyHit) {
        if (isDirectHit) {
          pair.hits++;
          pair.consecutiveFails = 0;
          pair.lastOutcomeWasHit = true;
          this._recordRecent(pair, true);
          if (steps < pair.bestSteps) pair.bestSteps = steps;
        } else {
          crossMatch.satisfied = true;
          crossMatch.pair.hits++;
          crossMatch.pair.consecutiveFails = 0;
          crossMatch.pair.lastOutcomeWasHit = true;
          this._recordRecent(crossMatch.pair, true);
          this.totalCrossHits++;
          this._epochAcc.crossHits++;
          this._bucketAcc.crossHits++;
        }

        this.totalHits++;
        this._epochAcc.hits++;
        this._bucketAcc.hits++;
        this.recentOutcomeWindow.push(1);
        if (this.recentOutcomeWindow.length > 40) this.recentOutcomeWindow.shift();

        const isFast = steps <= trial.fastCutoff;
        const isMedium = steps <= trial.slowCutoff;
        if (isFast) pair.consecutiveFastHits++;
        else pair.consecutiveFastHits = 0;

        let intensity = isFast ? (cfg.fastRewardMult ?? 1.45) : (isMedium ? (cfg.medRewardMult ?? 1.05) : (cfg.slowRewardMult ?? 0.65));
        intensity *= adaptive.rewardMult;
        if (bloatRatio > 0.02) intensity *= Math.max(0.35, 1.0 - bloatRatio * bloatSens);
        appliedIntensity = intensity;

        const colorLbl = pair.colorName || `Bulb #${pair.bulbIndex + 1}`;
        const tag = adaptive.tag ? ` [${adaptive.tag}]` : '';
        this.pendingFeedback.push({
          at: now + rewardDelay,
          isReward: true,
          intensity,
          targetNeurons: pathNeurons,
          message: isCrossHit
            ? `🔀 Timely ${crossMatch.pair.colorName || 'Color'} Hit (${steps} steps) — Pleasure 👍${tag}`
            : (isFast
              ? `⚡ Fast ${colorLbl} hit (${steps} steps)! Pleasure 👍${tag}`
              : `✅ Lit matching ${colorLbl} bulb (${steps} steps) — Pleasure 👍${tag}`)
        });

        const bonusPulses = Math.max(0, Math.min(2, Math.round(cfg.bonusRewardPulses ?? 1)));
        const bonusGap = (cfg.bonusPulseGapMs ?? 240) * paceScale;
        const bonusScale = cfg.bonusPulseScale ?? 0.72;
        if (isFast && !this.overlapMode && bloatRatio < 0.05 && adaptive.rewardMult > 0.55) {
          for (let bp = 1; bp <= bonusPulses; bp++) {
            this.pendingFeedback.push({
              at: now + rewardDelay + bp * bonusGap,
              isReward: true,
              intensity: intensity * bonusScale,
              targetNeurons: pathNeurons,
              message: `🍯 Bonus Pleasure #${bp} for fast ${colorLbl} route!`
            });
          }
        }

        this.lastEventSummary = isCrossHit ? `Cross-Hit (${steps} steps)` : `${colorLbl} Hit (${steps} steps)`;
      } else if (outcome === 'bulb' && reachedBulb) {
        pair.wrongBulbs++;
        this.totalWrongBulbs++;
        this._epochAcc.wrongBulbs++;
        this._bucketAcc.wrongBulbs++;
        pair.consecutiveFails++;
        pair.consecutiveFastHits = 0;
        pair.lastOutcomeWasHit = false;
        this._recordRecent(pair, false);
        this.recentOutcomeWindow.push(0);
        if (this.recentOutcomeWindow.length > 40) this.recentOutcomeWindow.shift();

        const wrongLabel = reachedBulb.colorName || 'wrong bulb';
        const punishIntensity = ((cfg.wrongBulbPunishMult ?? 1.05) * adaptive.punishMult) + Math.min(0.8, bloatRatio * 8.0);
        appliedIntensity = punishIntensity;
        const tag = adaptive.tag ? ` [${adaptive.tag}]` : '';
        this.pendingFeedback.push({
          at: now + punishDelay,
          isReward: false,
          intensity: punishIntensity,
          targetNeurons: pathNeurons,
          message: `❌ ${pair.colorName || 'Btn'} lit ${wrongLabel} (${steps} steps) — Pain 👎${tag}`
        });
        this.lastEventSummary = `Wrong color (${steps} steps, Pain)`;
      } else {
        pair.timeouts++;
        this.totalTimeouts++;
        this._epochAcc.timeouts++;
        this._bucketAcc.timeouts++;
        pair.consecutiveFails++;
        pair.consecutiveFastHits = 0;
        pair.lastOutcomeWasHit = false;
        this._recordRecent(pair, false);
        this.recentOutcomeWindow.push(0);
        if (this.recentOutcomeWindow.length > 40) this.recentOutcomeWindow.shift();

        const punishIntensity = ((cfg.timeoutPunishMult ?? 0.85) * adaptive.punishMult) + Math.min(0.8, bloatRatio * 8.0);
        appliedIntensity = punishIntensity;
        const tag = adaptive.tag ? ` [${adaptive.tag}]` : '';
        this.pendingFeedback.push({
          at: now + punishDelay,
          isReward: false,
          intensity: punishIntensity,
          targetNeurons: pathNeurons,
          message: `💨 ${pair.colorName || 'Signal'} missed (${steps} steps) — Pain 👎${tag}`
        });
        this.lastEventSummary = `Missed (${steps} steps, Pain)`;
      }

      this._checkCurriculumUnlock(cfg);

      if (this.evolutionEngine) {
        this.evolutionEngine.recordTrial({
          isHit: isAnyHit,
          isDirect: isDirectHit,
          isWrongBulb: outcome === 'bulb' && !isAnyHit,
          isTimeout: outcome !== 'bulb',
          steps,
          meanSize,
          appliedIntensity
        });
      }

      if (this._epochAcc.trials >= this._epochSize) {
        const ep = this.epochHistory.length + 1;
        const n = this._epochAcc.trials;
        this.epochHistory.push({
          epoch: ep,
          trials: n,
          hits: this._epochAcc.hits,
          crossHits: this._epochAcc.crossHits,
          hitRate: Number((this._epochAcc.hits / n).toFixed(3)),
          avgSteps: Number((this._epochAcc.stepsSum / n).toFixed(1)),
          avgResponseMs: Math.round(this._epochAcc.respMsSum / n),
          meanSize: Number(meanSize.toFixed(3)),
          stabilized: this.getStabilizedCount()
        });
        if (this.epochHistory.length > 80) this.epochHistory.shift();
        this._epochAcc = { trials: 0, hits: 0, crossHits: 0, wrongBulbs: 0, timeouts: 0, stepsSum: 0, respMsSum: 0 };
      }

      if (this._bucketAcc.trials >= 25) {
        const bn = this._bucketAcc.trials;
        this.timelineBuckets.push({
          trialEnd: this.totalTrials,
          hitRate: Number((this._bucketAcc.hits / bn).toFixed(3)),
          crossHits: this._bucketAcc.crossHits,
          wrongBulbs: this._bucketAcc.wrongBulbs,
          timeouts: this._bucketAcc.timeouts,
          avgSteps: Number((this._bucketAcc.stepsSum / bn).toFixed(1)),
          meanSize: Number(meanSize.toFixed(3))
        });
        if (this.timelineBuckets.length > 240) this.timelineBuckets.shift();
        this._bucketAcc = { trials: 0, hits: 0, crossHits: 0, wrongBulbs: 0, timeouts: 0, stepsSum: 0, respMsSum: 0 };
      }

      this._notify();
    }
  update() {
      if (!this.isRunning) return;

      const now = performance.now();
      const delays = this._getDelays();

      while (this.pendingFeedback.length > 0 && this.pendingFeedback[0].at <= now) {
        const fb = this.pendingFeedback.shift();
        this.mainApp.rewardPunish(fb.isReward, {
          intensity: fb.intensity || 1.0,
          targetNeurons: fb.targetNeurons || null,
          isAuto: true
        });
        if (fb.message) {
          this.mainApp.updateStatusHUD(fb.message);
        }
      }

      if (this.phase === 'ready') {
        if (this.metaEvolutionMode) {
          if (this.evolutionEngine) {
            this.evolutionEngine.step(now);
          } else if ((this.totalTrials - this._episodeStartTrials) >= this.episodeTrialLimit) {
            this._advanceMetaEpisode();
          }
        }
        if (now >= this.nextActionAt) {
          const trial = this._launchTrial(false);
          if (trial && this.overlapMode) {
            this.nextOverlapAt = now + delays.overlapGapMs;
          }
        }
        return;
      }

      if (this.phase === 'walking') {
        const activeWalkers = this.mainApp.gridWalker ? this.mainApp.gridWalker.walkers : [];
        const stillRunning = [];

        for (const trial of this.activeTrials) {
          const w = trial.walker;
          const alive = w && activeWalkers.includes(w) && !w.outcome;
          if (!alive) {
            this._evaluateCompletedTrial(trial, now);
          } else {
            const steps = w.history ? w.history.length : 0;
            const elapsed = now - trial.startTime;
            if (steps >= trial.patienceLimit || elapsed >= trial.patienceMs) {
              if (this.mainApp.gridWalker) {
                this.mainApp.gridWalker._retireWalker(w, 'timeout', null);
                const idx = activeWalkers.indexOf(w);
                if (idx >= 0) activeWalkers.splice(idx, 1);
              }
              this._evaluateCompletedTrial(trial, now);
            } else {
              stillRunning.push(trial);
            }
          }
        }

        this.activeTrials = stillRunning;
        this.currentTrial = stillRunning.length > 0 ? stillRunning[stillRunning.length - 1] : null;

        if (
          this.overlapMode &&
          this.pairs.length > 1 &&
          this.activeTrials.length > 0 &&
          this.activeTrials.length < this.maxConcurrentTrials &&
          now >= this.nextOverlapAt
        ) {
          this._launchTrial(true);
          this.nextOverlapAt = now + delays.overlapGapMs + 120;
        }

        if (this.activeTrials.length === 0) {
          this.phase = 'feedback';
        }
        return;
      }

      if (this.phase === 'feedback') {
        if (this.pendingFeedback.length === 0) {
          this.mainApp.activeTargetBulb = null;
          this.phase = 'ready';
          this.nextActionAt = now + delays.betweenTrialsMs;
          this._notify();
        }
      }
    }
  _notify() {
    if (typeof this.onStateChange === 'function') {
      try {
        this.onStateChange(this);
      } catch (e) {}
    }
    if (typeof this.mainApp.updateAutoTrainHUD === 'function') {
      this.mainApp.updateAutoTrainHUD();
    }
  }

  destroy() {
      this.isRunning = false;
      this.phase = 'idle';
      this.currentTrial = null;
      this.pendingFeedback = [];
      this.pairs = [];
      if (this.evolutionEngine) {
        this.evolutionEngine.destroy();
        this.evolutionEngine = null;
      }
      if (this.mainApp) {
        this.mainApp.activeTargetBulb = null;
        if (this.mainApp.evolutionUI) {
          this.mainApp.evolutionUI.close();
          this.mainApp.evolutionUI = null;
        }
        if (this.mainApp.hologramReadout) {
          this.mainApp.hologramReadout.dispose();
          this.mainApp.hologramReadout = null;
        }
      }
      this.onStateChange = null;
    }
  setOverlapMode(enabled) {
      this.overlapMode = Boolean(enabled);
      this._notify();
    }

  getTelemetryReport(opts = {}) {
      const meshes = this.mainApp?.meshes || [];
      let sum = 0;
      let strongCount = 0;
      let weakCount = 0;
      let consCount = 0;
      let minS = Infinity;
      let maxS = -Infinity;
      for (const m of meshes) {
        const s = m.userData.targetStrength ?? m.userData.strength ?? 0.48;
        const c = m.userData.consolidation || 0;
        sum += s;
        if (s > 0.78) strongCount++;
        if (s < 0.35) weakCount++;
        if (c > 0.45) consCount++;
        if (s < minS) minS = s;
        if (s > maxS) maxS = s;
      }
      const recentHitRate = this.recentOutcomeWindow.length > 0
        ? this.recentOutcomeWindow.reduce((a, b) => a + b, 0) / this.recentOutcomeWindow.length
        : 0;
      const avgResp = this.responseTimesMs.length > 0
        ? Math.round(this.responseTimesMs.reduce((a, b) => a + b, 0) / this.responseTimesMs.length)
        : 0;

      const report = {
        totalTrials: this.totalTrials,
        totalHits: this.totalHits,
        totalCrossHits: this.totalCrossHits,
        totalWrongBulbs: this.totalWrongBulbs,
        totalTimeouts: this.totalTimeouts,
        overallHitRate: this.totalTrials > 0 ? Number((this.totalHits / this.totalTrials).toFixed(3)) : 0,
        recentHitRate: Number(recentHitRate.toFixed(3)),
        avgResponseMs: avgResp,
        stabilizedPairs: `${this.getStabilizedCount()}/${this.pairs.length}`,
        pace: this.pace,
        overlapMode: this.overlapMode,
        metaEvolutionMode: this.metaEvolutionMode,
        evolutionReport: this.evolutionEngine ? this.evolutionEngine.buildReport() : null,
        timelineBuckets: this.timelineBuckets,
        manualSessionStats: this.mainApp?.manualStats || null,
        userInteractionLog: (this.mainApp?.userInteractionLog || []).slice(-100),
        weightStats: {
          mean: meshes.length ? Number((sum / meshes.length).toFixed(3)) : 0.48,
          min: Number.isFinite(minS) ? Number(minS.toFixed(3)) : 0.48,
          max: Number.isFinite(maxS) ? Number(maxS.toFixed(3)) : 0.48,
          strongNeurons: strongCount,
          drainedNeurons: weakCount,
          consolidatedHubs: consCount
        },
        trainingConfig: this.mainApp?.getTrainingConfig ? this.mainApp.getTrainingConfig() : null,
        epochs: this.epochHistory.slice(-24),
        pairs: this.pairs.map((p) => ({
          pair: `Btn${p.buttonIndex + 1}(${p.colorName || ''})->Bulb${p.bulbIndex + 1}`,
          hits: p.hits,
          attempts: p.attempts,
          wrongBulbs: p.wrongBulbs,
          bestSteps: Number.isFinite(p.bestSteps) ? p.bestSteps : null,
          stabilized: this.isPairStabilized(p)
        }))
      };

      if (opts.includeDenseGrid && this.mainApp?.trainingLab?.captureDenseSnapshot) {
        report.denseGridFormat = '[idx, i, j, k, strength, consolidation, rewards, punishes, traversals, flowX, flowY, flowZ]';
        report.denseGridBefore = this.beforeSnapshot || null;
        report.denseGridAfter = this.mainApp.trainingLab.captureDenseSnapshot('after_session');
      }

      return report;
    }

  setMetaEvolutionMode(enabled) {
      this.metaEvolutionMode = Boolean(enabled);
      if (this.metaEvolutionMode) {
        this._episodeStartTrials = this.totalTrials;
        this._episodeStartHits = this.totalHits;
        this._episodeStartCross = this.totalCrossHits;
        this._episodeStartTimeouts = this.totalTimeouts;
        if (this.evolutionEngine) {
          this.evolutionEngine.startIfIdle();
          this.mainApp?.openEvolutionShowcase?.();
        } else {
          this.mainApp?._ensureEvolutionEngine?.().then((eng) => {
            if (eng && this.metaEvolutionMode) {
              eng.startIfIdle();
              this.mainApp?.openEvolutionShowcase?.();
            }
          });
        }
      } else if (this.evolutionEngine) {
        this.evolutionEngine.pause();
      }
      this._notify();
    }
  _advanceMetaEpisode() {
      const main = this.mainApp;
      if (!main) return;

      const epTrials = Math.max(1, this.totalTrials - this._episodeStartTrials);
      const epHits = this.totalHits - this._episodeStartHits;
      const epCross = this.totalCrossHits - this._episodeStartCross;
      const epTimeouts = this.totalTimeouts - this._episodeStartTimeouts;
      const epHitRate = Number((epHits / epTrials).toFixed(3));
      const lateSlice = this.recentOutcomeWindow.slice(-Math.min(14, epTrials));
      const lateRate = lateSlice.length > 0
        ? Number((lateSlice.reduce((a, b) => a + b, 0) / lateSlice.length).toFixed(3))
        : epHitRate;

      const curCfg = main.getTrainingConfig();
      const rep = this.getTelemetryReport({ includeDenseGrid: false });
      const bloatPenalty = Math.max(0, (rep.weightStats.mean - 0.56)) * 40;
      const fitness = Number((
        lateRate * 55 +
        epHitRate * 25 +
        (rep.weightStats.consolidatedHubs || 0) * 0.14 -
        epTimeouts * 0.5 -
        bloatPenalty
      ).toFixed(2));

      this.episodeCount++;
      const entry = {
        episode: this.episodeCount,
        genomeName: curCfg.name || `Gen_${this.episodeCount}`,
        grid: `${main.gridParams.nx}x${main.gridParams.ny}x${main.gridParams.nz}`,
        devices: main.externalCount,
        trials: epTrials,
        hitRate: epHitRate,
        lateHitRate: lateRate,
        crossHits: epCross,
        avgResponseMs: rep.avgResponseMs,
        meanWeight: rep.weightStats.mean,
        consolidatedHubs: rep.weightStats.consolidatedHubs,
        fitness,
        config: { ...curCfg }
      };
      this.evolutionLog.push(entry);
      if (this.evolutionLog.length > 32) this.evolutionLog.shift();

      if (fitness > this.bestMetaFitness) {
        this.bestMetaFitness = fitness;
        this.bestMetaGenome = { ...curCfg };
      }

      const parent = this.bestMetaGenome ? { ...this.bestMetaGenome } : { ...curCfg };
      const jitter = (val, pct, lo, hi) => Number(Math.max(lo, Math.min(hi, val * (1 + (Math.random() * 2 - 1) * pct))).toFixed(3));
      const nextCfg = {
        ...parent,
        name: `Meta_Ep${this.episodeCount + 1}`,
        rewardRate: jitter(parent.rewardRate ?? 0.44, 0.14, 0.25, 0.65),
        punishRate: jitter(parent.punishRate ?? 0.34, 0.18, 0.18, 0.52),
        lateralPullRate: jitter(parent.lateralPullRate ?? 0.36, 0.18, 0.15, 0.50),
        axonPolarityWeight: jitter(parent.axonPolarityWeight ?? 4.1, 0.16, 1.8, 5.2),
        consolidationShield: jitter(parent.consolidationShield ?? 2.2, 0.20, 1.0, 4.0),
        exitFloor: jitter(parent.exitFloor ?? 0.30, 0.10, 0.22, 0.38),
        forwardBonus: jitter(parent.forwardBonus ?? 2.8, 0.12, 1.6, 3.4)
      };

      main.setTrainingConfig(nextCfg);

      // Include wider overall brain geometries (nx: 7..9) across meta-episodes
      const gridVariants = [
        { nx: 7, ny: 15, nz: 15, ext: 10 },
        { nx: 8, ny: 14, nz: 14, ext: 12 },
        { nx: 9, ny: 15, nz: 15, ext: 14 },
        { nx: 6, ny: 15, nz: 15, ext: 10 },
        { nx: 8, ny: 16, nz: 16, ext: 18 }
      ];
      const v = gridVariants[this.episodeCount % gridVariants.length];
      main.gridParams.nx = v.nx;
      main.gridParams.ny = v.ny;
      main.gridParams.nz = v.nz;
      main.externalCount = v.ext;

      main._buildHexagonalGrid(false);
      this.beforeSnapshot = main.trainingLab?.captureDenseSnapshot?.(`before_ep_${this.episodeCount + 1}`) || null;

      this._episodeStartTrials = this.totalTrials;
      this._episodeStartHits = this.totalHits;
      this._episodeStartCross = this.totalCrossHits;
      this._episodeStartTimeouts = this.totalTimeouts;

      main._showEventToast(
        `🧬 Ep #${this.episodeCount} Fit ${fitness} (${Math.round(lateRate * 100)}% late) → Mutating to ${v.nx}×${v.ny}×${v.nz} (${v.ext} devices)`,
        'pleasure'
      );
    }

  getPlayMode() {
      if (!this.isRunning) return 'manual';
      return this.metaEvolutionMode ? 'evolve' : 'autoplay';
    }

  setPlayMode(mode) {
      const clean = mode === 'evolve' || mode === 'autoplay' ? mode : 'manual';
      if (clean === 'manual') {
        this.metaEvolutionMode = false;
        this.stop();
        return 'manual';
      }
      this.setMetaEvolutionMode(clean === 'evolve');
      if (!this.isRunning) {
        this.start();
      } else {
        this._notify();
      }
      return this.getPlayMode();
    }

  getEvolutionStatusText() {
      if (!this.metaEvolutionMode) return 'Auto-Play';
      if (this.evolutionEngine) {
        const eng = this.evolutionEngine;
        const rem = eng.formatDuration(eng.getRemainingSec());
        const probe = eng.currentProbe ? eng.currentProbe.spec.key : 'Baseline';
        const best = Number.isFinite(eng.championFitness) && eng.championFitness > -Infinity
          ? ` | Best ${eng.championFitness.toFixed(1)}`
          : '';
        return `Ep #${eng.episodeNumber} [${probe}] ${rem}${best}`;
      }
      const done = Math.max(0, this.totalTrials - this._episodeStartTrials);
      return `Evolve Ep #${this.episodeCount + 1} (${done}/${this.episodeTrialLimit})`;
    }

  _computeAdaptiveScaling(pair, isHit, steps, trial, cfg) {
      if (cfg.adaptiveStandards === false) {
        return { rewardMult: 1.0, punishMult: 1.0, tag: '' };
      }
      const recent = pair?.recentResults || [];
      const recentAcc = recent.length > 0
        ? recent.reduce((s, ok) => s + (ok ? 1 : 0), 0) / recent.length
        : 0.25;
      const overallAcc = pair && pair.attempts >= 3 ? (pair.hits / pair.attempts) : 0.20;
      const skill = pair && pair.attempts >= 3 ? (recentAcc * 0.72 + overallAcc * 0.28) : 0.20;

      if (isHit) {
        const floor = cfg.masteryRewardFloor ?? 0.42;
        let rewardMult = 1.0 - skill * (1.0 - floor);
        if (skill > 0.55 && steps > trial.fastCutoff * 1.2) {
          const speedBar = cfg.masterySpeedBar ?? 0.55;
          rewardMult *= Math.max(0.32, 1.0 - speedBar * 0.55);
        } else if (Number.isFinite(pair?.bestSteps) && steps <= pair.bestSteps) {
          rewardMult = Math.min(1.22, rewardMult * 1.14);
        }
        return {
          rewardMult: Number(rewardMult.toFixed(3)),
          punishMult: 1.0,
          tag: skill > 0.65 ? '🎓HighStd' : '🌱Encouraged'
        };
      }

      const begFloor = cfg.beginnerPunishFloor ?? 0.45;
      const mastPunish = cfg.masteryPunishScale ?? 1.15;
      const punishMult = begFloor + (mastPunish - begFloor) * skill;
      return {
        rewardMult: 1.0,
        punishMult: Number(punishMult.toFixed(3)),
        tag: skill < 0.35 ? '🐾Gentle' : '⚡Strict'
      };
    }

  _checkCurriculumUnlock(cfg) {
      if (!cfg.curriculumEnabled || !this.curriculumLimit || this.curriculumLimit >= this.pairs.length) return;
      const gate = cfg.curriculumGateAcc ?? 0.72;
      const unlocked = this.pairs.slice(0, this.curriculumLimit);
      const allReady = unlocked.every((p) => {
        if (p.attempts < 4) return false;
        const rec = p.recentResults || [];
        const acc = rec.length > 0 ? rec.reduce((s, v) => s + (v ? 1 : 0), 0) / rec.length : 0;
        return acc >= gate || this.isPairStabilized(p);
      });
      if (allReady) {
        this.curriculumLimit++;
        const nextP = this.pairs[this.curriculumLimit - 1];
        this.mainApp?._showEventToast?.(
          `🎓 Curriculum Unlocked #${this.curriculumLimit}/${this.pairs.length}: ${nextP?.colorName || 'Next'} Pair!`,
          'pleasure'
        );
      }
    }
}

globalThis.AutoTrainer = AutoTrainer;
if (typeof module !== "undefined" && module.exports) module.exports = AutoTrainer;