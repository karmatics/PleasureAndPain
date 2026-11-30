class DJController3D {
  constructor(app, bus) {
    this.app = app;
    this.bus = bus;
    this.THREE = app.THREE;
    this.group = new this.THREE.Group();
    this.group.name = 'DJController3D';
    this.standGroup = new this.THREE.Group();
    this.deckGroup = new this.THREE.Group();
    this.group.add(this.standGroup, this.deckGroup);

    this.state = {
      jogLeft: 0,
      jogRight: 0,
      crossfader: 0.5,
      faderLeft: 0.72,
      faderRight: 0.72,
      faderTempo: 0.35,
      knob1: 0.5,
      knob2: 0.5,
      knob3: 0.5,
      knob4: 0.5
    };
    this._jogVelL = 0;
    this._jogVelR = 0;
    this._padFlashes = {};
    this._controlsMap = {};
    this._interactiveMeshes = [];
    this._dragInfo = null;
    this._hoveredControl = null;

    this._build();
  }

  _makePlatterTexture(THREE, accentCss) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f131a';
    ctx.fillRect(0, 0, 256, 256);

    for (let r = 28; r < 116; r += 8) {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.stroke();

    // Bright strobe indicator spoke so spin is unmistakable
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(124, 16, 8, 92);
    ctx.fillStyle = accentCss;
    ctx.beginPath();
    ctx.arc(128, 128, 26, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  _build() {
      const THREE = this.THREE;
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x151922, roughness: 0.42, metalness: 0.65 });
      const plateMat = new THREE.MeshStandardMaterial({ color: 0x1f2633, roughness: 0.32, metalness: 0.72 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.88 });
      const standMat = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.55, metalness: 0.70 });

      const tag = (mesh, controlId, kind, label) => {
        mesh.userData.djControlId = controlId;
        mesh.userData.djControlKind = kind;
        mesh.userData.djControlLabel = label;
        this._interactiveMeshes.push(mesh);
        return mesh;
      };

      const legGeo = new THREE.CylinderGeometry(0.018, 0.020, 0.94, 10);
      [-0.24, 0.24].forEach((lx) => {
        const l1 = new THREE.Mesh(legGeo, standMat);
        l1.position.set(lx, 0.39, 0);
        l1.rotation.x = 0.52;
        const l2 = new THREE.Mesh(legGeo, standMat);
        l2.position.set(lx, 0.39, 0);
        l2.rotation.x = -0.52;
        this.standGroup.add(l1, l2);
      });
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.52, 10), chromeMat);
      crossbar.rotation.z = Math.PI * 0.5;
      crossbar.position.set(0, 0.39, 0);
      this.standGroup.add(crossbar);

      const deck = this.deckGroup;
      deck.position.set(0, 0.78, 0);
      deck.rotation.x = 0.14;

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.052, 0.38), bodyMat);
      const topFace = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.008, 0.35), plateMat);
      topFace.position.y = 0.028;
      deck.add(chassis, topFace);

      // Center OLED Telemetry Display
      const dispMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.155, 0.042),
        new THREE.MeshBasicMaterial({ map: this._updateDisplay('DJ MIDI DECK', 'DRAG OR USE MIDI') })
      );
      dispMesh.rotation.x = -Math.PI * 0.5;
      dispMesh.position.set(0, 0.034, -0.145);
      deck.add(dispMesh);

      const stripL = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.016, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x00f2fe, emissive: 0x00c8e0, emissiveIntensity: 0.9 })
      );
      stripL.position.set(-0.342, 0.005, 0);
      const stripR = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.016, 0.36),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.9 })
      );
      stripR.position.set(0.342, 0.005, 0);
      deck.add(stripL, stripR);

      const makeJog = (cx, cz, id, accentHex, accentCss) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.095, 0.006, 10, 32),
          new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.85 })
        );
        ring.rotation.x = Math.PI * 0.5;
        ring.position.set(cx, 0.034, cz);
        deck.add(ring);

        const platter = new THREE.Group();
        platter.position.set(cx, 0.039, cz);
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088, 0.092, 0.014, 28),
          new THREE.MeshStandardMaterial({ map: this._makePlatterTexture(THREE, accentCss), roughness: 0.25, metalness: 0.55 })
        );
        tag(disc, id, 'jog', id === 'jogLeft' ? 'Left Jog Wheel' : 'Right Jog Wheel');
        platter.add(disc);
        deck.add(platter);
        this._controlsMap[id] = platter;
      };
      makeJog(-0.20, -0.02, 'jogLeft', 0x00f2fe, '#00f2fe');
      makeJog(0.20, -0.02, 'jogRight', 0xf43f5e, '#f43f5e');

      const cfSlot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.004, 0.014), new THREE.MeshBasicMaterial({ color: 0x090d14 }));
      cfSlot.position.set(0, 0.033, 0.13);
      deck.add(cfSlot);
      const cfCap = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.020, 0.032), chromeMat);
      cfCap.position.set(0, 0.042, 0.13);
      tag(cfCap, 'crossfader', 'hslider', 'Crossfader');
      deck.add(cfCap);
      this._controlsMap.crossfader = cfCap;

      const makeVFader = (fx, fz, id, label, accentHex = 0x38bdf8) => {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.105), new THREE.MeshBasicMaterial({ color: 0x090d14 }));
        slot.position.set(fx, 0.033, fz);
        deck.add(slot);
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(0.028, 0.018, 0.018),
          new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.35, roughness: 0.3 })
        );
        cap.position.set(fx, 0.041, fz);
        cap.userData.baseZ = fz;
        tag(cap, id, 'vslider', label);
        deck.add(cap);
        this._controlsMap[id] = cap;
      };
      makeVFader(-0.045, 0.02, 'faderLeft', 'Channel A Fader', 0x38bdf8);
      makeVFader(0.045, 0.02, 'faderRight', 'Channel B Fader', 0xf43f5e);
      makeVFader(0.305, -0.01, 'faderTempo', 'Tempo / Speed Fader', 0xfbbf24);

      const knobPositions = [
        [-0.045, -0.10, 'knob1', 'Filter / EQ 1'],
        [0.045, -0.10, 'knob2', 'Filter / EQ 2'],
        [0.0, -0.035, 'knob3', 'Master Gain'],
        [-0.305, -0.09, 'knob4', 'Camera Orbit Knob']
      ];
      knobPositions.forEach(([kx, kz, id, lbl]) => {
        const kGrp = new THREE.Group();
        kGrp.position.set(kx, 0.034, kz);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.022, 16), bodyMat);
        cyl.position.y = 0.011;
        const tick = new THREE.Mesh(
          new THREE.BoxGeometry(0.004, 0.006, 0.014),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.9 })
        );
        tick.position.set(0, 0.022, -0.007);
        tag(cyl, id, 'knob', lbl);
        tag(tick, id, 'knob', lbl);
        kGrp.add(cyl, tick);
        deck.add(kGrp);
        this._controlsMap[id] = kGrp;
      });

      const padSpecs = [
        { id: 'pad1', x: -0.27, z: 0.105, col: 0x10b981, lbl: 'Pad 1: Pleasure' },
        { id: 'pad2', x: -0.22, z: 0.105, col: 0xef4444, lbl: 'Pad 2: Pain' },
        { id: 'pad3', x: -0.17, z: 0.105, col: 0xf59e0b, lbl: 'Pad 3: Fire Signal' },
        { id: 'pad4', x: -0.12, z: 0.105, col: 0x38bdf8, lbl: 'Pad 4' },
        { id: 'pad5', x: 0.12, z: 0.105, col: 0xa855f7, lbl: 'Pad 5: Gears Motor' },
        { id: 'pad6', x: 0.17, z: 0.105, col: 0x22d3ee, lbl: 'Pad 6: Tesla Burst' },
        { id: 'pad7', x: 0.22, z: 0.105, col: 0xf472b6, lbl: 'Pad 7: Morph Teacup' },
        { id: 'pad8', x: 0.27, z: 0.105, col: 0xfacc15, lbl: 'Pad 8: Human Model' }
      ];
      padSpecs.forEach((ps) => {
        const mat = new THREE.MeshStandardMaterial({
          color: ps.col,
          emissive: ps.col,
          emissiveIntensity: 0.45,
          roughness: 0.25
        });
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.038), mat);
        pad.position.set(ps.x, 0.035, ps.z);
        pad.userData.restY = 0.035;
        tag(pad, ps.id, 'pad', ps.lbl);
        deck.add(pad);
        this._controlsMap[ps.id] = pad;
      });

      this.applyStandMode(true);
      this._syncVisuals();
    }
  applyStandMode(useStand) {
    if (!this.standGroup || !this.deckGroup) return;
    this.standGroup.visible = Boolean(useStand);
    this.deckGroup.position.y = useStand ? 0.78 : 0.026;
    this.deckGroup.rotation.x = useStand ? 0.14 : 0.05;
    this.group.updateMatrixWorld(true);
  }

  setControlValue(controlId, value, delta = 0) {
      if (controlId === 'jogLeft') {
        this.state.jogLeft += delta || value;
        this._jogVelL = (delta || value) * 6.0;
        this._updateDisplay('JOG LEFT // GEARS', `SCRUB ${(delta || value).toFixed(2)} rad`);
      } else if (controlId === 'jogRight') {
        this.state.jogRight += delta || value;
        this._jogVelR = (delta || value) * 6.0;
        this._updateDisplay('JOG RIGHT // BRAIN', `SPIN ${(delta || value).toFixed(2)} rad`);
      } else if (controlId.startsWith('pad')) {
        this._padFlashes[controlId] = 1.0;
        const mesh = this._controlsMap[controlId];
        if (mesh) {
          mesh.position.y = mesh.userData.restY - 0.005;
          setTimeout(() => { if (mesh) mesh.position.y = mesh.userData.restY; }, 140);
          this._updateDisplay(mesh.userData.djControlLabel || controlId.toUpperCase(), 'TRIGGERED');
        }
      } else if (controlId in this.state) {
        this.state[controlId] = Math.max(0, Math.min(1, Number(value)));
        const pct = Math.round(this.state[controlId] * 100);
        this._updateDisplay(controlId.toUpperCase(), `VALUE: ${pct}%`);
      }
      this._syncVisuals();
    }
  _syncVisuals() {
    if (this._controlsMap.jogLeft) this._controlsMap.jogLeft.rotation.y = this.state.jogLeft;
    if (this._controlsMap.jogRight) this._controlsMap.jogRight.rotation.y = this.state.jogRight;
    if (this._controlsMap.crossfader) {
      this._controlsMap.crossfader.position.x = (this.state.crossfader - 0.5) * 0.11;
    }
    ['faderLeft', 'faderRight', 'faderTempo'].forEach((id) => {
      const m = this._controlsMap[id];
      if (m) m.position.z = m.userData.baseZ + (0.5 - this.state[id]) * 0.085;
    });
    ['knob1', 'knob2', 'knob3', 'knob4'].forEach((id) => {
      const k = this._controlsMap[id];
      if (k) k.rotation.y = (0.5 - this.state[id]) * 4.4;
    });
  }

  handlePointerDown(mesh, clientX, clientY) {
    if (!mesh || !mesh.userData?.djControlId) return false;
    const id = mesh.userData.djControlId;
    const kind = mesh.userData.djControlKind;

    if (kind === 'pad') {
      this.setControlValue(id, 1);
      this.bus?.emitSignal('dj_controller_3d', id, 1, 0);
      return { drag: false };
    }

    this._dragInfo = {
      id,
      kind,
      startX: clientX,
      startY: clientY,
      lastX: clientX,
      lastY: clientY,
      startVal: this.state[id] ?? 0.5
    };
    return { drag: true };
  }

  handlePointerMove(clientX, clientY) {
    if (!this._dragInfo) return false;
    const d = this._dragInfo;
    const dx = clientX - d.lastX;
    const dy = clientY - d.lastY;
    d.lastX = clientX;
    d.lastY = clientY;

    if (d.kind === 'jog') {
      const delta = (dx - dy * 0.4) * 0.025;
      if (Math.abs(delta) > 0.0001) {
        this.setControlValue(d.id, 0, delta);
        this.bus?.emitSignal('dj_controller_3d', d.id, delta, delta);
      }
    } else if (d.kind === 'hslider') {
      const next = Math.max(0, Math.min(1, d.startVal + (clientX - d.startX) / 110));
      this.setControlValue(d.id, next);
      this.bus?.emitSignal('dj_controller_3d', d.id, next, 0);
    } else if (d.kind === 'vslider' || d.kind === 'knob') {
      const next = Math.max(0, Math.min(1, d.startVal - (clientY - d.startY) / 110));
      this.setControlValue(d.id, next);
      this.bus?.emitSignal('dj_controller_3d', d.id, next, 0);
    }
    return true;
  }

  handlePointerUp() {
    if (!this._dragInfo) return false;
    this._dragInfo = null;
    return true;
  }

  update(dtSec) {
    Object.keys(this._padFlashes).forEach((pid) => {
      this._padFlashes[pid] = Math.max(0, this._padFlashes[pid] - dtSec * 3.5);
      const pad = this._controlsMap[pid];
      if (pad?.material) {
        pad.material.emissiveIntensity = 0.45 + this._padFlashes[pid] * 2.2;
      }
    });
    if (Math.abs(this._jogVelL) > 0.01) this._jogVelL *= Math.exp(-5 * dtSec);
    if (Math.abs(this._jogVelR) > 0.01) this._jogVelR *= Math.exp(-5 * dtSec);
  }

  dispose() {
    if (this.group) {
      if (this.group.parent) this.group.parent.remove(this.group);
      this.group.traverse((c) => {
        c.geometry?.dispose?.();
        if (c.material) {
          c.material.map?.dispose?.();
          c.material.dispose?.();
        }
      });
    }
    this._interactiveMeshes = [];
    this._controlsMap = {};
  }

  _makeDisplayTexture(line1 = 'DJ MIDI READY', line2 = 'OPERATE JOGS / FADERS / PADS') {
      if (!this._dispCanvas) {
        this._dispCanvas = document.createElement('canvas');
        this._dispCanvas.width = 512;
        this._dispCanvas.height = 128;
        this._dispTex = new this.THREE.CanvasTexture(this._dispCanvas);
      }
      const ctx = this._dispCanvas.getContext('2d');
      ctx.fillStyle = '#041218';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 504, 120);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(line1).slice(0, 30), 256, 48);
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '20px monospace';
      ctx.fillText(String(line2).slice(0, 34), 256, 92);
      this._dispTex.needsUpdate = true;
      return this._dispTex;
    }
}

