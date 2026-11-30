class GearsSettingsDialog {
  constructor(exhibit, mainApp) {
    this.exhibit = exhibit;
    this.mainApp = mainApp;
    this.dialog = null;
    this.refs = {};
  }

  open() {
    if (this.dialog && this.dialog.element && document.body.contains(this.dialog.element)) {
      this.dialog.bringToFront();
      this.sync();
      return;
    }

    const ex = this.exhibit;
    const gi = ex.gearsInstance;
    const gp = gi?.gearParams || {
      pinionTeeth: 11,
      ringTeeth: 34,
      offset: 0.42,
      shaftAngleDeg: 90
    };

    const btnMotor = makeElement('button', {
      style: {
        width: '100%', padding: '8px', borderRadius: '5px', border: 'none',
        fontWeight: 'bold', fontSize: '12px', cursor: 'pointer', marginBottom: '6px'
      },
      onclick: () => {
        const next = ex.setMotorEnabled(!ex.motorEnabled);
        this.mainApp._showEventToast(next ? '⚙ Hypoid Motor: RUNNING' : '⏹ Hypoid Motor: STOPPED', next ? 'pleasure' : 'info');
      }
    }, '⚡ Motor: RUNNING');

    const speedVal = makeElement('span', { style: { float: 'right', color: '#fbbf24', fontWeight: 'bold' } }, ex.speed.toFixed(2));
    const speedSlider = makeElement('input', {
      type: 'range', min: '0', max: '1.50', step: '0.02', value: String(ex.speed),
      style: { width: '100%', accentColor: '#fbbf24', marginBottom: '6px' },
      oninput: (e) => ex.setSpeed(parseFloat(e.target.value))
    });

    const revChk = makeElement('input', { type: 'checkbox', id: 'gearDlgRev', checked: ex.reverseDirection });
    revChk.onchange = () => ex.setReverse(revChk.checked);
    const teethChk = makeElement('input', { type: 'checkbox', id: 'gearDlgTeeth', checked: ex.teethOnly });
    teethChk.onchange = () => ex.setTeethOnly(teethChk.checked);

    const makeParam = (label, key, min, max, step, fmt) => {
      const valEl = makeElement('span', { style: { float: 'right', color: '#7dd3fc', fontWeight: 'bold' } }, fmt(gp[key]));
      const inp = makeElement('input', {
        type: 'range', min: String(min), max: String(max), step: String(step), value: String(gp[key]),
        style: { width: '100%', accentColor: '#38bdf8', marginBottom: '5px' },
        oninput: (e) => {
          const v = parseFloat(e.target.value);
          valEl.textContent = fmt(v);
          ex.updateGearParams({ [key]: v });
        }
      });
      return makeElement('div', {}, [
        makeElement('div', { style: { fontSize: '11px', color: '#cbd5e1' } }, [label, valEl]),
        inp
      ]);
    };

    const modeSelect = makeElement('select', {
      style: {
        width: '100%', padding: '5px', marginBottom: '6px', background: '#1e293b',
        color: '#e2e8f0', border: '1px solid #475569', borderRadius: '4px', fontSize: '11px'
      },
      onchange: (e) => ex.setRenderMode(e.target.value)
    }, [
      makeElement('option', { value: 'machined' }, 'Surface: Machined Steel & Bronze'),
      makeElement('option', { value: 'isomesh' }, 'Surface: Iso-Parametric Mesh'),
      makeElement('option', { value: 'xray' }, 'Surface: X-Ray Cutaway'),
      makeElement('option', { value: 'zebra' }, 'Surface: CAD Zebra Stripes'),
      makeElement('option', { value: 'patches' }, 'Surface: Bezier Patch Colors')
    ]);
    modeSelect.value = ex.renderMode || 'machined';

    const ratioInfo = makeElement('div', {
      style: {
        fontSize: '11px', color: '#a5f3fc', background: '#0b1220', padding: '5px 7px',
        borderRadius: '4px', border: '1px solid #1e293b', marginBottom: '6px', fontFamily: 'monospace'
      }
    }, '');

    const mkBtn = (txt, bg, fn) => makeElement('button', {
      style: {
        flex: '1', padding: '6px', background: bg, color: '#e2e8f0',
        border: '1px solid #334155', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold'
      },
      onclick: fn
    }, txt);

    const content = makeElement('div', { style: { fontSize: '11.5px', color: '#cbd5e1' } }, [
      btnMotor,
      makeElement('div', {}, ['Motor Speed (rad/s)', speedVal]),
      speedSlider,
      makeElement('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '6px' } }, [
        makeElement('label', { htmlFor: 'gearDlgRev', style: { cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' } }, [revChk, 'Reverse']),
        makeElement('label', { htmlFor: 'gearDlgTeeth', style: { cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', color: '#fde68a' } }, [teethChk, '🦷 Teeth-Only'])
      ]),
      ratioInfo,
      modeSelect,
      makeParam('Pinion Teeth', 'pinionTeeth', 7, 16, 1, (v) => `${Math.round(v)}`),
      makeParam('Ring Teeth', 'ringTeeth', 20, 44, 1, (v) => `${Math.round(v)}`),
      makeParam('Hypoid Offset', 'offset', 0.14, 0.50, 0.02, (v) => v.toFixed(2)),
      makeParam('Shaft Angle', 'shaftAngleDeg', 75, 105, 1, (v) => `${Math.round(v)}°`),
      makeElement('div', { style: { display: 'flex', gap: '6px', marginTop: '6px' } }, [
        mkBtn('🔍 Zoom Teeth', '#1e3a5f', () => ex.zoomToMeshingTeeth()),
        mkBtn('📋 Focus Table', '#1e293b', () => ex.focusOnTable())
      ])
    ]);

    this.refs = { btnMotor, speedVal, speedSlider, revChk, teethChk, ratioInfo, modeSelect };
    this.dialog = UITools.makeDialog({
      env: this.mainApp.env,
      title: '⚙ Hypoid Gears & Motor',
      contentElement: content,
      size: [272, 'auto'],
      position: [Math.max(24, window.innerWidth - 310), 72],
      onClose: () => {
        this.dialog = null;
      }
    });
    this.sync();
  }

  sync() {
    const ex = this.exhibit;
    const r = this.refs;
    if (!r.btnMotor) return;
    r.btnMotor.textContent = ex.motorEnabled ? '⚡ Motor: RUNNING (Click to Stop)' : '⏹ Motor: STOPPED (Click to Start)';
    r.btnMotor.style.background = ex.motorEnabled ? '#059669' : '#991b1b';
    r.btnMotor.style.color = '#ffffff';
    r.speedVal.textContent = ex.speed.toFixed(2);
    r.speedSlider.value = String(ex.speed);
    r.revChk.checked = ex.reverseDirection;
    r.teethChk.checked = ex.teethOnly;
    r.modeSelect.value = ex.renderMode;

    const gi = ex.gearsInstance;
    if (gi) {
      const ratio = (gi.ringTeeth / gi.pinionTeeth).toFixed(2);
      r.ratioInfo.textContent = `Ratio ${ratio}:1 (${gi.ringTeeth}/${gi.pinionTeeth}) | Offset ${gi.gearParams.offset.toFixed(2)}`;
    }
  }

  close() {
    if (this.dialog && typeof this.dialog.close === 'function') {
      try { this.dialog.close(); } catch (e) {}
    }
    this.dialog = null;
  }
}

globalThis.GearsSettingsDialog = GearsSettingsDialog;
if (typeof module !== 'undefined' && module.exports) module.exports = GearsSettingsDialog;