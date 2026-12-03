class EvolutionShowcaseUI {
  constructor(mainApp, engine) {
    this.mainApp = mainApp;
    this.engine = engine;
    this.dialog = null;
    this.refs = {};
    this._unsub = null;
    this._tickTimer = null;
  }

  open() {
      if (this.dialog && this.dialog.element && document.body.contains(this.dialog.element)) {
        this.dialog.bringToFront();
        this.sync();
        return this.dialog;
      }

      this.activeTab = this.activeTab || 'stage';
      const wrap = makeElement('div', {
        style: {
          display: 'flex', flexDirection: 'column', gap: '8px',
          color: '#e2e8f0', fontSize: '11.5px', fontFamily: 'system-ui, -apple-system, monospace'
        }
      });

      const tabBar = this._buildTabBar();
      const stagePane = makeElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '7px' } }, [
        this._buildPhilosophyBanner(),
        this._buildInsightTicker(),
        this._buildLiveStageCard(),
        this._buildMetricsRow(),
        this._buildControlsBar(),
        this._buildLedgerSection()
      ]);
      const genomePane = this._buildGenomeTab();
      const pairsPane = this._buildPairsTab();

      this.refs.stagePane = stagePane;
      this.refs.genomePane = genomePane;
      this.refs.pairsPane = pairsPane;

      wrap.append(tabBar, stagePane, genomePane, pairsPane);

      this.dialog = UITools.makeDialog({
        env: this.mainApp.env,
        title: '🧬 Pleasure & Pain — Real-Time Evolution Studio',
        contentElement: wrap,
        size: [452, 650],
        position: [Math.max(20, window.innerWidth - 476), 22],
        onClose: () => {
          this._stopTimers();
          this.dialog = null;
        }
      });

      this._switchTab(this.activeTab);
      this._unsub = this.engine.subscribe(() => this.sync());
      this._tickTimer = setInterval(() => this.syncTimersOnly(), 250);
      this.sync();
      return this.dialog;
    }
  _buildPhilosophyBanner() {
    return makeElement('div', {
      style: {
        background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(239,68,68,0.10))',
        border: '1px solid rgba(56, 189, 248, 0.32)',
        borderLeft: '3.5px solid #00f2fe',
        borderRadius: '6px',
        padding: '7px 9px',
        fontSize: '10.5px',
        lineHeight: '1.45',
        color: '#cbd5e1'
      }
    }, [
      makeElement('div', { style: { color: '#7dd3fc', fontWeight: 'bold', marginBottom: '2px' } }, '💡 How Pleasure & Pain Sculpt Intelligence'),
      'Each episode clears the brain and runs live color-coded signals (Red→Red, Green→Green). ',
      makeElement('span', { style: { color: '#4ade80', fontWeight: 'bold' } }, 'Pleasure'),
      ' reinforces recent winning paths & prunes rivals; ',
      makeElement('span', { style: { color: '#f87171', fontWeight: 'bold' } }, 'Pain'),
      ' suppresses failing routes. Evolution tests one variable at a time and marches toward stronger learning.'
    ]);
  }

  _buildLiveStageCard() {
    const statusBadge = makeElement('div', {
      style: { fontWeight: 'bold', fontSize: '11px', color: '#00f2fe' }
    }, 'Ready to Evolve');

    const timerText = makeElement('span', {
      style: { fontFamily: 'monospace', fontWeight: 'bold', color: '#fbbf24', fontSize: '11px' }
    }, '10:00');

    const progressFill = makeElement('div', {
      style: { width: '0%', height: '100%', background: 'linear-gradient(90deg, #00f2fe, #10b981)', transition: 'width 0.2s linear' }
    });
    const progressBar = makeElement('div', {
      style: { width: '100%', height: '5px', background: '#111827', borderRadius: '3px', overflow: 'hidden', margin: '5px 0' }
    }, [progressFill]);

    const curveCanvas = makeElement('canvas', {
      width: '396',
      height: '86',
      style: {
        width: '100%', height: '86px', background: '#050a12',
        border: '1px solid #1e293b', borderRadius: '5px', display: 'block'
      }
    });

    this.refs.statusBadge = statusBadge;
    this.refs.timerText = timerText;
    this.refs.progressFill = progressFill;
    this.refs.curveCanvas = curveCanvas;

    return makeElement('div', {
      style: { background: '#0b111c', border: '1px solid #1e293b', borderRadius: '6px', padding: '8px' }
    }, [
      makeElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, [statusBadge, timerText]),
      progressBar,
      curveCanvas
    ]);
  }

  _buildMetricsRow() {
      const mkStat = (lbl, color) => {
        const val = makeElement('div', { style: { fontSize: '13px', fontWeight: 'bold', color, fontFamily: 'monospace' } }, '—');
        const box = makeElement('div', {
          style: { flex: '1', background: '#0b111c', border: '1px solid #1e293b', borderRadius: '5px', padding: '5px 6px', textAlign: 'center' }
        }, [
          makeElement('div', { style: { fontSize: '9px', color: '#64748b', textTransform: 'uppercase' } }, lbl),
          val
        ]);
        return { box, val };
      };

      const sLate = mkStat('💚 Reward %', '#4ade80');
      const sGain = mkStat('Learn Δ', '#38bdf8');
      const sSteps = mkStat('Avg Steps', '#fbbf24');
      const sFit = mkStat('Fit / Best', '#c084fc');

      this.refs.sLate = sLate.val;
      this.refs.sGain = sGain.val;
      this.refs.sSteps = sSteps.val;
      this.refs.sFit = sFit.val;

      return makeElement('div', { style: { display: 'flex', gap: '5px' } }, [sLate.box, sGain.box, sSteps.box, sFit.box]);
    }
  _buildControlsBar() {
      const mkBtn = (txt, bg, border, fn) => makeElement('button', {
        style: {
          flex: '1', padding: '6px 6px', background: bg, color: '#f8fafc',
          border: `1px solid ${border}`, borderRadius: '5px', fontWeight: 'bold', fontSize: '10.5px', cursor: 'pointer'
        },
        onclick: fn
      }, txt);

      const btnToggle = mkBtn('▶ Start Real-Time Evolution', '#065f46', '#10b981', () => {
        const at = this.mainApp.autoTrainer;
        const want = at?.getPlayMode() !== 'evolve';
        at?.setPlayMode(want ? 'evolve' : 'manual');
        this.sync();
      });

      const btnNext = mkBtn('⏭ Evaluate & Next', '#1e3a5f', '#38bdf8', () => {
        this.engine.forceNextEpisode();
      });

      const durSelect = makeElement('select', {
        style: { flex: '1', padding: '5px', background: '#0d1420', color: '#fde68a', border: '1px solid #334155', borderRadius: '4px', fontSize: '10px' },
        onchange: (e) => this.engine.setEpisodeDuration(parseInt(e.target.value, 10))
      }, [
        makeElement('option', { value: '30' }, 'Ep: 30s Demo'),
        makeElement('option', { value: '120' }, 'Ep: 2 min'),
        makeElement('option', { value: '300' }, 'Ep: 5 min'),
        makeElement('option', { value: '600' }, 'Ep: 10 min (Std)'),
        makeElement('option', { value: '1200' }, 'Ep: 20 min')
      ]);
      durSelect.value = String(this.engine.episodeDurationSec);

      const paceSelect = makeElement('select', {
        style: { flex: '1', padding: '5px', background: '#0d1420', color: '#7dd3fc', border: '1px solid #334155', borderRadius: '4px', fontSize: '10px' },
        onchange: (e) => this.mainApp.autoTrainer?.setPace(e.target.value)
      }, [
        makeElement('option', { value: 'normal' }, 'Pace: 1× Visual'),
        makeElement('option', { value: 'fast' }, 'Pace: 2× Fast'),
        makeElement('option', { value: 'turbo' }, 'Pace: 4× Turbo'),
        makeElement('option', { value: 'hyper' }, 'Pace: 10× Hyper'),
        makeElement('option', { value: 'warp' }, 'Pace: 20× Warp')
      ]);
      paceSelect.value = this.mainApp.autoTrainer?.pace || 'normal';

      const genSelect = makeElement('select', {
        style: { flex: '1', padding: '5px', background: '#0d1420', color: '#c4b5fd', border: '1px solid #334155', borderRadius: '4px', fontSize: '10px' },
        onchange: (e) => this.engine.setGeneralizeCadence(parseInt(e.target.value, 10))
      }, [
        makeElement('option', { value: '0' }, 'Layout: Fixed'),
        makeElement('option', { value: '4' }, 'Rotate: 4 Eps'),
        makeElement('option', { value: '6' }, 'Rotate: 6 Eps'),
        makeElement('option', { value: '10' }, 'Rotate: 10 Eps')
      ]);
      genSelect.value = String(this.engine.generalizeEvery ?? 6);

      const btnCopy = mkBtn('📋 Copy LLM Report', '#312e81', '#818cf8', () => {
        this.mainApp.copyAITelemetryReport?.();
      });
      const btnReset = mkBtn('↺ Reset', '#451a1a', '#ef4444', () => {
        this.engine.resetAll();
        this.sync();
      });
      btnReset.style.flex = '0.5';

      this.refs.btnToggle = btnToggle;
      this.refs.durSelect = durSelect;
      this.refs.paceSelect = paceSelect;
      this.refs.genSelect = genSelect;

      return makeElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '5px' } }, [
        makeElement('div', { style: { display: 'flex', gap: '5px' } }, [btnToggle, btnNext]),
        makeElement('div', { style: { display: 'flex', gap: '4px' } }, [durSelect, paceSelect, genSelect]),
        makeElement('div', { style: { display: 'flex', gap: '5px' } }, [btnCopy, btnReset])
      ]);
    }
  _buildLedgerSection() {
    const ledger = makeElement('div', {
      style: {
        flex: '1', minHeight: '140px', maxHeight: '215px', overflowY: 'auto',
        background: '#070b12', border: '1px solid #1e293b', borderRadius: '5px',
        padding: '6px', fontFamily: 'monospace', fontSize: '10px'
      }
    });
    this.refs.ledger = ledger;
    return makeElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '3px' } }, [
      makeElement('div', { style: { fontSize: '10px', color: '#94a3b8', fontWeight: 'bold' } }, '📊 Variable March History & Preferred Genome'),
      ledger
    ]);
  }

  syncTimersOnly() {
      if (!this.dialog || !this.refs.timerText) return;
      const eng = this.engine;
      const target = eng.getTargetTrials ? eng.getTargetTrials() : 150;
      const done = eng.episodeTrialLog.length;
      const rem = eng.getRemainingSec();
      const pct = eng.isRunning ? Math.min(100, Math.max(0, (done / Math.max(1, target)) * 100)) : 0;
      this.refs.timerText.textContent = `${done}/${target} trials (~${eng.formatDuration(rem)} left)`;
      if (this.refs.progressFill) this.refs.progressFill.style.width = `${pct.toFixed(1)}%`;
    }
  sync() {
      if (!this.dialog || !this.refs.statusBadge) return;
      const eng = this.engine;
      const at = this.mainApp.autoTrainer;
      const isEvo = at?.getPlayMode?.() === 'evolve';

      if (this.refs.btnToggle) {
        this.refs.btnToggle.textContent = isEvo ? '⏸ Pause Evolution' : '▶ Start Real-Time Evolution';
        this.refs.btnToggle.style.background = isEvo ? '#991b1b' : '#065f46';
      }
      if (this.refs.durSelect) this.refs.durSelect.value = String(eng.episodeDurationSec);
      if (this.refs.paceSelect && at) this.refs.paceSelect.value = at.pace;
      if (this.refs.genSelect) this.refs.genSelect.value = String(eng.generalizeEvery ?? 6);
      if (this.refs.insightTicker) this.refs.insightTicker.textContent = eng.getPhilosophicalInsight();

      const rep = eng.buildReport();
      const diffs = rep.evolvedChangesFromSeed || [];
      const diffSummary = diffs.length > 0
        ? ` • Evolved: ${diffs.slice(0, 3).map((d) => `${d.key}=${d.evolved}`).join(', ')}${diffs.length > 3 ? '…' : ''}`
        : '';

      if (!eng.isRunning) {
        this.refs.statusBadge.textContent = `⏸ Idle${diffSummary}`;
        this.refs.statusBadge.style.color = '#94a3b8';
      } else if (eng.phase === 'baseline') {
        this.refs.statusBadge.textContent = `🧪 Ep #${eng.episodeNumber}: Baseline${diffSummary}`;
        this.refs.statusBadge.style.color = '#38bdf8';
      } else if (eng.phase === 'reverify') {
        this.refs.statusBadge.textContent = `🔍 Ep #${eng.episodeNumber}: Re-verifying Champion${diffSummary}`;
        this.refs.statusBadge.style.color = '#fbbf24';
      } else if (eng.currentProbe) {
        const p = eng.currentProbe;
        this.refs.statusBadge.textContent = `🔬 Ep #${eng.episodeNumber}: ${p.spec.label} (${eng.formatVal(p.spec, p.baseVal)} → ${eng.formatVal(p.spec, p.candidateVal)})`;
        this.refs.statusBadge.style.color = '#e9d5ff';
      }

      const m = eng.computeFitness();
      const best = Number.isFinite(eng.championFitness) && eng.championFitness > -Infinity ? eng.championFitness : m.total;
      this.refs.sLate.textContent = m.trials ? `${Math.round(m.lateAcc * 100)}%` : '—';
      const gainPct = Math.round(m.learningGain * 100);
      this.refs.sGain.textContent = m.trials >= 4 ? `${gainPct >= 0 ? '+' : ''}${gainPct}%` : '—';
      this.refs.sSteps.textContent = m.trials ? `${m.avgSteps}` : '—';
      this.refs.sFit.textContent = `${m.total.toFixed(1)} / ${best.toFixed(1)}`;

      this.syncTimersOnly();
      this._drawCurve();
      this._renderLedger();
      if (this.activeTab === 'genome') this._renderGenomeTab();
      if (this.activeTab === 'pairs') this._renderPairsTab();
    }
  _drawCurve() {
    const canvas = this.refs.curveCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = '#162030';
    ctx.lineWidth = 1;
    for (let y = 20; y < h; y += 20) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const log = this.engine.episodeTrialLog;
    if (log.length < 2) {
      ctx.fillStyle = '#64748b';
      ctx.font = '10.5px monospace';
      ctx.fillText('Live learning curve plots as color-coded trials run...', 10, 46);
      return;
    }

    const win = 8;
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    log.forEach((r, idx) => {
      const slice = log.slice(Math.max(0, idx - win + 1), idx + 1);
      const rate = slice.reduce((s, x) => s + (x.isHit ? 1 : 0), 0) / slice.length;
      const x = (idx / Math.max(1, log.length - 1)) * (w - 14) + 7;
      const y = h - 7 - rate * (h - 16);
      if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    log.forEach((r, idx) => {
      const massNorm = Math.max(0, Math.min(1, (r.meanSize - 0.15) / 1.1));
      const x = (idx / Math.max(1, log.length - 1)) * (w - 14) + 7;
      const y = h - 7 - massNorm * (h - 16);
      if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  _renderLedger() {
    const el = this.refs.ledger;
    if (!el) return;
    el.innerHTML = '';
    const hist = this.engine.history.slice().reverse();
    if (hist.length === 0) {
      el.appendChild(makeElement('div', { style: { color: '#64748b', padding: '4px' } }, 'Completed episodes will log here with kept/reverted variable marches.'));
      return;
    }
    hist.forEach((item) => {
      const col = item.outcome === 'kept' ? '#4ade80' : (item.outcome === 'baseline' ? '#38bdf8' : '#94a3b8');
      const icon = item.outcome === 'kept' ? '✅ KEPT' : (item.outcome === 'baseline' ? '🏁 BASE' : '↩ REVERT');
      const valTxt = item.type === 'probe' ? ` ${item.oldVal}→${item.newVal}` : '';
      const dTxt = item.type === 'probe' ? ` (${item.deltaFitness >= 0 ? '+' : ''}${item.deltaFitness})` : '';
      const acc = Math.round((item.metrics?.lateAcc || 0) * 100);
      el.appendChild(makeElement('div', {
        style: { padding: '3px 2px', borderBottom: '1px solid #141c2b', color: col }
      }, `#${item.episode} ${icon} ${item.label}${valTxt}${dTxt} • Late ${acc}%`));
    });
  }

  _stopTimers() {
    if (this._unsub) { this._unsub(); this._unsub = null; }
    if (this._tickTimer) { clearInterval(this._tickTimer); this._tickTimer = null; }
  }

  close() {
    this._stopTimers();
    if (this.dialog && typeof this.dialog.close === 'function') {
      try { this.dialog.close(); } catch (e) {}
    }
    this.dialog = null;
  }

  _buildTabBar() {
      const mkTab = (id, label) => makeElement('button', {
        style: {
          flex: '1', padding: '5px 6px', fontSize: '10.5px', fontWeight: 'bold',
          borderRadius: '5px', cursor: 'pointer', border: '1px solid #334155',
          background: '#0f172a', color: '#94a3b8'
        },
        onclick: () => this._switchTab(id)
      }, label);

      const tStage = mkTab('stage', '📈 Live Stage');
      const tGenome = mkTab('genome', `🧬 Genome (${this.engine.variableSpecs.length})`);
      const tPairs = mkTab('pairs', '🎨 Color Pairs & Idea');
      this.refs.tabBtns = { stage: tStage, genome: tGenome, pairs: tPairs };
      return makeElement('div', { style: { display: 'flex', gap: '5px' } }, [tStage, tGenome, tPairs]);
    }

  _switchTab(tabId) {
      this.activeTab = tabId;
      const panes = {
        stage: this.refs.stagePane,
        genome: this.refs.genomePane,
        pairs: this.refs.pairsPane
      };
      Object.entries(panes).forEach(([k, el]) => {
        if (el) el.style.display = k === tabId ? 'flex' : 'none';
      });
      Object.entries(this.refs.tabBtns || {}).forEach(([k, btn]) => {
        const active = k === tabId;
        btn.style.background = active ? '#164e63' : '#0f172a';
        btn.style.borderColor = active ? '#00f2fe' : '#334155';
        btn.style.color = active ? '#cffafe' : '#94a3b8';
      });
      if (tabId === 'genome') this._renderGenomeTab();
      if (tabId === 'pairs') this._renderPairsTab();
    }

  _buildInsightTicker() {
      const ticker = makeElement('div', {
        style: {
          background: '#08101c', border: '1px solid #1e293b', borderRadius: '5px',
          padding: '5px 8px', fontSize: '10.5px', color: '#fde68a', lineHeight: '1.35'
        }
      }, this.engine.getPhilosophicalInsight());
      this.refs.insightTicker = ticker;
      return ticker;
    }

  _buildGenomeTab() {
      this.genomeGroupFilter = 'All';
      const filterRow = makeElement('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } });
      ['All', 'Adaptive', 'Dosage', 'Timing', 'Memory', 'Routing'].forEach((grp) => {
        filterRow.appendChild(makeElement('button', {
          style: {
            padding: '3px 8px', fontSize: '10px', borderRadius: '4px', cursor: 'pointer',
            border: '1px solid #334155', background: '#0f172a', color: '#cbd5e1'
          },
          onclick: () => {
            this.genomeGroupFilter = grp;
            this._renderGenomeTab();
          }
        }, grp));
      });

      const listEl = makeElement('div', {
        style: {
          maxHeight: '490px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px',
          background: '#070b12', border: '1px solid #1e293b', borderRadius: '6px', padding: '6px'
        }
      });
      this.refs.genomeList = listEl;
      return makeElement('div', { style: { display: 'none', flexDirection: 'column', gap: '6px' } }, [
        filterRow,
        listEl
      ]);
    }
  _renderGenomeTab() {
      const el = this.refs.genomeList;
      if (!el) return;
      el.innerHTML = '';

      const eng = this.engine;
      const def = eng.getDefaultGenome();
      const grp = this.genomeGroupFilter || 'All';
      const specs = grp === 'All' ? eng.variableSpecs : eng.variableSpecs.filter((s) => s.group === grp);

      specs.forEach((spec) => {
        const champVal = eng.championGenome[spec.key];
        const seedVal = def[spec.key];
        const st = eng.variableStats[spec.key];
        const isTesting = eng.currentProbe?.spec?.key === spec.key;
        const changed = champVal !== seedVal;

        const card = makeElement('div', {
          style: {
            background: isTesting ? 'rgba(168, 85, 247, 0.14)' : '#0b121e',
            border: `1px solid ${isTesting ? '#c084fc' : (changed ? '#10b98166' : '#1e293b')}`,
            borderRadius: '5px', padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: '3px'
          }
        }, [
          makeElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' } }, [
            makeElement('span', { style: { fontWeight: 'bold', color: isTesting ? '#e9d5ff' : '#e2e8f0', fontSize: '11px' } },
              `[${spec.group}] ${spec.label}`
            ),
            makeElement('button', {
              style: {
                padding: '2px 7px', fontSize: '9.5px', fontWeight: 'bold', borderRadius: '4px',
                background: '#1e3a5f', color: '#7dd3fc', border: '1px solid #38bdf866', cursor: 'pointer'
              },
              onclick: () => {
                eng.queueVariableProbe(spec.key);
                this._switchTab('stage');
              }
            }, isTesting ? '🔬 Active' : '🔬 Test')
          ]),
          makeElement('div', { style: { display: 'flex', justifyContent: 'space-between', fontFamily: 'monospace', fontSize: '10.5px' } }, [
            makeElement('span', { style: { color: changed ? '#4ade80' : '#7dd3fc' } },
              `Champ: ${eng.formatVal(spec, champVal)}${changed ? ` (seed ${eng.formatVal(spec, seedVal)})` : ''}`
            ),
            makeElement('span', { style: { color: '#94a3b8' } },
              st ? `${st.wins}/${st.tests} wins (Δ${st.lastDelta >= 0 ? '+' : ''}${st.lastDelta})` : 'Untested'
            )
          ]),
          makeElement('div', { style: { fontSize: '10px', color: '#64748b' } }, spec.desc)
        ]);
        el.appendChild(card);
      });
    }

  _buildPairsTab() {
      const pairsList = makeElement('div', {
        style: {
          display: 'flex', flexDirection: 'column', gap: '6px',
          background: '#070b12', border: '1px solid #1e293b', borderRadius: '6px', padding: '8px',
          maxHeight: '280px', overflowY: 'auto'
        }
      });

      const conceptCard = makeElement('div', {
        style: {
          background: '#0b121e', border: '1px solid #1e293b', borderRadius: '6px',
          padding: '9px 10px', fontSize: '10.5px', lineHeight: '1.5', color: '#cbd5e1',
          display: 'flex', flexDirection: 'column', gap: '5px'
        }
      }, [
        makeElement('div', { style: { color: '#00f2fe', fontWeight: 'bold' } }, '🧠 Why This Models Real Pleasure & Pain'),
        makeElement('div', {}, '1. Decision Trail (Eligibility): As a colored signal wanders, neurons along its recent path stay warm in short-term memory.'),
        makeElement('div', {}, '2. Pleasure (Reinforce): Hitting the matching color bulb triggers timed Pleasure waves—thickening winning neurons, setting directional flow, and pruning unused neighbors.'),
        makeElement('div', {}, '3. Pain (Suppress): Hitting a mismatched bulb or timing out triggers Pain waves—shrinking recent wrong turns so future signals detour away from mistakes.'),
        makeElement('div', { style: { color: '#fde68a' } }, '4. Meta-Evolution: Evolution adjusts how strong, fast, delayed, or persistent Pleasure & Pain are—optimizing the learning algorithm itself.')
      ]);

      this.refs.pairsList = pairsList;
      return makeElement('div', { style: { display: 'none', flexDirection: 'column', gap: '8px' } }, [
        makeElement('div', { style: { fontSize: '10.5px', color: '#94a3b8', fontWeight: 'bold' } }, '🎨 Color-Coded Button → Bulb Pathways (Current Episode)'),
        pairsList,
        conceptCard
      ]);
    }

  _renderPairsTab() {
      const el = this.refs.pairsList;
      if (!el) return;
      el.innerHTML = '';

      const at = this.mainApp.autoTrainer;
      const pairs = at?.pairs || [];
      if (pairs.length === 0) {
        el.appendChild(makeElement('div', { style: { color: '#64748b' } }, 'No button/bulb pairs mounted yet.'));
        return;
      }

      pairs.forEach((p) => {
        const rate = p.attempts > 0 ? p.hits / p.attempts : 0;
        const pct = Math.round(rate * 100);
        const bestTxt = Number.isFinite(p.bestSteps) ? ` • Best ${p.bestSteps} steps` : '';

        const row = makeElement('div', {
          style: { display: 'flex', flexDirection: 'column', gap: '3px', padding: '4px 6px', background: '#0b111c', borderRadius: '4px', border: '1px solid #162030' }
        }, [
          makeElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10.5px' } }, [
            makeElement('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 'bold' } }, [
              makeElement('span', { style: { width: '9px', height: '9px', borderRadius: '50%', background: p.buttonColor, display: 'inline-block', boxShadow: `0 0 6px ${p.buttonColor}` } }),
              `${p.colorName || 'Color'} Button → Matching Bulb`
            ]),
            makeElement('span', { style: { fontFamily: 'monospace', color: rate >= 0.7 ? '#4ade80' : '#cbd5e1' } },
              `${p.hits}/${p.attempts} (${pct}%)${bestTxt}`
            )
          ]),
          makeElement('div', { style: { width: '100%', height: '4px', background: '#111827', borderRadius: '2px', overflow: 'hidden' } }, [
            makeElement('div', { style: { width: `${pct}%`, height: '100%', background: p.buttonColor, transition: 'width 0.2s ease' } })
          ])
        ]);
        el.appendChild(row);
      });
    }
}

globalThis.EvolutionShowcaseUI = EvolutionShowcaseUI;
if (typeof module !== 'undefined' && module.exports) module.exports = EvolutionShowcaseUI;