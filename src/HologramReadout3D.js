class HologramReadout3D {
  constructor(app, mainApp) {
    this.app = app;
    this.mainApp = mainApp;
    this.THREE = app.THREE;
    this.group = null;
    this.panelMesh = null;
    this.frameLines = null;
    this.canvas = null;
    this.ctx = null;
    this.texture = null;
    this.boundsRef = null;
    this._drawTimer = 0;
    this._hoverPhase = 0;
    this._baseY = 1.25;
  }

  _ensureBuilt() {
    if (this.group || !this.THREE) return;
    const THREE = this.THREE;

    this.canvas = document.createElement('canvas');
    this.canvas.width = 640;
    this.canvas.height = 280;
    this.ctx = this.canvas.getContext('2d');

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    const grp = new THREE.Group();
    grp.name = 'HologramReadout3D';
    grp.raycast = () => {};

    const w = 1.08;
    const h = 0.47;

    const mat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    });
    this.panelMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    this.panelMesh.renderOrder = 10;
    this.panelMesh.raycast = () => {};
    grp.add(this.panelMesh);

    const hw = w * 0.5;
    const hh = h * 0.5;
    const b = 0.09;
    const cornerPts = [
      [-hw, hh - b, 0], [-hw, hh, 0], [-hw, hh, 0], [-hw + b, hh, 0],
      [hw - b, hh, 0], [hw, hh, 0], [hw, hh, 0], [hw, hh - b, 0],
      [-hw, -hh + b, 0], [-hw, -hh, 0], [-hw, -hh, 0], [-hw + b, -hh, 0],
      [hw - b, -hh, 0], [hw, -hh, 0], [hw, -hh, 0], [hw, -hh + b, 0]
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(
      cornerPts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
    );
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x00f2fe,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    this.frameLines = new THREE.LineSegments(lineGeo, lineMat);
    this.frameLines.renderOrder = 11;
    this.frameLines.raycast = () => {};
    grp.add(this.frameLines);

    this.group = grp;
    const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;
    if (container) container.add(this.group);
    this._drawCanvas();
  }

  rebuildForBounds(bounds) {
    if (!bounds) return;
    this.boundsRef = bounds;
    this._ensureBuilt();
    const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;
    if (container && this.group && this.group.parent !== container) {
      container.add(this.group);
    }
    this._baseY = bounds.maxY + 0.30;
    if (this.group) {
      this.group.position.set(bounds.cx, this._baseY, bounds.cz);
    }
  }

  _drawCanvas() {
    if (!this.ctx || !this.texture) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(4, 18, 32, 0.72)';
    ctx.fillRect(6, 6, w - 12, h - 12);

    ctx.strokeStyle = 'rgba(0, 242, 254, 0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Subtle holographic scanlines
    ctx.fillStyle = 'rgba(0, 242, 254, 0.045)';
    for (let y = 14; y < h - 14; y += 6) {
      ctx.fillRect(12, y, w - 24, 2);
    }

    const at = this.mainApp.autoTrainer;
    const eng = at?.evolutionEngine;
    const isEvo = Boolean(at?.metaEvolutionMode && eng?.isRunning);

    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = isEvo ? '#c084fc' : '#00f2fe';
    const headerTxt = isEvo
      ? `EVOLUTION EP #${eng.episodeNumber} // ${eng.formatDuration(eng.getRemainingSec())}`
      : (at?.isRunning ? 'AUTO-PLAY // COLOR PATHWAYS' : 'PLEASURE & PAIN LATTICE');
    ctx.fillText(headerTxt, 28, 44);

    let rewardPct = 0;
    let fitTxt = '';
    if (isEvo) {
      const m = eng.computeFitness();
      rewardPct = Math.round((m.lateAcc || 0) * 100);
      const best = Number.isFinite(eng.championFitness) && eng.championFitness > -Infinity ? eng.championFitness : m.total;
      fitTxt = `FIT ${m.total.toFixed(1)} / BEST ${best.toFixed(1)}`;
    } else if (at && at.totalTrials > 0) {
      const r = at.recentOutcomeWindow.length > 0
        ? at.recentOutcomeWindow.reduce((a, b) => a + b, 0) / at.recentOutcomeWindow.length
        : at.totalHits / at.totalTrials;
      rewardPct = Math.round(r * 100);
      fitTxt = `TRIALS ${at.totalTrials}`;
    } else {
      fitTxt = `${this.mainApp.meshes?.length || 0} NEURONS`;
    }

    ctx.font = 'bold 42px monospace';
    ctx.fillStyle = rewardPct >= 70 ? '#4ade80' : (rewardPct >= 40 ? '#fbbf24' : '#38bdf8');
    ctx.fillText(`REWARD ${rewardPct}%`, 28, 102);

    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(fitTxt, w - 28, 98);

    // Progress bar for reward rate
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(28, 122, w - 56, 12);
    ctx.fillStyle = rewardPct >= 70 ? '#10b981' : (rewardPct >= 40 ? '#f59e0b' : '#0ea5e9');
    ctx.fillRect(28, 122, ((w - 56) * Math.max(0, Math.min(100, rewardPct))) / 100, 12);

    // Active variable probe or curriculum line
    ctx.textAlign = 'left';
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = '#fde68a';
    let subLine = 'Press any colored button to fire signal';
    if (isEvo && eng.currentProbe) {
      const p = eng.currentProbe;
      subLine = `Probe: ${p.spec.label} (${eng.formatVal(p.spec, p.baseVal)} -> ${eng.formatVal(p.spec, p.candidateVal)})`;
    } else if (isEvo && eng.phase === 'baseline') {
      subLine = 'Calibrating clean baseline from scratch...';
    } else if (isEvo && eng.phase === 'reverify') {
      subLine = 'Re-verifying Champion Genome stability...';
    } else if (at?.lastEventSummary) {
      subLine = at.lastEventSummary;
    }
    ctx.fillText(subLine.slice(0, 46), 28, 174);

    // Color-coded pair dots + stabilization stars
    const pairs = at?.pairs || [];
    const limit = at?.curriculumLimit || pairs.length;
    pairs.forEach((p, idx) => {
      const x = 44 + idx * 62;
      const y = 224;
      const unlocked = idx < limit;
      const stable = at?.isPairStabilized?.(p);
      ctx.globalAlpha = unlocked ? 1.0 : 0.25;
      ctx.fillStyle = p.buttonColor || '#38bdf8';
      ctx.beginPath();
      ctx.arc(x, y, stable ? 14 : 10, 0, Math.PI * 2);
      ctx.fill();
      if (stable) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      const acc = p.attempts > 0 ? `${Math.round((p.hits / p.attempts) * 100)}%` : '--';
      ctx.fillText(unlocked ? acc : 'LOCK', x, y + 32);
    });
    ctx.globalAlpha = 1.0;

    this.texture.needsUpdate = true;
  }

  update(dtSec = 0.016) {
      if (this.mainApp._lastFrameDims && this.mainApp._lastFrameDims !== this.boundsRef) {
        this.rebuildForBounds(this.mainApp._lastFrameDims);
      }
      if (!this.group) return;

      const at = this.mainApp.autoTrainer;
      const isEvolving = Boolean(at && at.metaEvolutionMode && at.isRunning);
      this.group.visible = isEvolving && !this.mainApp._suppressBloomForWireframe;
      if (!this.group.visible) return;

      this._hoverPhase += dtSec * 1.8;
      this.group.position.y = this._baseY + Math.sin(this._hoverPhase) * 0.018;

      if (this.app?.camera && this.group.parent) {
        this.group.parent.updateMatrixWorld(true);
        const localCam = this.group.parent.worldToLocal(this.app.camera.position.clone());
        const dx = localCam.x - this.group.position.x;
        const dz = localCam.z - this.group.position.z;
        this.group.rotation.y = Math.atan2(dx, dz);
      }

      this._drawTimer += dtSec;
      if (this._drawTimer >= 0.35) {
        this._drawTimer = 0;
        this._drawCanvas();
      }
    }
  dispose() {
    if (this.group) {
      if (this.group.parent) this.group.parent.remove(this.group);
      this.group.traverse((c) => {
        c.geometry?.dispose?.();
        c.material?.dispose?.();
      });
      this.group = null;
    }
    if (this.texture) {
      this.texture.dispose();
      this.texture = null;
    }
    this.panelMesh = null;
    this.frameLines = null;
  }
}

globalThis.HologramReadout3D = HologramReadout3D;
if (typeof module !== 'undefined' && module.exports) module.exports = HologramReadout3D;