class WorkshopFlyIn {
  constructor(mainApp) {
    this.mainApp = mainApp;
    this.flyState = null;
    this.bootState = null;
  }

  get isActive() {
    return Boolean(this.flyState && this.flyState.active);
  }

  get isBooting() {
    return Boolean(this.bootState && this.bootState.active);
  }

  async start() {
      const main = this.mainApp;
      if (this.isActive) {
        this.cancel(false);
        return;
      }

      if (!main.workshopEnabled) {
        await main.toggleWorkshopEnvironment(true);
      }
      if (main.destroyed || !main.app || !main.app.camera || !main.app.controls) return;

      await main._ensureDroneCam();
      main.setDroneCamEnabled(true);
      main.setOscillation(false);
      main._oscBlend = 0;

      if (main.workshopScene) {
        ['frontWall', 'backWall', 'leftWall', 'rightWall', 'ceiling'].forEach((k) => {
          main.workshopScene.setLayerVisibility(k, true);
        });
      }

      main.setStudioLightsEnabled(false);
      main.setWorkshopLightLevel(0.58);

      const pathData = this._buildFlightPath();
      const prevDamping = main.app.controls.enableDamping;
      main.app.controls.enabled = true;
      main.app.controls.enableDamping = false;
      main.app.camera.position.copy(pathData.startCam);
      main.app.controls.target.copy(pathData.startLook);
      main.app.camera.lookAt(pathData.startLook);

      this._startMachineBoot();

      const onUserControlStart = () => {
        if (this.flyState && this.flyState.active) {
          this.flyState.cameraYieldedToUser = true;
          if (main.app?.controls) {
            main.app.controls.enableDamping = this.flyState.prevDamping;
          }
          if (main.hudFlyInBtn) {
            main.hudFlyInBtn.textContent = '🎬 Fly-In';
            main.hudFlyInBtn.style.background = '#1f2937';
          }
          main.updateStatusHUD('🕹 Free-camera control active — machine continues booting!');
        }
      };
      const onKeyDown = (e) => {
        if (e.key === 'Escape') this.cancel(false);
      };

      main.app.controls.addEventListener('start', onUserControlStart);
      window.addEventListener('keydown', onKeyDown);

      this.flyState = {
        active: true,
        elapsed: 0,
        duration: 14.2,
        posCurve: pathData.posCurve,
        lookCurve: pathData.lookCurve,
        finalLook: pathData.finalLook,
        mp: pathData.mp,
        prevDamping,
        dimStarted: false,
        swellStarted: false,
        cameraYieldedToUser: false,
        cleanupListeners: () => {
          if (main.app?.controls) {
            main.app.controls.removeEventListener('start', onUserControlStart);
            main.app.controls.enableDamping = prevDamping;
          }
          window.removeEventListener('keydown', onKeyDown);
        }
      };

      if (main.hudFlyInBtn) {
        main.hudFlyInBtn.textContent = '⏹ Stop Fly-In';
        main.hudFlyInBtn.style.background = '#be123c';
      }
      main.updateStatusHUD('🎬 Rafters → Drone Cam → Open Orbit Fly-In (drag anytime, Esc to cancel)...');
      main._showEventToast('🎬 Fly-In: Rafters → DRONE CAM → Machine Boot', 'info');
    }

