class EvolutionEngine {
  constructor(mainApp) {
    this.mainApp = mainApp;
    this.storageKey = 'pp_realtime_evolution_v1';
    this.variableSpecs = EvolutionEngine.getVariableSpecs();

    this.isRunning = false;
    this.episodeDurationSec = 600;
    this.phase = 'idle'; // 'idle' | 'baseline' | 'probing'
    this.episodeNumber = 0;
    this.episodeStartMs = 0;
    this.episodeTrialLog = [];

    this.championGenome = this.getDefaultGenome();
    this.championFitness = -Infinity;
    this.championBreakdown = null;
    this.baselineBreakdown = null;

    this.probeIndex = 0;
    this.probeDirection = 1;
    this.probeStreak = 0;
    this.currentProbe = null;

    this.history = [];
    this.variableStats = {};
    this.subscribers = new Set();

    this._loadState();
  }

  static getVariableSpecs() {
      const byGroup = {
        Dosage: [
          { key: 'rewardRate', group: 'Dosage', label: 'Reward Rate', min: 0.18, max: 0.72, step: 0.06, type: 'float', desc: 'Strength growth per Pleasure wave' },
          { key: 'punishRate', group: 'Dosage', label: 'Punish Rate', min: 0.06, max: 0.50, step: 0.04, type: 'float', desc: 'Strength suppression per Pain wave' },
          { key: 'fastRewardMult', group: 'Dosage', label: 'Fast Hit Bonus', min: 1.0, max: 2.0, step: 0.15, type: 'float', desc: 'Extra Pleasure for rapid bulb hits' },
          { key: 'wrongBulbPunishMult', group: 'Dosage', label: 'Wrong Color Pain', min: 0.55, max: 1.85, step: 0.15, type: 'float', desc: 'Pain intensity when lighting wrong color' },
          { key: 'medRewardMult', group: 'Dosage', label: 'Medium Hit Mult', min: 0.65, max: 1.45, step: 0.10, type: 'float', desc: 'Pleasure scaling for medium paths' },
          { key: 'timeoutPunishMult', group: 'Dosage', label: 'Timeout Pain', min: 0.40, max: 1.50, step: 0.15, type: 'float', desc: 'Pain intensity when signal fizzles' },
          { key: 'slowRewardMult', group: 'Dosage', label: 'Slow Hit Mult', min: 0.30, max: 1.0, step: 0.10, type: 'float', desc: 'Pleasure scaling for meandering hits' },
          { key: 'bloatDampStrength', group: 'Dosage', label: 'Anti-Bloat Damp', min: 1.5, max: 10.0, step: 1.0, type: 'float', desc: 'Dampens rewards if whole brain bloats' }
        ],
        Timing: [
          { key: 'rewardDelayMs', group: 'Timing', label: 'Pleasure Delay (ms)', min: 20, max: 650, step: 70, type: 'int', desc: 'Delay after lighting bulb before Pleasure fires' },
          { key: 'bonusRewardPulses', group: 'Timing', label: 'Bonus Pulses', min: 0, max: 2, step: 1, type: 'int', desc: 'Extra Pleasure ripples on fast hits' },
          { key: 'punishDelayMs', group: 'Timing', label: 'Pain Delay (ms)', min: 20, max: 650, step: 70, type: 'int', desc: 'Delay after miss before Pain fires' },
          { key: 'bonusPulseGapMs', group: 'Timing', label: 'Pulse Gap (ms)', min: 90, max: 480, step: 55, type: 'int', desc: 'Spacing between repeated Pleasure waves' },
          { key: 'bonusPulseScale', group: 'Timing', label: 'Bonus Pulse Scale', min: 0.35, max: 1.15, step: 0.12, type: 'float', desc: 'Intensity of follow-up Pleasure pulses' }
        ],
        Adaptive: [
          { key: 'curriculumEnabled', group: 'Adaptive', label: 'Progressive Curriculum', min: 0, max: 1, step: 1, type: 'bool', desc: 'Master 2 color pairs first, then unlock more live' },
          { key: 'adaptiveStandards', group: 'Adaptive', label: 'Adaptive Standards', min: 0, max: 1, step: 1, type: 'bool', desc: 'Forgive beginners & demand faster paths at mastery' },
          { key: 'masteryRewardFloor', group: 'Adaptive', label: 'Mastery Praise Taper', min: 0.22, max: 1.0, step: 0.10, type: 'float', desc: 'Reduces routine Pleasure once a pair already hits well' },
          { key: 'beginnerPunishFloor', group: 'Adaptive', label: 'Beginner Pain Floor', min: 0.25, max: 1.0, step: 0.10, type: 'float', desc: 'Gentle Pain scaling while a pair is still struggling' },
          { key: 'masterySpeedBar', group: 'Adaptive', label: 'Mastery Speed Bar', min: 0.0, max: 1.0, step: 0.15, type: 'float', desc: 'Extra taper on slow hits once pair accuracy is high' },
          { key: 'masteryPunishScale', group: 'Adaptive', label: 'Mastery Error Pain', min: 0.65, max: 1.60, step: 0.15, type: 'float', desc: 'Firmer Pain when a mastered pair makes a wrong turn' },
          { key: 'curriculumGateAcc', group: 'Adaptive', label: 'Curriculum Gate %', min: 0.55, max: 0.85, step: 0.08, type: 'float', desc: 'Accuracy required to unlock the next color pair' }
        ],
        Memory: [
          { key: 'eligibilityExponent', group: 'Memory', label: 'Pain Tail Curve', min: 0.45, max: 2.40, step: 0.25, type: 'float', desc: 'Concentrates Pain on final wrong turns vs early trunk' },
          { key: 'consolidationShield', group: 'Memory', label: 'Memory Pain Shield', min: 0.5, max: 6.5, step: 0.7, type: 'float', desc: 'Shields proven hubs from occasional Pain' },
          { key: 'lateralPullRate', group: 'Memory', label: 'Lateral Pruning', min: 0.05, max: 0.52, step: 0.05, type: 'float', desc: 'Drains competing neighbor paths on win' },
          { key: 'consolidationRate', group: 'Memory', label: 'Memory Lock Rate', min: 0.08, max: 0.45, step: 0.04, type: 'float', desc: 'How fast repeated wins harden a pathway' },
          { key: 'consolidationPull', group: 'Memory', label: 'Hub Attraction', min: 0.0, max: 1.0, step: 0.12, type: 'float', desc: 'Bias toward already-consolidated highways' },
          { key: 'lateralThreshold', group: 'Memory', label: 'Prune Threshold', min: 0.58, max: 0.96, step: 0.05, type: 'float', desc: 'Neuron strength needed to prune neighbors' },
          { key: 'inertiaFactor', group: 'Memory', label: 'Strong-Node Inertia', min: 0.4, max: 4.2, step: 0.45, type: 'float', desc: 'Resistance of thick neurons to sudden shrink' },
          { key: 'exitFloor', group: 'Memory', label: 'Button Exit Floor', min: 0.20, max: 0.44, step: 0.03, type: 'float', desc: 'Minimum strength around button entry nodes' },
          { key: 'homeostasisRate', group: 'Memory', label: 'Recovery Rate', min: 0.0, max: 0.0025, step: 0.0003, type: 'float', desc: 'Gradual recovery of suppressed pathways' },
          { key: 'pathTailBias', group: 'Memory', label: 'Recent-Step Bias', min: 0, max: 1, step: 1, type: 'bool', desc: 'Focuses Pain stronger on final wrong turns' }
        ],
        Routing: [
          { key: 'bulbAttractionRange', group: 'Routing', label: 'Bulb Sense Range', min: 0.20, max: 0.85, step: 0.07, type: 'float', desc: 'Proximity radius where bulbs attract signals' },
          { key: 'axonPolarityWeight', group: 'Routing', label: 'One-Way Polarity', min: 0.8, max: 5.8, step: 0.55, type: 'float', desc: 'Enforces directional flow learned from wins' },
          { key: 'bulbAttractionStrength', group: 'Routing', label: 'Bulb Sense Pull', min: 0.8, max: 4.8, step: 0.45, type: 'float', desc: 'Strength of local bulb proximity pull' },
          { key: 'weightPow', group: 'Routing', label: 'Strength Power', min: 1.6, max: 5.5, step: 0.4, type: 'float', desc: 'Exponent sharpening preference for thick paths' },
          { key: 'forwardBonus', group: 'Routing', label: 'Forward Momentum', min: 1.4, max: 4.2, step: 0.3, type: 'float', desc: 'Preference for continuing straight forward' },
          { key: 'backtrackPenalty', group: 'Routing', label: 'Backtrack Penalty', min: 2.0, max: 12.0, step: 1.2, type: 'float', desc: 'Discourages sharp U-turns' },
          { key: 'randomChoiceRatio', group: 'Routing', label: 'Exploration Noise', min: 0.01, max: 0.22, step: 0.025, type: 'float', desc: 'Random curiosity vs exploiting learned paths' }
        ]
      };

      const interleaved = [];
      const lists = Object.values(byGroup);
      const maxLen = Math.max(...lists.map((l) => l.length));
      for (let i = 0; i < maxLen; i++) {
        for (const l of lists) {
          if (l[i]) interleaved.push(l[i]);
        }
      }
      return interleaved;
    }