class WorkshopPluginBus {
  constructor(app, hostApp) {
    this.app = app;
    this.hostApp = hostApp;
    this.THREE = app.THREE;
    this.plugins = new Map();
    this.djController = null;
    this.dialog = null;
    this.refs = {};

    this._storageKey = 'luno_plugin_bus_v1';
    this._saved = this._loadState();
    this.showPatchCables = this._saved.showPatchCables !== false;
    this.routes = Array.isArray(this._saved.routes) && this._saved.routes.length > 0
      ? this._saved.routes
      : this._defaultRoutes();
    this.midiLearnRouteIndex = -1;

    this._cableGroup = new this.THREE.Group();
    this._cableGroup.name = 'WorkshopPatchCables3D';
    this._cableGroup.raycast = () => {};
    this._cables = [];
    this._signalActivity = {};
    this._cableRebuildTimer = 0;

    if (this.app?.scene) {
      this.app.scene.add(this._cableGroup);
    }

    this._installPointerHandlers();
    this._registerCorePlugins();

    if (this._saved.djEnabled) {
      this.mountDJController(this._saved.djSocket || 'dj_floor_station');
    }
  }

  _defaultRoutes() {
    return [
      { source: 'dj_controller_3d', control: 'jogLeft', midiCode: 'cc:16', target: 'gears.scrub', label: 'Left Jog → Scrub Hypoid Gears' },
      { source: 'dj_controller_3d', control: 'jogRight', midiCode: 'cc:17', target: 'neural.turntableScrub', label: 'Right Jog → Spin Neural Machine' },
      { source: 'dj_controller_3d', control: 'faderTempo', midiCode: 'cc:20', target: 'gears.speed', label: 'Tempo Fader → Gears Speed' },
      { source: 'dj_controller_3d', control: 'crossfader', midiCode: 'cc:8', target: 'workshop.lightLevel', label: 'Crossfader → Room Lighting' },
      { source: 'dj_controller_3d', control: 'knob4', midiCode: 'cc:21', target: 'camera.orbitYaw', label: 'Knob 4 → Camera Orbit' },
      { source: 'dj_controller_3d', control: 'pad1', midiCode: 'note:36', target: 'neural.reward', label: 'Pad 1 → Pleasure 👍' },
      { source: 'dj_controller_3d', control: 'pad2', midiCode: 'note:37', target: 'neural.punish', label: 'Pad 2 → Pain 👎' },
      { source: 'dj_controller_3d', control: 'pad3', midiCode: 'note:38', target: 'neural.fire', label: 'Pad 3 → Fire Signal ⚡' },
      { source: 'dj_controller_3d', control: 'pad5', midiCode: 'note:40', target: 'gears.toggleMotor', label: 'Pad 5 → Gears Motor On/Off' },
      { source: 'dj_controller_3d', control: 'pad6', midiCode: 'note:41', target: 'workshop.teslaBurst', label: 'Pad 6 → Tesla Overdrive ⚡' },
      { source: 'dj_controller_3d', control: 'pad7', midiCode: 'note:42', target: 'teacup.morph', label: 'Pad 7 → Morph Teacups ☕' },
      { source: 'dj_controller_3d', control: 'pad8', midiCode: 'note:43', target: 'human.poseWave', label: 'Pad 8 → Human Model Wave' }
    ];
  }