  _buildFlightPath() {
      const main = this.mainApp;
      const THREE = main.app.THREE;
      const mp = main.machineRoot ? main.machineRoot.position.clone() : new THREE.Vector3(-1.55, 0.96, 0.45);
      const presets = main.workshopScene && typeof main.workshopScene.getCameraPresets === 'function'
        ? main.workshopScene.getCameraPresets()
        : {};

      const ceilPos = presets['ceiling']?.pos
        ? new THREE.Vector3(...presets['ceiling'].pos)
        : new THREE.Vector3(2.25, 1.20, 1.95);
      const ceilTarget = presets['ceiling']?.target
        ? new THREE.Vector3(...presets['ceiling'].target)
        : new THREE.Vector3(-0.25, 3.85, -1.35);

      const dronePose = main.droneCam ? main.droneCam.getCameraFocusPose(0.84) : null;
      const droneCenter = dronePose ? dronePose.lookPos : new THREE.Vector3(-0.30, 1.26, -2.235);
      const droneNormal = main.droneCam
        ? main.droneCam.screenNormalWorld.clone()
        : new THREE.Vector3(0, 0, 1);
      const droneCamMid = dronePose
        ? dronePose.camPos
        : new THREE.Vector3(-0.30, 1.26, -1.40);

      // Collect workshop blockers so the rafters descent dodges the hanging orange bulb cleanly
      const raycaster = new THREE.Raycaster();
      const blockers = [];
      main.app.scene.traverse((obj) => {
        if (!obj.isMesh) return;
        let p = obj;
        while (p) {
          if (p === main.machineRoot || (main.droneCam && p === main.droneCam.group)) return;
          p = p.parent;
        }
        blockers.push(obj);
      });

      const isPointClear = (pt) => {
        const dirs = [
          new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
          new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
          new THREE.Vector3(0, -1, 0)
        ];
        for (const d of dirs) {
          raycaster.set(pt, d);
          const hits = raycaster.intersectObjects(blockers, false);
          if (hits.length > 0 && hits[0].distance < 0.42) return false;
        }
        return true;
      };

      // High rafters start (actually high up near beams, looking across rafters & hanging lamps)
      const raftersStart = new THREE.Vector3(1.55, 3.15, 1.45);
      let raftersGlide = new THREE.Vector3(0.55, 2.65, -0.45);

      const segDir = raftersGlide.clone().sub(raftersStart);
      const segLen = segDir.length();
      if (segLen > 0.1) {
        raycaster.set(raftersStart, segDir.clone().normalize());
        const ceilHits = raycaster.intersectObjects(blockers, false);
        if ((ceilHits.length > 0 && ceilHits[0].distance < segLen + 0.45) || !isPointClear(raftersGlide)) {
          const sideNudge = new THREE.Vector3(-segDir.z, 0, segDir.x).normalize();
          const candA = raftersGlide.clone().addScaledVector(sideNudge, 0.60);
          const candB = raftersGlide.clone().addScaledVector(sideNudge, -0.60);
          raftersGlide = isPointClear(candA) ? candA : (isPointClear(candB) ? candB : candA);
        }
      }

      // Fluid diagonal glide across the existing center desk monitor (DRONE CAM) toward the open center aisle (-X, +Z)
      const droneEntry = droneCamMid.clone().add(new THREE.Vector3(0.46, 0.24, 0.18));
      const droneExit = droneCamMid.clone().add(new THREE.Vector3(-0.38, 0.04, 0.34));

      // Completely unobstructed center-aisle orbit around the Neural Machine (table was moved to +1.45, +0.65!)
      const sideHover1 = new THREE.Vector3(-0.42, 1.06, 0.15);
      const sideHover2 = new THREE.Vector3(-1.05, 0.96, 1.38);

      // Final hero angle: opposite the Desk + Big Arched Window, looking gently up across machine -> desk -> window -> rafters
      const finalCam = new THREE.Vector3(mp.x - 0.47, mp.y - 0.06, mp.z + 1.33);
      const finalLook = new THREE.Vector3(mp.x + 0.14, mp.y + 0.16, mp.z - 0.28);

      const posCurve = new THREE.CatmullRomCurve3([
        raftersStart,
        raftersGlide,
        droneEntry,
        droneCamMid,
        droneExit,
        sideHover1,
        sideHover2,
        finalCam
      ], false, 'centripetal', 0.5);

      const lookRafters = ceilTarget.clone().lerp(droneCenter, 0.35);
      const lookCurve = new THREE.CatmullRomCurve3([
        lookRafters,
        lookRafters.clone().lerp(droneCenter, 0.60),
        droneCenter.clone(),
        droneCenter.clone(),
        droneCenter.clone().lerp(mp, 0.45),
        mp.clone().add(new THREE.Vector3(0, 0.06, 0)),
        mp.clone().add(new THREE.Vector3(0.06, 0.12, -0.10)),
        finalLook
      ], false, 'centripetal', 0.5);

      return { startCam: raftersStart, startLook: lookRafters, posCurve, lookCurve, finalLook, mp };
    }
  _startMachineBoot() {
    const main = this.mainApp;
    if (!main.app || !main.app.THREE || !main.meshes) return;
    this._finishBoot(true);

    const dims = main._lastFrameDims || main._getFrameDims();
    const minY = dims ? dims.minY : -1.0;
    const maxY = dims ? dims.maxY : 1.0;
    const spanY = Math.max(0.2, maxY - minY);

    if (main.bulbInstances) {
      for (const b of main.bulbInstances) {
        b.isOn = false;
        b.autoLit = false;
        if (b.coreMesh && b.coreMesh.material) b.coreMesh.material.emissiveIntensity = 0;
        if (b.glassMesh && b.glassMesh.material) b.glassMesh.material.emissiveIntensity = 0;
        if (b.glowMesh && b.glowMesh.material) b.glowMesh.material.opacity = 0;
      }
    }

    const entries = [];
    for (let i = 0; i < main.meshes.length; i++) {
      const m = main.meshes[i];
      const home = m.position.clone();
      const targetS = m.userData.targetStrength !== undefined ? m.userData.targetStrength : (m.userData.strength || 0.5);
      const normY = Math.max(0, Math.min(1, (home.y - minY) / spanY));
      // Neurons begin poofing upward from the base right as the orbit brings the dark machine into view
      const delay = 6.55 + normY * 2.25 + Math.random() * 0.55;
      const dur = 1.05 + Math.random() * 0.40;

      m.userData._homePos = home;
      m.userData._bootScale = 0.008;
      m.position.set(home.x * 0.72, minY - 0.05, home.z * 0.72);
      m.scale.setScalar(0.008);
      main.setNeuronWarmth(m, 0);

      entries.push({
        mesh: m,
        home,
        targetS,
        delay,
        dur,
        phase: Math.random() * Math.PI * 2,
        swirlR: 0.025 + Math.random() * 0.042,
        settled: false
      });
    }

    this.bootState = {
      active: true,
      elapsed: 0,
      flickerStart: 5.45,
      flickerEnd: 7.20,
      reservoirPulsed: false,
      allLitLocked: false,
      entries,
      minY
    };
  }