  getDefaultGenome() {
      return {
        name: 'Champ_Seed',
        adaptiveStandards: true,
        beginnerPunishFloor: 0.45,
        masteryRewardFloor: 0.42,
        masterySpeedBar: 0.55,
        masteryPunishScale: 1.15,
        curriculumEnabled: false,
        curriculumGateAcc: 0.72,
        eligibilityExponent: 1.25,
        minStrength: 0.12,
        maxStrength: 2.55,
        baselineStrength: 0.48,
        targetMeanStrength: 0.48,
        rewardRate: 0.44,
        punishRate: 0.34,
        fastRewardMult: 1.45,
        medRewardMult: 1.05,
        slowRewardMult: 0.65,
        wrongBulbPunishMult: 1.05,
        timeoutPunishMult: 0.85,
        bloatDampStrength: 5.0,
        rewardDelayMs: 280,
        punishDelayMs: 280,
        bonusRewardPulses: 1,
        bonusPulseGapMs: 240,
        bonusPulseScale: 0.72,
        lateralPullRate: 0.36,
        lateralThreshold: 0.72,
        consolidationRate: 0.22,
        consolidationShield: 2.2,
        consolidationPull: 0.45,
        inertiaFactor: 1.4,
        exitFloor: 0.30,
        homeostasisRate: 0.0003,
        interiorBias: 0.30,
        pathTailBias: true,
        efficiencyGateLateral: true,
        weightPow: 3.4,
        forwardBonus: 2.8,
        backtrackPenalty: 6.5,
        axonPolarityWeight: 4.1,
        bulbAttractionRange: 0.54,
        bulbAttractionStrength: 2.8,
        randomChoiceRatio: 0.05
      };
    }
  subscribe(fn) {
    if (typeof fn === 'function') this.subscribers.add(fn);
    return () => this.subscribers.delete(fn);
  }

