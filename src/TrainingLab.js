class TrainingLab {

  constructor(app, mainApp) {
      this.app = app;
      this.mainApp = mainApp;
      this.pathwayLines = null;
      this.pathwayGeo = null;
      this.pathwayMat = null;
      this.pathwaysVisible = false;
      this._rebuildTimer = 0;
      this.dialog = null;
      this.lastTournamentReport = null;
      this.liveEvolution = {
        active: false,
        generation: 1,
        genomeIdx: 0,
        trialsPerGenome: 36,
        startTrial: 0,
        genomes: [],
        results: []
      };
      this.refs = {};
    }
  setPathwaysVisible(vis) {
    this.pathwaysVisible = Boolean(vis);
    if (this.pathwayLines) {
      this.pathwayLines.visible = this.pathwaysVisible && !this.mainApp._suppressBloomForWireframe;
    }
  }

  _ensurePathwayMesh() {
    if (this.pathwayLines || !this.app?.THREE) return;
    const THREE = this.app.THREE;
    const maxSegs = 2600;
    const pos = new Float32Array(maxSegs * 2 * 3);
    const col = new Float32Array(maxSegs * 2 * 3);

    this.pathwayGeo = new THREE.BufferGeometry();
    this.pathwayGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.pathwayGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.pathwayGeo.setDrawRange(0, 0);

    this.pathwayMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });

    this.pathwayLines = new THREE.LineSegments(this.pathwayGeo, this.pathwayMat);
    this.pathwayLines.frustumCulled = false;
    this.pathwayLines.renderOrder = 1;
    this.pathwayLines.raycast = () => {};

    const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;
    if (container) container.add(this.pathwayLines);
  }

  rebuildPathways() {
      if (!this.pathwaysVisible || this.mainApp._suppressBloomForWireframe) {
        if (this.pathwayLines) this.pathwayLines.visible = false;
        return;
      }
      if (!this.app?.THREE || !this.mainApp?.meshes) return;
      this._ensurePathwayMesh();
      if (!this.pathwayLines) return;

      const meshes = this.mainApp.meshes;
      const posAttr = this.pathwayGeo.getAttribute('position');
      const colAttr = this.pathwayGeo.getAttribute('color');
      const maxSegs = 2600;
      let segCount = 0;

      for (let i = 0; i < meshes.length && segCount < maxSegs; i++) {
        const a = meshes[i];
        const sa = a.userData.strength !== undefined ? a.userData.strength : 0.5;
        if (sa < 0.72) continue;
        const nbs = a.userData.neighbors || [];
        for (let j = 0; j < nbs.length && segCount < maxSegs; j++) {
          const b = nbs[j];
          if (!b || b.userData.index <= a.userData.index) continue;
          const sb = b.userData.strength !== undefined ? b.userData.strength : 0.5;
          if (sb < 0.72) continue;

          const minS = Math.min(sa, sb);
          const t = Math.min(1.0, (minS - 0.72) / 0.85);
          const r = 0.08 + t * 0.45;
          const g = 0.68 + t * 0.85;
          const bl = 0.95 + t * 0.40;

          const vIdx = segCount * 2;
          posAttr.setXYZ(vIdx, a.position.x, a.position.y, a.position.z);
          posAttr.setXYZ(vIdx + 1, b.position.x, b.position.y, b.position.z);
          colAttr.setXYZ(vIdx, r, g, bl);
          colAttr.setXYZ(vIdx + 1, r, g, bl);
          segCount++;
        }
      }

      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      this.pathwayGeo.setDrawRange(0, segCount * 2);
      this.pathwayLines.visible = segCount > 0;
    }
  update(dtSec) {
      this._rebuildTimer += dtSec;
      if (this._rebuildTimer >= 0.22) {
        this._rebuildTimer = 0;
        this.rebuildPathways();
        if (this.dialog && this.dialog.element && document.body.contains(this.dialog.element)) {
          this._refreshDialogLive();
        }
      }
    }

  openDialog() {
      if (this.dialog && this.dialog.element && document.body.contains(this.dialog.element)) {
        this.dialog.bringToFront();
        this._refreshDialogLive();
        return;
      }

      const main = this.mainApp;
      const cfg = main.getTrainingConfig();

      const sparkCanvas = makeElement('canvas', {
        width: '320',
        height: '82',
        style: {
          width: '100%',
          height: '82px',
          background: '#090e17',
          border: '1px solid #1e293b',
          borderRadius: '6px',
          display: 'block',
          marginBottom: '6px'
        }
      });

      const summaryEl = makeElement('div', {
        style: {
          fontSize: '11px',
          color: '#a5f3fc',
          background: '#0f172a',
          padding: '6px 8px',
          borderRadius: '5px',
          border: '1px solid #1e293b',
          marginBottom: '8px',
          lineHeight: '1.45',
          fontFamily: 'monospace',
          whiteSpace: 'pre-line'
        }
      }, 'Ready to evolve or benchmark genomes.');

      const mkParamSlider = (label, key, min, max, step, fmt) => {
        const val = cfg[key] !== undefined ? cfg[key] : min;
        const valSpan = makeElement('span', { style: { float: 'right', color: '#fbbf24', fontWeight: 'bold' } }, fmt(val));
        const input = makeElement('input', {
          type: 'range', min: String(min), max: String(max), step: String(step), value: String(val),
          style: { width: '100%', accentColor: '#22d3ee', marginBottom: '5px' },
          oninput: (e) => {
            const v = parseFloat(e.target.value);
            valSpan.textContent = fmt(v);
            main.setTrainingConfig({ [key]: v });
          }
        });
        return {
          input,
          valSpan,
          row: makeElement('div', {}, [
            makeElement('div', { style: { fontSize: '11px', color: '#cbd5e1' } }, [label, valSpan]),
            input
          ])
        };
      };

      const sReward = mkParamSlider('Reward Rate', 'rewardRate', 0.15, 0.75, 0.02, (v) => v.toFixed(2));
      const sPunish = mkParamSlider('Punish Rate', 'punishRate', 0.04, 0.45, 0.01, (v) => v.toFixed(2));
      const sLateral = mkParamSlider('Lateral Weight-Pull', 'lateralPullRate', 0.0, 0.50, 0.02, (v) => v.toFixed(2));
      const sPolarity = mkParamSlider('Axon Polarity Lock', 'axonPolarityWeight', 0.0, 5.0, 0.2, (v) => v.toFixed(1));
      const sShield = mkParamSlider('Consolidation Shield', 'consolidationShield', 0.0, 10.0, 0.5, (v) => v.toFixed(1));
      const sExit = mkParamSlider('Button-Exit Floor', 'exitFloor', 0.16, 0.45, 0.02, (v) => v.toFixed(2));

      const leaderboardEl = makeElement('div', {
        style: {
          maxHeight: '155px',
          overflowY: 'auto',
          background: '#090d16',
          border: '1px solid #1e293b',
          borderRadius: '5px',
          padding: '6px',
          fontSize: '10.5px',
          fontFamily: 'monospace',
          color: '#cbd5e1',
          marginTop: '6px'
        }
      }, 'Run Unified 3D Evolution or Instant Tournament to compare genomes.');

      const isEvolving = main.autoTrainer?.getPlayMode?.() === 'evolve';
      const btnLiveEvo = makeElement('button', {
        style: {
          width: '100%', padding: '7px', marginTop: '4px',
          background: isEvolving ? '#be123c' : '#6d28d9', color: '#f3e8ff',
          border: '1px solid #a855f7', borderRadius: '5px', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer'
        },
        onclick: () => {
          const active = this.toggleLiveEvolution();
          btnLiveEvo.textContent = active ? '⏹ Stop Unified 3D Evolution' : '🧬 Start Unified 3D Evolution';
          btnLiveEvo.style.background = active ? '#be123c' : '#6d28d9';
        }
      }, isEvolving ? '⏹ Stop Unified 3D Evolution' : '🧬 Start Unified 3D Evolution');

      const btnRunTourney = makeElement('button', {
        style: {
          flex: '1', padding: '7px', background: '#0284c7', color: '#fff',
          border: 'none', borderRadius: '5px', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer'
        },
        onclick: () => {
          btnRunTourney.textContent = '⏳ Running...';
          setTimeout(() => {
            const rep = TrainingLab.runEvolutionTournament({
              nx: main.gridParams.nx,
              ny: main.gridParams.ny,
              nz: main.gridParams.nz,
              externalCount: main.externalCount
            });
            this.lastTournamentReport = rep;
            btnRunTourney.textContent = '🧬 Instant Tournament';
            this._renderTournament(rep, leaderboardEl);
          }, 20);
        }
      }, '🧬 Instant Tournament');

      const btnApplyWinner = makeElement('button', {
        style: {
          flex: '1', padding: '7px', background: '#059669', color: '#fff',
          border: 'none', borderRadius: '5px', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer'
        },
        onclick: () => {
          if (!this.lastTournamentReport) {
            this.lastTournamentReport = TrainingLab.runEvolutionTournament({
              nx: main.gridParams.nx,
              ny: main.gridParams.ny,
              nz: main.gridParams.nz,
              externalCount: main.externalCount
            });
            this._renderTournament(this.lastTournamentReport, leaderboardEl);
          }
          const best = this.lastTournamentReport.leaderboard[0];
          if (best?.genome) {
            main.setTrainingConfig(best.genome);
            sReward.input.value = String(best.genome.rewardRate); sReward.valSpan.textContent = best.genome.rewardRate.toFixed(2);
            sPunish.input.value = String(best.genome.punishRate); sPunish.valSpan.textContent = best.genome.punishRate.toFixed(2);
            sLateral.input.value = String(best.genome.lateralPullRate); sLateral.valSpan.textContent = best.genome.lateralPullRate.toFixed(2);
            if (best.genome.axonPolarityWeight !== undefined) {
              sPolarity.input.value = String(best.genome.axonPolarityWeight);
              sPolarity.valSpan.textContent = best.genome.axonPolarityWeight.toFixed(1);
            }
            if (best.genome.consolidationShield !== undefined) {
              sShield.input.value = String(best.genome.consolidationShield);
              sShield.valSpan.textContent = best.genome.consolidationShield.toFixed(1);
            }
            sExit.input.value = String(best.genome.exitFloor); sExit.valSpan.textContent = best.genome.exitFloor.toFixed(2);
            main._showEventToast(`🏆 Applied Winner: ${best.name}`, 'pleasure');
          }
        }
      }, '🏆 Apply Winner');

      const content = makeElement('div', {}, [
        sparkCanvas,
        summaryEl,
        sReward.row,
        sPunish.row,
        sLateral.row,
        sPolarity.row,
        sShield.row,
        sExit.row,
        btnLiveEvo,
        makeElement('div', { style: { display: 'flex', gap: '6px', marginTop: '6px' } }, [btnRunTourney, btnApplyWinner]),
        leaderboardEl
      ]);

      this.refs = { sparkCanvas, summaryEl, leaderboardEl, btnLiveEvo };
      this.dialog = UITools.makeDialog({
        env: main.env,
        title: '🧬 Evolution & Plasticity Lab',
        contentElement: content,
        size: [345, 'auto'],
        position: [Math.max(320, window.innerWidth - 375), 40],
        onClose: () => { this.dialog = null; }
      });

      if (this.lastTournamentReport) {
        this._renderTournament(this.lastTournamentReport, leaderboardEl);
      }
      this._refreshDialogLive();
    }
  _renderTournament(rep, el) {
    if (!rep || !el) return;
    el.innerHTML = '';
    const header = makeElement('div', { style: { color: '#7dd3fc', marginBottom: '4px', fontWeight: 'bold' } },
      `Natural Selection (${rep.trialsPerGenome} trials/genome, ${rep.elapsedMs}ms):`
    );
    el.appendChild(header);

    rep.leaderboard.forEach((row, idx) => {
      const isBase = row.name === 'Old_Linear_Baseline';
      const color = idx === 0 ? '#4ade80' : (isBase ? '#f87171' : '#cbd5e1');
      el.appendChild(makeElement('div', {
        style: {
          padding: '3px 4px',
          borderBottom: '1px solid #1e293b',
          color
        }
      }, `${idx + 1}. ${row.name} | LateHit ${Math.round(row.lateHitRate * 100)}% | Fast ${Math.round(row.fastHitRate * 100)}% | Overlap ${Math.round(row.overlapHitRate * 100)}% | Steps ${row.avgHitSteps} | Fit ${row.fitness}`));
    });
  }

  _refreshDialogLive() {
      const r = this.refs;
      if (!r.summaryEl || !this.mainApp?.autoTrainer) return;
      const rep = this.mainApp.autoTrainer.getTelemetryReport();
      r.summaryEl.textContent =
        `Trials: ${rep.totalTrials} | Recent Hit: ${Math.round(rep.recentHitRate * 100)}% | Overall: ${Math.round(rep.overallHitRate * 100)}%\n` +
        `Cross-Hits: ${rep.totalCrossHits} | Resp: ${rep.avgResponseMs}ms | Stable: ${rep.stabilizedPairs}\n` +
        `Hubs: ${rep.weightStats.consolidatedHubs} | Tracts: ${rep.weightStats.strongNeurons} | Drained: ${rep.weightStats.drainedNeurons}`;

      const canvas = r.sparkCanvas;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      for (let y = 20; y < h; y += 20) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      const eps = rep.epochs || [];
      if (eps.length < 2) {
        ctx.fillStyle = '#64748b';
        ctx.font = '11px monospace';
        ctx.fillText('Run Auto-Train or Live 3D Evolution to plot epochs...', 10, 44);
        return;
      }

      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      eps.forEach((ep, i) => {
        const x = (i / Math.max(1, eps.length - 1)) * (w - 16) + 8;
        const y = h - 8 - ep.hitRate * (h - 18);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.fillStyle = '#4ade80';
      ctx.font = '10px monospace';
      const last = eps[eps.length - 1];
      ctx.fillText(`Epoch ${last.epoch}: ${Math.round(last.hitRate * 100)}% hit (${last.avgSteps} steps)`, 8, 13);
    }
  destroy() {
    if (this.dialog && typeof this.dialog.close === 'function') {
      try { this.dialog.close(); } catch (e) {}
    }
    this.dialog = null;
    if (this.pathwayLines) {
      if (this.pathwayLines.parent) this.pathwayLines.parent.remove(this.pathwayLines);
      if (this.pathwayGeo) this.pathwayGeo.dispose();
      if (this.pathwayMat) this.pathwayMat.dispose();
      this.pathwayLines = null;
      this.pathwayGeo = null;
      this.pathwayMat = null;
    }
  }

  static runEvolutionTournament(opts = {}) {
      const t0 = Date.now();
      const nx = opts.nx || 6;
      const ny = opts.ny || 15;
      const nz = opts.nz || 15;
      const externalCount = opts.externalCount || 10;
      const seqTrialsPerLayout = opts.seqTrialsPerLayout || 160;
      const overlapTrialsPerLayout = opts.overlapTrialsPerLayout || 80;
      const layouts = opts.layouts || 2;

      const createRng = (seed) => {
        let s = seed >>> 0;
        return () => {
          s = (s * 1664525 + 1013904223) >>> 0;
          return s / 4294967296;
        };
      };

      const buildLattice = () => {
        const D = 0.16;
        const sx = D;
        const sy = D * Math.sqrt(3) / 2;
        const sz = D * Math.sqrt(2 / 3);
        const nodes = [];
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;

        for (let k = 0; k < nz; k++) {
          const z = k * sz;
          const xShift = (k % 2 === 0) ? 0 : 0.5 * sx;
          const yShift = (k % 2 === 0) ? 0 : sy / 3;
          for (let j = 0; j < ny; j++) {
            const yBase = j * sy;
            const xBase = 0.5 * (j % 2) * sx;
            for (let i = 0; i < nx; i++) {
              const x = i * sx + xBase + xShift;
              const y = yBase + yShift;
              if (x < minX) minX = x; if (x > maxX) maxX = x;
              if (y < minY) minY = y; if (y > maxY) maxY = y;
              if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
              nodes.push({
                x, y, z, neighbors: [], strength: 0.5, plasticity: 1.0,
                isButtonExit: false, flowDir: null, flowStrength: 0
              });
            }
          }
        }

        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        for (const n of nodes) {
          n.x -= cx; n.y -= cy; n.z -= cz;
        }

        const minD2 = Math.pow(D * 0.85, 2);
        const maxD2 = Math.pow(D * 1.15, 2);
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const dz = a.z - b.z;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= minD2 && d2 <= maxD2) {
              a.neighbors.push(b);
              b.neighbors.push(a);
            }
          }
        }

        return {
          nodes,
          bbox: {
            minX: minX - cx, maxX: maxX - cx,
            minY: minY - cy, maxY: maxY - cy,
            minZ: minZ - cz, maxZ: maxZ - cz
          }
        };
      };

      const buildLayout = (lattice, seed) => {
        const rng = createRng(seed);
        const b = lattice.bbox;
        const surf = 0.053;
        const faces = ['left', 'right', 'front', 'back', 'top'];
        const numBtn = Math.floor(externalCount / 2);
        const numBulb = externalCount - numBtn;
        const buttons = [];
        const bulbs = [];

        const pickOnFace = (face) => {
          const randRange = (lo, hi) => lo + 0.14 + rng() * Math.max(0.05, (hi - lo) - 0.28);
          let x = 0, y = 0, z = 0, dir = { x: 0, y: 0, z: 0 };
          if (face === 'left') { x = b.minX - surf; y = randRange(b.minY, b.maxY); z = randRange(b.minZ, b.maxZ); dir = { x: 1, y: 0, z: 0 }; }
          else if (face === 'right') { x = b.maxX + surf; y = randRange(b.minY, b.maxY); z = randRange(b.minZ, b.maxZ); dir = { x: -1, y: 0, z: 0 }; }
          else if (face === 'front') { x = randRange(b.minX, b.maxX); y = randRange(b.minY, b.maxY); z = b.maxZ + surf; dir = { x: 0, y: 0, z: -1 }; }
          else if (face === 'back') { x = randRange(b.minX, b.maxX); y = randRange(b.minY, b.maxY); z = b.minZ - surf; dir = { x: 0, y: 0, z: 1 }; }
          else { x = randRange(b.minX, b.maxX); y = b.maxY + surf; z = randRange(b.minZ, b.maxZ); dir = { x: 0, y: -1, z: 0 }; }
          let anchor = lattice.nodes[0];
          let best = Infinity;
          for (const n of lattice.nodes) {
            const d2 = (n.x - x) ** 2 + (n.y - y) ** 2 + (n.z - z) ** 2;
            if (d2 < best) { best = d2; anchor = n; }
          }
          return { x, y, z, dir, anchor };
        };

        for (let i = 0; i < numBtn; i++) buttons.push(pickOnFace(faces[i % faces.length]));
        for (let i = 0; i < numBulb; i++) bulbs.push(pickOnFace(faces[(i + 2) % faces.length]));

        const pairs = buttons.map((btn, idx) => {
          const targetBulb = bulbs[idx % bulbs.length];
          const dist = Math.hypot(btn.anchor.x - targetBulb.anchor.x, btn.anchor.y - targetBulb.anchor.y, btn.anchor.z - targetBulb.anchor.z);
          const estMin = Math.max(4, Math.round((dist / 0.16) * 1.15));
          return {
            id: idx,
            btn,
            targetBulb,
            fastCutoff: Math.max(6, Math.round(estMin * 1.85 + 6)),
            slowCutoff: Math.max(18, Math.round(estMin * 3.4 + 16)),
            patienceLimit: Math.min(174, Math.max(40, Math.round(estMin * 4.4 + 24))),
            attempts: 0,
            hits: 0,
            consecutiveFails: 0,
            lastOutcomeWasHit: false,
            recent: []
          };
        });
        return { buttons, bulbs, pairs };
      };

      const evaluateGenome = (genome, layoutSeeds) => {
        const lattice = buildLattice();
        const rng = createRng(99173);
        let totalTrials = 0;
        let totalHits = 0;
        let lateTrials = 0;
        let lateHits = 0;
        let fastHits = 0;
        let overlapTrials = 0;
        let overlapHits = 0;
        let hitStepsSum = 0;
        let contrastSum = 0;

        for (const seed of layoutSeeds) {
          const layout = buildLayout(lattice, seed);
          for (const n of lattice.nodes) {
            n.strength = 0.30 + rng() * 0.46;
            n.plasticity = 0.80 + rng() * 0.40;
            n.isButtonExit = false;
            n.flowDir = null;
            n.flowStrength = 0;
          }
          for (const b of layout.buttons) {
            b.anchor.isButtonExit = true;
            for (const nb of b.anchor.neighbors) nb.isButtonExit = true;
          }

          const stepNode = (current, visited, momentum, explorationBoost) => {
            const unvisited = current.neighbors.filter((n) => !visited.has(n));
            if (unvisited.length === 0) return null;

            const attractRange = genome.bulbAttractionRange ?? 0.48;
            const attractPull = genome.bulbAttractionStrength ?? 2.5;
            const axonPolW = genome.axonPolarityWeight ?? 0;
            const baselineS = genome.baselineStrength ?? 0.48;
            const momGateBias = genome.momGateBias ?? 0.76;

            let nearestBulb = null;
            let nearestDist = Infinity;
            if (visited.size >= 3 && attractRange > 0) {
              for (const bulb of layout.bulbs) {
                const d = Math.hypot(current.x - bulb.x, current.y - bulb.y, current.z - bulb.z);
                if (d <= attractRange && d < nearestDist) {
                  nearestDist = d;
                  nearestBulb = bulb;
                }
              }
            }

            let bx = 0, by = 0, bz = 0;
            let closeness = 0;
            if (nearestBulb) {
              bx = (nearestBulb.x - current.x) / Math.max(1e-5, nearestDist);
              by = (nearestBulb.y - current.y) / Math.max(1e-5, nearestDist);
              bz = (nearestBulb.z - current.z) / Math.max(1e-5, nearestDist);
              closeness = Math.max(0, 1.0 - nearestDist / attractRange);
            }

            let currentCoherence = 1.0;
            if (axonPolW > 0 && momentum && current.flowDir && current.flowStrength > 0.15) {
              const entryDot = momentum.x * current.flowDir.x + momentum.y * current.flowDir.y + momentum.z * current.flowDir.z;
              const rawCoh = genome.sharpGate
                ? Math.pow(Math.max(0.05, (entryDot + 0.18) / 1.18), 1.3)
                : Math.max(0.08, (entryDot + 0.35) / 1.35);
              currentCoherence = (1.0 - current.flowStrength) + current.flowStrength * rawCoh;
            }

            const weights = [];
            let sumW = 0;
            for (const nb of unvisited) {
              const rawS = nb.strength;
              const isRewarded = rawS > 0.72;

              const dx = nb.x - current.x;
              const dy = nb.y - current.y;
              const dz = nb.z - current.z;
              const dLen = Math.max(1e-5, Math.hypot(dx, dy, dz));
              const ux = dx / dLen, uy = dy / dLen, uz = dz / dLen;

              let effS = rawS;
              if (axonPolW > 0 && isRewarded && nb.flowDir && nb.flowStrength > 0.18) {
                const stepAlign = ux * nb.flowDir.x + uy * nb.flowDir.y + uz * nb.flowDir.z;
                const momAlign = momentum ? (momentum.x * nb.flowDir.x + momentum.y * nb.flowDir.y + momentum.z * nb.flowDir.z) : stepAlign;
                const jointAlign = genome.sharpGate
                  ? Math.pow(Math.min(1.0, Math.max(0.0, (momAlign * momGateBias + stepAlign * (1 - momGateBias) + 0.16) / 1.16)), 1.3)
                  : Math.min(1.0, Math.max(0.0, (stepAlign * 0.55 + momAlign * 0.45 + 0.35) / 1.35));
                const gate = Math.min(1.0, currentCoherence * ((1.0 - nb.flowStrength) + nb.flowStrength * jointAlign));
                effS = baselineS + (rawS - baselineS) * gate;
              }

              let w = Math.pow(Math.max(0.05, effS), genome.weightPow);

              if (axonPolW > 0 && nb.flowDir && nb.flowStrength > 0.18 && momentum) {
                const alignMom = momentum.x * nb.flowDir.x + momentum.y * nb.flowDir.y + momentum.z * nb.flowDir.z;
                const alignStep = ux * nb.flowDir.x + uy * nb.flowDir.y + uz * nb.flowDir.z;
                if (alignMom > 0.15 && alignStep > 0.15) {
                  w *= (1.0 + axonPolW * nb.flowStrength * alignMom * alignStep);
                }
              }

              if (momentum) {
                const dot = momentum.x * ux + momentum.y * uy + momentum.z * uz;
                if (dot < -0.10) {
                  const rev = Math.min(1.0, (-dot - 0.10) / 0.90);
                  const pen = (isRewarded && currentCoherence > 0.55) ? Math.max(1.15, genome.backtrackPenalty * 0.30) : genome.backtrackPenalty;
                  w /= (1.0 + (pen - 1.0) * rev);
                } else if (dot > 0.10) {
                  w *= (1.0 + (genome.forwardBonus - 1.0) * dot);
                }
              }

              if (!isRewarded && !nearestBulb && genome.interiorBias > 0) {
                const degRatio = Math.min(1.0, nb.neighbors.length / 12.0);
                w *= ((1.0 - genome.interiorBias) + genome.interiorBias * degRatio);
              }

              if (nearestBulb && rawS > 0.22) {
                const align = bx * ux + by * uy + bz * uz;
                w *= Math.max(0.35, 1.0 + attractPull * closeness * Math.max(0, align + 0.20));
              }

              sumW += w;
              weights.push({ nb, w, effS, ux, uy, uz });
            }

            const avgW = sumW / weights.length;
            const noiseRatio = 0.05 * explorationBoost;
            const escapeFloor = genome.stuckEscape && explorationBoost > 1.5 ? Math.min(0.14, (explorationBoost - 1.4) * 0.045) : 0.0;
            let totalW = 0;
            for (const e of weights) {
              const sf = Math.pow(Math.max(0.18, e.effS) / 0.5, 1.6);
              e.fw = e.w + noiseRatio * 0.18 * avgW * sf + escapeFloor * avgW;
              totalW += e.fw;
            }
            let r = rng() * totalW;
            for (const e of weights) {
              r -= e.fw;
              if (r <= 0) return e;
            }
            return weights[weights.length - 1];
          };

          const applyFeedback = (path, isReward, intensity) => {
            const pathSet = new Set(path);
            const N = path.length;
            const minCap = genome.minStrength;
            const maxCap = genome.maxStrength;
            const span = Math.max(0.2, maxCap - minCap);
            const latEff = genome.efficiencyGateLateral
              ? Math.max(0.20, Math.min(1.25, (intensity - 0.35) * 0.95))
              : 1.0;

            for (let i = 0; i < N; i++) {
              const n = path[i];
              const normPos = N > 1 ? i / (N - 1) : 1.0;
              const curr = n.strength;
              if (isReward) {
                const headroom = Math.max(0, maxCap - curr);
                const satCurve = Math.pow(Math.max(0.04, headroom / span), 0.72);
                const weakRescue = curr < 0.58 ? (1.28 + (0.58 - curr) * 0.65) : 1.0;
                const posBoost = 0.90 + 0.22 * normPos;
                const stepFrac = Math.min(0.68, genome.rewardRate * intensity * n.plasticity * weakRescue * posBoost * (0.62 + 0.38 * satCurve));
                let nextS = Math.min(maxCap - 0.002, curr + headroom * stepFrac);

                if ((genome.axonPolarityWeight || 0) > 0 && N >= 2) {
                  const spanHop = genome.smoothTangent ? 2 : 1;
                  let prevN = path[Math.max(0, i - spanHop)];
                  let nextN = path[Math.min(N - 1, i + spanHop)];
                  let fdx = nextN.x - prevN.x, fdy = nextN.y - prevN.y, fdz = nextN.z - prevN.z;
                  let fl = Math.hypot(fdx, fdy, fdz);
                  if (fl < 1e-5) {
                    prevN = path[Math.max(0, i - 1)];
                    nextN = path[Math.min(N - 1, i + 1)];
                    fdx = nextN.x - prevN.x; fdy = nextN.y - prevN.y; fdz = nextN.z - prevN.z;
                    fl = Math.hypot(fdx, fdy, fdz);
                  }
                  if (fl > 1e-5) {
                    const ux = fdx / fl, uy = fdy / fl, uz = fdz / fl;
                    const b = genome.smoothTangent ? Math.min(1.0, 0.22 + 0.24 * latEff) : Math.min(0.55, 0.28 * intensity);
                    if (!n.flowDir) {
                      n.flowDir = { x: ux, y: uy, z: uz };
                      n.flowStrength = Math.min(1.0, 0.38 * intensity);
                    } else {
                      n.flowDir.x = n.flowDir.x * (1 - b) + ux * b;
                      n.flowDir.y = n.flowDir.y * (1 - b) + uy * b;
                      n.flowDir.z = n.flowDir.z * (1 - b) + uz * b;
                      const nl = Math.max(1e-5, Math.hypot(n.flowDir.x, n.flowDir.y, n.flowDir.z));
                      n.flowDir.x /= nl; n.flowDir.y /= nl; n.flowDir.z /= nl;
                      n.flowStrength = Math.min(1.0, n.flowStrength + 0.24 * intensity);
                    }
                  }
                }

                if (genome.lateralPullRate > 0 && nextS >= genome.lateralThreshold) {
                  const satRatio = Math.min(1.0, (nextS - genome.lateralThreshold) / Math.max(0.12, maxCap - genome.lateralThreshold));
                  let stolen = 0;
                  for (const nb of n.neighbors) {
                    if (pathSet.has(nb)) continue;
                    if (nb.strength > Math.max(0.85, nextS - 0.08)) continue;
                    const nbFloor = nb.isButtonExit ? genome.exitFloor : minCap;
                    if (nb.strength <= nbFloor + 0.01) continue;
                    const pull = Math.min(nb.strength - nbFloor, (nb.strength - minCap) * genome.lateralPullRate * (0.30 + 0.70 * satRatio) * latEff * intensity);
                    if (pull > 0.002) {
                      nb.strength = Math.max(nbFloor, nb.strength - pull);
                      stolen += pull * 0.18;
                    }
                  }
                  nextS = Math.min(maxCap - 0.002, nextS + stolen);
                }
                n.strength = nextS;
              } else {
                const localFloor = n.isButtonExit ? genome.exitFloor : minCap;
                const downroom = Math.max(0, curr - localFloor);
                const temporal = genome.pathTailBias ? (0.28 + 0.78 * Math.pow(normPos, 1.35)) : 1.0;
                const inertia = curr > 0.62 ? (1.0 + Math.pow((curr - 0.62) / Math.max(0.15, maxCap - 0.62), 1.25) * genome.inertiaFactor) : 1.0;
                const pls = Math.max(0.42, Math.min(1.0, 18 / Math.max(8, N)));
                const stepFrac = Math.min(0.44, (genome.punishRate * intensity * n.plasticity * temporal * pls) / inertia);
                n.strength = Math.max(localFloor, curr - downroom * stepFrac);
                if (n.flowStrength) n.flowStrength = Math.max(0, n.flowStrength - 0.12 * temporal);
              }
            }

            if (genome.homeostasisRate > 0) {
              const floor = 0.20;
              for (const n of lattice.nodes) {
                if (!pathSet.has(n) && n.strength < floor) {
                  n.strength = Math.min(floor, n.strength + genome.homeostasisRate);
                }
              }
            }
          };

          const runSingleWalk = (pair) => {
            const path = [pair.btn.anchor];
            const visited = new Set(path);
            let curr = pair.btn.anchor;
            let mom = { ...pair.btn.dir };
            const expBoost = 1.0 + Math.min(3.0, pair.consecutiveFails * 0.45);
            const hitDist = genome.bulbDetectionRange || 0.24;
            let reachedBulb = null;

            for (let s = 0; s < pair.patienceLimit; s++) {
              const pick = stepNode(curr, visited, mom, expBoost);
              if (!pick) break;
              curr = pick.nb;
              path.push(curr);
              visited.add(curr);
              mom.x = mom.x * 0.55 + pick.ux * 0.45;
              mom.y = mom.y * 0.55 + pick.uy * 0.45;
              mom.z = mom.z * 0.55 + pick.uz * 0.45;
              const ml = Math.max(1e-5, Math.hypot(mom.x, mom.y, mom.z));
              mom.x /= ml; mom.y /= ml; mom.z /= ml;

              if (path.length >= 3) {
                let bestD = Infinity;
                for (const bulb of layout.bulbs) {
                  const d = Math.hypot(curr.x - bulb.x, curr.y - bulb.y, curr.z - bulb.z);
                  if ((d < hitDist || bulb.anchor === curr) && d < bestD) {
                    bestD = d;
                    reachedBulb = bulb;
                  }
                }
                if (reachedBulb) break;
              }
            }
            return { path, reachedBulb, steps: path.length };
          };

          let lastPairId = null;
          let focusStreak = 0;
          const pickPair = () => {
            const lp = lastPairId !== null ? layout.pairs[lastPairId] : null;
            if (lp && lp.hits < 3) {
              const cap = lp.lastOutcomeWasHit ? 3 : 2;
              if (focusStreak < cap && (lp.lastOutcomeWasHit || rng() < 0.70)) {
                return lp;
              }
            }
            let sum = 0;
            const ws = layout.pairs.map((p) => {
              let w = p.attempts === 0 ? 3.8 : (0.60 + (1.0 - (p.recent.length ? p.recent.reduce((a, b) => a + b, 0) / p.recent.length : 0.5)) * 2.6);
              if (p.hits >= 3 && p.recent.slice(-4).reduce((a, b) => a + b, 0) >= 3) w *= 0.36;
              if (p.id === lastPairId) w *= 0.18;
              sum += w;
              return w;
            });
            let r = rng() * sum;
            for (let i = 0; i < layout.pairs.length; i++) {
              r -= ws[i];
              if (r <= 0) return layout.pairs[i];
            }
            return layout.pairs[layout.pairs.length - 1];
          };

          for (let t = 0; t < seqTrialsPerLayout; t++) {
            const pair = pickPair();
            if (pair.id === lastPairId) focusStreak++;
            else focusStreak = 1;
            lastPairId = pair.id;

            const res = runSingleWalk(pair);
            const isHit = res.reachedBulb === pair.targetBulb;
            const isLate = t >= Math.floor(seqTrialsPerLayout * 0.65);

            totalTrials++;
            if (isLate) lateTrials++;

            pair.recent.push(isHit ? 1 : 0);
            if (pair.recent.length > 6) pair.recent.shift();

            if (isHit) {
              totalHits++;
              if (isLate) lateHits++;
              if (res.steps <= pair.fastCutoff) fastHits++;
              hitStepsSum += res.steps;
              pair.hits++;
              pair.consecutiveFails = 0;
              pair.lastOutcomeWasHit = true;
              const intensity = res.steps <= pair.fastCutoff ? 1.55 : (res.steps <= pair.slowCutoff ? 1.15 : 0.82);
              applyFeedback(res.path, true, intensity);
            } else {
              pair.consecutiveFails++;
              pair.lastOutcomeWasHit = false;
              applyFeedback(res.path, false, res.reachedBulb ? 0.90 : 0.65);
            }
            pair.attempts++;
          }

          for (let t = 0; t < overlapTrialsPerLayout; t++) {
            const pA = layout.pairs[t % layout.pairs.length];
            const pB = layout.pairs[(t + 1) % layout.pairs.length];
            const wA = runSingleWalk(pA);
            const wB = runSingleWalk(pB);
            const wanted = new Set([pA.targetBulb, pB.targetBulb]);

            for (const [pair, res] of [[pA, wA], [pB, wB]]) {
              overlapTrials++;
              totalTrials++;
              lateTrials++;
              const isMatch = Boolean(res.reachedBulb && wanted.has(res.reachedBulb));
              if (isMatch) {
                overlapHits++;
                totalHits++;
                lateHits++;
                if (res.steps <= pair.fastCutoff) fastHits++;
                hitStepsSum += res.steps;
                applyFeedback(res.path, true, res.steps <= pair.fastCutoff ? 1.45 : 1.05);
              } else {
                applyFeedback(res.path, false, res.reachedBulb ? 0.85 : 0.60);
              }
            }
          }

          let strongSum = 0, strongCnt = 0, weakSum = 0, weakCnt = 0;
          for (const n of lattice.nodes) {
            if (n.strength > 0.72) { strongSum += n.strength; strongCnt++; }
            else { weakSum += n.strength; weakCnt++; }
          }
          const contrast = strongCnt > 0 && weakCnt > 0 ? (strongSum / strongCnt) / Math.max(0.1, weakSum / weakCnt) : 1.0;
          contrastSum += contrast;
        }

        const overallHitRate = totalHits / Math.max(1, totalTrials);
        const lateHitRate = lateHits / Math.max(1, lateTrials);
        const fastHitRate = fastHits / Math.max(1, totalTrials);
        const overlapHitRate = overlapHits / Math.max(1, overlapTrials);
        const avgHitSteps = totalHits > 0 ? Number((hitStepsSum / totalHits).toFixed(1)) : 99;
        const contrastRatio = Number((contrastSum / layoutSeeds.length).toFixed(2));
        const fitness = Number((
          lateHitRate * 48 +
          overlapHitRate * 24 +
          fastHitRate * 18 +
          Math.min(10, contrastRatio * 2.2) -
          Math.min(12, avgHitSteps * 0.15)
        ).toFixed(2));

        return {
          name: genome.name,
          genome,
          overallHitRate: Number(overallHitRate.toFixed(3)),
          lateHitRate: Number(lateHitRate.toFixed(3)),
          fastHitRate: Number(fastHitRate.toFixed(3)),
          overlapHitRate: Number(overlapHitRate.toFixed(3)),
          avgHitSteps,
          contrastRatio,
          fitness
        };
      };

      const layoutSeeds = [4211, 8839, 1337].slice(0, layouts);
      const baseChampion = {
        name: 'Gen4_Elite_Mutant',
        minStrength: 0.12, maxStrength: 1.85, rewardRate: 0.562, punishRate: 0.099,
        lateralPullRate: 0.34, lateralThreshold: 0.72, inertiaFactor: 3.2, exitFloor: 0.35,
        homeostasisRate: 0.0004, interiorBias: 0.30, axonPolarityWeight: 3.42,
        efficiencyGateLateral: true, pathTailBias: true,
        sharpGate: false, smoothTangent: false, stuckEscape: false,
        weightPow: 3.4, forwardBonus: 2.54, backtrackPenalty: 6.5,
        bulbAttractionRange: 0.48, bulbAttractionStrength: 2.5, bulbDetectionRange: 0.24
      };

      const gen5Genomes = [
        baseChampion,
        {
          ...baseChampion,
          name: 'Gen5_AntiHijack_2Hop',
          sharpGate: true,
          smoothTangent: true,
          stuckEscape: true,
          momGateBias: 0.76
        },
        {
          ...baseChampion,
          name: 'Gen5_HighPolarity_Sharp',
          sharpGate: true,
          smoothTangent: true,
          stuckEscape: true,
          momGateBias: 0.80,
          axonPolarityWeight: 4.4,
          forwardBonus: 2.9,
          rewardRate: 0.60,
          punishRate: 0.085,
          weightPow: 3.2
        },
        {
          ...baseChampion,
          name: 'Gen5_HighReward_LowPunish',
          sharpGate: true,
          smoothTangent: true,
          stuckEscape: true,
          momGateBias: 0.76,
          axonPolarityWeight: 3.9,
          rewardRate: 0.64,
          punishRate: 0.075,
          exitFloor: 0.37,
          inertiaFactor: 3.8,
          lateralPullRate: 0.28,
          forwardBonus: 2.7
        },
        {
          ...baseChampion,
          name: 'Gen5_FocusedAttract_Axon',
          sharpGate: true,
          smoothTangent: true,
          stuckEscape: true,
          momGateBias: 0.78,
          axonPolarityWeight: 4.1,
          rewardRate: 0.58,
          punishRate: 0.09,
          bulbAttractionRange: 0.54,
          bulbAttractionStrength: 2.8,
          forwardBonus: 2.8,
          weightPow: 3.3
        }
      ];

      const gen5Results = gen5Genomes.map((g) => evaluateGenome(g, layoutSeeds));
      gen5Results.sort((a, b) => b.fitness - a.fitness);

      // Generation 6: Breed & mutate top 2 Generation 5 winners
      const topA = gen5Results[0].genome;
      const topB = gen5Results[1].genome;
      const child1 = {
        ...topA,
        name: 'Gen6_Hybrid_Breed',
        rewardRate: Number(((topA.rewardRate + topB.rewardRate) * 0.5).toFixed(3)),
        punishRate: Number(((topA.punishRate + topB.punishRate) * 0.5).toFixed(3)),
        axonPolarityWeight: Number((((topA.axonPolarityWeight || 3) + (topB.axonPolarityWeight || 3)) * 0.52).toFixed(2)),
        forwardBonus: Number(((topA.forwardBonus + topB.forwardBonus) * 0.5).toFixed(2)),
        weightPow: Number(((topA.weightPow + topB.weightPow) * 0.5).toFixed(2)),
        lateralPullRate: Number(((topA.lateralPullRate + topB.lateralPullRate) * 0.5).toFixed(3))
      };
      const child2 = {
        ...topA,
        name: 'Gen6_Apex_Mutant',
        axonPolarityWeight: Number(Math.min(5.2, (topA.axonPolarityWeight || 3.4) * 1.15).toFixed(2)),
        rewardRate: Number(Math.min(0.68, topA.rewardRate * 1.06).toFixed(3)),
        punishRate: Number(Math.max(0.065, topA.punishRate * 0.90).toFixed(3)),
        forwardBonus: Number(Math.min(3.3, topA.forwardBonus * 1.08).toFixed(2)),
        inertiaFactor: Number(Math.min(4.5, topA.inertiaFactor * 1.10).toFixed(2))
      };

      const gen6Results = [child1, child2].map((g) => evaluateGenome(g, layoutSeeds));
      const leaderboard = [...gen5Results, ...gen6Results].sort((a, b) => b.fitness - a.fitness);

      return {
        trialsPerGenome: (seqTrialsPerLayout + overlapTrialsPerLayout * 2) * layoutSeeds.length,
        elapsedMs: Date.now() - t0,
        leaderboard
      };
    }

  captureDenseSnapshot(label = 'snapshot') {
      const meshes = this.mainApp?.meshes || [];
      const r3 = (v) => Math.round(v * 1000) / 1000;
      const r2 = (v) => Math.round(v * 100) / 100;
      const neurons = meshes.map((m) => {
        const u = m.userData;
        const g = u.gridCoords || { i: 0, j: 0, k: 0 };
        const fd = u.flowDir;
        return [
          u.index,
          g.i, g.j, g.k,
          r3(u.targetStrength ?? u.strength ?? 0.5),
          r3(u.consolidation || 0),
          u.rewardCount || 0,
          u.punishCount || 0,
          u.traversalCount || 0,
          fd ? r2(fd.x) : 0,
          fd ? r2(fd.y) : 0,
          fd ? r2(fd.z) : 0
        ];
      });
      return {
        label,
        capturedAt: new Date().toISOString(),
        count: neurons.length,
        neurons
      };
    }

  toggleLiveEvolution() {
      if (this.mainApp && typeof this.mainApp.toggleLiveEvolution === 'function') {
        this.mainApp.toggleLiveEvolution();
        return this.mainApp.autoTrainer?.getPlayMode() === 'evolve';
      }
      const at = this.mainApp?.autoTrainer;
      if (!at) return false;
      const next = at.getPlayMode() !== 'evolve';
      at.setPlayMode(next ? 'evolve' : 'manual');
      return next;
    }
  startLiveEvolution() {
      this.mainApp?.autoTrainer?.setPlayMode?.('evolve');
    }

  stopLiveEvolution(cancelled = false) {
      if (cancelled) {
        this.mainApp?.autoTrainer?.setPlayMode?.('manual');
        this.mainApp?._showEventToast('⏹ Evolution Stopped', 'info');
      }
    }
}

globalThis.TrainingLab = TrainingLab;
if (typeof module !== 'undefined' && module.exports) module.exports = TrainingLab;