  _updateMachineBoot(dtSec) {
    const main = this.mainApp;
    const bs = this.bootState;
    if (!bs || !bs.active) return;

    bs.elapsed += dtSec;
    const t = bs.elapsed;

    // Flicker side bulbs, top LED cage, and chemistry jars awake during blackout
    if (t >= bs.flickerStart && t < bs.flickerEnd) {
      const ft = (t - bs.flickerStart) / (bs.flickerEnd - bs.flickerStart);
      if (main.bulbInstances) {
        for (let i = 0; i < main.bulbInstances.length; i++) {
          const b = main.bulbInstances[i];
          const pulse = Math.sin(t * 32.0 + i * 2.3) * Math.cos(t * 19.0 + i * 1.4);
          b.isOn = (pulse + ft * 1.35) > 0.44;
          b.autoLit = false;
        }
      }
      if (!bs.reservoirPulsed && ft > 0.35) {
        bs.reservoirPulsed = true;
        if (main.fluidReservoirs) {
          main.fluidReservoirs.trigger(true);
          main.fluidReservoirs.trigger(false);
        }
      }
      if (main.feedbackWave) {
        main.feedbackWave.emitterIsReward = Math.sin(t * 11.0) > -0.3;
        main.feedbackWave.emitterSurge = Math.max(main.feedbackWave.emitterSurge, 0.35 + ft * 0.95);
      }
    } else if (t >= bs.flickerEnd && !bs.allLitLocked) {
      bs.allLitLocked = true;
      if (main.bulbInstances) {
        for (const b of main.bulbInstances) {
          b.isOn = true;
          b.autoLit = false;
        }
      }
      if (main.feedbackWave) {
        main.feedbackWave.emitterIsReward = true;
        main.feedbackWave.emitterSurge = 1.25;
      }
      main._showEventToast('💡 Holographic Power Online — Neurons Emerging!', 'pleasure');
    }

    let allSettled = t >= bs.flickerEnd;
    let warmthChanged = false;

    for (const ent of bs.entries) {
      if (ent.settled) continue;
      if (t < ent.delay) {
        allSettled = false;
        continue;
      }

      const rawP = Math.min(1.0, (t - ent.delay) / ent.dur);
      const p = 1.0 - Math.pow(1.0 - rawP, 3);
      // Gentle poof pop near arrival
      const poof = rawP > 0.55 ? Math.sin(((rawP - 0.55) / 0.45) * Math.PI) * 0.24 : 0;

      const swirlFade = 1.0 - p;
      const sx = ent.home.x * (0.72 + 0.28 * p) + Math.cos(ent.phase + t * 4.5) * ent.swirlR * swirlFade;
      const sz = ent.home.z * (0.72 + 0.28 * p) + Math.sin(ent.phase + t * 4.5) * ent.swirlR * swirlFade;
      const startY = bs.minY - 0.05;
      const sy = startY + (ent.home.y - startY) * p;

      ent.mesh.position.set(sx, sy, sz);
      const curScale = 0.012 + (ent.targetS - 0.012) * p + poof * ent.targetS;
      ent.mesh.userData._bootScale = curScale;
      ent.mesh.scale.setScalar(curScale);

      if (rawP < 0.88) {
        if ((ent.mesh.userData.warmth || 0) < 4) {
          main.setNeuronWarmth(ent.mesh, 6.0);
          warmthChanged = true;
        }
        allSettled = false;
      } else if (rawP < 1.0) {
        main.setNeuronWarmth(ent.mesh, Math.max(0, (1.0 - rawP) * 32));
        warmthChanged = true;
        allSettled = false;
      } else {
        ent.mesh.position.copy(ent.home);
        ent.mesh.scale.setScalar(ent.targetS);
        delete ent.mesh.userData._bootScale;
        delete ent.mesh.userData._homePos;
        main.setNeuronWarmth(ent.mesh, 0);
        ent.settled = true;
        warmthChanged = true;
      }
    }

    if (warmthChanged) {
      main._applyStrengthAndOpacity();
    }

    if (allSettled) {
      this._finishBoot(false);
    }
  }

