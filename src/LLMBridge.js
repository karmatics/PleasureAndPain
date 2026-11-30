class LLMBridge {
  constructor(hostApp) {
    this.hostApp = hostApp;
    this.dialog = null;
    this.refs = {};
    this._historyKey = 'luno_llm_bridge_history_v1';
    this.history = this._loadHistory();
  }

  _loadHistory() {
    try {
      const raw = localStorage.getItem(this._historyKey);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  _saveHistory() {
    try {
      localStorage.setItem(this._historyKey, JSON.stringify(this.history.slice(-24)));
    } catch (e) {}
  }

  _getMachineApp() {
    if (!this.hostApp) return null;
    if (this.hostApp.gridWalker || this.hostApp.autoTrainer) return this.hostApp;
    if (this.hostApp._embeddedMachine) return this.hostApp._embeddedMachine;
    return null;
  }

  _getWorkshopHost() {
    if (!this.hostApp) return null;
    if (this.hostApp.workshopScene && !this.hostApp.gridWalker) return this.hostApp;
    return null;
  }

  _getWorkshopScene() {
    return this.hostApp?.workshopScene || this._getMachineApp()?.workshopScene || null;
  }

  buildContextBundle(intent = 'general', userPrompt = '') {
    const machine = this._getMachineApp();
    const wsHost = this._getWorkshopHost();
    const wsScene = this._getWorkshopScene();
    const app = this.hostApp?.app || machine?.app;
    const cam = app?.camera;
    const tgt = app?.controls?.target;

    const props = (machine?.propStudio?.props || []).map((p) => {
      const obj = p.getObject3D?.();
      return {
        id: p.id,
        name: p.name,
        kind: p.kind,
        role: p.role,
        position: obj ? [Number(obj.position.x.toFixed(4)), Number(obj.position.y.toFixed(4)), Number(obj.position.z.toFixed(4))] : null,
        rotation: obj ? [Number(obj.rotation.x.toFixed(4)), Number(obj.rotation.y.toFixed(4)), Number(obj.rotation.z.toFixed(4))] : null,
        scale: obj ? Number(obj.scale.x.toFixed(4)) : null,
        inspection: p.inspection || null
      };
    });

    const bundle = {
      intent,
      userMessage: String(userPrompt || machine?.dictatedNotes || '').trim(),
      queuedNotes: machine?.aiQueue || [],
      environment: {
        workshopActive: Boolean(wsScene),
        renderMode: wsScene?._renderMode || machine?.workshopRenderMode || 'standalone',
        lightLevel: wsHost ? wsHost._workshopSettings?.lightLevel : machine?.workshopLightLevel,
        studioLightsEnabled: wsHost ? wsHost._workshopSettings?.studioLightsEnabled : machine?.studioLightsEnabled,
        deskMountZones: wsScene?.getDeskDropZones ? wsScene.getDeskDropZones() : null,
        gearsMountPoint: wsScene?.getGearsMountPoint ? wsScene.getGearsMountPoint() : null,
        camera: cam && tgt ? {
          pos: [Number(cam.position.x.toFixed(3)), Number(cam.position.y.toFixed(3)), Number(cam.position.z.toFixed(3))],
          target: [Number(tgt.x.toFixed(3)), Number(tgt.y.toFixed(3)), Number(tgt.z.toFixed(3))],
          fov: Math.round(cam.fov || 50)
        } : null
      },
      props,
      propRecipes: machine?.propStudio ? machine.propStudio.getRecipesSummary() : [],
      neuralNetwork: machine?.autoTrainer
        ? machine.autoTrainer.getTelemetryReport({ includeDenseGrid: intent === 'tune_evolution' })
        : null,
      supportedActionSchema: [
        { type: 'setLightLevel', level: 0.45 },
        { type: 'setStudioLights', enabled: false },
        { type: 'setRenderMode', mode: 'shaded-edges' },
        { type: 'setCamera', pos: [1.5, 1.6, 2.2], target: [0, 0.9, 0] },
        { type: 'setPlayMode', mode: 'autoplay | evolve | manual', pace: 'normal | fast | turbo | hyper | warp', overlap: true },
        { type: 'rewardPunish', isReward: true, intensity: 1.0 },
        { type: 'fireSignal' },
        { type: 'setTrainingConfig', config: { rewardRate: 0.44, punishRate: 0.34, axonPolarityWeight: 4.1 } },
        { type: 'setPropTransform', propId: 'prop_id_or_analog_console_3d', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1.0, role: 'world_prop | console_mic' },
        { type: 'rememberProp', propId: 'prop_id' },
        { type: 'triggerTesla', durationSec: 4.5 },
        { type: 'setConsoleEnabled', enabled: true }
      ]
    };

    return bundle;
  }

  async copyPromptBundle(intent = 'general', userPrompt = '') {
    const bundle = this.buildContextBundle(intent, userPrompt);
    const fence = '\x60\x60\x60';
    const text =
      `Luno 3D Workshop & Neural Scene Context (${intent}):\n` +
      (bundle.userMessage ? `Request: ${bundle.userMessage}\n\n` : '\n') +
      `${fence}json\n${JSON.stringify(bundle, null, 2)}\n${fence}\n` +
      `\nTo execute actions back in the live 3D scene, reply with a JSON array (or { "actions": [...] }) matching supportedActionSchema.`;

    try {
      await navigator.clipboard.writeText(text);
      this.hostApp?._showEventToast?.('📋 Copied LLM Context Bundle to Clipboard!', 'pleasure');
    } catch (e) {
      console.log('[LLMBridge Bundle]', text);
      this.hostApp?._showEventToast?.('📋 Logged LLM Bundle to console (clipboard unavailable)', 'info');
    }
    this.history.push({ at: new Date().toISOString(), dir: 'out', intent, note: bundle.userMessage || '(snapshot)' });
    this._saveHistory();
    this._syncHistory();
    return text;
  }

  executeResponseText(rawText) {
    let clean = String(rawText || '').trim();
    if (!clean) return { ok: false, error: 'Paste JSON actions from an LLM first.' };

    const fenceStart = clean.indexOf('{');
    const arrStart = clean.indexOf('[');
    let startIdx = -1;
    if (fenceStart >= 0 && arrStart >= 0) startIdx = Math.min(fenceStart, arrStart);
    else startIdx = Math.max(fenceStart, arrStart);

    if (startIdx > 0) clean = clean.slice(startIdx);
    const lastBrace = clean.lastIndexOf('}');
    const lastBracket = clean.lastIndexOf(']');
    const endIdx = Math.max(lastBrace, lastBracket);
    if (endIdx > 0) clean = clean.slice(0, endIdx + 1);

    let parsed;
    try {
      parsed = JSON.parse(clean);
    } catch (e) {
      return { ok: false, error: 'JSON parse error: ' + e.message };
    }

    const actions = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.actions) ? parsed.actions : [parsed]);
    const results = [];
    const machine = this._getMachineApp();
    const wsHost = this._getWorkshopHost();
    const wsScene = this._getWorkshopScene();

    for (const act of actions) {
      if (!act || typeof act !== 'object') continue;
      const t = act.type;

      if (t === 'setLightLevel') {
        const lv = Number(act.level ?? 0.45);
        if (wsHost) {
          wsHost._workshopSettings.lightLevel = lv;
          wsHost._saveSettings();
          wsHost.setWorkshopLightLevel(lv);
        } else {
          machine?.setWorkshopLightLevel?.(lv);
        }
        results.push(`Light -> ${Math.round(lv * 100)}%`);
      } else if (t === 'setStudioLights') {
        if (wsHost) wsHost.setStudioLightsEnabled(Boolean(act.enabled));
        else machine?.setStudioLightsEnabled?.(Boolean(act.enabled));
        results.push(`Studio lights -> ${Boolean(act.enabled)}`);
      } else if (t === 'setRenderMode' && act.mode) {
        wsScene?.setRenderMode?.(act.mode);
        machine?.setWorkshopRenderMode?.(act.mode);
        results.push(`Render -> ${act.mode}`);
      } else if (t === 'setCamera' && Array.isArray(act.pos) && Array.isArray(act.target)) {
        if (machine?.animateCameraTo) {
          machine.animateCameraTo(act.pos, act.target, 700);
        } else if (this.hostApp?.app?.camera && this.hostApp?.app?.controls) {
          this.hostApp.app.camera.position.set(...act.pos);
          this.hostApp.app.controls.target.set(...act.target);
          this.hostApp.app.controls.update();
        }
        results.push('Camera moved');
      } else if (t === 'setPlayMode' && machine?.autoTrainer) {
        if (act.pace) machine.autoTrainer.setPace(act.pace);
        if (act.overlap !== undefined) machine.autoTrainer.setOverlapMode(Boolean(act.overlap));
        if (act.mode) machine.autoTrainer.setPlayMode(act.mode);
        results.push(`PlayMode -> ${act.mode || machine.autoTrainer.getPlayMode()}`);
      } else if (t === 'rewardPunish' && machine) {
        machine.rewardPunish(act.isReward !== false, { intensity: act.intensity || 1.0 });
        results.push(act.isReward !== false ? 'Rewarded' : 'Punished');
      } else if (t === 'fireSignal' && machine) {
        machine.triggerHighlightSequence();
        results.push('Signal fired');
      } else if (t === 'setTrainingConfig' && act.config && machine) {
        machine.setTrainingConfig(act.config);
        results.push('Updated training config');
      } else if (t === 'setPropTransform' && machine?.propStudio) {
        const ps = machine.propStudio;
        const prop = ps.props.find((p) => p.id === act.propId || p.name === act.propId || p.fileName === act.propId);
        if (prop) {
          if (act.role && prop.setRole) prop.setRole(act.role);
          const obj = prop.getObject3D?.();
          if (obj) {
            if (Array.isArray(act.position)) obj.position.set(...act.position);
            if (Array.isArray(act.rotation)) obj.rotation.set(...act.rotation);
            if (act.scale !== undefined) obj.scale.setScalar(Number(act.scale));
            obj.updateMatrixWorld(true);
            prop.onTransformChanged?.();
            ps._updateHelpers();
            ps._syncDialog(true);
            results.push(`Updated ${prop.name}`);
          }
        }
      } else if (t === 'rememberProp' && machine?.propStudio) {
        const ps = machine.propStudio;
        if (act.propId) ps.selectedId = act.propId;
        ps.rememberSelectedProp();
        results.push('Saved prop recipe');
      } else if (t === 'triggerTesla') {
        if (wsScene?.triggerTeslaBurst) wsScene.triggerTeslaBurst(Number(act.durationSec || 4.5));
        else machine?.triggerTeslaBurst?.(Number(act.durationSec || 4.5));
        results.push('Tesla burst triggered');
      } else if (t === 'setConsoleEnabled') {
        if (machine?.setConsoleEnabled) machine.setConsoleEnabled(Boolean(act.enabled));
        else if (wsHost?.setConsoleIncluded) wsHost.setConsoleIncluded(Boolean(act.enabled));
        results.push(`3D Console -> ${Boolean(act.enabled)}`);
      }
    }

    this.history.push({ at: new Date().toISOString(), dir: 'in', summary: results.join(', ') || 'No matching actions' });
    this._saveHistory();
    this._syncHistory();
    this.hostApp?._showEventToast?.(`🤖 Applied ${results.length} LLM action(s)`, results.length ? 'pleasure' : 'info');
    return { ok: true, results };
  }

  _syncHistory() {
    const el = this.refs?.historyEl;
    if (!el) return;
    el.innerHTML = '';
    if (this.history.length === 0) {
      el.appendChild(makeElement('div', { style: { color: '#64748b' } }, 'No LLM exchanges logged yet.'));
      return;
    }
    this.history.slice(-8).reverse().forEach((h) => {
      el.appendChild(makeElement('div', {
        style: { padding: '2px 0', borderBottom: '1px solid #162030', color: h.dir === 'in' ? '#86efac' : '#93c5fd' }
      }, `${h.dir === 'in' ? '⬇ IN' : '⬆ OUT'} [${h.intent || 'exec'}] ${h.summary || h.note || ''}`));
    });
  }

  openDialog() {
    if (this.dialog && this.dialog.element && document.body.contains(this.dialog.element)) {
      this.dialog.bringToFront();
      this._syncHistory();
      return;
    }

    const machine = this._getMachineApp();
    const intentSelect = makeElement('select', {
      style: {
        width: '100%', padding: '5px', background: '#0e141f', color: '#7dd3fc',
        border: '1px solid #334155', borderRadius: '4px', fontSize: '11px', marginBottom: '6px'
      }
    }, [
      makeElement('option', { value: 'general' }, 'Intent: General Scene & Assistant Context'),
      makeElement('option', { value: 'fit_prop_mic' }, 'Intent: Fit Dropped GLB Prop / Microphone'),
      makeElement('option', { value: 'tune_evolution' }, 'Intent: Tune Neural Evolution & Weights'),
      makeElement('option', { value: 'stage_workshop' }, 'Intent: Stage Lighting, Camera & Workshop')
    ]);

    const promptInput = makeElement('textarea', {
      rows: '3',
      value: machine?.dictatedNotes || '',
      placeholder: 'Describe what you want the LLM to inspect, position, or evolve...',
      style: {
        width: '100%', background: '#0b1018', color: '#e2e8f0',
        border: '1px solid #334155', borderRadius: '5px', padding: '6px',
        fontSize: '11px', fontFamily: 'monospace', resize: 'vertical', marginBottom: '6px'
      },
      oninput: (e) => { if (machine) machine.dictatedNotes = e.target.value; }
    });

    const mkBtn = (txt, bg, fn) => makeElement('button', {
      style: {
        flex: '1', padding: '6px', background: bg, color: '#f8fafc',
        border: '1px solid #334155', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer'
      },
      onclick: fn
    }, txt);

    const responseInput = makeElement('textarea', {
      rows: '4',
      placeholder: 'Paste LLM JSON action array or { "actions": [...] } here to run live in 3D...',
      style: {
        width: '100%', background: '#090d14', color: '#a7f3d0',
        border: '1px solid #1e3a5f', borderRadius: '5px', padding: '6px',
        fontSize: '10.5px', fontFamily: 'monospace', resize: 'vertical', marginTop: '6px', marginBottom: '5px'
      }
    });

    const statusEl = makeElement('div', {
      style: { fontSize: '10.5px', color: '#94a3b8', fontFamily: 'monospace', marginBottom: '5px' }
    }, 'Ready — Copy context to LLM or paste JSON actions back.');

    const historyEl = makeElement('div', {
      style: {
        maxHeight: '95px', overflowY: 'auto', background: '#090c12',
        border: '1px solid #1e293b', borderRadius: '4px', padding: '5px',
        fontSize: '10px', fontFamily: 'monospace'
      }
    });

    const content = makeElement('div', {}, [
      intentSelect,
      promptInput,
      makeElement('div', { style: { display: 'flex', gap: '5px' } }, [
        mkBtn('📋 Copy LLM Prompt Bundle', '#0c4a6e', () => {
          this.copyPromptBundle(intentSelect.value, promptInput.value);
          statusEl.textContent = 'Copied full scene + GLB prop + neural telemetry bundle.';
        }),
        mkBtn('🎙 Voice Dictate', '#7f1d1d', () => {
          machine?.toggleVoiceInput?.();
        })
      ]),
      responseInput,
      makeElement('div', { style: { display: 'flex', gap: '5px', marginBottom: '6px' } }, [
        mkBtn('⚡ Apply LLM JSON Actions', '#065f46', () => {
          const res = this.executeResponseText(responseInput.value);
          statusEl.textContent = res.ok ? `Applied: ${res.results.join(' • ') || 'done'}` : res.error;
        }),
        mkBtn('🗑 Clear', '#1e293b', () => { responseInput.value = ''; })
      ]),
      statusEl,
      historyEl
    ]);

    this.refs = { historyEl, statusEl };
    this.dialog = UITools.makeDialog({
      env: this.hostApp.env,
      title: '🤖 Cross-App LLM Bridge',
      contentElement: content,
      size: [365, 'auto'],
      position: [Math.max(300, window.innerWidth - 395), 60],
      onClose: () => { this.dialog = null; }
    });
    this._syncHistory();
  }

  destroy() {
    if (this.dialog && typeof this.dialog.close === 'function') {
      try { this.dialog.close(); } catch (e) {}
    }
    this.dialog = null;
  }
}

globalThis.LLMBridge = LLMBridge;
if (typeof module !== 'undefined' && module.exports) module.exports = LLMBridge;