class GearsExhibit {

  constructor(app, mainApp) {
      this.app = app;
      this.mainApp = mainApp;
      this.mountGroup = null;
      this.gearsRoot = null;
      this.gearsInstance = null;
      this.exhibitLight = null;
      this.settingsDialog = null;
      this.isMounted = false;
      this.isLoading = false;
      this.teethOnly = false;
      this.motorEnabled = true;
      this.reverseDirection = false;
      this.speed = 0.42;
      this.renderMode = 'machined';
    }
  async _ensureGearsLoaded() {
    const loadScript = (url) =>
      new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = url;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('Failed to load ' + url));
        document.head.appendChild(s);
      });

    if (typeof globalThis.BezierSurface === 'undefined') {
      await loadScript(this.mainApp._resolveCrossAppUrl('Gears/BezierSurface.js'));
    }
    if (typeof globalThis.HypoidGearGenerator === 'undefined') {
      await loadScript(this.mainApp._resolveCrossAppUrl('Gears/HypoidGearGenerator.js'));
    }
    if (typeof globalThis.GearsTestJig === 'undefined') {
      await loadScript(this.mainApp._resolveCrossAppUrl('Gears/GearsTestJig.js'));
    }
    if (typeof globalThis.Gears === 'undefined') {
      await loadScript(this.mainApp._resolveCrossAppUrl('Gears/Gears.js'));
    }
  }

  async mount() {
      if (this.isMounted || this.isLoading) return true;
      this.isLoading = true;

      try {
        await this._ensureGearsLoaded();
        if (this.mainApp.destroyed || !this.app?.THREE || !this.app?.scene) return false;
        if (typeof globalThis.Gears === 'undefined' || typeof globalThis.Gears.buildInto !== 'function') {
          throw new Error('Gears.buildInto unavailable.');
        }

        const THREE = this.app.THREE;
        const ws = this.mainApp.workshopScene;
        const mountSpec = ws && typeof ws.getGearsMountPoint === 'function'
          ? ws.getGearsMountPoint()
          : (ws && typeof ws.getGearsTableMount === 'function'
            ? ws.getGearsTableMount()
            : { x: 1.64, y: 0.88, z: 0.46, rotY: Math.PI * 0.5 - 0.85 });

        this.mountGroup = new THREE.Group();
        this.mountGroup.name = 'WorkshopGearsExhibitMount';
        this.mountGroup.position.set(mountSpec.x, mountSpec.y, mountSpec.z);
        this.mountGroup.rotation.y = mountSpec.rotY !== undefined ? mountSpec.rotY : (Math.PI * 0.5 - 0.85);
        const parent = ws?.root || this.app.scene;
        parent.add(this.mountGroup);

        this.gearsRoot = globalThis.Gears.buildInto(THREE, this.mountGroup, {
          app: this.app,
          scale: 0.27,
          showJig: true,
          showBodies: true,
          angularSpeed: this.speed,
          renderMode: this.renderMode
        });
        this.gearsInstance = this.gearsRoot?.userData?.gearsInstance || null;

        if (this.gearsInstance) {
          if (Array.isArray(this.gearsInstance._isoBodyNodes)) {
            const showIso = this.renderMode === 'isomesh' || this.renderMode === 'xray';
            this.gearsInstance._isoBodyNodes.forEach((n) => { if (n) n.visible = showIso; });
          }
          this.gearsInstance.matSettings.metalness = 0.72;
          this.gearsInstance.matSettings.roughness = 0.19;
          this.gearsInstance._applyMaterialStyle?.();
          this.gearsInstance.setJigVisible?.(true);
          this.gearsInstance.setMotorEnabled?.(this.motorEnabled);
          this.gearsInstance.setReverseDirection?.(this.reverseDirection);
        }

        if (this.gearsRoot && (!this.gearsInstance?.jigController || !this.gearsInstance.jigController.group?.children?.length)) {
          this._buildFallbackJig(THREE);
        }

        this._seatOnTable(mountSpec.y);
        // Use Workshop's dedicated plinth if present; only build standalone stand if Workshop lacks one
        if (!ws?._gearsPlinthGroup) {
          this._buildGearStand(THREE, mountSpec.y);
        }
        this._tagInteractiveMeshes();

        this.exhibitLight = new THREE.PointLight(0xffe9c8, 0.62, 3.4, 1.3);
        this.exhibitLight.position.set(0.0, 1.35, 0.30);
        this.mountGroup.add(this.exhibitLight);

        this.isMounted = true;
        return true;
      } finally {
        this.isLoading = false;
      }
    }
  unmount() {
      this.closeSettingsDialog();
      if (this.gearsInstance && typeof this.gearsInstance.destroyEmbedded === 'function') {
        this.gearsInstance.destroyEmbedded();
      }
      this.gearsInstance = null;
      this.gearsRoot = null;
      if (this.mountGroup) {
        if (this.mountGroup.parent) this.mountGroup.parent.remove(this.mountGroup);
        this.mountGroup = null;
      }
      this.exhibitLight = null;
      this.isMounted = false;
      this.teethOnly = false;
      if (this.mainApp.workshopScene && typeof this.mainApp.workshopScene.setIslandTableVisible === 'function') {
        this.mainApp.workshopScene.setIslandTableVisible(true);
      }
    }

  setSpeed(radPerSec) {
      this.speed = Math.max(0, Math.min(2.0, Number(radPerSec || 0)));
      if (this.gearsInstance && typeof this.gearsInstance.setSpeed === 'function') {
        this.gearsInstance.setSpeed(this.speed);
        if (this.gearsInstance.jigController && !this.motorEnabled) {
          this.gearsInstance.jigController.setSpeed(0);
        }
      }
      this.settingsDialog?.sync?.();
    }
  setTeethOnly(teethOnly) {
    this.teethOnly = Boolean(teethOnly);
    if (this.gearsInstance && typeof this.gearsInstance.setTeethOnlyMode === 'function') {
      this.gearsInstance.setTeethOnlyMode(this.teethOnly);
    }
    if (this.mainApp.workshopScene && typeof this.mainApp.workshopScene.setIslandTableVisible === 'function') {
      this.mainApp.workshopScene.setIslandTableVisible(!this.teethOnly);
    }
  }

  setRenderMode(mode) {
      const modeMap = {
        'wireframe-white': 'isomesh',
        'wireframe-dark': 'isomesh',
        'xray-white': 'xray',
        'xray-dark': 'xray',
        'clay-edges': 'machined',
        'shaded-edges': 'machined',
        'shaded': 'machined'
      };
      this.renderMode = modeMap[mode] || mode || 'machined';
      if (this.gearsInstance && typeof this.gearsInstance.setRenderMode === 'function') {
        this.gearsInstance.setRenderMode(this.renderMode);
      }
    }

  focusOnTable() {
      if (!this.isMounted || !this.mountGroup) return;
      const p = this._tableCenter || this.mountGroup.position;
      this._moveCamera([p.x + 0.85, p.y + 0.68, p.z + 1.18], [p.x, p.y + 0.34, p.z], 700);
    }

  zoomToMeshingTeeth() {
      if (!this.isMounted || !this.gearsInstance) return;
      const THREE = this.app.THREE;
      const focus = this.gearsInstance.getMeshFocusWorld(new THREE.Vector3());
      this._moveCamera(
        [focus.x + 0.30, focus.y + 0.14, focus.z + 0.36],
        [focus.x, focus.y, focus.z],
        750
      );
    }
  step(dtSec) {
    if (this.isMounted && this.gearsInstance && typeof this.gearsInstance.stepAnimation === 'function') {
      this.gearsInstance.stepAnimation(dtSec);
    }
  }

  destroy() {
    this.unmount();
  }

  _moveCamera(posArr, targetArr, durationMs = 700) {
      if (typeof this.mainApp.animateCameraTo === 'function') {
        this.mainApp.animateCameraTo(posArr, targetArr, durationMs);
        return;
      }
      if (this.app?.camera && this.app?.controls) {
        this.app.camera.position.set(posArr[0], posArr[1], posArr[2]);
        this.app.controls.target.set(targetArr[0], targetArr[1], targetArr[2]);
        this.app.controls.update();
      }
    }

  _seatOnTable(tableTopY = 0.895) {
      if (!this.mountGroup || !this.gearsRoot || !this.app?.THREE) return;
      const THREE = this.app.THREE;
      this.gearsRoot.position.y = 0;
      this.mountGroup.updateMatrixWorld(true);

      const visibleBox = new THREE.Box3();
      const meshBox = new THREE.Box3();
      this.gearsRoot.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        let cur = obj;
        while (cur && cur !== this.mountGroup) {
          if (!cur.visible) return;
          cur = cur.parent;
        }
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) {
          meshBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
          visibleBox.union(meshBox);
        }
      });

      const lift = !visibleBox.isEmpty() ? (tableTopY - visibleBox.min.y) : 0.62;
      this.gearsRoot.position.y = Math.max(0.54, lift);
      this.mountGroup.updateMatrixWorld(true);
    }
  _tagInteractiveMeshes() {
      if (!this.gearsRoot) return;
      this.gearsRoot.traverse((obj) => {
        if (obj.isMesh && !obj.userData.gearAction) {
          obj.userData.gearAction = 'openSettings';
        }
      });
    }

  setMotorEnabled(enabled) {
      this.motorEnabled = Boolean(enabled);
      if (this.gearsInstance) {
        if (typeof this.gearsInstance.setMotorEnabled === 'function') {
          this.gearsInstance.setMotorEnabled(this.motorEnabled);
        } else {
          this.gearsInstance.isPaused = !this.motorEnabled;
        }
      }
      this.settingsDialog?.sync?.();
      return this.motorEnabled;
    }
  setReverse(reverse) {
      this.reverseDirection = Boolean(reverse);
      if (this.gearsInstance && typeof this.gearsInstance.setReverseDirection === 'function') {
        this.gearsInstance.setReverseDirection(this.reverseDirection);
      }
      this.settingsDialog?.sync?.();
    }

  updateGearParams(params) {
      if (!this.gearsInstance || typeof this.gearsInstance.updateGearParams !== 'function') return;
      this.gearsInstance.updateGearParams(params);
      const mountSpec = this.mainApp.workshopScene?.getGearsTableMount?.() || { y: 0.895 };
      this._seatOnTable(mountSpec.y);
      this._tagInteractiveMeshes();
      this.settingsDialog?.sync?.();
    }

  async openSettingsDialog() {
      if (!this.isMounted) await this.mount();
      if (this.mainApp.destroyed) return null;
      if (typeof globalThis.GearsSettingsDialog === 'undefined') {
        const url = this.mainApp._resolveCrossAppUrl('PleasureAndPain/src/GearsSettingsDialog.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Failed to load ' + url));
          document.head.appendChild(s);
        });
      }
      if (!this.settingsDialog && typeof globalThis.GearsSettingsDialog !== 'undefined') {
        this.settingsDialog = new globalThis.GearsSettingsDialog(this, this.mainApp);
      }
      this.settingsDialog?.open();
      return this.settingsDialog;
    }

  closeSettingsDialog() {
      if (this.settingsDialog) {
        this.settingsDialog.close();
        this.settingsDialog = null;
      }
    }

  _buildFallbackJig(THREE) {
      if (!this.gearsRoot) return;
      if (typeof globalThis.GearsTestJig !== 'undefined' && this.gearsInstance?._lastPairData) {
        try {
          const jig = new globalThis.GearsTestJig(THREE, this.gearsInstance._lastPairData, { angularSpeed: this.speed });
          jig.setVisible(true);
          this.gearsRoot.add(jig.group);
          this.gearsInstance.jigController = jig;
          return;
        } catch (e) {
          console.warn('[GearsExhibit] GearsTestJig fallback note:', e);
        }
      }

      const rig = new THREE.Group();
      const oak = new THREE.MeshStandardMaterial({ color: 0x7c4e2d, roughness: 0.72, metalness: 0.04 });
      const iron = new THREE.MeshStandardMaterial({ color: 0x202733, roughness: 0.55, metalness: 0.70 });
      const motorMat = new THREE.MeshStandardMaterial({ color: 0x1b3a4b, roughness: 0.36, metalness: 0.62 });
      const ledMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.4 });

      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.18, 4.70), oak);
      bed.position.set(0.35, -2.02, 0.90);
      const ringPost = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.95, 0.72), oak);
      ringPost.position.set(1.15, -1.04, 0);
      const pinPost = new THREE.Mesh(new THREE.BoxGeometry(0.60, 1.55, 0.34), oak);
      pinPost.position.set(0, -1.20, 1.75);
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.72, 20), motorMat);
      motor.rotation.x = Math.PI / 2;
      motor.position.set(0, -0.42, 2.85);
      const motorBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.40, 0.56), iron);
      motorBase.position.set(0, -1.24, 2.85);
      const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.36), iron);
      ctrl.position.set(-0.55, -1.84, 2.80);
      ctrl.userData.gearAction = 'toggleMotor';
      const led = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 16), ledMat);
      led.position.set(-0.55, -1.74, 2.80);
      led.userData.gearAction = 'toggleMotor';

      rig.add(bed, ringPost, pinPost, motor, motorBase, ctrl, led);
      this.gearsRoot.add(rig);
    }

  _buildGearStand(THREE, standTopY = 0.90) {
      if (!this.mountGroup || !this.gearsRoot) return;
      const stand = new THREE.Group();
      stand.name = 'DedicatedGearStand';

      const box = new THREE.Box3();
      const mBox = new THREE.Box3();
      this.mountGroup.updateMatrixWorld(true);
      this.gearsRoot.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        let cur = obj;
        while (cur && cur !== this.mountGroup) { if (!cur.visible) return; cur = cur.parent; }
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) {
          mBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
          box.union(mBox);
        }
      });

      // Compute local footprint inside mountGroup
      const inv = this.mountGroup.matrixWorld.clone().invert();
      const minL = box.min.clone().applyMatrix4(inv);
      const maxL = box.max.clone().applyMatrix4(inv);
      const cx = 0.5 * (minL.x + maxL.x);
      const cz = 0.5 * (minL.z + maxL.z);
      const spanX = Math.max(0.54, (maxL.x - minL.x) * 0.88);
      const spanZ = Math.max(0.92, (maxL.z - minL.z) * 0.86);

      const iron = new THREE.MeshStandardMaterial({ color: 0x202733, roughness: 0.54, metalness: 0.72 });
      const oak = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.74, metalness: 0.04 });
      const brass = new THREE.MeshStandardMaterial({ color: 0xc28e42, roughness: 0.28, metalness: 0.86 });

      // Top mounting frame flush beneath the oak jig board (local y = 0 down to floor y = -standTopY)
      const rim = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.055, spanZ), iron);
      rim.position.set(cx, -0.028, cz);
      stand.add(rim);

      const shelfY = -standTopY * 0.62;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(spanX * 0.90, 0.045, spanZ * 0.90), oak);
      shelf.position.set(cx, shelfY, cz);
      stand.add(shelf);

      const legH = standTopY - 0.04;
      const legGeo = new THREE.BoxGeometry(0.062, legH, 0.062);
      const footGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.04, 12);
      const capGeo = new THREE.BoxGeometry(0.085, 0.03, 0.085);

      const hx = spanX * 0.44;
      const hz = spanZ * 0.44;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const lx = cx + sx * hx;
          const lz = cz + sz * hz;
          const leg = new THREE.Mesh(legGeo, iron);
          leg.position.set(lx, -standTopY * 0.5, lz);
          const foot = new THREE.Mesh(footGeo, brass);
          foot.position.set(lx, -standTopY + 0.02, lz);
          const cap = new THREE.Mesh(capGeo, brass);
          cap.position.set(lx, shelfY + 0.03, lz);
          stand.add(leg, foot, cap);
        }
      }

      stand.traverse((o) => { if (o.isMesh) o.userData.gearAction = 'openSettings'; });
      this.mountGroup.add(stand);
    }

  getPropAdapter() {
      if (!this.isMounted || !this.mountGroup) return null;
      const THREE = this.app?.THREE;
      return {
        id: 'gears_exhibit',
        name: 'Hypoid Gears Exhibit',
        kind: 'subapp',
        role: 'exhibit',
        getObject3D: () => this.mountGroup,
        onTransformChanged: () => {
          this.mountGroup?.updateMatrixWorld(true);
        },
        onActivate: () => {
          const next = this.setMotorEnabled(!this.motorEnabled);
          this.mainApp?._playPropSound?.(next ? 'motorOn' : 'motorOff');
          this.mainApp?._showEventToast?.(next ? '⚙ Hypoid Motor: RUNNING' : '⏹ Hypoid Motor: STOPPED', next ? 'pleasure' : 'info');
        },
        getCameraFocusPose: () => {
          if (!THREE || !this.mountGroup) return null;
          const p = new THREE.Vector3();
          this.mountGroup.getWorldPosition(p);
          return { camPos: [p.x + 0.85, p.y + 0.68, p.z + 1.18], lookPos: [p.x, p.y + 0.34, p.z] };
        }
      };
    }

  scrub(deltaRad = 0) {
      if (!this.isMounted || !this.gearsInstance || !deltaRad) return;
      const gi = this.gearsInstance;
      if (typeof gi.stepAnimation !== 'function') return;
      const prevPaused = gi.isPaused;
      const prevRev = gi.reverseDirection;
      const prevSpd = gi.angularSpeed;
      gi.isPaused = false;
      gi.reverseDirection = deltaRad < 0;
      gi.angularSpeed = 1.0;
      gi.stepAnimation(Math.abs(deltaRad) * 0.35);
      gi.isPaused = prevPaused;
      gi.reverseDirection = prevRev;
      gi.angularSpeed = prevSpd;
    }
}

globalThis.GearsExhibit = GearsExhibit;
if (typeof module !== 'undefined' && module.exports) module.exports = GearsExhibit;