  _notify() {
    for (const fn of this.subscribers) {
      try { fn(this); } catch (e) {}
    }
  }

  setEpisodeDuration(sec) {
    this.episodeDurationSec = Math.max(15, Math.min(3600, Number(sec) || 600));
    this._saveState();
    this._notify();
  }

  startIfIdle() {
    if (this.isRunning) return;
    this.isRunning = true;
    if (this.championFitness === -Infinity) {
      this._beginBaselineEpisode();
    } else {
      this._beginNextProbeEpisode();
    }
  }

  pause() {
    this.isRunning = false;
    this._notify();
  }

  resetAll() {
      this.isRunning = false;
      this.phase = 'idle';
      this.episodeNumber = 0;
      this.episodesOnLayout = 0;
      this.episodesWithoutWin = 0;
      this.episodeTrialLog = [];
      this.championGenome = this.getDefaultGenome();
      this.championFitness = -Infinity;
      this.championBreakdown = null;
      this.baselineBreakdown = null;
      this.probeIndex = 0;
      this.probeDirection = 1;
      this.probeStreak = 0;
      this.currentProbe = null;
      this.history = [];
      this.variableStats = {};
      try { localStorage.removeItem(this.storageKey); } catch (e) {}
      this.mainApp?.setTrainingConfig?.(this.championGenome);
      this._clearBrainForFreshEpisode();
      this._notify();
    }
  _clearBrainForFreshEpisode() {
    const m = this.mainApp;
    const at = m?.autoTrainer;
    if (at) {
      at.activeTrials = [];
      at.recentTrials = [];
      at.currentTrial = null;
      at.pendingFeedback = [];
      at.phase = 'ready';
      at.nextActionAt = performance.now() + 260;
      at.resetStats();
      at.assignRandomPairs();
    }
    if (m?.gridWalker) {
      m.gridWalker.clearWalkers();
    }
    if (m?.resetNetworkWeights) {
      m.resetNetworkWeights(true);
    }
  }