  _finishBoot(snapNeurons = true) {
    const main = this.mainApp;
    const bs = this.bootState;
    if (!bs) return;
    if (snapNeurons && Array.isArray(bs.entries)) {
      for (const ent of bs.entries) {
        if (ent.mesh) {
          ent.mesh.position.copy(ent.home);
          ent.mesh.scale.setScalar(ent.targetS);
          delete ent.mesh.userData._bootScale;
          delete ent.mesh.userData._homePos;
          main.setNeuronWarmth(ent.mesh, 0);
        }
      }
      main._applyStrengthAndOpacity();
    }
    this.bootState = null;
  }

  _updateLightingDrama(rawT) {
    const main = this.mainApp;
    let lvl = 0.58;
    if (rawT < 0.36) {
      lvl = 0.58 - (rawT / 0.36) * 0.14;
    } else if (rawT < 0.64) {
      const dt = (rawT - 0.36) / 0.28;
      if (!this.flyState.dimStarted) {
        this.flyState.dimStarted = true;
        main._showEventToast('🌑 Blackout Drop — Holographic Power Flickering On', 'info');
      }
      lvl = 0.44 * (1.0 - dt) + 0.025 * dt;
    } else if (rawT < 0.80) {
      lvl = 0.025;
    } else {
      const st = Math.min(1.0, (rawT - 0.80) / 0.18);
      const smoothSwell = st * st * (3 - 2 * st);
      if (!this.flyState.swellStarted) {
        this.flyState.swellStarted = true;
        main._showEventToast('✨ Ambient Shop Glow Returning', 'info');
      }
      lvl = 0.025 + smoothSwell * 0.195;
    }
    main.setWorkshopLightLevel(lvl);
  }