  _loadState() {
    try {
      const raw = localStorage.getItem(this._storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  _saveState() {
      let djPose = null;
      if (this.djController?.group) {
        const g = this.djController.group;
        djPose = {
          position: [g.position.x, g.position.y, g.position.z],
          rotationY: g.rotation.y,
          scale: g.scale.x,
          useStand: Boolean(this.djController.standGroup?.visible)
        };
      }
      try {
        localStorage.setItem(this._storageKey, JSON.stringify({
          djEnabled: Boolean(this.djController),
          djSocket: this._djSocket || 'dj_floor_station',
          djCustomPose: this._djCustomPose || djPose,
          showPatchCables: this.showPatchCables,
          routes: this.routes
        }));
      } catch (e) {}
    }
  _getMachineApp() {
    if (!this.hostApp) return null;
    if (this.hostApp.gridWalker || this.hostApp.autoTrainer) return this.hostApp;
    return this.hostApp._embeddedMachine || null;
  }

  _getWorkshopScene() {
    return this.hostApp?.workshopScene || this._getMachineApp()?.workshopScene || null;
  }

  _getGearsExhibit() {
    return this.hostApp?.gearsExhibit || this.hostApp?._gearsExhibit || this._getMachineApp()?.gearsExhibit || null;
  }

  getSockets() {
    const ws = this._getWorkshopScene();
    if (ws && typeof ws.getMountSockets === 'function') {
      return ws.getMountSockets();
    }
    return {
      dj_floor_station: { label: 'DJ Floor Station', pos: [-0.65, 0.0, -0.10], rotY: -0.45, useStand: true },
      operator_desk: { label: 'Operator Desk', pos: [0.05, 0.895, -1.78], rotY: 0.0, useStand: false },
      synth_desk: { label: 'Synth Desk', pos: [-2.25, 0.768, 2.34], rotY: 0.15, useStand: false },
      console_stand: { label: 'Console Stand', pos: [-0.52, 0.0, 1.56], rotY: -0.58, useStand: true },
      gears_plinth: { label: 'Gears Exhibit Plinth', pos: [1.64, 0.88, 0.46], rotY: 0.72, useStand: false },
      floor_stage_center: { label: 'Center Stage (Human / Hero)', pos: [0.25, 0.0, 0.25], rotY: -0.25, useStand: false }
    };
  }

  _registerCorePlugins() {
      const machine = this._getMachineApp();
      const ensureEntry = (id, name, category, mountSocket, obj) => {
        if (!obj) return;
        const cur = this.plugins.get(id);
        if (cur && cur._objRef === obj) return;
        this.registerPlugin({
          id,
          name,
          category,
          mountSocket,
          _objRef: obj,
          getObject3D: () => obj
        });
      };

      ensureEntry('neural_machine', '🧠 Pleasure & Pain Network', 'neural', 'floor_rig', machine?.machineRoot);
      ensureEntry('gears_exhibit', '⚙ Hypoid Gears Exhibit', 'exhibit', 'gears_plinth', this._getGearsExhibit()?.mountGroup);
      ensureEntry('analog_console_3d', '🎛 3D Analog Console', 'controller', 'console_stand', machine?.analogConsole?.group);
    }
  registerPlugin(plugin) {
    if (!plugin || !plugin.id) return plugin;
    this.plugins.set(plugin.id, plugin);

    // Also register with PropStudio so any Lego plugin can be dragged, rotated, scaled, and flown to!
    const ps = this.hostApp?.propStudio || this.hostApp?._propStudio || this._getMachineApp()?.propStudio;
    if (ps && typeof ps.registerAdapter === 'function') {
      ps.registerAdapter({
        id: plugin.id,
        name: plugin.name || plugin.id,
        kind: plugin.kind || 'subapp',
        role: plugin.category || 'world_prop',
        getObject3D: () => plugin.getObject3D?.() || null,
        onTransformChanged: () => {
          plugin.getObject3D?.()?.updateMatrixWorld(true);
          this._rebuildCables();
        },
        onActivate: () => plugin.onActivate?.() || this.openDialog(),
        getCameraFocusPose: plugin.getCameraFocusPose
      });
    }
    this._rebuildCables();
    this._syncDialog();
    return plugin;
  }

  unregisterPlugin(id) {
    this.plugins.delete(id);
    const ps = this.hostApp?.propStudio || this.hostApp?._propStudio || this._getMachineApp()?.propStudio;
    ps?.unregisterAdapter?.(id);
    this._rebuildCables();
    this._syncDialog();
  }

  mountDJController(socketId = 'dj_floor_station') {
      if (!this.djController) {
        this.djController = new DJController3D(this.app, this);
        this.app.scene.add(this.djController.group);
      }

      const savedCustom = this._saved?.djCustomPose;
      if (savedCustom && Array.isArray(savedCustom.position) && socketId === (this._saved.djSocket || 'dj_floor_station')) {
        this.djController.applyStandMode(savedCustom.useStand !== false);
        this.djController.group.position.set(...savedCustom.position);
        this.djController.group.rotation.set(0, savedCustom.rotationY ?? 0, 0);
        this.djController.group.scale.setScalar(savedCustom.scale ?? 1.0);
        this.djController.group.updateMatrixWorld(true);
        this._djSocket = socketId;
      } else {
        this._djCustomPose = null;
        this.movePluginToSocket('dj_controller_3d', socketId);
        this._djSocket = socketId;
      }

      this.registerPlugin({
        id: 'dj_controller_3d',
        name: '🎧 3D DJ MIDI Controller',
        category: 'controller',
        mountSocket: socketId,
        getObject3D: () => this.djController?.group || null,
        onActivate: () => this.openDialog(),
        getCameraFocusPose: () => {
          const obj = this.djController?.group;
          if (!obj) return null;
          const p = new this.THREE.Vector3();
          obj.getWorldPosition(p);
          const h = this.djController.standGroup?.visible ? 0.78 : 0.05;
          return { camPos: [p.x + 0.15, p.y + h + 0.62, p.z + 0.78], lookPos: [p.x, p.y + h, p.z] };
        }
      });

      this._saveState();
      this.hostApp?._showEventToast?.(`🎧 DJ MIDI Controller plugged into ${socketId}`, 'pleasure');
      return this.djController;
    }
  unmountDJController() {
    if (!this.djController) return;
    this.djController.dispose();
    this.djController = null;
    this.unregisterPlugin('dj_controller_3d');
    this._saveState();
    this.hostApp?._showEventToast?.('🎧 DJ Controller unplugged', 'info');
  }

  movePluginToSocket(pluginId, socketId) {
      const sockets = this.getSockets();
      const spec = sockets[socketId];
      if (!spec) return false;

      if (pluginId === 'dj_controller_3d' && this.djController) {
        this._djSocket = socketId;
        this._djCustomPose = null;
        this.djController.applyStandMode(Boolean(spec.useStand));
        this.djController.group.position.set(...spec.pos);
        this.djController.group.rotation.set(0, spec.rotY || 0, 0);
        this.djController.group.scale.setScalar(1.0);
        this.djController.group.updateMatrixWorld(true);
        const p = this.plugins.get(pluginId);
        if (p) p.mountSocket = socketId;
        this._saveState();
        this._rebuildCables();
        return true;
      }

      const plugin = this.plugins.get(pluginId);
      const obj = plugin?.getObject3D?.();
      if (obj) {
        obj.position.set(...spec.pos);
        obj.rotation.set(0, spec.rotY || 0, 0);
        obj.updateMatrixWorld(true);
        plugin.mountSocket = socketId;
        this._rebuildCables();
        return true;
      }
      return false;
    }
  async loadPluginFromUrl(scriptUrl, socketId = 'floor_stage_center') {
    if (!scriptUrl) return null;
    const resolved = this.hostApp?._resolveCrossAppUrl ? this.hostApp._resolveCrossAppUrl(scriptUrl) : scriptUrl;
    const beforeKeys = new Set(Object.keys(globalThis));

    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = resolved;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load plugin: ' + resolved));
      document.head.appendChild(s);
    });

    const newKeys = Object.keys(globalThis).filter((k) => !beforeKeys.has(k));
    const sockets = this.getSockets();
    const spec = sockets[socketId] || { pos: [0.25, 0.0, 0.25], rotY: 0 };

    for (const k of newKeys) {
      const Cls = globalThis[k];
      if (typeof Cls === 'function' && (typeof Cls.mountInto === 'function' || typeof Cls.prototype?.mountInto === 'function')) {
        const inst = typeof Cls.mountInto === 'function'
          ? Cls.mountInto(this.THREE, this.app.scene, { position: spec.pos, rotY: spec.rotY, env: this.hostApp?.env })
          : new Cls().mountInto(this.THREE, this.app.scene, { position: spec.pos, rotY: spec.rotY, env: this.hostApp?.env });

        const obj = inst?.getObject3D?.() || inst?.group || inst?.rootGroup || inst;
        const pid = `ext_${k}_${Date.now().toString(36)}`;
        this.registerPlugin({
          id: pid,
          name: `🧩 ${k}`,
          category: /human|avatar|character|body/i.test(k) ? 'character' : 'exhibit',
          mountSocket: socketId,
          instance: inst,
          getObject3D: () => obj,
          onActivate: () => inst?.openControlsDialog?.(this.hostApp?.env),
          onSignal: (targetAction, value, delta) => inst?.handlePluginSignal?.(targetAction, value, delta)
        });
        this.hostApp?._showEventToast?.(`🧩 Plugged in ${k} onto ${socketId}!`, 'pleasure');
        return pid;
      }
    }
    this.hostApp?._showEventToast?.('Loaded script (awaiting mountInto API).', 'info');
    return null;
  }

  handleMidiMessage(msg) {
    const data = msg?.data;
    if (!data || data.length < 2) return false;
    const status = data[0] & 0xf0;
    const d1 = data[1];
    const d2 = data.length > 2 ? data[2] : 0;
    const isNoteOn = status === 0x90 && d2 > 0;
    const isCC = status === 0xb0;
    if (!isNoteOn && !isCC) return false;

    const codeKey = isNoteOn ? `note:${d1}` : `cc:${d1}`;

    if (this.midiLearnRouteIndex >= 0 && this.midiLearnRouteIndex < this.routes.length) {
      const route = this.routes[this.midiLearnRouteIndex];
      route.midiCode = codeKey;
      this.midiLearnRouteIndex = -1;
      this._saveState();
      this._syncDialog();
      this.hostApp?._showEventToast?.(`🎹 Bound ${codeKey} → ${route.target}`, 'pleasure');
      return true;
    }

    let handled = false;
    for (const r of this.routes) {
      if (r.midiCode !== codeKey) continue;
      if (isCC) {
        const isRelJog = r.target.endsWith('scrub') || r.target.endsWith('Scrub') || r.control.startsWith('jog');
        if (isRelJog) {
          const delta = d2 > 64 ? -(128 - d2) * 0.06 : (d2 === 0 ? 0 : d2 * 0.06);
          this.djController?.setControlValue(r.control, 0, delta);
          this._dispatchTarget(r.target, delta, delta, r.control);
        } else {
          const norm = d2 / 127;
          this.djController?.setControlValue(r.control, norm);
          this._dispatchTarget(r.target, norm, 0, r.control);
        }
      } else if (isNoteOn) {
        this.djController?.setControlValue(r.control, 1);
        this._dispatchTarget(r.target, 1, 0, r.control);
      }
      handled = true;
    }
    return handled;
  }

  emitSignal(sourceId, controlId, value, delta = 0) {
    for (const r of this.routes) {
      if (r.source === sourceId && r.control === controlId) {
        this._dispatchTarget(r.target, value, delta, controlId);
      }
    }
  }

  _dispatchTarget(target, value, delta = 0, controlId = '') {
      this._signalActivity[target] = 1.0;
      const machine = this._getMachineApp();
      const wsScene = this._getWorkshopScene();
      const gears = this._getGearsExhibit();

      if (target === 'gears.scrub' && gears) {
        gears.scrub?.(delta);
      } else if (target === 'gears.speed' && gears) {
        gears.setSpeed?.(Math.max(0, Math.min(1.5, value * 1.5)));
      } else if (target === 'gears.toggleMotor' && gears) {
        const on = gears.setMotorEnabled(!gears.motorEnabled);
        this.hostApp?._showEventToast?.(on ? '⚙ Gears Motor: ON' : '⏹ Gears Motor: OFF', on ? 'pleasure' : 'info');
      } else if (target === 'neural.turntableScrub' && machine?.machineRoot) {
        machine.machineRoot.rotation.y += delta * 0.35;
      } else if (target === 'neural.reward' && machine) {
        machine.rewardPunish(true, { origin: 'user_dj' });
      } else if (target === 'neural.punish' && machine) {
        machine.rewardPunish(false, { origin: 'user_dj' });
      } else if (target === 'neural.fire' && machine) {
        machine.triggerHighlightSequence();
      } else if (target === 'workshop.lightLevel') {
        const lv = Math.max(0, Math.min(1.5, value * 1.5));
        if (this.hostApp?.setWorkshopLightLevel) {
          if (this.hostApp._workshopSettings) {
            this.hostApp._workshopSettings.lightLevel = lv;
            this.hostApp._saveSettings?.();
          }
          this.hostApp.setWorkshopLightLevel(lv);
        } else {
          machine?.setWorkshopLightLevel?.(lv);
        }
      } else if (target === 'workshop.teslaBurst') {
        if (wsScene?.triggerTeslaBurst) wsScene.triggerTeslaBurst(4.5);
        else machine?.triggerTeslaBurst?.(4.5);
      } else if (target === 'camera.orbitYaw' && this.app?.camera && this.app?.controls) {
        const prev = this._lastCamKnobVal !== undefined ? this._lastCamKnobVal : value;
        this._lastCamKnobVal = value;
        const yawDelta = (value - prev) * Math.PI * 1.6;
        if (Math.abs(yawDelta) > 0.0002) {
          const offset = this.app.camera.position.clone().sub(this.app.controls.target);
          offset.applyAxisAngle(new this.THREE.Vector3(0, 1, 0), yawDelta);
          this.app.camera.position.copy(this.app.controls.target).add(offset);
          this.app.controls.update();
        }
      } else if (target === 'teacup.morph' && wsScene?.teacups?.length) {
        const cup = wsScene.teacups[Math.floor(Math.random() * wsScene.teacups.length)];
        const palette = ['#b91c1c', '#0f766e', '#d97706', '#2563eb', '#9333ea'];
        cup?.setParams({
          cupSquareness: Math.random() * 0.8,
          handleStretch: 0.4 + Math.random() * 0.7,
          color: palette[Math.floor(Math.random() * palette.length)],
          steamIntensity: 1.15
        });
      } else if (target.startsWith('human.')) {
        let fired = false;
        for (const p of this.plugins.values()) {
          if (p.category === 'character' && typeof p.onSignal === 'function') {
            p.onSignal(target, value, delta, controlId);
            fired = true;
          }
        }
        if (!fired) {
          this.hostApp?._showEventToast?.(`🧍 Signal "${target}" ready — plug in Human Model on Center Stage!`, 'info');
        }
      }
    }

  _installPointerHandlers() {
      const dom = this.app?.renderer?.domElement;
      if (!dom) return;
      const rc = new this.THREE.Raycaster();
      const getNDC = (ev) => {
        const rect = dom.getBoundingClientRect();
        return new this.THREE.Vector2(
          ((ev.clientX - rect.left) / rect.width) * 2 - 1,
          -((ev.clientY - rect.top) / rect.height) * 2 + 1
        );
      };

      const onDown = (e) => {
        if (e.button !== 0 || !this.djController) return;
        const ps = this.hostApp?.propStudio || this.hostApp?._propStudio || this._getMachineApp()?.propStudio;
        if (ps && ps.editMode !== 'off') return;

        rc.setFromCamera(getNDC(e), this.app.camera);
        const hits = rc.intersectObjects(this.djController._interactiveMeshes, false);
        if (hits.length > 0) {
          const res = this.djController.handlePointerDown(hits[0].object, e.clientX, e.clientY);
          if (res && res.drag && this.app.controls) {
            this.app.controls.enabled = false;
          }
          e.stopImmediatePropagation();
        }
      };

      const onMove = (e) => {
        if (this.djController?._dragInfo) {
          this.djController.handlePointerMove(e.clientX, e.clientY);
          return;
        }
        if (!this.djController) return;
        const ps = this.hostApp?.propStudio || this.hostApp?._propStudio || this._getMachineApp()?.propStudio;
        if (ps && ps.editMode !== 'off') return;

        rc.setFromCamera(getNDC(e), this.app.camera);
        const hits = rc.intersectObjects(this.djController._interactiveMeshes, false);
        const hitMesh = hits.length > 0 ? hits[0].object : null;
        if (hitMesh !== this._hoveredDjMesh) {
          if (this._hoveredDjMesh?.material?.emissiveIntensity !== undefined) {
            this._hoveredDjMesh.material.emissiveIntensity = Math.min(0.48, this._hoveredDjMesh.material.emissiveIntensity);
          }
          this._hoveredDjMesh = hitMesh;
          if (hitMesh) {
            dom.style.cursor = 'pointer';
            if (hitMesh.userData?.djControlLabel) {
              this.djController._updateDisplay('HOVER CONTROL', hitMesh.userData.djControlLabel);
            }
          } else {
            dom.style.cursor = '';
          }
        }
      };

      const onUp = () => {
        if (this.djController?.handlePointerUp() && this.app.controls) {
          this.app.controls.enabled = true;
        }
      };

      dom.addEventListener('pointerdown', onDown, true);
      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);

      this._cleanupPointer = () => {
        dom.removeEventListener('pointerdown', onDown, true);
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
      };
    }
  _rebuildCables() {
    while (this._cableGroup.children.length > 0) {
      const c = this._cableGroup.children[0];
      this._cableGroup.remove(c);
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    this._cables = [];

    if (!this.showPatchCables || !this.djController) return;

    const THREE = this.THREE;
    const djObj = this.djController.group;
    djObj.updateMatrixWorld(true);
    const startPt = new THREE.Vector3(0, this.djController.standGroup.visible ? 0.78 : 0.04, -0.18);
    djObj.localToWorld(startPt);

    const targets = [
      { obj: this._getGearsExhibit()?.mountGroup, col: 0x00f2fe, key: 'gears' },
      { obj: this._getMachineApp()?.machineRoot, col: 0x10b981, key: 'neural' },
      { obj: this._getMachineApp()?.analogConsole?.group, col: 0xa855f7, key: 'console' }
    ];

    targets.forEach((t, idx) => {
      if (!t.obj || !t.obj.visible) return;
      t.obj.updateMatrixWorld(true);
      const endPt = new THREE.Vector3();
      t.obj.getWorldPosition(endPt);
      const midA = startPt.clone().lerp(endPt, 0.35);
      midA.y = 0.03 + idx * 0.012;
      const midB = startPt.clone().lerp(endPt, 0.72);
      midB.y = 0.03 + idx * 0.012;
      const endGround = endPt.clone();
      endGround.y = Math.min(endPt.y, 0.25);

      const curve = new THREE.CatmullRomCurve3([startPt, midA, midB, endGround]);
      const geo = new THREE.TubeGeometry(curve, 24, 0.0085, 6, false);
      const mat = new THREE.MeshStandardMaterial({
        color: t.col,
        emissive: t.col,
        emissiveIntensity: 0.45,
        roughness: 0.35
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.raycast = () => {};
      this._cableGroup.add(mesh);
      this._cables.push({ mat, key: t.key });
    });
  }

  update(dtSec) {
    this._registerCorePlugins();
    if (this.djController) {
      this.djController.update(dtSec);
    }
    this._cableRebuildTimer += dtSec;
    if (this._cableRebuildTimer > 1.2) {
      this._cableRebuildTimer = 0;
      if (this.showPatchCables && this.djController && this._cables.length === 0) {
        this._rebuildCables();
      }
    }
    for (const c of this._cables) {
      let boost = 0;
      Object.entries(this._signalActivity).forEach(([k, v]) => {
        if (k.startsWith(c.key)) boost = Math.max(boost, v);
      });
      c.mat.emissiveIntensity = 0.45 + boost * 2.2;
    }
    Object.keys(this._signalActivity).forEach((k) => {
      this._signalActivity[k] = Math.max(0, this._signalActivity[k] - dtSec * 3.0);
    });
  }

  openDialog() {
    this._registerCorePlugins();
    if (this.dialog && this.dialog.element && document.body.contains(this.dialog.element)) {
      this.dialog.bringToFront();
      this._syncDialog();
      return;
    }

    const mkBtn = (txt, bg, fn) => makeElement('button', {
      style: {
        flex: '1', padding: '6px 5px', background: bg, color: '#f8fafc',
        border: '1px solid #334155', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer'
      },
      onclick: fn
    }, txt);

    const btnToggleDJ = mkBtn(
      this.djController ? '🎧 Unplug DJ Deck' : '🎧 Plug In 3D DJ Controller',
      this.djController ? '#7f1d1d' : '#0f4c5c',
      () => {
        if (this.djController) this.unmountDJController();
        else this.mountDJController(socketSelect.value);
        this._syncDialog();
      }
    );

    const socketSelect = makeElement('select', {
      style: {
        width: '100%', padding: '5px', background: '#0e141f', color: '#7dd3fc',
        border: '1px solid #334155', borderRadius: '4px', fontSize: '11px', marginBottom: '6px'
      },
      onchange: (e) => {
        if (this.djController) this.movePluginToSocket('dj_controller_3d', e.target.value);
      }
    });
    Object.entries(this.getSockets()).forEach(([id, sp]) => {
      socketSelect.appendChild(makeElement('option', { value: id }, `DJ Socket: ${sp.label}`));
    });
    socketSelect.value = this._djSocket || 'dj_floor_station';

    const cableChk = makeElement('input', {
      type: 'checkbox', id: 'pbCablesChk', checked: this.showPatchCables,
      onchange: () => {
        this.showPatchCables = cableChk.checked;
        this._saveState();
        this._rebuildCables();
      }
    });

    const extInput = makeElement('input', {
      type: 'text',
      placeholder: 'External plugin path (e.g. HumanModel/HumanModel.js)',
      style: {
        flex: '1', background: '#0b1018', color: '#e2e8f0', border: '1px solid #334155',
        borderRadius: '4px', padding: '5px', fontSize: '10.5px'
      }
    });
    const btnLoadExt = mkBtn('🧩 Plug In', '#312e81', () => {
      const url = extInput.value.trim();
      if (url) this.loadPluginFromUrl(url, 'floor_stage_center');
    });
    btnLoadExt.style.flex = '0 0 74px';

    const routesList = makeElement('div', {
      style: {
        maxHeight: '210px', overflowY: 'auto', background: '#090d14',
        border: '1px solid #1e293b', borderRadius: '5px', padding: '5px', marginBottom: '6px'
      }
    });

    const pluginsList = makeElement('div', {
      style: {
        maxHeight: '85px', overflowY: 'auto', background: '#0b1018',
        border: '1px solid #1e293b', borderRadius: '5px', padding: '4px', marginBottom: '6px',
        fontSize: '10.5px', color: '#cbd5e1'
      }
    });

    const content = makeElement('div', {}, [
      makeElement('div', { style: { display: 'flex', gap: '5px', marginBottom: '6px' } }, [
        btnToggleDJ,
        mkBtn('🎹 Link Web MIDI', '#1e293b', () => (this.hostApp?.initMidi || this._getMachineApp()?.initMidi)?.call(this.hostApp || this._getMachineApp()))
      ]),
      socketSelect,
      makeElement('div', { style: { display: 'flex', alignItems: 'center', marginBottom: '6px', fontSize: '11px', color: '#67e8f9' } }, [
        cableChk,
        makeElement('label', { htmlFor: 'pbCablesChk', style: { marginLeft: '5px', cursor: 'pointer' } }, 'Show 3D Neon Patch Cables on Floor')
      ]),
      makeElement('div', { style: { fontSize: '10.5px', color: '#94a3b8', marginBottom: '3px', fontWeight: 'bold' } }, 'Live MIDI / 3D DJ Patchbay (Click Learn to bind hardware):'),
      routesList,
      makeElement('div', { style: { fontSize: '10.5px', color: '#94a3b8', marginBottom: '3px', fontWeight: 'bold' } }, 'Active Lego Plugins:'),
      pluginsList,
      makeElement('div', { style: { display: 'flex', gap: '4px' } }, [extInput, btnLoadExt])
    ]);

    this.refs = { btnToggleDJ, socketSelect, routesList, pluginsList };
    this.dialog = UITools.makeDialog({
      env: this.hostApp.env,
      title: '🧩 Lego Plugins & DJ/MIDI Patchbay',
      contentElement: content,
      size: [370, 'auto'],
      position: [Math.max(280, window.innerWidth - 400), 50],
      onClose: () => { this.dialog = null; this.midiLearnRouteIndex = -1; }
    });
    this._syncDialog();
  }

  _syncDialog() {
    const r = this.refs;
    if (!r.routesList || !this.dialog) return;

    if (r.btnToggleDJ) {
      r.btnToggleDJ.textContent = this.djController ? '🎧 Unplug DJ Deck' : '🎧 Plug In 3D DJ Controller';
      r.btnToggleDJ.style.background = this.djController ? '#7f1d1d' : '#0f4c5c';
    }
    if (r.socketSelect) {
      r.socketSelect.value = this._djSocket || 'dj_floor_station';
    }

    r.routesList.innerHTML = '';
    this.routes.forEach((rt, idx) => {
      const learning = this.midiLearnRouteIndex === idx;
      const row = makeElement('div', {
        style: {
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: '4px', padding: '3px 4px', borderBottom: '1px solid #162030', fontSize: '10px', fontFamily: 'monospace'
        }
      }, [
        makeElement('span', { style: { color: '#e2e8f0', flex: '1' } }, rt.label),
        makeElement('span', { style: { color: '#fbbf24' } }, rt.midiCode || '—'),
        makeElement('button', {
          style: {
            padding: '2px 5px', fontSize: '9.5px', cursor: 'pointer', borderRadius: '3px',
            border: '1px solid #475569', background: learning ? '#f59e0b' : '#1e293b',
            color: learning ? '#111' : '#7dd3fc', fontWeight: 'bold'
          },
          onclick: () => {
            this.midiLearnRouteIndex = learning ? -1 : idx;
            this._syncDialog();
            if (!learning) {
              this.hostApp?._showEventToast?.(`🎹 Touch your MIDI control to bind "${rt.label}"`, 'info');
            }
          }
        }, learning ? 'Touch...' : 'Learn')
      ]);
      r.routesList.appendChild(row);
    });

    if (r.pluginsList) {
      r.pluginsList.innerHTML = '';
      for (const p of this.plugins.values()) {
        r.pluginsList.appendChild(makeElement('div', {
          style: { display: 'flex', justifyContent: 'space-between', padding: '2px 3px' }
        }, [
          makeElement('span', {}, p.name || p.id),
          makeElement('span', { style: { color: '#64748b', fontSize: '9.5px' } }, p.mountSocket || 'free')
        ]));
      }
    }
  }

  destroy() {
    if (this._cleanupPointer) {
      this._cleanupPointer();
      this._cleanupPointer = null;
    }
    if (this.dialog && typeof this.dialog.close === 'function') {
      try { this.dialog.close(); } catch (e) {}
    }
    this.dialog = null;
    if (this.djController) {
      this.djController.dispose();
      this.djController = null;
    }
    if (this._cableGroup) {
      if (this._cableGroup.parent) this._cableGroup.parent.remove(this._cableGroup);
      this._cableGroup.traverse((c) => { c.geometry?.dispose?.(); c.material?.dispose?.(); });
    }
    this.plugins.clear();
  }
}

globalThis.DJController3D = DJController3D;
globalThis.WorkshopPluginBus = WorkshopPluginBus;
if (typeof module !== "undefined" && module.exports) {
  module.exports = { WorkshopPluginBus, DJController3D };
}