  _beginBaselineEpisode() {
      this.episodeNumber++;
      this.episodesOnLayout = 0;
      this.simElapsedSec = 0;
      this._lastStepNowMs = performance.now();
      this.championPace = this.mainApp?.autoTrainer?.pace || 'normal';
      this.phase = 'baseline';
      this.currentProbe = null;
      this.episodeTrialLog = [];
      this.episodeStartMs = performance.now();
      this.mainApp?.setTrainingConfig({ ...this.championGenome, name: `Ep${this.episodeNumber}_Baseline` });
      this._clearBrainForFreshEpisode();
      this.mainApp?._showEventToast(`🧬 Ep #${this.episodeNumber}: Running Clean Baseline (${this.formatDuration(this.episodeDurationSec)} equiv)`, 'info');
      this._notify();
    }
  _pickProbeValue(spec, baseVal, dir) {
    if (spec.type === 'bool') return !Boolean(baseVal);
    let next = Number(baseVal) + dir * spec.step;
    if (next > spec.max || next < spec.min) {
      next = Number(baseVal) - dir * spec.step;
    }
    next = Math.max(spec.min, Math.min(spec.max, next));
    return spec.type === 'int' ? Math.round(next) : Number(next.toFixed(4));
  }

  _beginNextProbeEpisode() {
      if (this.generalizeEvery > 0 && (this.episodesOnLayout || 0) >= this.generalizeEvery) {
        this.mainApp?._spawnExternalElements?.(this.mainApp.externalCount);
        this.mainApp?._showEventToast('🎲 New Bulb/Button Layout! Re-calibrating Baseline with Champion Genome...', 'info');
        this._beginBaselineEpisode();
        return;
      }

      if ((this.episodesWithoutWin || 0) >= 6) {
        this._beginReverifyEpisode();
        return;
      }

      const spec = this.variableSpecs[this.probeIndex % this.variableSpecs.length];
      const baseVal = this.championGenome[spec.key];
      let candidateVal = this._pickProbeValue(spec, baseVal, this.probeDirection);
      if (candidateVal === baseVal) {
        this.probeDirection *= -1;
        candidateVal = this._pickProbeValue(spec, baseVal, this.probeDirection);
      }
      const actualDir = candidateVal >= baseVal ? 1 : -1;

      this.episodeNumber++;
      this.episodesOnLayout = (this.episodesOnLayout || 0) + 1;
      this.simElapsedSec = 0;
      this._lastStepNowMs = performance.now();
      this.phase = 'probing';
      this.episodeTrialLog = [];
      this.episodeStartMs = performance.now();
      this.currentProbe = {
        spec,
        baseVal,
        candidateVal,
        direction: actualDir
      };

      const nextCfg = { ...this.championGenome, [spec.key]: candidateVal, name: `Ep${this.episodeNumber}_${spec.key}` };
      this.mainApp?.setTrainingConfig(nextCfg);
      this._clearBrainForFreshEpisode();
      this.mainApp?._showEventToast(
        `🧬 Ep #${this.episodeNumber}: Testing ${spec.label} (${this.formatVal(spec, baseVal)} → ${this.formatVal(spec, candidateVal)})`,
        'info'
      );
      this._notify();
    }
  recordTrial(trialInfo) {
      if (!this.isRunning) return;
      this.episodeTrialLog.push({
        n: this.episodeTrialLog.length + 1,
        isHit: Boolean(trialInfo.isHit),
        isDirect: Boolean(trialInfo.isDirect),
        isWrongBulb: Boolean(trialInfo.isWrongBulb),
        isTimeout: Boolean(trialInfo.isTimeout),
        steps: Number(trialInfo.steps || 0),
        meanSize: Number(trialInfo.meanSize || 0.48),
        appliedIntensity: Number(trialInfo.appliedIntensity || 1.0),
        tSec: Math.round((performance.now() - this.episodeStartMs) / 100) / 10
      });
      if (this.episodeTrialLog.length > 1200) {
        this.episodeTrialLog.shift();
      }
      this._notify();
    }

