class WorkshopShowreel {
  constructor(mainApp) {
    this.mainApp = mainApp;
    this.storageKey = 'pp_workshop_showreel_v1';
    this.keyframes = this._loadKeyframes();
    this.isPlaying = false;
    this.activeSegment = 0;
    this.segElapsed = 0;
    this._actionFiredForIndex = -1;
    this.onChange = null;
  }

  _defaultKeyframes() {
    return [
      {
        name: 'Window & Vines',
        pos: [-1.45, 1.65, 0.25],
        target: [0.0, 2.05, -2.95],
        fov: 50,
        lightLevel: 0.45,
        transitionSec: 2.2,
        dwellSec: 1.6,
        action: 'luxoOn'
      },
      {
        name: 'Hypoid Gears',
        pos: [2.42, 1.56, 1.72],
        target: [1.45, 1.24, 0.65],
        fov: 48,
        lightLevel: 0.35,
        transitionSec: 2.4,
        dwellSec: 2.0,
        action: 'gearsOn'
      },
      {
        name: 'Tesla Overdrive',
        pos: [0.65, 1.60, -0.75],
        target: [2.35, 1.15, -2.42],
        fov: 50,
        lightLevel: 0.16,
        transitionSec: 2.2,
        dwellSec: 2.4,
        action: 'teslaBurst'
      },
      {
        name: 'Balcony & Stairs',
        pos: [-1.15, 1.75, -0.35],
        target: [0.65, 1.45, 2.35],
        fov: 52,
        lightLevel: 0.42,
        transitionSec: 2.4,
        dwellSec: 1.5,
        action: 'none'
      },
      {
        name: 'Machine Finale',
        pos: [-2.02, 0.90, 1.78],
        target: [-1.42, 1.12, 0.18],
        fov: 50,
        lightLevel: 0.22,
        transitionSec: 2.4,
        dwellSec: 2.5,
        action: 'fireSignal'
      }
    ];
  }

