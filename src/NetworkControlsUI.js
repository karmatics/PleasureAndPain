class NetworkControlsUI {
    constructor(mainApp) {
      this.mainApp = mainApp;
      this.controlsDialog = null;
    }

    build() {
        const main = this.mainApp;
        const feedback = makeElement(
          'div',
          { style: { marginTop: '8px', fontSize: '11px', color: '#aaa', textAlign: 'center' } },
          'Ready.'
        );

        const totalNeuronsSpan = makeElement(
          'div',
          {
            style: {
              fontSize: '11.5px', fontWeight: 'bold', color: '#aed',
              marginBottom: '6px', textAlign: 'center', background: '#262d38',
              padding: '4px', borderRadius: '4px',
            },
          },
          `Total Neurons: ${main.meshes ? main.meshes.length : 0}`
        );

        let rebuildTimeout = null;
        const triggerRebuild = () => {
          if (rebuildTimeout) clearTimeout(rebuildTimeout);
          feedback.textContent = 'Calculating...';
          rebuildTimeout = setTimeout(() => {
            main._buildHexagonalGrid(false);
            totalNeuronsSpan.textContent = `Total Neurons: ${main.meshes.length}`;
            feedback.textContent = 'Network rebuilt.';
          }, 120);
        };

        const makeSliderRow = (labelText, key, min, max, step, isDirectParam = true) => {
          const getVal = () => (isDirectParam ? main.gridParams?.[key] : main[key]) ?? min;
          const valSpan = makeElement('span', { style: { float: 'right', fontWeight: 'bold', color: '#fff' } }, getVal().toString());
          const label = makeElement('div', { style: { fontSize: '11px', color: '#ccc', marginBottom: '2px' } }, [labelText, valSpan]);
          const slider = makeElement('input', {
            type: 'range', min: min.toString(), max: max.toString(), step: step.toString(),
            value: getVal().toString(),
            style: { width: '100%', marginBottom: '6px', accentColor: '#a9dfd1' },
          });
          slider.oninput = (e) => {
            const val = parseFloat(e.target.value);
            if (isDirectParam) {
              if (!main.gridParams) main.gridParams = {};
              main.gridParams[key] = val;
              valSpan.textContent = e.target.value;
              if (key === 'transparency') main._updateNeuronOpacity();
              else triggerRebuild();
            } else {
              main[key] = val;
              valSpan.textContent = e.target.value;
            }
          };
          return makeElement('div', { style: { marginBottom: '3px' } }, [label, slider]);
        };

        const makeSection = (title, children, open = false, accent = '#9cf') => {
          const det = makeElement('details', { open, style: { marginBottom: '6px', border: '1px solid #2b3444', borderRadius: '5px', padding: '4px 7px', background: '#151a22' } }, [
            makeElement('summary', { style: { cursor: 'pointer', fontWeight: 'bold', fontSize: '11px', color: accent, userSelect: 'none', padding: '2px 0' } }, title),
            makeElement('div', { style: { paddingTop: '5px' } }, children)
          ]);
          return det;
        };

        // Top: Room Lighting & Workshop Mount
        const wsLightVal = makeElement('span', { style: { float: 'right', fontWeight: 'bold', color: '#fbbf24' } }, Math.round((main.workshopLightLevel ?? 0.45) * 100) + '%');
        const wsLightSlider = makeElement('input', {
          type: 'range', min: '0.0', max: '1.5', step: '0.05', value: (main.workshopLightLevel ?? 0.45).toString(),
          style: { width: '100%', marginBottom: '4px', accentColor: '#fbbf24' },
          oninput: (e) => {
            const v = parseFloat(e.target.value);
            wsLightVal.textContent = Math.round(v * 100) + '%';
            main.setWorkshopLightLevel(v);
          }
        });
        main._uiLightSlider = wsLightSlider;
        main._uiLightVal = wsLightVal;

        const studioChk = makeElement('input', { type: 'checkbox', id: 'ppStudioLightsTop', checked: Boolean(main.workshopEnabled && main.studioLightsEnabled) });
        studioChk.onchange = () => main.setStudioLightsEnabled(studioChk.checked);

        const btnToggleWorkshopTop = makeElement('button', {
          style: {
            display: 'block', width: '100%', padding: '6px', marginBottom: '6px',
            background: '#0f4c5c', border: '1px solid #38bdf8', borderRadius: '4px',
            color: '#e0f2fe', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px'
          },
          onclick: async () => {
            const active = await main.toggleWorkshopEnvironment();
            btnToggleWorkshopTop.textContent = active ? '🌌 Exit Workshop View' : '🏭 Mount in Cyberpunk Workshop';
            wsLightSlider.value = (main.workshopLightLevel ?? 0.45).toString();
            wsLightVal.textContent = Math.round((main.workshopLightLevel ?? 0.45) * 100) + '%';
            studioChk.checked = Boolean(main.studioLightsEnabled);
          }
        }, main.workshopEnabled ? '🌌 Exit Workshop View' : '🏭 Mount in Cyberpunk Workshop');

        // Unified Play / Evolution Mode
        const playModeSelect = makeElement('select', {
          style: { width: '58%', marginRight: '4%', padding: '5px', background: '#172536', color: '#7dd3fc', border: '1px solid #38bdf8', borderRadius: '4px', fontWeight: 'bold', fontSize: '11px' },
          onchange: (e) => { main.autoTrainer?.setPlayMode?.(e.target.value); }
        }, [
          makeElement('option', { value: 'manual' }, 'Mode: Manual'),
          makeElement('option', { value: 'autoplay' }, 'Mode: Auto-Play 🤖'),
          makeElement('option', { value: 'evolve' }, 'Mode: Evolve 🧬')
        ]);
        playModeSelect.value = main.autoTrainer?.getPlayMode?.() || 'manual';

        const btnRerollTargets = makeElement('button', {
          style: {
            display: 'inline-block', width: '38%', padding: '5px',
            background: '#2b394d', border: '1px solid #415570', borderRadius: '4px', color: '#e2e8f0',
            cursor: 'pointer', fontWeight: 'bold', fontSize: '11px',
          },
          onclick: () => {
            main.autoTrainer?.rerollTargets();
            feedback.textContent = 'Matched fresh button → bulb color pairs.';
          }
        }, '🎲 Pairs');

        const paceSelect = makeElement('select', {
          style: { width: '100%', padding: '5px', marginBottom: '5px', background: '#222834', color: '#fff', border: '1px solid #455266', borderRadius: '4px', fontSize: '11px' },
          onchange: (e) => { main.autoTrainer?.setPace(e.target.value); feedback.textContent = `Pace: ${e.target.value}`; }
        }, [
          makeElement('option', { value: 'normal' }, 'Pace: 1× Normal'),
          makeElement('option', { value: 'fast' }, 'Pace: 2× Fast'),
          makeElement('option', { value: 'turbo' }, 'Pace: 4× Turbo'),
          makeElement('option', { value: 'hyper' }, 'Pace: 10× Hyper'),
          makeElement('option', { value: 'warp' }, 'Pace: 20× Warp (Overnight)'),
        ]);
        paceSelect.value = main.autoTrainer ? main.autoTrainer.pace : 'normal';

        const overlapChk = makeElement('input', { type: 'checkbox', id: 'ppOverlapToggle', checked: Boolean(main.autoTrainer?.overlapMode) });
        overlapChk.onchange = () => main.autoTrainer?.setOverlapMode(overlapChk.checked);

        const pathwaysChk = makeElement('input', { type: 'checkbox', id: 'ppPathwaysToggle', checked: main.showPathways !== false });
        pathwaysChk.onchange = () => main.setShowPathways(pathwaysChk.checked);

        const autoStatsSummary = makeElement('div', { style: { fontSize: '10.5px', color: '#93c5fd', marginBottom: '4px' } }, 'Ready.');
        const autoPairsList = makeElement('div', {
          style: { maxHeight: '96px', overflowY: 'auto', background: '#191e26', border: '1px solid #303846', borderRadius: '4px', padding: '4px 6px', fontSize: '10.5px', lineHeight: '1.5' }
        });

        const refreshAutoTrainUI = () => {
          const at = main.autoTrainer;
          if (!at) return;
          playModeSelect.value = at.getPlayMode ? at.getPlayMode() : (at.isRunning ? (at.metaEvolutionMode ? 'evolve' : 'autoplay') : 'manual');
          paceSelect.value = at.pace;
          overlapChk.checked = Boolean(at.overlapMode);
          const acc = at.totalTrials > 0 ? Math.round((at.totalHits / at.totalTrials) * 100) : 0;
          const modeLabel = at.metaEvolutionMode ? at.getEvolutionStatusText?.() : (at.isRunning ? 'Auto-Play' : 'Idle');
          autoStatsSummary.textContent = at.pairs.length > 0
            ? `${modeLabel} | Trials: ${at.totalTrials} (${acc}%) | Stable: ${at.getStabilizedCount()}/${at.pairs.length}`
            : 'Assign button → bulb pairs to begin.';
          autoPairsList.innerHTML = '';
          if (at.pairs.length === 0) {
            autoPairsList.appendChild(makeElement('div', { style: { color: '#778' } }, 'No pairs assigned yet.'));
            return;
          }
          const activePair = at.currentTrial ? at.currentTrial.pair : null;
          at.pairs.forEach((p) => {
            const isStable = at.isPairStabilized(p);
            autoPairsList.appendChild(makeElement('div', {
              style: {
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1px 3px', borderRadius: '3px',
                background: activePair === p ? 'rgba(56, 189, 248, 0.16)' : 'transparent',
                color: activePair === p ? '#e0f2fe' : '#cbd5e1'
              }
            }, [
              makeElement('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }, [
                makeElement('span', { style: { display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: p.buttonColor, border: '1px solid #fff6' } }),
                `${p.colorName || 'Btn'} →`,
                makeElement('span', { style: { display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: p.bulbColor, boxShadow: `0 0 4px ${p.bulbColor}` } }),
                `Bulb ${p.bulbIndex + 1}`
              ]),
              makeElement('span', { style: { color: isStable ? '#4ade80' : '#94a3b8', fontWeight: isStable ? 'bold' : 'normal' } }, `${p.hits}/${p.attempts}${isStable ? ' ★' : ''}`)
            ]));
          });
          main.analogDialog?.sync();
        };
        if (main.autoTrainer) main.autoTrainer.onStateChange = refreshAutoTrainUI;
        refreshAutoTrainUI();

        const terminologySelect = makeElement('select', {
          style: { width: '100%', padding: '5px', marginBottom: '6px', background: '#222834', color: '#fff', border: '1px solid #455266', borderRadius: '4px', fontSize: '11px' },
          onchange: (e) => { main.terminologyMode = e.target.value; main.updateStatusHUD(); }
        }, [
          makeElement('option', { value: 'punish/reward' }, 'Terminology: Punish / Reward'),
          makeElement('option', { value: 'pain/pleasure' }, 'Terminology: Pain / Pleasure'),
          makeElement('option', { value: 'happy/unhappy' }, 'Terminology: Unhappy / Happy'),
        ]);
        terminologySelect.value = main.terminologyMode || 'punish/reward';

        const bulbStyleSelect = makeElement('select', {
          style: { width: '100%', padding: '5px', marginBottom: '6px', background: '#222834', color: '#fff', border: '1px solid #455266', borderRadius: '4px', fontSize: '11px' },
          onchange: (e) => { main.swapBulbStyle(e.target.value); feedback.textContent = `Swapped bulbs: ${e.target.value}`; }
        }, [
          makeElement('option', { value: 'puck' }, 'Modern (Glowing Ring Puck)'),
          makeElement('option', { value: 'coil' }, 'Old-Fashioned (Edison Coil)'),
          makeElement('option', { value: 'standard' }, 'Classic (Round Globe)'),
          makeElement('option', { value: 'mixed' }, 'Mixed Bulb Styles'),
        ]);
        bulbStyleSelect.value = main.devices ? main.devices.bulbStyle : 'puck';

        const initialScale = main.devices ? main.devices.deviceScale : 0.72;
        const valSpanScale = makeElement('span', { style: { float: 'right', fontWeight: 'bold', color: '#fff' } }, initialScale.toFixed(2));
        const sliderScale = makeElement('input', {
          type: 'range', min: '0.35', max: '1.40', step: '0.05', value: initialScale.toString(),
          style: { width: '100%', marginBottom: '6px', accentColor: '#a9dfd1' },
          oninput: (e) => { const s = parseFloat(e.target.value); valSpanScale.textContent = s.toFixed(2); main.setDeviceScale(s); }
        });

        const valSpanExt = makeElement('span', { style: { float: 'right', fontWeight: 'bold', color: '#fff' } }, main.externalCount.toString());
        const sliderExt = makeElement('input', {
          type: 'range', min: '2', max: '28', step: '2', value: main.externalCount.toString(),
          style: { width: '100%', marginBottom: '6px', accentColor: '#a9dfd1' },
          oninput: (e) => { main.externalCount = parseInt(e.target.value); valSpanExt.textContent = e.target.value; main._spawnExternalElements(main.externalCount); }
        });

        const mkHalfBtn = (txt, bg, fn) => makeElement('button', {
          style: { display: 'inline-block', width: '48%', padding: '5px', background: bg, border: '1px solid #475569', borderRadius: '4px', color: '#fff', cursor: 'pointer', fontSize: '11px' },
          onclick: fn
        }, txt);

        const oscChk = makeElement('input', { type: 'checkbox', id: 'ppOscToggle', checked: Boolean(main.oscillationEnabled) });
        oscChk.onchange = () => main.setOscillation(oscChk.checked);

        const fileInput = makeElement('input', {
          type: 'file', accept: '.json,application/json', style: { display: 'none' },
          onchange: (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => { try { main.importNetworkModel(JSON.parse(String(r.result || '{}'))); } catch (err) { feedback.textContent = 'Invalid JSON.'; } };
            r.readAsText(f);
            e.target.value = '';
          }
        });

        const mkTiny = (txt, fn) => makeElement('button', {
          style: { flex: '1', padding: '5px 4px', background: '#1e293b', border: '1px solid #475569', borderRadius: '4px', color: '#e2e8f0', cursor: 'pointer', fontSize: '10.5px', fontWeight: 'bold' },
          onclick: fn
        }, txt);

        const content = makeElement('div', {}, [
          totalNeuronsSpan,
          makeSection('💡 Room Lighting & Workshop', [
            btnToggleWorkshopTop,
            makeElement('div', { style: { fontSize: '11px', color: '#fde68a', marginBottom: '2px' } }, ['Room Lighting', wsLightVal]),
            wsLightSlider,
            makeElement('div', { style: { display: 'flex', alignItems: 'center', fontSize: '11px', color: '#fde68a' } }, [
              studioChk, makeElement('label', { htmlFor: 'ppStudioLightsTop', style: { marginLeft: '5px', cursor: 'pointer' } }, 'Studio Fill Lights')
            ])
          ], true, '#fbbf24'),

          makeSection('🤖 Auto-Play & Evolution', [
            makeElement('div', { style: { display: 'flex', marginBottom: '5px', alignItems: 'center' } }, [playModeSelect, btnRerollTargets]),
            paceSelect,
            makeElement('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '5px', fontSize: '10.5px', color: '#cbd5e1', gap: '6px' } }, [
              makeElement('label', { htmlFor: 'ppOverlapToggle', style: { display: 'flex', alignItems: 'center', gap: '3px', cursor: 'pointer' } }, [overlapChk, 'Overlap']),
              makeElement('label', { htmlFor: 'ppPathwaysToggle', style: { display: 'flex', alignItems: 'center', gap: '3px', cursor: 'pointer', color: '#67e8f9' } }, [pathwaysChk, '3D Highways']),
              makeElement('button', {
                style: { padding: '2px 6px', fontSize: '10px', background: '#164e63', color: '#cffafe', border: '1px solid #22d3ee', borderRadius: '3px', cursor: 'pointer' },
                onclick: () => main.openTrainingLab()
              }, '🧬 Lab')
            ]),
            autoStatsSummary,
            autoPairsList
          ], true, '#7dd3fc'),

          makeSection('🧠 Brain State & Save/Load', [
            terminologySelect,
            makeElement('div', { style: { display: 'flex', gap: '4px', marginBottom: '5px' } }, [
              mkTiny('🔄 Reset Weights', () => main.resetNetworkWeights(false)),
              mkTiny('🧠 Demo Brain', () => { feedback.textContent = `Loaded demo (${main.loadPretrainedDemoModel()} routes).`; })
            ]),
            makeElement('div', { style: { display: 'flex', gap: '4px' } }, [
              mkTiny('💾 Save', () => main.saveLocalModel()),
              mkTiny('📂 Load', () => main.loadLocalModel()),
              mkTiny('⬇ JSON', () => {
                const url = URL.createObjectURL(new Blob([JSON.stringify(main.exportNetworkModel(), null, 2)], { type: 'application/json' }));
                const a = document.createElement('a'); a.href = url; a.download = 'pleasure-pain-brain.json'; a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }),
              mkTiny('⬆ JSON', () => fileInput.click())
            ]),
            fileInput
          ], false, '#a5f3fc'),

          makeSection('💡 Lights & Buttons', [
            bulbStyleSelect,
            makeElement('div', { style: { fontSize: '11px', color: '#ccc', marginBottom: '2px' } }, ['Light & Button Size', valSpanScale]),
            sliderScale,
            makeElement('div', { style: { fontSize: '11px', color: '#ccc', marginBottom: '2px' } }, ['Total Bulbs & Buttons', valSpanExt]),
            sliderExt,
            makeElement('div', { style: { display: 'flex', justifyContent: 'space-between' } }, [
              mkHalfBtn('Redistribute', '#2b5075', () => main._spawnExternalElements(main.externalCount)),
              mkHalfBtn('All Bulbs Off', '#444', () => main.bulbInstances.forEach((b) => { b.isOn = false; b.autoLit = false; }))
            ])
          ], false, '#9cf'),

          makeSection('⚡ Signal Physics & Bias', [
            makeSliderRow('Path Fade Time (sec)', 'pathFadeSeconds', 2, 20, 0.5, false),
            makeSliderRow('Walker Step (ms)', 'speed', 15, 250, 5, false),
            makeSliderRow('Max Walk Steps', 'maxSteps', 40, 400, 10, false),
            makeSliderRow('Bulb Attraction Range', 'bulbAttractionRange', 0.0, 1.5, 0.05, false),
            makeSliderRow('Bulb Attraction Pull', 'bulbAttractionStrength', 0.0, 6.0, 0.2, false),
            makeSliderRow('Bulb Hit Distance', 'bulbDetectionRange', 0.15, 1.0, 0.05, false),
            makeSliderRow('Selection Bias (weightPow)', 'weightPow', 1, 50, 1, false),
            makeSliderRow('Exploration Noise', 'randomChoiceRatio', 0.0, 0.5, 0.02, false),
            makeSliderRow('Backtrack Penalty', 'backtrackPenalty', 1.0, 15.0, 0.5, false),
            makeSliderRow('Forward Momentum', 'forwardBonus', 1.0, 5.0, 0.1, false)
          ], false, '#9cf'),

          makeSection('🧊 Grid Geometry & Camera Wobble', [
            makeSliderRow('Grid Width (nx)', 'nx', 2, 14, 1),
            makeSliderRow('Grid Height (ny)', 'ny', 2, 20, 1),
            makeSliderRow('Grid Length (nz)', 'nz', 2, 20, 1),
            makeSliderRow('Neuron Radius', 'radius', 0.02, 0.08, 0.01),
            makeSliderRow('Base Transparency', 'transparency', 0.0, 0.95, 0.05),
            makeElement('div', { style: { display: 'flex', alignItems: 'center', margin: '4px 0', fontSize: '11px', color: '#a5f3fc', fontWeight: 'bold' } }, [
              oscChk, makeElement('label', { htmlFor: 'ppOscToggle', style: { marginLeft: '5px', cursor: 'pointer' } }, '🌀 3D Camera Wobble')
            ]),
            makeSliderRow('Wobble Circle Size', 'oscillationRadius', 0.02, 0.35, 0.01, false),
            makeSliderRow('Wobble Speed', 'oscillationSpeed', 0.1, 2.5, 0.05, false),
            makeElement('div', { style: { display: 'flex', justifyContent: 'space-between' } }, [
              mkHalfBtn('Random Colors', '#444', () => main._toggleRandomColors(feedback)),
              mkHalfBtn('Random Size', '#444', () => main._toggleRandomStrength(feedback))
            ])
          ], false, '#9cf'),

          makeSection('🏭 Workshop Exhibits & Tour', [
            this._buildWorkshopSection(main, feedback)
          ], false, '#7dd3fc'),

          feedback,
        ]);

        this.controlsDialog = UITools.makeDialog({
          env: main.env,
          title: 'Pleasure & Pain Controls',
          contentElement: content,
          size: [292, 620],
          position: [18, 24],
          onClose: () => { this.controlsDialog = null; },
          onGeometryChange: (boxInstance, geometry) => {
            if (geometry?.inner) {
              feedback.textContent = `size: ${geometry.inner.width.toFixed(0)} × ${geometry.inner.height.toFixed(0)}`;
            }
          },
        });
        return this.controlsDialog;
      }
    close() {
      if (this.controlsDialog && typeof this.controlsDialog.close === 'function') {
        try {
          this.controlsDialog.close();
        } catch (e) {}
      }
      this.controlsDialog = null;
    }

  _buildWorkshopSection(main, feedback) {
      const selectStyle = {
        width: '100%', padding: '5px', marginBottom: '6px',
        background: '#222834', color: '#fff', border: '1px solid #455266',
        borderRadius: '4px', fontSize: '11px'
      };
      const mkSmallBtn = (txt, bg, onClick) => makeElement('button', {
        style: {
          flex: '1', padding: '5px 4px', background: bg, border: '1px solid #475569',
          borderRadius: '4px', color: '#e2e8f0', cursor: 'pointer', fontSize: '10.5px', fontWeight: 'bold'
        },
        onclick: onClick
      }, txt);

      const wsRenderSelect = makeElement('select', { style: selectStyle }, [
        makeElement('option', { value: 'shaded-edges' }, 'Shaded + Crisp Edges'),
        makeElement('option', { value: 'clay-edges' }, 'Clay Maquette + Edges'),
        makeElement('option', { value: 'wireframe-white' }, 'Wireframe (White BG)'),
        makeElement('option', { value: 'wireframe-dark' }, 'Wireframe (Dark BG)'),
        makeElement('option', { value: 'xray-white' }, 'X-Ray Wireframe (White)'),
        makeElement('option', { value: 'xray-dark' }, 'X-Ray Wireframe (Dark)'),
        makeElement('option', { value: 'shaded' }, 'Shaded Only')
      ]);
      wsRenderSelect.value = main.workshopRenderMode || 'shaded-edges';
      wsRenderSelect.onchange = (e) => {
        main.setWorkshopRenderMode(e.target.value);
        feedback.textContent = 'Render mode: ' + e.target.value;
      };

      const wsCamSelect = makeElement('select', { style: selectStyle }, [
        makeElement('option', { value: 'machine-focus' }, 'View: Floor Machine'),
        makeElement('option', { value: 'gears-table' }, 'View: Hypoid Gears Mount'),
        makeElement('option', { value: 'balcony-stairs' }, 'View: Balcony & Spiral Stairs'),
        makeElement('option', { value: 'window' }, 'View: Arched Window & Vines'),
        makeElement('option', { value: 'tesla-corner' }, 'View: Tesla Coil & Bench'),
        makeElement('option', { value: 'inside-wide' }, 'View: Inside Wide'),
        makeElement('option', { value: 'cutaway-34' }, 'View: 3/4 Cutaway'),
        makeElement('option', { value: 'workbench' }, 'View: Workbench'),
        makeElement('option', { value: 'ceiling' }, 'View: Ceiling Beams'),
        makeElement('option', { value: 'shelves' }, 'View: Shelves & Rack')
      ]);
      wsCamSelect.onchange = (e) => main.setWorkshopCameraPreset(e.target.value);

      const mkChkRow = (id, label, checked, color, onChange) => {
        const chk = makeElement('input', { type: 'checkbox', id, checked: Boolean(checked) });
        chk.onchange = () => onChange(chk.checked);
        return {
          chk,
          row: makeElement('div', { style: { display: 'flex', alignItems: 'center', marginBottom: '4px', fontSize: '11px', color } }, [
            chk, makeElement('label', { htmlFor: id, style: { marginLeft: '5px', cursor: 'pointer' } }, label)
          ])
        };
      };

      const console3dObj = mkChkRow('ppConsole3dToggle', '🎛 3D Control Panel in Room', main.isWorkshopAttached?.() && main.analogConsole?.group?.visible, '#fde68a', (v) => main.setConsoleEnabled(v));
      const droneObj = mkChkRow('ppDroneCamToggle', '📺 Live Drone Cam (Click Monitor)', main.droneCamEnabled, '#6ee7b7', (v) => main.setDroneCamEnabled(v));
      const lampObj = mkChkRow('ppLuxoLampToggle', '🔴 Red Luxo Desk Lamp', true, '#fca5a5', (v) => main.workshopScene?.setDeskLampOn?.(v));
      const autoCutObj = mkChkRow('ppAutoCut', 'Auto-Hide Blocking Walls', main.workshopAutoCutaway !== false, '#bae6fd', (v) => {
        main.workshopAutoCutaway = v;
        if (!v && main.workshopScene) {
          ['frontWall', 'backWall', 'leftWall', 'rightWall', 'ceiling'].forEach((k) => {
            const vis = main.workshopLayers ? main.workshopLayers[k] !== false : true;
            main.workshopScene.setLayerVisibility(k, vis);
          });
        }
      });

      const btnTeslaBurst = mkSmallBtn('⚡ Tesla Magic!', '#1e1b4b', () => main.triggerTeslaBurst(5.0));
      const teslaContChk = makeElement('input', { type: 'checkbox', id: 'ppTeslaCont', checked: false });
      teslaContChk.onchange = () => main.setTeslaContinuous(teslaContChk.checked);
      const teslaRow = makeElement('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '6px' } }, [
        btnTeslaBurst,
        makeElement('label', { htmlFor: 'ppTeslaCont', style: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', color: '#c4b5fd', cursor: 'pointer' } }, [teslaContChk, 'Always ON'])
      ]);

      const btnGearSettings = mkSmallBtn('⚙ Gears Exhibit', '#3b2810', async () => {
        const ok = await main.toggleGearsExhibit(true);
        if (ok) await main.gearsExhibit?.openSettingsDialog();
      });
      const btnToggleGears = mkSmallBtn('Toggle Gears', '#1e293b', async () => {
        await main.toggleGearsExhibit();
      });

      const lushVal = makeElement('span', { style: { float: 'right', fontWeight: 'bold', color: '#4ade80' } }, '1.25');
      const lushSlider = makeElement('input', {
        type: 'range', min: '0.30', max: '1.80', step: '0.05', value: '1.25',
        style: { width: '100%', marginBottom: '6px', accentColor: '#4ade80' },
        oninput: (e) => {
          const v = parseFloat(e.target.value);
          lushVal.textContent = v.toFixed(2);
          main.workshopScene?.buildPlants?.(v);
        }
      });

      const wsScaleVal = makeElement('span', { style: { float: 'right', fontWeight: 'bold', color: '#fff' } }, (main.workshopScale || 0.42).toFixed(2));
      const wsScaleSlider = makeElement('input', {
        type: 'range', min: '0.20', max: '0.70', step: '0.01', value: (main.workshopScale || 0.42).toString(),
        style: { width: '100%', marginBottom: '6px', accentColor: '#7dd3fc' },
        oninput: (e) => {
          const s = parseFloat(e.target.value);
          wsScaleVal.textContent = s.toFixed(2);
          main.setWorkshopMount(s, false);
        }
      });

      const reelChips = makeElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '3px', marginBottom: '6px' } });
      const renderReelChips = (sr) => {
        reelChips.innerHTML = '';
        if (!sr) return;
        sr.keyframes.forEach((kf, idx) => {
          const chip = makeElement('button', {
            style: { padding: '2px 6px', fontSize: '10px', background: '#1e293b', color: '#93c5fd', border: '1px solid #334155', borderRadius: '3px', cursor: 'pointer' },
            title: 'Click to preview • Right-click to remove',
            onclick: () => sr.previewKeyframe(idx),
            oncontextmenu: (e) => { e.preventDefault(); sr.removeKeyframe(idx); }
          }, kf.name || `View ${idx + 1}`);
          reelChips.appendChild(chip);
        });
      };
      const btnPlayTour = mkSmallBtn('▶ Play Tour', '#0f4c5c', async () => {
        const sr = await main._ensureShowreel();
        if (sr) {
          sr.onChange = () => {
            btnPlayTour.textContent = sr.isPlaying ? '⏹ Stop Tour' : '▶ Play Tour';
            renderReelChips(sr);
          };
          await sr.play();
        }
      });
      const btnSaveView = mkSmallBtn('📷 Save View', '#1e293b', async () => {
        const sr = await main._ensureShowreel();
        if (sr) { sr.onChange = () => renderReelChips(sr); sr.captureCurrentView(); }
      });
      const btnResetTour = mkSmallBtn('↺', '#281d22', async () => {
        const sr = await main._ensureShowreel();
        if (sr) { sr.onChange = () => renderReelChips(sr); sr.resetDefaultTour(); }
      });
      btnResetTour.style.flex = '0 0 28px';
      main._ensureShowreel?.().then((sr) => {
        if (sr) { sr.onChange = () => renderReelChips(sr); renderReelChips(sr); }
      }).catch(() => {});

      const btnSnapshot = makeElement('button', {
        style: {
          display: 'block', width: '100%', padding: '6px',
          background: '#163544', border: '1px solid #00f2fe66', borderRadius: '4px',
          color: '#00f2fe', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px'
        },
        onclick: () => main.exportSnapshot()
      }, '📷 Save PNG Snapshot');

      return makeElement('div', {}, [
        makeElement('div', { style: { display: 'flex', gap: '4px', marginBottom: '6px' } }, [btnGearSettings, btnToggleGears]),
        teslaRow,
        wsRenderSelect,
        wsCamSelect,
        makeElement('div', { style: { display: 'flex', gap: '4px', marginBottom: '4px' } }, [btnSaveView, btnPlayTour, btnResetTour]),
        reelChips,
        console3dObj.row,
        droneObj.row,
        lampObj.row,
        autoCutObj.row,
        makeElement('div', { style: { fontSize: '11px', color: '#ccc', marginBottom: '2px' } }, ['🌿 Window Plant Lushness', lushVal]),
        lushSlider,
        makeElement('div', { style: { fontSize: '11px', color: '#ccc', marginBottom: '2px' } }, ['Floor Rig Scale', wsScaleVal]),
        wsScaleSlider,
        btnSnapshot
      ]);
    }
}

globalThis.NetworkControlsUI = NetworkControlsUI;
if (typeof module !== "undefined" && module.exports) module.exports = NetworkControlsUI;