  step(nowMs) {
      if (!this.isRunning) return;
      if (this.episodeTrialLog.length >= this.getTargetTrials()) {
        this.finishEpisode(nowMs);
      }
    }
  forceNextEpisode() {
    if (!this.isRunning) return;
    this.finishEpisode(performance.now());
  }

  computeFitness() {
      const log = this.episodeTrialLog;
      const n = log.length;
      if (n === 0) {
        return {
          total: 0, trials: 0, earlyAcc: 0, lateAcc: 0, learningGain: 0,
          overallAcc: 0, wrongRate: 0, avgSteps: 0, meanSize: 0.48,
          hubs: 0, strongPct: 0, smallPct: 0, sizeMixStd: 0
        };
      }

      const split = Math.max(1, Math.floor(n * 0.35));
      const earlySlice = log.slice(0, split);
      const lateSlice = log.slice(Math.max(0, n - split));

      const earlyAcc = earlySlice.reduce((s, r) => s + (r.isHit ? 1 : 0), 0) / earlySlice.length;
      const lateAcc = lateSlice.reduce((s, r) => s + (r.isHit ? 1 : 0), 0) / lateSlice.length;
      const overallAcc = log.reduce((s, r) => s + (r.isHit ? 1 : 0), 0) / n;
      const wrongRate = log.reduce((s, r) => s + (r.isWrongBulb ? 1 : 0), 0) / n;
      const learningGain = lateAcc - earlyAcc;

      const hitsOnly = log.filter((r) => r.isHit);
      const avgSteps = hitsOnly.length > 0
        ? hitsOnly.reduce((s, r) => s + r.steps, 0) / hitsOnly.length
        : 45;

      const meshes = this.mainApp?.meshes || [];
      const mCount = meshes.length;
      let sum = 0, sumSq = 0, strongCnt = 0, smallCnt = 0, hubCnt = 0;
      for (let i = 0; i < mCount; i++) {
        const u = meshes[i].userData;
        const s = u.targetStrength ?? u.strength ?? 0.48;
        sum += s;
        sumSq += s * s;
        if (s > 0.78) strongCnt++;
        if (s < 0.42) smallCnt++;
        if ((u.consolidation || 0) > 0.45) hubCnt++;
      }
      const meanSize = mCount ? sum / mCount : 0.48;
      const sizeMixStd = Math.sqrt(mCount ? Math.max(0, (sumSq / mCount) - meanSize * meanSize) : 0);
      const strongFrac = mCount ? strongCnt / mCount : 0;
      const smallFrac = mCount ? smallCnt / mCount : 0;

      const mixtureScore = Math.min(10, sizeMixStd * 28);
      const sparseBonus = (strongFrac >= 0.025 && strongFrac <= 0.115) ? 4.0 : 0.0;
      const overcrowdPenalty = Math.max(0, strongFrac - 0.12) * 75 + Math.max(0, meanSize - 0.52) * 45;
      const stepPenalty = Math.min(14, Math.max(0, avgSteps - 10) * 0.28);

      const total = Number((
        lateAcc * 50 +
        overallAcc * 18 +
        learningGain * 22 +
        mixtureScore +
        sparseBonus -
        wrongRate * 16 -
        stepPenalty -
        overcrowdPenalty
      ).toFixed(2));

      return {
        total,
        trials: n,
        earlyAcc: Number(earlyAcc.toFixed(3)),
        lateAcc: Number(lateAcc.toFixed(3)),
        overallAcc: Number(overallAcc.toFixed(3)),
        learningGain: Number(learningGain.toFixed(3)),
        wrongRate: Number(wrongRate.toFixed(3)),
        avgSteps: Number(avgSteps.toFixed(1)),
        meanSize: Number(meanSize.toFixed(3)),
        hubs: hubCnt,
        strongPct: Number((strongFrac * 100).toFixed(1)),
        smallPct: Number((smallFrac * 100).toFixed(1)),
        sizeMixStd: Number(sizeMixStd.toFixed(3))
      };
    }
  finishEpisode(nowMs = performance.now()) {
      const metrics = this.computeFitness();
      const durationActual = Math.round((nowMs - this.episodeStartMs) / 1000);

      if (this.phase === 'baseline' || this.phase === 'reverify' || !this.currentProbe) {
        const isReverify = this.phase === 'reverify' && Number.isFinite(this.championFitness) && this.championFitness > -Infinity;
        const oldFit = this.championFitness;
        this.championFitness = isReverify ? Number((oldFit * 0.4 + metrics.total * 0.6).toFixed(2)) : metrics.total;
        this.championBreakdown = metrics;
        if (!isReverify && !this.baselineBreakdown) this.baselineBreakdown = metrics;
        this.episodesWithoutWin = 0;

        this.history.push({
          episode: this.episodeNumber,
          type: isReverify ? 'reverify' : 'baseline',
          variable: isReverify ? 'reverify' : 'baseline',
          label: isReverify ? 'Champion Re-Check' : 'Initial Baseline',
          oldVal: null,
          newVal: null,
          outcome: isReverify ? 'reverify' : 'baseline',
          fitness: metrics.total,
          deltaFitness: isReverify ? Number((metrics.total - oldFit).toFixed(2)) : 0,
          metrics,
          durationSec: durationActual,
          at: new Date().toISOString()
        });
        if (this.history.length > 120) this.history.shift();
        this._saveState();
        this._beginNextProbeEpisode();
        return;
      }

      const { spec, baseVal, candidateVal, direction } = this.currentProbe;
      const delta = Number((metrics.total - this.championFitness).toFixed(2));
      const improved = delta > 0.20;

      const st = this.variableStats[spec.key] || { tests: 0, wins: 0, lastDelta: 0 };
      st.tests++;
      st.lastDelta = delta;

      if (improved) {
        st.wins++;
        this.episodesWithoutWin = 0;
        this.championGenome[spec.key] = candidateVal;
        this.championFitness = metrics.total;
        this.championBreakdown = metrics;
        this.probeStreak++;
        this.mainApp?._showEventToast(
          `✅ ${spec.label} → ${this.formatVal(spec, candidateVal)} (+${delta} Fit)!`,
          'pleasure'
        );
        if (this.probeStreak >= 2 || spec.type === 'bool') {
          this._advanceVariableCursor();
        }
      } else {
        this.episodesWithoutWin = (this.episodesWithoutWin || 0) + 1;
        this.probeStreak = 0;
        this.mainApp?._showEventToast(
          `↩ Reverted ${spec.label} (${delta >= 0 ? '+' : ''}${delta} Fit)`,
          'info'
        );
        if (this.probeDirection === 1 && spec.type !== 'bool') {
          this.probeDirection = -1;
        } else {
          this._advanceVariableCursor();
        }
      }

      this.variableStats[spec.key] = st;
      this.history.push({
        episode: this.episodeNumber,
        type: 'probe',
        variable: spec.key,
        label: spec.label,
        group: spec.group,
        oldVal: baseVal,
        newVal: candidateVal,
        direction,
        outcome: improved ? 'kept' : 'reverted',
        fitness: metrics.total,
        deltaFitness: delta,
        metrics,
        durationSec: durationActual,
        at: new Date().toISOString()
      });
      if (this.history.length > 120) this.history.shift();

      this._saveState();
      this._beginNextProbeEpisode();
    }
  _advanceVariableCursor() {
    this.probeIndex = (this.probeIndex + 1) % this.variableSpecs.length;
    this.probeDirection = 1;
    this.probeStreak = 0;
  }

