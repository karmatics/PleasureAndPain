class AnalogConsoleDialog {
  constructor(mainApp) {
    this.mainApp = mainApp;
    this.dialog = null;
    this.meters = {};
    this.scopeCanvas = null;
    this.refs = {};
  }

  _createGauge(title, loLbl, midLbl, hiLbl, accentColor) {
    const canvas = makeElement('canvas', {
      width: '148',
      height: '88',
      style: {
        width: '100%',
        height: '78px',
        borderRadius: '5px',
        background: '#0c1016',
        border: '2px solid #7d6134',
        boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.85), 0 1px 0 rgba(255,255,255,0.08)'
      }
    });
    return { canvas, title, loLbl, midLbl, hiLbl, accentColor, value: 0 };
  }

  _drawGauge(g) {
    const ctx = g.canvas.getContext('2d');
    const w = g.canvas.width;
    const h = g.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Warm tungsten backlit parchment meter face
    const grad = ctx.createRadialGradient(w / 2, h * 0.85, 8, w / 2, h * 0.55, w * 0.58);
    grad.addColorStop(0, '#fff4d4');
    grad.addColorStop(0.7, '#eed8a4');
    grad.addColorStop(1, '#c6aa70');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.86;
    const r = h * 0.64;
    const startA = Math.PI * 1.15;
    const endA = Math.PI * 1.85;

    ctx.strokeStyle = '#3b2b15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = g.accentColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4.5, Math.PI * 1.52, endA);
    ctx.stroke();

    ctx.strokeStyle = '#2c3542';
    ctx.lineWidth = 1.3;
    for (let i = 0; i <= 10; i++) {
      const a = startA + (endA - startA) * (i / 10);
      const len = i % 2 === 0 ? 8 : 5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1));
      ctx.lineTo(cx + Math.cos(a) * (r - len), cy + Math.sin(a) * (r - len));
      ctx.stroke();
    }

    ctx.fillStyle = '#1e242c';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(g.title, cx, h * 0.48);

    ctx.font = 'bold 8.5px monospace';
    ctx.fillStyle = '#3f4b5b';
    ctx.fillText(g.loLbl, 22, h * 0.78);
    ctx.fillText(g.midLbl, cx, 14);
    ctx.fillText(g.hiLbl, w - 22, h * 0.78);

    // Shadow + crimson needle
    const clamped = Math.max(0, Math.min(1, g.value));
    const ang = startA + (endA - startA) * clamped;
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + 1.5, cy + 1.5);
    ctx.lineTo(cx + Math.cos(ang) * (r - 3) + 1.5, cy + Math.sin(ang) * (r - 3) + 1.5);
    ctx.stroke();

    ctx.strokeStyle = '#c81e1e';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * (r - 3), cy + Math.sin(ang) * (r - 3));
    ctx.stroke();

    ctx.fillStyle = '#a47d38';
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7c67b';
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawScope() {
    const canvas = this.scopeCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Dark phosphor CRT screen
    ctx.fillStyle = '#05120e';
    ctx.fillRect(0, 0, w, h);

    // Graticule grid
    ctx.strokeStyle = 'rgba(34, 211, 153, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 28; x < w; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 16; y < h; y += 16) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const at = this.mainApp?.autoTrainer;
    const eps = at?.epochHistory || [];
    const meshes = this.mainApp?.meshes || [];
    let meanW = 0.48;
    if (meshes.length > 0) {
      let s = 0;
      for (const m of meshes) s += (m.userData.targetStrength ?? m.userData.strength ?? 0.48);
      meanW = s / meshes.length;
    }

    if (eps.length < 2) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.65)';
      ctx.font = '10px monospace';
      ctx.fillText(`CRT STANDBY // MEAN MASS: ${meanW.toFixed(3)}`, 10, 36);
      return;
    }

    // Phosphor glow trace of hitRate
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 6;
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    eps.forEach((ep, i) => {
      const x = (i / Math.max(1, eps.length - 1)) * (w - 14) + 7;
      const y = h - 7 - ep.hitRate * (h - 16);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Amber secondary trace of meanSize balance
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 4;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    eps.forEach((ep, i) => {
      const x = (i / Math.max(1, eps.length - 1)) * (w - 14) + 7;
      const normM = Math.max(0, Math.min(1, ((ep.meanSize || 0.48) - 0.15) / 1.1));
      const y = h - 7 - normM * (h - 16);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;

    const last = eps[eps.length - 1];
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '9.5px monospace';
    ctx.fillText(`HIT ${Math.round(last.hitRate * 100)}% | STEPS ${last.avgSteps} | MASS ${meanW.toFixed(2)}`, 7, 12);
  }

  open() {
      if (this.dialog && this.dialog.element && document.body.contains(this.dialog.element)) {
        this.dialog.bringToFront();
        this.sync();
        return;
      }

      const main = this.mainApp;
      this.meters = {
        acc: this._createGauge('HIT ACCURACY', '0', '50', '100', '#059669'),
        speed: this._createGauge('PATH SPEED', 'SLOW', 'MED', 'FAST', '#0284c7'),
        mass: this._createGauge('BRAIN MASS', 'LEAN', 'BAL', 'BLOAT', '#d97706'),
        mic: this._createGauge('INPUT VU', '-20', '0', '+3', '#dc2626')
      };

      const gaugeGrid = makeElement('div', {
        style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '6px' }
      }, [
        this.meters.acc.canvas,
        this.meters.speed.canvas,
        this.meters.mass.canvas,
        this.meters.mic.canvas
      ]);

      this.scopeCanvas = makeElement('canvas', {
        width: '316',
        height: '62',
        style: {
          width: '100%',
          height: '62px',
          borderRadius: '5px',
          border: '2px solid #2b3544',
          boxShadow: 'inset 0 2px 12px rgba(0,0,0,0.9)',
          marginBottom: '6px',
          display: 'block'
        }
      });

      const mkDeckBtn = (txt, bg, border, color, fn) => makeElement('button', {
        style: {
          flex: '1', padding: '7px 5px', background: bg, color,
          border: `1px solid ${border}`, borderRadius: '5px',
          fontWeight: 'bold', fontSize: '10.5px', cursor: 'pointer',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16), 0 2px 4px rgba(0,0,0,0.45)'
        },
        onclick: fn
      }, txt);

      const btnPleasure = mkDeckBtn('💚 PLEASURE', '#064e3b', '#10b981', '#d1fae5', () => main.rewardPunish(true));
      const btnPain = mkDeckBtn('🔴 PAIN', '#7f1d1d', '#ef4444', '#fee2e2', () => main.rewardPunish(false));
      const btnFire = mkDeckBtn('⚡ PULSE', '#78350f', '#f59e0b', '#fef3c7', () => main.triggerHighlightSequence());

      const playModeSelect = makeElement('select', {
        style: {
          flex: '1.15', padding: '5px', background: '#0e131b', color: '#7dd3fc',
          border: '1px solid #334155', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold', fontFamily: 'monospace'
        },
        onchange: (e) => {
          main.autoTrainer?.setPlayMode?.(e.target.value);
          this.sync();
        }
      }, [
        makeElement('option', { value: 'manual' }, 'MODE: MANUAL'),
        makeElement('option', { value: 'autoplay' }, 'MODE: AUTO-PLAY'),
        makeElement('option', { value: 'evolve' }, 'MODE: EVOLVE 🧬')
      ]);
      playModeSelect.value = main.autoTrainer?.getPlayMode?.() || 'manual';

      const paceSelect = makeElement('select', {
        style: {
          flex: '1', padding: '5px', background: '#0e131b', color: '#e2e8f0',
          border: '1px solid #334155', borderRadius: '4px', fontSize: '10.5px', fontFamily: 'monospace'
        },
        onchange: (e) => { main.autoTrainer?.setPace(e.target.value); this.sync(); }
      }, [
        makeElement('option', { value: 'normal' }, '1× NORMAL'),
        makeElement('option', { value: 'fast' }, '2× FAST'),
        makeElement('option', { value: 'turbo' }, '4× TURBO'),
        makeElement('option', { value: 'hyper' }, '10× HYPER'),
        makeElement('option', { value: 'warp' }, '20× WARP')
      ]);
      paceSelect.value = main.autoTrainer ? main.autoTrainer.pace : 'normal';

      const btnOverlap = mkDeckBtn('🔀 OVERLAP', '#1e293b', '#22d3ee', '#cffafe', () => {
        main.autoTrainer?.setOverlapMode(!main.autoTrainer?.overlapMode);
        this.sync();
      });
      const btnTurntable = mkDeckBtn('💿 SPIN', '#292524', '#ca8a04', '#fef08a', () => {
        main.setTurntable(!main.turntableEnabled);
        this.sync();
      });

      const midiBadge = makeElement('span', {
        style: { fontSize: '10px', fontFamily: 'monospace', color: '#94a3b8', flex: '1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
      }, 'MIDI: IDLE');
      const btnMidiConnect = mkDeckBtn('🎹 LINK MIDI', '#1e293b', '#64748b', '#e2e8f0', () => main.initMidi());
      btnMidiConnect.style.flex = '0 0 auto';
      const midiLearnSelect = makeElement('select', {
        style: {
          flex: '0 0 98px', padding: '4px', background: '#0e131b', color: '#cbd5e1',
          border: '1px solid #334155', borderRadius: '4px', fontSize: '10px'
        },
        onchange: (e) => {
          if (e.target.value) {
            main.setMidiLearn(e.target.value);
            e.target.value = '';
          }
        }
      }, [
        makeElement('option', { value: '' }, 'MIDI Learn...'),
        makeElement('option', { value: 'reward' }, 'Bind Reward'),
        makeElement('option', { value: 'punish' }, 'Bind Punish'),
        makeElement('option', { value: 'fire' }, 'Bind Pulse'),
        makeElement('option', { value: 'jogSpin' }, 'Bind Jog Spin'),
        makeElement('option', { value: 'speedFader' }, 'Bind Speed'),
        makeElement('option', { value: 'autoTrain' }, 'Bind Auto-Play')
      ]);

      const liveNoteInput = makeElement('input', {
        type: 'text',
        value: main.dictatedNotes || '',
        placeholder: 'Voice/notes queued for LLM...',
        style: {
          flex: '1', background: '#0b0f16', color: '#e2e8f0',
          border: '1px solid #334155', borderRadius: '4px',
          padding: '5px 7px', fontSize: '11px', outline: 'none'
        },
        oninput: (e) => { main.dictatedNotes = e.target.value; }
      });

      const btnMic = makeElement('button', {
        style: {
          padding: '5px 9px', background: '#7f1d1d', color: '#fecaca',
          border: '1px solid #ef4444', borderRadius: '4px', fontWeight: 'bold', fontSize: '10.5px', cursor: 'pointer'
        },
        onclick: () => main.toggleVoiceInput()
      }, '🎙 MIC');

      const btnQueue = makeElement('button', {
        style: {
          padding: '5px 9px', background: '#0284c7', color: '#fff',
          border: 'none', borderRadius: '4px', fontWeight: 'bold', fontSize: '10.5px', cursor: 'pointer'
        },
        onclick: () => {
          const txt = liveNoteInput.value.trim();
          if (txt) {
            main.queueVoiceNote(txt);
            liveNoteInput.value = '';
            main.dictatedNotes = '';
            this.sync();
          }
        }
      }, '📥 QUEUE');

      const queueListEl = makeElement('div', {
        style: {
          maxHeight: '64px', overflowY: 'auto', background: '#090c12',
          border: '1px solid #1e293b', borderRadius: '4px', padding: '4px 6px',
          fontSize: '10px', fontFamily: 'monospace', color: '#cbd5e1', marginBottom: '6px'
        }
      });

      const btnOpenLLM = mkDeckBtn('🤖 LLM BRIDGE', '#312e81', '#818cf8', '#e0e7ff', () => main.openLLMBridge());
      const btnCopyBundle = mkDeckBtn('📋 COPY AI BUNDLE', '#0f4c5c', '#22d3ee', '#cffafe', () => main.copyAITelemetryReport());

      const statusLine = makeElement('div', {
        style: { fontSize: '10px', color: '#94a3b8', fontFamily: 'monospace', marginBottom: '5px', textAlign: 'center' }
      }, '');

      const content = makeElement('div', {
        style: {
          background: 'linear-gradient(180deg, #1b212b 0%, #11151d 100%)',
          padding: '8px',
          borderRadius: '6px',
          border: '1px solid #3c4657',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)'
        }
      }, [
        gaugeGrid,
        this.scopeCanvas,
        statusLine,
        makeElement('div', { style: { display: 'flex', gap: '5px', marginBottom: '5px' } }, [btnPleasure, btnPain, btnFire]),
        makeElement('div', { style: { display: 'flex', gap: '5px', marginBottom: '5px', alignItems: 'center' } }, [playModeSelect, paceSelect]),
        makeElement('div', { style: { display: 'flex', gap: '5px', marginBottom: '6px' } }, [btnOverlap, btnTurntable]),
        makeElement('div', {
          style: {
            display: 'flex', gap: '5px', alignItems: 'center', marginBottom: '6px',
            padding: '4px 6px', background: '#0b0f16', border: '1px solid #263142', borderRadius: '4px'
          }
        }, [btnMidiConnect, midiBadge, midiLearnSelect]),
        makeElement('div', { style: { display: 'flex', gap: '4px', marginBottom: '5px' } }, [btnMic, liveNoteInput, btnQueue]),
        queueListEl,
        makeElement('div', { style: { display: 'flex', gap: '5px' } }, [btnOpenLLM, btnCopyBundle])
      ]);

      this.refs = { playModeSelect, paceSelect, btnOverlap, btnTurntable, midiBadge, btnMic, liveNoteInput, queueListEl, statusLine };
      this.dialog = UITools.makeDialog({
        env: main.env,
        title: 'NEURO-SYNTHESIS CONSOLE // MK-IV',
        contentElement: content,
        size: [352, 'auto'],
        position: [Math.max(320, window.innerWidth - 382), 26],
        onClose: () => { this.dialog = null; }
      });
      this.sync();
    }

  sync() {
      const r = this.refs;
      const m = this.mainApp;
      const at = m?.autoTrainer;
      if (!r.playModeSelect) return;

      if (at) {
        r.playModeSelect.value = at.getPlayMode ? at.getPlayMode() : (at.isRunning ? (at.metaEvolutionMode ? 'evolve' : 'autoplay') : 'manual');
        if (r.paceSelect) r.paceSelect.value = at.pace;
      }
      r.btnTurntable.textContent = m?.turntableEnabled ? '💿 SPINNING' : '💿 SPIN';
      r.btnTurntable.style.background = m?.turntableEnabled ? '#854d0e' : '#292524';
      r.btnOverlap.textContent = at?.overlapMode ? '🔀 OVERLAP ON' : '🔀 OVERLAP';
      r.btnOverlap.style.background = at?.overlapMode ? '#155e75' : '#1e293b';
      r.btnMic.textContent = m?._voiceActive ? '🔴 ON AIR' : '🎙 MIC';
      r.btnMic.style.background = m?._voiceActive ? '#dc2626' : '#7f1d1d';

      if (r.midiBadge) {
        const midiPulse = m?.midiPulseAt && (performance.now() - m.midiPulseAt < 500);
        if (m?.midiLearnTarget) {
          r.midiBadge.textContent = `LEARN: ${m.midiLearnTarget}`;
          r.midiBadge.style.color = '#fbbf24';
        } else if (m?.midiDeviceName) {
          r.midiBadge.textContent = `${midiPulse ? '● ' : ''}${m.midiDeviceName}${m.midiLastEvent ? ' [' + m.midiLastEvent + ']' : ''}`;
          r.midiBadge.style.color = midiPulse ? '#4ade80' : '#7dd3fc';
        } else {
          r.midiBadge.textContent = 'MIDI: READY';
          r.midiBadge.style.color = '#64748b';
        }
      }

      if (r.liveNoteInput && document.activeElement !== r.liveNoteInput && m.dictatedNotes !== r.liveNoteInput.value) {
        r.liveNoteInput.value = m.dictatedNotes || '';
      }

      if (r.statusLine && at) {
        const acc = at.totalTrials > 0 ? Math.round((at.totalHits / at.totalTrials) * 100) : 0;
        const manHits = m.manualStats?.buttonPresses || 0;
        r.statusLine.textContent = `AUTO ${at.totalTrials} (${acc}%) | EP ${at.episodeCount} | MANUAL ${manHits} | Q ${m.aiQueue?.length || 0}`;
      }

      if (r.queueListEl) {
        const q = m.aiQueue || [];
        r.queueListEl.innerHTML = '';
        if (q.length === 0) {
          r.queueListEl.appendChild(makeElement('div', { style: { color: '#64748b' } }, 'Queue empty — mic notes stack here for LLM.'));
        } else {
          q.forEach((item, idx) => {
            r.queueListEl.appendChild(makeElement('div', {
              style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 0', borderBottom: '1px solid #162030' }
            }, [
              makeElement('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '264px' } }, `[T${item.trial}] ${item.text}`),
              makeElement('button', {
                style: { background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '10px' },
                onclick: () => { m.removeQueuedNote(idx); this.sync(); }
              }, '✕')
            ]));
          });
        }
      }
    }
  update(dtSec) {
    if (!this.dialog || !this.dialog.element || !document.body.contains(this.dialog.element)) return;
    const m = this.mainApp;
    const at = m?.autoTrainer;

    let hitRate = 0;
    let speedNorm = 0;
    let massNorm = 0.48;
    if (at && at.totalTrials > 0) {
      hitRate = at.recentOutcomeWindow.length >= 4
        ? at.recentOutcomeWindow.reduce((a, b) => a + b, 0) / at.recentOutcomeWindow.length
        : at.totalHits / at.totalTrials;
      const avgMs = at.responseTimesMs.length > 0
        ? at.responseTimesMs.reduce((a, b) => a + b, 0) / at.responseTimesMs.length
        : 1500;
      speedNorm = Math.max(0, Math.min(1, 1 - (avgMs - 150) / 2400));
    }
    if (m?.meshes?.length) {
      let sum = 0;
      for (const n of m.meshes) sum += (n.userData.targetStrength ?? n.userData.strength ?? 0.48);
      const mean = sum / m.meshes.length;
      massNorm = Math.max(0, Math.min(1, (mean - 0.16) / 1.10));
    }
    const micNorm = m?.getVoiceLevel ? m.getVoiceLevel() : 0;

    const step = (g, target, rate) => {
      if (!g) return;
      g.value += (target - g.value) * Math.min(1, dtSec * rate);
      this._drawGauge(g);
    };

    step(this.meters.acc, hitRate, 6.0);
    step(this.meters.speed, speedNorm, 5.0);
    step(this.meters.mass, massNorm, 4.5);
    step(this.meters.mic, micNorm, 18.0);
    this._drawScope();
  }

  close() {
    if (this.dialog && typeof this.dialog.close === 'function') {
      try { this.dialog.close(); } catch (e) {}
    }
    this.dialog = null;
  }
}

globalThis.AnalogConsoleDialog = AnalogConsoleDialog;
if (typeof module !== "undefined" && module.exports) module.exports = AnalogConsoleDialog;