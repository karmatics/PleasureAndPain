class AnalogConsole3D {

  constructor(app, mainApp) {
        this.app = app;
        this.mainApp = mainApp;
        this.group = null;
        this.deskGroup = null;
        this.micSlotGroup = null;
        this.defaultMicGroup = null;
        this.customMicObject = null;
        this.needlePivot = null;
        this.micNeedlePivot = null;
        this.micLedMat = null;
        this.copyLedMat = null;
        this.rewardLedMat = null;
        this.punishLedMat = null;
        this.fireLedMat = null;
        this.turntableKnob = null;
        this.evolveSwitch = null;
        this.autoSwitch = null;
        this.overlapSwitch = null;
        this.plungers = {};
        this._needleVal = 0;
        this._micNeedleVal = 0;
        this._copyFlash = 0;
        this._rewardFlash = 0;
        this._punishFlash = 0;
        this._fireFlash = 0;
        this._faceplateTex = null;
        this._poseStorageKey = 'pp_console_pose_v1';
        this.build();
      }

  build() {
        if (this.group || !this.app?.THREE) return;
        const THREE = this.app.THREE;
        const root = new THREE.Group();
        root.name = 'AnalogControlConsole3D';

        const walnutMat = new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.62, metalness: 0.08 });
        const slateMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.42, metalness: 0.68 });
        const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a442, roughness: 0.28, metalness: 0.88 });
        const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.90 });

        const tag = (mesh, action, label) => {
          mesh.userData.consoleAction = action;
          mesh.userData.consoleLabel = label || action;
          return mesh;
        };

        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.72, 16), slateMat);
        leg.position.set(0, 0.36, 0);
        root.add(leg);

        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.04, 24), brassMat);
        foot.position.set(0, 0.02, 0);
        root.add(foot);

        const desk = new THREE.Group();
        desk.position.set(0, 0.75, 0);
        desk.rotation.x = 0.24;
        root.add(desk);
        this.deskGroup = desk;

        const woodCase = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.11, 0.56), walnutMat);
        desk.add(woodCase);

        const facePlate = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.02, 0.48), slateMat);
        facePlate.position.set(0, 0.058, 0);
        desk.add(facePlate);

        const labelOverlay = new THREE.Mesh(
          new THREE.PlaneGeometry(0.88, 0.48),
          new THREE.MeshBasicMaterial({ map: this._buildFaceplateTexture(THREE) })
        );
        labelOverlay.rotation.x = -Math.PI * 0.5;
        labelOverlay.position.set(0, 0.069, 0);
        desk.add(labelOverlay);

        const railGeo = new THREE.BoxGeometry(0.90, 0.026, 0.02);
        const railF = new THREE.Mesh(railGeo, brassMat); railF.position.set(0, 0.06, 0.25);
        const railB = new THREE.Mesh(railGeo, brassMat); railB.position.set(0, 0.06, -0.25);
        desk.add(railF, railB);

        const addDomeButton = (x, z, colorHex, emissiveHex, action, label) => {
          const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.022, 24), brassMat);
          bezel.position.set(x, 0.075, z);
          tag(bezel, action, label);
          desk.add(bezel);

          const capMat = new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: emissiveHex,
            emissiveIntensity: 0.48,
            roughness: 0.20,
            metalness: 0.12
          });
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), capMat);
          cap.position.set(x, 0.082, z);
          cap.userData.restY = 0.082;
          tag(cap, action, label);
          desk.add(cap);
          this.plungers[action] = cap;

          const ledMat = new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: emissiveHex,
            emissiveIntensity: 0.35
          });
          const led = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12), ledMat);
          led.position.set(x, 0.072, z - 0.072);
          tag(led, action, label);
          desk.add(led);
          return ledMat;
        };

        this.rewardLedMat = addDomeButton(-0.32, 0.11, 0x10b981, 0x059669, 'reward', 'Pleasure 👍');
        this.punishLedMat = addDomeButton(-0.17, 0.11, 0xef4444, 0xdc2626, 'punish', 'Pain 👎');
        this.fireLedMat = addDomeButton(-0.02, 0.11, 0xf59e0b, 0xd97706, 'fire', 'Fire Signal ⚡');

        const addToggleSwitch = (x, z, colorHex, action, label) => {
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.022, 16), chromeMat);
          base.position.set(x, 0.075, z);
          tag(base, action, label);
          desk.add(base);

          const leverPivot = new THREE.Group();
          leverPivot.position.set(x, 0.086, z);
          const leverMat = new THREE.MeshStandardMaterial({
            color: colorHex,
            emissive: colorHex,
            emissiveIntensity: 0.35,
            roughness: 0.28,
            metalness: 0.55
          });
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 10), chromeMat);
          stem.position.y = 0.028;
          const tip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), leverMat);
          tip.position.y = 0.056;
          tag(stem, action, label);
          tag(tip, action, label);
          leverPivot.add(stem, tip);
          leverPivot.rotation.x = -0.35;
          desk.add(leverPivot);
          return leverPivot;
        };

        this.autoSwitch = addToggleSwitch(0.13, 0.12, 0x38bdf8, 'autoTrain', 'Auto-Play');
        this.evolveSwitch = addToggleSwitch(0.22, 0.12, 0xa855f7, 'evolve3D', 'Unified Evolution');
        this.overlapSwitch = addToggleSwitch(0.13, -0.02, 0x22d3ee, 'overlap', 'Overlap Signals');

        const ttBase = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.02, 20), slateMat);
        ttBase.position.set(0.24, 0.074, -0.02);
        tag(ttBase, 'turntable', 'Turntable Spin');
        desk.add(ttBase);

        this.turntableKnob = new THREE.Group();
        this.turntableKnob.position.set(0.24, 0.088, -0.02);
        const knobBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.024, 18), brassMat);
        const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.010, 0.028), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.8 }));
        pointer.position.set(0, 0.012, -0.012);
        tag(knobBody, 'turntable', 'Turntable Spin');
        tag(pointer, 'turntable', 'Turntable Spin');
        this.turntableKnob.add(knobBody, pointer);
        desk.add(this.turntableKnob);

        // Copy AI Bundle Plate
        const copyPlate = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.062), chromeMat);
        copyPlate.position.set(0.34, 0.080, 0.15);
        tag(copyPlate, 'copyReport', 'Copy AI Bundle');
        desk.add(copyPlate);

        this.copyLedMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.75
        });
        const copyLed = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.008, 0.022), this.copyLedMat);
        copyLed.position.set(0.34, 0.094, 0.15);
        tag(copyLed, 'copyReport', 'Copy AI Bundle');
        desk.add(copyLed);

        // Dedicated LLM Bridge Button
        const llmPlate = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.022, 0.056), chromeMat);
        llmPlate.position.set(0.36, 0.080, 0.04);
        tag(llmPlate, 'openLLM', 'Open LLM Bridge');
        desk.add(llmPlate);

        this.llmLedMat = new THREE.MeshStandardMaterial({
          color: 0x818cf8,
          emissive: 0x4f46e5,
          emissiveIntensity: 0.85
        });
        const llmLed = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.008, 0.022), this.llmLedMat);
        llmLed.position.set(0.36, 0.094, 0.04);
        tag(llmLed, 'openLLM', 'Open LLM Bridge');
        desk.add(llmLed);

        const makeMeter = (mx, mz, title, lo, mid, hi, w = 0.25, h = 0.13) => {
          const meterBox = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.02, 0.07), walnutMat);
          meterBox.position.set(mx, 0.12, mz);
          desk.add(meterBox);

          const c = document.createElement('canvas');
          c.width = 256; c.height = 128;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#f8f0d8';
          ctx.fillRect(0, 0, 256, 128);
          ctx.strokeStyle = '#332211';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(128, 114, 86, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
          ctx.fillStyle = '#059669';
          ctx.font = 'bold 15px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(title, 128, 54);
          ctx.fillStyle = '#1e293b';
          ctx.font = 'bold 12px monospace';
          ctx.fillText(lo, 44, 102);
          ctx.fillText(mid, 128, 30);
          ctx.fillText(hi, 212, 102);

          const face = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h - 0.02),
            new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })
          );
          face.position.set(mx, 0.124, mz + 0.037);
          desk.add(face);

          const pivot = new THREE.Group();
          pivot.position.set(mx, 0.084, mz + 0.041);
          const needle = new THREE.Mesh(new THREE.BoxGeometry(0.005, h * 0.56, 0.004), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
          needle.position.y = h * 0.28;
          pivot.add(needle);
          pivot.rotation.z = 0.92;
          desk.add(pivot);
          return pivot;
        };

        this.needlePivot = makeMeter(-0.04, -0.15, 'HIT RATE %', '0', '50', '100', 0.26, 0.13);
        this.micNeedlePivot = makeMeter(0.27, -0.15, 'VOICE VU', '-20', '0', '+3', 0.22, 0.13);

        this.micSlotGroup = new THREE.Group();
        this.micSlotGroup.position.set(-0.34, 0.068, -0.13);
        desk.add(this.micSlotGroup);

        const defMic = new THREE.Group();
        this.micSlotGroup.add(defMic);
        this.defaultMicGroup = defMic;

        const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.025, 16), brassMat);
        micBase.position.set(0, 0.012, 0);
        tag(micBase, 'mic', 'Voice Queue Mic');
        defMic.add(micBase);

        const gooseneck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.24, 10), chromeMat);
        gooseneck.position.set(0, 0.122, 0.02);
        gooseneck.rotation.x = 0.22;
        tag(gooseneck, 'mic', 'Voice Queue Mic');
        defMic.add(gooseneck);

        const micHead = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.030, 0.088, 16), chromeMat);
        micHead.position.set(0, 0.242, 0.06);
        micHead.rotation.x = 0.38;
        tag(micHead, 'mic', 'Voice Queue Mic');
        defMic.add(micHead);

        const micGrille = new THREE.Mesh(
          new THREE.SphereGeometry(0.034, 14, 10),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.85, wireframe: true })
        );
        micGrille.position.set(0, 0.272, 0.075);
        tag(micGrille, 'mic', 'Voice Queue Mic');
        defMic.add(micGrille);

        this.micLedMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0x7f1d1d,
          emissiveIntensity: 0.25
        });
        const micLed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), this.micLedMat);
        micLed.position.set(-0.34, 0.092, -0.07);
        tag(micLed, 'mic', 'Voice Queue Mic');
        desk.add(micLed);

        this.group = root;
        this.updatePlacement(this.mainApp.isWorkshopAttached?.() || false);
        const parent = this.mainApp._consoleParentGroup || this.app.scene;
        parent.add(this.group);
      }
  updatePlacement(inWorkshop, customMount = null) {
        if (!this.group) return;
        this.group.visible = Boolean(inWorkshop);
        if (!inWorkshop) return;

        const saved = this.loadPose();
        if (!customMount && saved && Array.isArray(saved.position)) {
          this.group.position.set(...saved.position);
          this.group.rotation.set(0, saved.rotationY ?? -0.58, 0);
          this.group.scale.setScalar(saved.scale ?? 0.95);
        } else {
          const m = customMount || { x: -0.52, y: 0.0, z: 1.56, rotY: -0.58, scale: 0.95 };
          this.group.position.set(m.x, m.y, m.z);
          this.group.rotation.set(0, m.rotY ?? -0.58, 0);
          this.group.scale.setScalar(m.scale ?? 0.95);
        }
        this.group.updateMatrixWorld(true);
      }

  handleAction(action) {
        const m = this.mainApp;
        if (!m) return;

        const p = this.plungers[action];
        if (p) {
          p.position.y = p.userData.restY - 0.020;
          if (p.material && p.material.emissiveIntensity !== undefined) {
            p.material.emissiveIntensity = 1.65;
          }
          setTimeout(() => {
            if (p) {
              p.position.y = p.userData.restY;
              if (p.material && p.material.emissiveIntensity !== undefined) {
                p.material.emissiveIntensity = 0.48;
              }
            }
          }, 190);
        }
        m._playPropSound?.('switch');

        if (action === 'reward') {
          this._rewardFlash = 1.0;
          m.rewardPunish(true);
        } else if (action === 'punish') {
          this._punishFlash = 1.0;
          m.rewardPunish(false);
        } else if (action === 'fire') {
          this._fireFlash = 1.0;
          m.triggerHighlightSequence();
        } else if (action === 'autoTrain') {
          m.toggleAutoTrain();
        } else if (action === 'overlap') {
          const next = !(m.autoTrainer?.overlapMode);
          m.autoTrainer?.setOverlapMode(next);
          m._showEventToast(next ? '🔀 Overlap Signals: ON' : '🔀 Overlap Signals: OFF', 'info');
        } else if (action === 'evolve3D') {
          const next = !(m.autoTrainer?.metaEvolutionMode);
          m.autoTrainer?.setPlayMode?.(next ? 'evolve' : (m.autoTrainer?.isRunning ? 'autoplay' : 'manual'));
          m._showEventToast(next ? '🧬 Unified Evolution Auto-Run ON' : '🧬 Evolution OFF', 'pleasure');
        } else if (action === 'turntable') {
          m.setTurntable(!m.turntableEnabled);
        } else if (action === 'mic') {
          m.toggleVoiceInput?.();
        } else if (action === 'openLLM') {
          if (this.llmLedMat) this.llmLedMat.emissiveIntensity = 2.4;
          setTimeout(() => { if (this.llmLedMat) this.llmLedMat.emissiveIntensity = 0.85; }, 220);
          m.openLLMBridge?.();
        } else if (action === 'copyReport') {
          this._copyFlash = 1.0;
          m.copyAITelemetryReport?.();
        }
      }
  _ensureVoiceBar() {
    if (this._voiceNoteBar || typeof document === 'undefined') return;
    const host = this.mainApp?.rootElement || document.body;
    const input = makeElement('input', {
      type: 'text',
      placeholder: '🎙 Speak or type a note/command for the AI (e.g. "reward", "turntable", "evolve")...',
      style: {
        flex: '1', background: 'rgba(15,23,42,0.9)', color: '#e2e8f0',
        border: '1px solid #334155', borderRadius: '6px', padding: '5px 8px',
        fontSize: '11.5px', outline: 'none'
      },
      oninput: (e) => {
        if (this.mainApp) this.mainApp.dictatedNotes = e.target.value;
      },
      onkeydown: (e) => {
        if (e.key === 'Enter') {
          this._processVoiceText(input.value, false);
        }
      }
    });
    const btnSendCmd = makeElement('button', {
      style: {
        padding: '5px 9px', background: '#0ea5e9', color: '#06141f',
        border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer'
      },
      onclick: () => this._processVoiceText(input.value, false)
    }, 'Run');
    const btnClose = makeElement('button', {
      style: {
        padding: '4px 8px', background: '#334155', color: '#e2e8f0',
        border: 'none', borderRadius: '6px', fontSize: '11px', cursor: 'pointer'
      },
      onclick: () => {
        if (this._micActive) this.toggleDictation();
        this._voiceNoteBar.style.display = 'none';
      }
    }, '✕');

    const bar = makeElement('div', {
      style: {
        position: 'absolute', top: '54px', left: '50%', transform: 'translateX(-50%)',
        zIndex: '210', display: 'none', alignItems: 'center', gap: '6px',
        width: 'min(540px, 92%)', background: 'rgba(12, 17, 26, 0.92)',
        border: '1px solid rgba(239, 68, 68, 0.65)', borderRadius: '10px',
        padding: '7px 10px', boxShadow: '0 8px 24px rgba(0,0,0,0.65)'
      }
    }, [
      makeElement('span', { style: { fontSize: '14px' } }, '🎙'),
      input,
      btnSendCmd,
      btnClose
    ]);
    host.appendChild(bar);
    this._voiceNoteBar = bar;
    this._voiceNoteInput = input;
  }

  _processVoiceText(rawText, isSpeech = true) {
    const txt = String(rawText || '').trim();
    if (!txt) return;
    const low = txt.toLowerCase();
    const m = this.mainApp;
    if (!m) return;

    m.dictatedNotes = txt;
    if (this._voiceNoteInput) this._voiceNoteInput.value = txt;

    if (low === 'reward' || low === 'pleasure' || low === 'good') m.rewardPunish(true);
    else if (low === 'punish' || low === 'pain' || low === 'bad') m.rewardPunish(false);
    else if (low.includes('fire')) m.triggerHighlightSequence();
    else if (low.includes('turntable on') || low === 'spin') m.setTurntable(true);
    else if (low.includes('turntable off') || low === 'stop spin') m.setTurntable(false);
    else if (low.includes('evolve')) m.toggleLiveEvolution?.();
    else if (low.includes('auto train') || low.includes('autotrain')) m.toggleAutoTrain();
    else if (low.includes('copy')) m.copyAITelemetryReport?.();
    else if (isSpeech) {
      m._showEventToast(`🎙 Captured AI Note: "${txt.slice(0, 48)}${txt.length > 48 ? '...' : ''}"`, 'info');
    }
  }

  toggleDictation() {
    this._ensureVoiceBar();
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      if (this._voiceNoteBar) {
        this._voiceNoteBar.style.display = 'flex';
        this._voiceNoteInput?.focus();
      }
      this.mainApp?._showEventToast('🎙 Speech API unavailable — type your AI note/command in the bar!', 'info');
      return;
    }

    if (this._micActive) {
      this._micActive = false;
      try { this._recognition?.stop(); } catch (e) {}
      this.mainApp?._showEventToast('🎙 Mic Stopped', 'info');
      return;
    }

    this._micActive = true;
    if (this._voiceNoteBar) this._voiceNoteBar.style.display = 'flex';
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      let transcript = '';
      let isFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
        if (event.results[i].isFinal) isFinal = true;
      }
      if (this._voiceNoteInput) this._voiceNoteInput.value = transcript.trim();
      if (this.mainApp) this.mainApp.dictatedNotes = transcript.trim();
      if (isFinal) {
        this._processVoiceText(transcript, true);
      }
    };
    rec.onerror = () => {
      this._micActive = false;
    };
    rec.onend = () => {
      this._micActive = false;
    };
    this._recognition = rec;
    try {
      rec.start();
      this.mainApp?._showEventToast('🎙 Mic ON — Speak a command or note for the AI!', 'pain');
    } catch (e) {
      this._micActive = false;
    }
  }

  update(dtSec) {
        if (!this.group || !this.group.visible) return;
        const m = this.mainApp;
        const at = m?.autoTrainer;

        let hitRate = 0;
        if (at && at.totalTrials > 0) {
          hitRate = at.recentOutcomeWindow.length >= 4
            ? at.recentOutcomeWindow.reduce((a, b) => a + b, 0) / at.recentOutcomeWindow.length
            : at.totalHits / at.totalTrials;
        }
        this._needleVal += (hitRate - this._needleVal) * Math.min(1, dtSec * 5.5);
        if (this.needlePivot) {
          this.needlePivot.rotation.z = 0.92 - this._needleVal * 1.84;
        }

        const micLvl = m?.getVoiceLevel ? m.getVoiceLevel() : 0;
        this._micNeedleVal += (micLvl - this._micNeedleVal) * Math.min(1, dtSec * 16.0);
        if (this.micNeedlePivot) {
          this.micNeedlePivot.rotation.z = 0.92 - this._micNeedleVal * 1.84;
        }

        if (this.autoSwitch) {
          const target = at?.isRunning ? 0.38 : -0.35;
          this.autoSwitch.rotation.x += (target - this.autoSwitch.rotation.x) * Math.min(1, dtSec * 12);
        }
        if (this.evolveSwitch) {
          const target = at?.metaEvolutionMode ? 0.38 : -0.35;
          this.evolveSwitch.rotation.x += (target - this.evolveSwitch.rotation.x) * Math.min(1, dtSec * 12);
        }
        if (this.overlapSwitch) {
          const target = at?.overlapMode ? 0.38 : -0.35;
          this.overlapSwitch.rotation.x += (target - this.overlapSwitch.rotation.x) * Math.min(1, dtSec * 12);
        }
        if (this.turntableKnob) {
          const target = m?.turntableEnabled ? 0.95 : -0.95;
          this.turntableKnob.rotation.y += (target - this.turntableKnob.rotation.y) * Math.min(1, dtSec * 10);
        }

        if (this._rewardFlash > 0) {
          this._rewardFlash = Math.max(0, this._rewardFlash - dtSec * 2.2);
          if (this.rewardLedMat) this.rewardLedMat.emissiveIntensity = 0.35 + this._rewardFlash * 2.4;
        }
        if (this._punishFlash > 0) {
          this._punishFlash = Math.max(0, this._punishFlash - dtSec * 2.2);
          if (this.punishLedMat) this.punishLedMat.emissiveIntensity = 0.35 + this._punishFlash * 2.4;
        }
        if (this._fireFlash > 0) {
          this._fireFlash = Math.max(0, this._fireFlash - dtSec * 2.2);
          if (this.fireLedMat) this.fireLedMat.emissiveIntensity = 0.35 + this._fireFlash * 2.2;
        }

        if (this.micLedMat) {
          if (m?._voiceActive) {
            this.micLedMat.emissiveIntensity = 1.2 + 0.8 * Math.sin(performance.now() * 0.012);
          } else {
            this.micLedMat.emissiveIntensity = 0.18;
          }
        }

        if (this._copyFlash > 0) {
          this._copyFlash = Math.max(0, this._copyFlash - dtSec * 1.8);
          if (this.copyLedMat) {
            this.copyLedMat.emissive.setHex(this._copyFlash > 0.05 ? 0x10b981 : 0x0284c7);
            this.copyLedMat.emissiveIntensity = 0.75 + this._copyFlash * 1.8;
          }
        }
      }
  dispose() {
      if (this.group) {
        if (this.group.parent) this.group.parent.remove(this.group);
        this.group.traverse((c) => {
          if (c.geometry) c.geometry.dispose();
          if (c.material) c.material.dispose();
        });
        this.group = null;
      }
    }

  setCustomMicrophone(object3D, customTransform = null) {
        if (!this.micSlotGroup) return;
        if (this.customMicObject && this.customMicObject.parent === this.micSlotGroup && this.customMicObject !== object3D) {
          this.micSlotGroup.remove(this.customMicObject);
        }
        this.customMicObject = object3D || null;
        if (this.defaultMicGroup) {
          this.defaultMicGroup.visible = !this.customMicObject;
        }
        if (this.customMicObject) {
          this.micSlotGroup.add(this.customMicObject);
          if (customTransform) {
            this.customMicObject.position.set(...(customTransform.position || [0, 0, 0]));
            this.customMicObject.rotation.set(...(customTransform.rotation || [0, 0, 0]));
            this.customMicObject.scale.setScalar(customTransform.scale ?? 0.72);
          } else {
            // Seat cleanly at the console mic socket scaled to ~0.26m tall
            this.customMicObject.position.set(0, 0.005, 0);
            this.customMicObject.rotation.set(0.18, 0, 0);
            this.customMicObject.scale.setScalar(0.72);
          }
          this.customMicObject.traverse((c) => {
            if (c.isMesh) {
              c.userData.consoleAction = 'mic';
              c.userData.consoleLabel = 'Custom GLB Microphone';
            }
          });
          this.micSlotGroup.updateMatrixWorld(true);
        }
      }

  _buildFaceplateTexture(THREE) {
      if (this._faceplateTex) return this._faceplateTex;
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 560;
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#181e27';
      ctx.fillRect(0, 0, c.width, c.height);

      ctx.strokeStyle = '#c59b45';
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, c.width - 28, c.height - 28);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(26, 26, c.width - 52, c.height - 52);

      const toPx = (x, z) => ({
        px: ((x + 0.44) / 0.88) * c.width,
        py: ((z + 0.24) / 0.48) * c.height
      });

      const drawLabel = (x, z, text, color = '#e2e8f0', size = 18) => {
        const { px, py } = toPx(x, z);
        ctx.font = `bold ${size}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillText(text, px + 1, py + 1);
        ctx.fillStyle = color;
        ctx.fillText(text, px, py);
      };

      const drawRing = (x, z, rPx, stroke) => {
        const { px, py } = toPx(x, z);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py, rPx, 0, Math.PI * 2);
        ctx.stroke();
      };

      drawLabel(0.0, -0.215, 'NEURO-SYNTHESIS CONSOLE // MK-IV', '#d4a442', 17);

      drawRing(-0.32, 0.11, 78, 'rgba(16, 185, 129, 0.55)');
      drawLabel(-0.32, 0.205, 'PLEASURE 👍', '#34d399', 18);

      drawRing(-0.17, 0.11, 78, 'rgba(239, 68, 68, 0.55)');
      drawLabel(-0.17, 0.205, 'PAIN 👎', '#f87171', 18);

      drawRing(-0.02, 0.11, 78, 'rgba(245, 158, 11, 0.55)');
      drawLabel(-0.02, 0.205, 'PULSE ⚡', '#fbbf24', 18);

      drawLabel(0.13, 0.195, 'AUTO', '#7dd3fc', 15);
      drawLabel(0.22, 0.195, 'EVOLVE', '#c084fc', 15);
      drawLabel(0.13, 0.045, 'OVERLAP', '#22d3ee', 15);
      drawLabel(0.24, 0.045, 'SPIN', '#fde68a', 15);

      drawLabel(0.34, 0.210, 'AI COPY', '#38bdf8', 14);
      drawLabel(0.36, 0.095, 'LLM', '#a5b4fc', 14);
      drawLabel(-0.34, -0.025, 'VOICE MIC', '#fca5a5', 15);

      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      this._faceplateTex = tex;
      return tex;
    }
  savePose() {
      if (!this.group) return null;
      const pose = {
        position: [this.group.position.x, this.group.position.y, this.group.position.z],
        rotationY: this.group.rotation.y,
        scale: this.group.scale.x
      };
      try {
        localStorage.setItem(this._poseStorageKey, JSON.stringify(pose));
      } catch (e) {}
      return pose;
    }

  loadPose() {
      try {
        const raw = localStorage.getItem(this._poseStorageKey);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

  setHoveredAction(action) {
      if (this._hoveredAction === action) return;
      if (this._hoveredAction && this.plungers[this._hoveredAction]?.material) {
        this.plungers[this._hoveredAction].material.emissiveIntensity = 0.48;
      }
      this._hoveredAction = action || null;
      if (this._hoveredAction && this.plungers[this._hoveredAction]?.material) {
        this.plungers[this._hoveredAction].material.emissiveIntensity = 0.95;
      }
    }
}

globalThis.AnalogConsole3D = AnalogConsole3D;
if (typeof module !== "undefined" && module.exports) module.exports = AnalogConsole3D;