  formatVal(spec, val) {
    if (spec.type === 'bool') return val ? 'ON' : 'OFF';
    if (spec.type === 'int') return String(Math.round(val));
    if (spec.step < 0.01) return Number(val).toFixed(4);
    return Number(val).toFixed(2);
  }

  formatDuration(sec) {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  getRemainingSec() {
      const target = this.getTargetTrials();
      if (!this.isRunning) return this.episodeDurationSec;
      const done = this.episodeTrialLog.length;
      const remTrials = Math.max(0, target - done);
      const elapsedReal = Math.max(0.5, (performance.now() - this.episodeStartMs) / 1000);
      const paceScale = this.mainApp?.autoTrainer?.getSpeedMultiplier?.() || 1.0;
      const secPerTrial = done >= 3 ? (elapsedReal / done) : Math.max(0.85, 4.0 * paceScale);
      return Math.round(remTrials * secPerTrial);
    }
  buildReport() {
      const seed = this.getDefaultGenome();
      const improvements = [];
      for (const spec of this.variableSpecs) {
        const cur = this.championGenome[spec.key];
        const orig = seed[spec.key];
        if (cur !== orig) {
          improvements.push({
            key: spec.key,
            label: spec.label,
            group: spec.group,
            seed: orig,
            evolved: cur,
            wins: this.variableStats[spec.key]?.wins || 0,
            tests: this.variableStats[spec.key]?.tests || 0
          });
        }
      }

      return {
        philosophy: 'Pleasure reinforces recent decision paths & prunes unused neighbors; Pain suppresses recent decision paths with timing & eligibility sensitivity.',
        llmInstruction: 'To bake these evolved settings into PleasureAndPain.js permanently, update this.trainingConfig and EvolutionEngine.getDefaultGenome() with permanentTrainingConfig.',
        isRunning: this.isRunning,
        episodeDurationSec: this.episodeDurationSec,
        generalizeEvery: this.generalizeEvery,
        episodesCompleted: this.history.length,
        currentEpisode: this.episodeNumber,
        lateRewardRatePct: this.championBreakdown ? Math.round((this.championBreakdown.lateAcc || 0) * 100) : null,
        overallRewardRatePct: this.championBreakdown ? Math.round((this.championBreakdown.overallAcc || 0) * 100) : null,
        championFitness: Number.isFinite(this.championFitness) ? this.championFitness : null,
        championMetrics: this.championBreakdown,
        baselineMetrics: this.baselineBreakdown,
        evolvedChangesFromSeed: improvements,
        permanentTrainingConfig: this.championGenome,
        variableStats: this.variableStats,
        recentEpisodes: this.history.slice(-30)
      };
    }

  _saveState() {
      try {
        localStorage.setItem(this.storageKey, JSON.stringify({
          trialNormalized: true,
          episodeDurationSec: this.episodeDurationSec,
          generalizeEvery: this.generalizeEvery,
          episodesOnLayout: this.episodesOnLayout || 0,
          episodesWithoutWin: this.episodesWithoutWin || 0,
          championPace: this.championPace || null,
          episodeNumber: this.episodeNumber,
          championGenome: this.championGenome,
          championFitness: Number.isFinite(this.championFitness) ? this.championFitness : null,
          championBreakdown: this.championBreakdown,
          baselineBreakdown: this.baselineBreakdown,
          probeIndex: this.probeIndex,
          probeDirection: this.probeDirection,
          variableStats: this.variableStats,
          history: this.history.slice(-120)
        }));
      } catch (e) {}
    }

  _loadState() {
      this.generalizeEvery = 6;
      this.episodesOnLayout = 0;
      this.episodesWithoutWin = 0;
      this.championPace = null;
      try {
        const raw = localStorage.getItem(this.storageKey);
        if (!raw) return;
        const d = JSON.parse(raw);
        if (d.episodeDurationSec) this.episodeDurationSec = d.episodeDurationSec;
        if (typeof d.generalizeEvery === 'number') this.generalizeEvery = d.generalizeEvery;
        if (typeof d.episodesOnLayout === 'number') this.episodesOnLayout = d.episodesOnLayout;
        if (typeof d.episodesWithoutWin === 'number') this.episodesWithoutWin = d.episodesWithoutWin;
        if (d.championPace) this.championPace = d.championPace;
        if (d.episodeNumber) this.episodeNumber = d.episodeNumber;
        if (d.championGenome) {
          this.championGenome = { ...this.getDefaultGenome(), ...d.championGenome };
          if ((this.championGenome.maxStrength || 0) < 2.4) this.championGenome.maxStrength = 2.55;
        }
        if (d.trialNormalized && typeof d.championFitness === 'number') {
          this.championFitness = d.championFitness;
        } else {
          this.championFitness = -Infinity;
        }
        if (this.championGenome) {
          this.mainApp?.setTrainingConfig?.(this.championGenome);
        }
        if (d.championBreakdown) this.championBreakdown = d.championBreakdown;
        if (d.baselineBreakdown) this.baselineBreakdown = d.baselineBreakdown;
        if (typeof d.probeIndex === 'number') this.probeIndex = d.probeIndex;
        if (typeof d.probeDirection === 'number') this.probeDirection = d.probeDirection;
        if (d.variableStats) this.variableStats = d.variableStats;
        if (Array.isArray(d.history)) this.history = d.history;
      } catch (e) {}
    }
  destroy() {
    this.isRunning = false;
    this.subscribers.clear();
  }

  setGeneralizeCadence(episodes = 6) {
      this.generalizeEvery = Math.max(0, Math.round(Number(episodes) || 0));
      this._saveState();
      this._notify();
    }

  queueVariableProbe(varKey) {
      const idx = this.variableSpecs.findIndex((v) => v.key === varKey);
      if (idx < 0) return false;
      this.probeIndex = idx;
      this.probeDirection = 1;
      this.probeStreak = 0;
      if (!this.isRunning) {
        this.mainApp?.autoTrainer?.setPlayMode?.('evolve');
        return true;
      }
      if (this.championFitness === -Infinity) {
        this._beginBaselineEpisode();
      } else {
        this._beginNextProbeEpisode();
      }
      return true;
    }

  getPhilosophicalInsight() {
      const log = this.episodeTrialLog;
      const last = log.length > 0 ? log[log.length - 1] : null;
      if (!this.isRunning) {
        return 'Philosophy: Complex behavior can emerge when Pleasure strengthens recent winning turns and Pain weakens recent dead-ends.';
      }
      if (this.phase === 'baseline') {
        return 'Baseline Calibration: Measuring how well current Pleasure & Pain rules sculpt a blank lattice from scratch.';
      }
      if (last) {
        if (last.isHit) {
          return `Last Trial: Color-matched hit in ${last.steps} steps → Pleasure pulse reinforces this path & prunes competing branches.`;
        }
        if (last.isWrongBulb) {
          return `Last Trial: Lit wrong-colored bulb (${last.steps} steps) → Pain pulse weakens those recent turns to prevent repeating the mistake.`;
        }
        return `Last Trial: Signal timed out after ${last.steps} steps → Gentle Pain suppression nudges future signals to explore new exits.`;
      }
      if (this.currentProbe) {
        return `Experimenting with ${this.currentProbe.spec.label}: ${this.currentProbe.spec.desc}.`;
      }
      return 'Observing how local Pleasure & Pain signals organize global neural highways.';
    }

  _beginReverifyEpisode() {
      this.episodeNumber++;
      this.simElapsedSec = 0;
      this._lastStepNowMs = performance.now();
      this.phase = 'reverify';
      this.currentProbe = null;
      this.episodeTrialLog = [];
      this.episodeStartMs = performance.now();
      this.mainApp?.setTrainingConfig({ ...this.championGenome, name: `Ep${this.episodeNumber}_Reverify` });
      this._clearBrainForFreshEpisode();
      this.mainApp?._showEventToast(`🔍 Ep #${this.episodeNumber}: Re-verifying Champion Genome`, 'info');
      this._notify();
    }

  getTargetTrials() {
      return Math.max(8, Math.round((this.episodeDurationSec || 600) / 4.0));
    }
}

globalThis.EvolutionEngine = EvolutionEngine;
if (typeof module !== 'undefined' && module.exports) module.exports = EvolutionEngine;