  update(dtSec) {
      if (this.bootState && this.bootState.active) {
        this._updateMachineBoot(dtSec);
      }

      const main = this.mainApp;
      const st = this.flyState;
      if (!st || !st.active || !main.app || !main.app.camera || !main.app.controls) return;

      st.elapsed += dtSec;
      const rawT = Math.min(1.0, st.elapsed / st.duration);
      this._updateLightingDrama(rawT);

      // Smooth quintic + stronger monotonic dwell as the camera glides past the Drone Cam (~0.24..0.48)
      const quintic = rawT * rawT * rawT * (rawT * (rawT * 6 - 15) + 10);
      const dwellShift = -0.055 * Math.sin(Math.PI * 2 * Math.min(1.0, Math.max(0.0, (rawT - 0.14) / 0.48)));
      const t = Math.max(0.0, Math.min(1.0, quintic + dwellShift * Math.sin(Math.PI * rawT)));

      if (!st.cameraYieldedToUser) {
        const camPos = st.posCurve.getPoint(t);
        const lookPos = st.lookCurve.getPoint(t);

        main.app.camera.position.copy(camPos);
        main.app.controls.target.copy(lookPos);
        main.app.camera.lookAt(lookPos);
      }

      if (rawT >= 1.0) {
        const userTookCamera = st.cameraYieldedToUser;
        this.cancel(true);
        main.setStudioLightsEnabled(false);
        main.setWorkshopLightLevel(0.22);
        // Turn off live Drone Cam capture once Fly-In completes to eliminate background render overhead
        main.setDroneCamEnabled(false);
        if (!userTookCamera) {
          main.app.controls.target.copy(st.finalLook || st.mp);
          main.app.controls.update();
          main._oscBlend = 0;
          main._oscPhase = 0;
          main.oscillationEnabled = true;
          main._oscLastTime = performance.now();
          if (main.hudOscBtn) {
            main.hudOscBtn.style.background = '#0f4c5c';
            main.hudOscBtn.textContent = '🌀 Wobble ON';
          }
          const chk = typeof document !== 'undefined' ? document.getElementById('ppOscToggle') : null;
          if (chk) chk.checked = true;
        }
        main.updateStatusHUD('🌀 Machine ready — All bulbs lit, Wobble ON! Click any 3D button to begin.');
        main._showEventToast('✨ Ready! Click any 3D button or Reward/Punish', 'pleasure');
      }
    }
  cancel(completed = false) {
    const main = this.mainApp;
    if (!this.flyState) return;
    if (typeof this.flyState.cleanupListeners === 'function') {
      this.flyState.cleanupListeners();
    }
    this.flyState = null;

    if (!completed) {
      this._finishBoot(true);
      if (main.bulbInstances) {
        for (const b of main.bulbInstances) {
          b.isOn = true;
          b.autoLit = false;
        }
      }
      main.updateStatusHUD('Fly-In stopped — Machine ready.');
    }

    if (main.app && main.app.controls) {
      main.app.controls.enabled = true;
      main.app.controls.update();
    }
    if (main.hudFlyInBtn) {
      main.hudFlyInBtn.textContent = '🎬 Fly-In';
      main.hudFlyInBtn.style.background = '#1f2937';
    }
  }

  destroy() {
    this.cancel(true);
    this._finishBoot(false);
  }
}

globalThis.WorkshopFlyIn = WorkshopFlyIn;
if (typeof module !== "undefined" && module.exports) module.exports = WorkshopFlyIn;