  _loadKeyframes() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {}
    return this._defaultKeyframes();
  }

  _saveKeyframes() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.keyframes));
    } catch (e) {}
    this.onChange?.();
  }

  captureCurrentView(label = null, action = 'none') {
    const app = this.mainApp.app;
    if (!app?.camera || !app?.controls) return null;
    const p = app.camera.position;
    const t = app.controls.target;
    const idx = this.keyframes.length + 1;
    const kf = {
      name: label || `View ${idx}`,
      pos: [Number(p.x.toFixed(3)), Number(p.y.toFixed(3)), Number(p.z.toFixed(3))],
      target: [Number(t.x.toFixed(3)), Number(t.y.toFixed(3)), Number(t.z.toFixed(3))],
      fov: Math.round(app.camera.fov || 50),
      lightLevel: Number((this.mainApp.workshopLightLevel ?? 0.45).toFixed(2)),
      transitionSec: 2.2,
      dwellSec: 1.6,
      action
    };
    this.keyframes.push(kf);
    this._saveKeyframes();
    this.mainApp._showEventToast(`📷 Saved Viewpoint: ${kf.name}`, 'info');
    return kf;
  }

  removeKeyframe(idx) {
    if (idx < 0 || idx >= this.keyframes.length) return;
    this.keyframes.splice(idx, 1);
    this._saveKeyframes();
  }

  resetDefaultTour() {
    this.stop();
    this.keyframes = this._defaultKeyframes();
    this._saveKeyframes();
    this.mainApp._showEventToast('↺ Restored default Workshop Tour', 'info');
  }

  previewKeyframe(idx) {
    const kf = this.keyframes[idx];
    if (!kf) return;
    this.stop();
    if (this.mainApp.workshopEnabled && kf.lightLevel !== undefined) {
      this.mainApp.setWorkshopLightLevel(kf.lightLevel);
    }
    this.mainApp.animateCameraTo(kf.pos, kf.target, 700);
    this._runAction(kf.action);
  }

  async play() {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    if (!this.mainApp.workshopEnabled) {
      await this.mainApp.toggleWorkshopEnvironment(true);
    }
    if (this.keyframes.length === 0) return false;

    this.mainApp.setOscillation(false);
    this.isPlaying = true;
    this.activeSegment = 0;
    this.segElapsed = 0;
    this._actionFiredForIndex = -1;
    this._fromCam = this.mainApp.app.camera.position.clone();
    this._fromTarget = this.mainApp.app.controls.target.clone();
    this._fromLight = this.mainApp.workshopLightLevel ?? 0.45;
    this._fromFov = this.mainApp.app.camera.fov || 50;

    this._onUserStart = () => this.stop();
    this.mainApp.app?.controls?.addEventListener('start', this._onUserStart);
    this.onChange?.();
    this.mainApp._showEventToast('🎥 Playing Workshop Showreel Tour...', 'info');
    return true;
  }

  stop() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    if (this._onUserStart) {
      this.mainApp.app?.controls?.removeEventListener('start', this._onUserStart);
      this._onUserStart = null;
    }
    this.onChange?.();
  }

  _runAction(action) {
    const m = this.mainApp;
    if (!action || action === 'none') return;
    if (action === 'fireSignal') m.triggerHighlightSequence();
    else if (action === 'reward') m.rewardPunish(true);
    else if (action === 'punish') m.rewardPunish(false);
    else if (action === 'teslaBurst') m.triggerTeslaBurst(4.0);
    else if (action === 'gearsOn') m.gearsExhibit?.setMotorEnabled(true);
    else if (action === 'gearsOff') m.gearsExhibit?.setMotorEnabled(false);
    else if (action === 'luxoOn') m.workshopScene?.setDeskLampOn?.(true);
    else if (action === 'droneOn') m.setDroneCamEnabled(true);
  }

  update(dtSec) {
    if (!this.isPlaying) return;
    const kf = this.keyframes[this.activeSegment];
    if (!kf || !this.mainApp.app?.camera || !this.mainApp.app?.controls) {
      this.stop();
      return;
    }

    const THREE = this.mainApp.app.THREE;
    const trans = Math.max(0.4, kf.transitionSec || 2.2);
    const dwell = Math.max(0.2, kf.dwellSec || 1.6);
    this.segElapsed += dtSec;

    if (this.segElapsed <= trans) {
      const raw = this.segElapsed / trans;
      const t = raw * raw * raw * (raw * (raw * 6 - 15) + 10);
      this.mainApp.app.camera.position.lerpVectors(this._fromCam, new THREE.Vector3(...kf.pos), t);
      this.mainApp.app.controls.target.lerpVectors(this._fromTarget, new THREE.Vector3(...kf.target), t);
      this.mainApp.app.controls.update();

      if (kf.lightLevel !== undefined && this.mainApp.workshopEnabled) {
        this.mainApp.setWorkshopLightLevel(this._fromLight + (kf.lightLevel - this._fromLight) * t);
      }
      if (kf.fov) {
        this.mainApp.app.camera.fov = this._fromFov + (kf.fov - this._fromFov) * t;
        this.mainApp.app.camera.updateProjectionMatrix();
      }
    } else if (this._actionFiredForIndex !== this.activeSegment) {
      this._actionFiredForIndex = this.activeSegment;
      this.mainApp._showEventToast(`🎬 ${kf.name}`, 'info');
      this._runAction(kf.action);
    }

    if (this.segElapsed >= trans + dwell) {
      this.activeSegment++;
      if (this.activeSegment >= this.keyframes.length) {
        this.stop();
        this.mainApp._showEventToast('✨ Showreel Tour Complete', 'pleasure');
        return;
      }
      this.segElapsed = 0;
      this._fromCam = this.mainApp.app.camera.position.clone();
      this._fromTarget = this.mainApp.app.controls.target.clone();
      this._fromLight = this.mainApp.workshopLightLevel ?? 0.45;
      this._fromFov = this.mainApp.app.camera.fov || 50;
    }
  }

  destroy() {
    this.stop();
  }
}

globalThis.WorkshopShowreel = WorkshopShowreel;
if (typeof module !== 'undefined' && module.exports) module.exports = WorkshopShowreel;