class PropStudio {
  constructor(app, mainApp) {
    this.app = app;
    this.mainApp = mainApp;
    this.props = [];
    this.selectedId = null;
    this.editMode = 'off'; // 'off' | 'move-xz' | 'move-vert' | 'rotate'
    this.dialog = null;
    this.refs = {};

    this._boxHelper = null;
    this._planeRing = null;
    this._dropOverlay = null;
    this._dragState = null;
    this._mixers = [];
    this._recipesKey = 'pp_prop_recipes_v1';
    this._dbName = 'pp_glb_cache_v1';
    this._recipes = this._loadRecipes();

    this._installDropHandlers();
    this._installPointerHandlers();
    this.registerBuiltInAdapters();
    this._restoreCachedProps();
  }

  _loadRecipes() {
    try {
      const raw = localStorage.getItem(this._recipesKey);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  _saveRecipes() {
    try {
      localStorage.setItem(this._recipesKey, JSON.stringify(this._recipes));
    } catch (e) {}
  }

  _openDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(this._dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('blobs')) {
          db.createObjectStore('blobs', { keyPath: 'signature' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async _saveBlob(signature, fileName, arrayBuffer) {
    try {
      const db = await this._openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('blobs', 'readwrite');
        tx.objectStore('blobs').put({ signature, fileName, buffer: arrayBuffer, savedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch (e) {}
  }

  async _loadBlob(signature) {
    try {
      const db = await this._openDB();
      const rec = await new Promise((resolve, reject) => {
        const tx = db.transaction('blobs', 'readonly');
        const req = tx.objectStore('blobs').get(signature);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return rec;
    } catch (e) {
      return null;
    }
  }

  async _deleteBlob(signature) {
    try {
      const db = await this._openDB();
      await new Promise((resolve) => {
        const tx = db.transaction('blobs', 'readwrite');
        tx.objectStore('blobs').delete(signature);
        tx.oncomplete = () => resolve();
      });
      db.close();
    } catch (e) {}
  }

  computeFingerprint(arrayBuffer, fileName = '') {
    const bytes = new Uint8Array(arrayBuffer);
    const len = bytes.length;
    let h1 = 2166136261 >>> 0;
    let h2 = 3735928559 >>> 0;
    const step = Math.max(1, Math.floor(len / 4096));
    for (let i = 0; i < len; i += step) {
      h1 ^= bytes[i];
      h1 = Math.imul(h1, 16777619) >>> 0;
      h2 ^= bytes[len - 1 - i];
      h2 = Math.imul(h2, 2246822519) >>> 0;
    }
    const cleanName = String(fileName || '').toLowerCase().replace(/[^a-z0-9._-]/g, '_');
    return `${len}_${h1.toString(16)}_${h2.toString(16)}_${cleanName}`;
  }

  _findRecipe(signature, fileName, byteLength) {
    if (this._recipes[signature]) return this._recipes[signature];
    // Secondary match by content hash prefix (survives file rename)
    const contentPrefix = signature.split('_').slice(0, 3).join('_') + '_';
    for (const r of Object.values(this._recipes)) {
      if (r.signature && r.signature.startsWith(contentPrefix)) return r;
    }
    // Tertiary match by exact byteLength + filename
    const low = String(fileName || '').toLowerCase();
    for (const r of Object.values(this._recipes)) {
      if (r.byteLength === byteLength && String(r.fileName || '').toLowerCase() === low) return r;
    }
    return null;
  }

  registerAdapter(adapter) {
    if (!adapter || !adapter.id) return;
    const existingIdx = this.props.findIndex((p) => p.id === adapter.id);
    if (existingIdx >= 0) {
      this.props[existingIdx] = adapter;
    } else {
      this.props.push(adapter);
    }
    this._syncDialog();
    return adapter;
  }

  unregisterAdapter(id) {
    this.props = this.props.filter((p) => p.id !== id);
    if (this.selectedId === id) {
      this.selectedId = null;
      this._updateHelpers();
    }
    this._syncDialog();
  }

  registerBuiltInAdapters() {
      const m = this.mainApp;
      if (!m) return;

      const gears = m.gearsExhibit || m._gearsExhibit;
      if (gears && typeof gears.getPropAdapter === 'function') {
        const ga = gears.getPropAdapter();
        if (ga) this.registerAdapter(ga);
      }

      const console3d = this._getAnalogConsole();
      if (console3d && console3d.group) {
        this.registerAdapter({
          id: 'analog_console_3d',
          name: '3D Control Panel (Console)',
          kind: 'subapp',
          role: 'console',
          getObject3D: () => console3d.group || null,
          onTransformChanged: () => {
            console3d.group?.updateMatrixWorld(true);
          },
          onActivate: () => m.openAnalogPanel?.(),
          getCameraFocusPose: () => {
            const obj = console3d.group;
            if (!obj || !this.app?.THREE) return null;
            const p = new this.app.THREE.Vector3();
            obj.getWorldPosition(p);
            return { camPos: [p.x - 0.5, p.y + 1.35, p.z + 1.15], lookPos: [p.x, p.y + 0.78, p.z] };
          }
        });
      }

      const ws = this._getWorkshopScene();
      if (ws && Array.isArray(ws.teacups)) {
        ws.teacups.forEach((tc, idx) => {
          const obj = tc?.getObject3D?.();
          if (!tc || !obj) return;
          this.registerAdapter({
            id: tc.id || `studio_teacup_${idx}`,
            name: `☕ ${tc.title?.replace('Teacup Factory — ', '') || 'Coffee Cup ' + (idx + 1)}`,
            kind: 'subapp',
            role: 'world_prop',
            getObject3D: () => tc.getObject3D(),
            onTransformChanged: () => obj.updateMatrixWorld(true),
            onActivate: () => tc.openControlsDialog(m.env),
            getCameraFocusPose: () => {
              const p = new this.app.THREE.Vector3();
              obj.getWorldPosition(p);
              return { camPos: [p.x + 0.34, p.y + 0.28, p.z + 0.42], lookPos: [p.x, p.y + 0.06, p.z] };
            }
          });
        });
      }
    }
  async _restoreCachedProps() {
    const list = Object.values(this._recipes);
    for (const recipe of list) {
      if (!recipe || !recipe.signature || recipe.autoRestore === false) continue;
      const rec = await this._loadBlob(recipe.signature);
      if (rec && rec.buffer && !this.mainApp?.destroyed) {
        await this.loadGLBBuffer(rec.buffer, recipe.fileName || rec.fileName, { silentRestore: true });
      }
    }
  }

  _installDropHandlers() {
    const host = this.mainApp?.rootElement || this.app?.renderer?.domElement?.parentElement;
    if (!host) return;

    const overlay = makeElement('div', {
      style: {
        position: 'absolute',
        inset: '10px',
        zIndex: '250',
        display: 'none',
        alignItems: 'center',
        justifyContent: 'center',
        border: '3px dashed #22d3ee',
        borderRadius: '14px',
        background: 'rgba(6, 15, 28, 0.72)',
        color: '#cffafe',
        fontSize: '16px',
        fontWeight: 'bold',
        pointerEvents: 'none',
        textShadow: '0 2px 8px rgba(0,0,0,0.8)'
      }
    }, '📦 Drop .GLB / .GLTF to place or replace in 3D Scene');
    host.appendChild(overlay);
    this._dropOverlay = overlay;

    const onDragOver = (e) => {
      if (!e.dataTransfer) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      overlay.style.display = 'flex';
    };
    const onDragLeave = (e) => {
      if (e.target === host || !host.contains(e.relatedTarget)) {
        overlay.style.display = 'none';
      }
    };
    const onDrop = async (e) => {
      e.preventDefault();
      overlay.style.display = 'none';
      const files = Array.from(e.dataTransfer?.files || []);
      const glbFiles = files.filter((f) => /\.(glb|gltf)$/i.test(f.name));
      if (glbFiles.length === 0) return;

      for (const file of glbFiles) {
        const buf = await file.arrayBuffer();
        await this.loadGLBBuffer(buf, file.name, { dropEvent: e });
      }
    };

    host.addEventListener('dragover', onDragOver);
    host.addEventListener('dragleave', onDragLeave);
    host.addEventListener('drop', onDrop);

    this.mainApp.cleanupFns?.push(() => {
      host.removeEventListener('dragover', onDragOver);
      host.removeEventListener('dragleave', onDragLeave);
      host.removeEventListener('drop', onDrop);
    });
  }

  async loadGLBBuffer(arrayBuffer, fileName, opts = {}) {
      if (!this.app?.loaders?.gltf || !this.app?.THREE) return null;
      const THREE = this.app.THREE;
      const signature = this.computeFingerprint(arrayBuffer, fileName);
      const recipe = this._findRecipe(signature, fileName, arrayBuffer.byteLength);

      return new Promise((resolve) => {
        this.app.loaders.gltf.parse(
          arrayBuffer,
          '',
          async (gltf) => {
            if (this.mainApp?.destroyed) return resolve(null);
            const root = gltf.scene;
            const inspection = this._extractGLBInspection(gltf, root);

            const box = new THREE.Box3().setFromObject(root);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(0.001, size.x, size.y, size.z);

            const console3d = this._getAnalogConsole();
            const looksLikeMic = /(mic|shure|sm58|condenser|boom_mic)/i.test(fileName || '');
            const defaultRole = looksLikeMic && console3d ? 'console_mic' : 'world_prop';
            const role = recipe?.role || defaultRole;

            const targetDim = role === 'console_mic' ? 0.26 : 0.22;
            const normScale = targetDim / maxDim;
            root.scale.setScalar(normScale);
            box.setFromObject(root);
            box.getCenter(center);
            root.position.set(-center.x, -box.min.y, -center.z);

            const wrapper = new THREE.Group();
            wrapper.name = `PropGLB_${fileName}`;
            wrapper.add(root);

            const propId = role === 'console_mic' ? 'prop_console_mic' : `prop_${signature.slice(0, 18)}`;

            const existing = this.props.find((p) => p.id === propId);
            if (existing) {
              this.removeProp(propId, false);
            }

            let mixer = null;
            let actions = [];
            if (Array.isArray(gltf.animations) && gltf.animations.length > 0) {
              mixer = new THREE.AnimationMixer(root);
              actions = gltf.animations.map((clip) => mixer.clipAction(clip));
              this._mixers.push({ propId, mixer, actions, playing: false });
            }

            const attachToTarget = (targetRole, customTransform = null) => {
              const c3d = this._getAnalogConsole();
              if (targetRole === 'console_mic' && c3d?.setCustomMicrophone) {
                c3d.setCustomMicrophone(wrapper, customTransform);
              } else {
                if (wrapper.parent && wrapper.parent !== this.app.scene) {
                  wrapper.parent.remove(wrapper);
                }
                if (wrapper.parent !== this.app.scene) {
                  this.app.scene.add(wrapper);
                }
                if (customTransform) {
                  wrapper.position.set(...customTransform.position);
                  wrapper.rotation.set(...customTransform.rotation);
                  wrapper.scale.setScalar(customTransform.scale ?? 1.0);
                } else {
                  const spawnPos = this._findOpenDeskSpot(0.14);
                  wrapper.position.copy(spawnPos);
                  wrapper.rotation.set(0, (Math.random() - 0.5) * 0.5, 0);
                  wrapper.scale.setScalar(1.0);
                }
              }
              wrapper.updateMatrixWorld(true);
            };

            const savedT = recipe ? {
              position: recipe.position || [0, 0, 0],
              rotation: recipe.rotation || [0, 0, 0],
              scale: recipe.scale ?? 1.0
            } : null;

            attachToTarget(role, savedT);

            let meshCount = 0;
            wrapper.traverse((c) => {
              if (c.isMesh) {
                meshCount++;
                c.userData.propId = propId;
                c.castShadow = true;
                c.receiveShadow = true;
              }
            });

            const adapter = {
              id: propId,
              name: recipe?.label || fileName,
              fileName,
              signature,
              byteLength: arrayBuffer.byteLength,
              meshCount,
              inspection,
              hasAnimations: actions.length > 0,
              kind: 'glb',
              role,
              getObject3D: () => wrapper,
              setRole: (newRole) => {
                adapter.role = newRole;
                const c3d = this._getAnalogConsole();
                if (newRole !== 'console_mic' && c3d?.micSlotGroup?.children.includes(wrapper)) {
                  c3d.setCustomMicrophone(null);
                }
                attachToTarget(newRole, null);
                this._updateHelpers();
              },
              onActivate: () => {
                const mx = this._mixers.find((m) => m.propId === propId);
                if (mx && mx.actions.length > 0) {
                  mx.playing = !mx.playing;
                  mx.actions.forEach((a) => {
                    if (mx.playing) { a.reset().play(); } else { a.stop(); }
                  });
                  this._toast(mx.playing ? `▶ ${adapter.name} Activated` : `⏹ ${adapter.name} Paused`, 'pleasure');
                } else {
                  this.mainApp._playPropSound?.('holo');
                  this._toast(`✨ ${adapter.name}`, 'info');
                }
              },
              getCameraFocusPose: () => {
                const p = new THREE.Vector3();
                wrapper.getWorldPosition(p);
                return { camPos: [p.x + 0.48, p.y + 0.42, p.z + 0.64], lookPos: [p.x, p.y + 0.12, p.z] };
              }
            };

            this.registerAdapter(adapter);
            this.selectedId = propId;
            this._saveBlob(signature, fileName, arrayBuffer);

            try {
              const snap = { fileName, signature, role, inspection };
              localStorage.setItem('pp_last_glb_inspection_v1', JSON.stringify(snap));
              if (typeof window !== 'undefined') window.__lastPropInspection = snap;
            } catch (e) {}

            if (!opts.silentRestore) {
              if (recipe) {
                this._toast(`✨ Recognized "${fileName}" → Restored as ${role}!`, 'pleasure');
              } else if (role === 'console_mic') {
                this._toast(`🎙 Mounted "${fileName}" onto Console Mic Slot!`, 'pleasure');
                this.openDialog();
              } else {
                this._toast(`📦 Placed "${fileName}" on an open desk spot!`, 'info');
                this.openDialog();
              }
            }

            this._updateHelpers();
            this._syncDialog();
            resolve(adapter);
          },
          (err) => {
            console.error('[PropStudio] GLB parse error:', err);
            this._toast(`❌ Failed to parse ${fileName}`, 'pain');
            resolve(null);
          }
        );
      });
    }
  _computeDropPoint(dropEvent) {
    const THREE = this.app.THREE;
    if (dropEvent && this.app.renderer && this.app.camera) {
      const rect = this.app.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((dropEvent.clientX - rect.left) / rect.width) * 2 - 1,
        -((dropEvent.clientY - rect.top) / rect.height) * 2 + 1
      );
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, this.app.camera);
      const targets = [];
      if (this.mainApp?.workshopScene?.root) targets.push(this.mainApp.workshopScene.root);
      if (this.mainApp?.analogConsole?.group?.visible) targets.push(this.mainApp.analogConsole.group);
      const hits = rc.intersectObjects(targets, true).filter((h) => h.object?.isMesh);
      if (hits.length > 0) return hits[0].point.clone();

      const fallbackY = this.mainApp?.workshopEnabled ? 0.90 : (this.mainApp?.bbox ? this.mainApp.bbox.min.y : 0);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -fallbackY);
      const pt = new THREE.Vector3();
      if (rc.ray.intersectPlane(plane, pt)) return pt;
    }
    return this.mainApp?.workshopEnabled ? new THREE.Vector3(-0.3, 0.90, 0.3) : new THREE.Vector3(0.9, -0.5, 0.5);
  }

  _installPointerHandlers() {
    const dom = this.app?.renderer?.domElement;
    if (!dom || !this.app?.THREE) return;
    const THREE = this.app.THREE;
    const rc = new THREE.Raycaster();

    const getNDC = (ev) => {
      const rect = dom.getBoundingClientRect();
      return new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1
      );
    };

    const onDown = (e) => {
      if (e.button !== 0 || this.editMode === 'off') return;
      this.registerBuiltInAdapters();
      const ndc = getNDC(e);
      rc.setFromCamera(ndc, this.app.camera);

      const propObjs = this.props.map((p) => p.getObject3D()).filter((o) => o && o.visible);
      if (propObjs.length === 0) return;

      const hits = rc.intersectObjects(propObjs, true).filter((h) => h.object?.isMesh);
      if (hits.length === 0) return;

      // Find matching prop adapter
      let hitProp = null;
      for (const h of hits) {
        let cur = h.object;
        while (cur) {
          const found = this.props.find((p) => p.getObject3D() === cur);
          if (found) { hitProp = found; break; }
          cur = cur.parent;
        }
        if (hitProp) break;
      }
      if (!hitProp) return;

      this.selectedId = hitProp.id;
      const obj = hitProp.getObject3D();
      const hitPt = hits[0].point.clone();

      let dragPlane = null;
      if (this.editMode === 'move-xz') {
        dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hitPt.y);
      } else if (this.editMode === 'move-vert') {
        const camDir = new THREE.Vector3();
        this.app.camera.getWorldDirection(camDir);
        camDir.y = 0;
        if (camDir.lengthSq() < 1e-4) camDir.set(0, 0, 1);
        camDir.normalize();
        dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir, hitPt);
      }

      const startPlanePt = new THREE.Vector3();
      if (dragPlane) rc.ray.intersectPlane(dragPlane, startPlanePt);

      if (this.app.controls) this.app.controls.enabled = false;
      this._dragState = {
        prop: hitProp,
        obj,
        mode: this.editMode,
        dragPlane,
        startPlanePt,
        startPos: obj.position.clone(),
        startRotY: obj.rotation.y,
        startClientX: e.clientX,
        parentInv: obj.parent ? obj.parent.matrixWorld.clone().invert() : null
      };
      this._updateHelpers();
      this._syncDialog();
      e.stopImmediatePropagation();
      e.preventDefault();
    };

    const onMove = (e) => {
      if (!this._dragState) return;
      const st = this._dragState;
      if (st.mode === 'rotate') {
        const dx = e.clientX - st.startClientX;
        st.obj.rotation.y = st.startRotY + dx * 0.015;
      } else if (st.dragPlane) {
        rc.setFromCamera(getNDC(e), this.app.camera);
        const curPt = new THREE.Vector3();
        if (rc.ray.intersectPlane(st.dragPlane, curPt)) {
          const worldDelta = curPt.sub(st.startPlanePt);
          if (st.parentInv) {
            const p0 = st.startPos.clone().applyMatrix4(st.obj.parent.matrixWorld);
            p0.add(worldDelta);
            p0.applyMatrix4(st.parentInv);
            st.obj.position.copy(p0);
          } else {
            st.obj.position.copy(st.startPos).add(worldDelta);
          }
        }
      }
      st.obj.updateMatrixWorld(true);
      st.prop.onTransformChanged?.();
      this._updateHelpers();
      this._syncDialog(true);
    };

    const onUp = () => {
      if (!this._dragState) return;
      this._dragState = null;
      if (this.app.controls) this.app.controls.enabled = true;
    };

    // Also allow clicking GLB props in play mode (editMode === 'off') to activate them
    let playDown = null;
    const onPlayDown = (e) => {
      if (this.editMode !== 'off' || e.button !== 0) return;
      playDown = { x: e.clientX, y: e.clientY };
    };
    const onPlayUp = (e) => {
      if (this.editMode !== 'off' || e.button !== 0 || !playDown) return;
      const dx = e.clientX - playDown.x;
      const dy = e.clientY - playDown.y;
      playDown = null;
      if (dx * dx + dy * dy > 49) return;
      rc.setFromCamera(getNDC(e), this.app.camera);
      const glbProps = this.props.filter((p) => p.kind === 'glb' && p.role !== 'console_mic');
      const objs = glbProps.map((p) => p.getObject3D()).filter((o) => o && o.visible);
      if (objs.length === 0) return;
      const hits = rc.intersectObjects(objs, true).filter((h) => h.object?.isMesh);
      if (hits.length > 0) {
        let cur = hits[0].object;
        while (cur) {
          const found = glbProps.find((p) => p.getObject3D() === cur);
          if (found) { found.onActivate?.(); break; }
          cur = cur.parent;
        }
      }
    };

    dom.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    dom.addEventListener('pointerdown', onPlayDown);
    dom.addEventListener('pointerup', onPlayUp);

    this.mainApp.cleanupFns?.push(() => {
      dom.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      dom.removeEventListener('pointerdown', onPlayDown);
      dom.removeEventListener('pointerup', onPlayUp);
    });
  }

  getSelectedProp() {
    return this.props.find((p) => p.id === this.selectedId) || null;
  }

  snapSelectedToSurface() {
    const p = this.getSelectedProp();
    const obj = p?.getObject3D();
    if (!obj || !this.app?.THREE) return;
    const THREE = this.app.THREE;
    const wp = new THREE.Vector3();
    obj.getWorldPosition(wp);
    const rc = new THREE.Raycaster(new THREE.Vector3(wp.x, wp.y + 1.5, wp.z), new THREE.Vector3(0, -1, 0));
    const candidates = [];
    this.app.scene.traverse((c) => {
      if (!c.isMesh) return;
      let cur = c;
      while (cur) { if (cur === obj) return; cur = cur.parent; }
      candidates.push(c);
    });
    const hits = rc.intersectObjects(candidates, false);
    if (hits.length > 0) {
      const targetPt = hits[0].point.clone();
      if (obj.parent && obj.parent !== this.app.scene) {
        obj.parent.updateMatrixWorld(true);
        obj.parent.worldToLocal(targetPt);
      }
      obj.position.y = targetPt.y;
      obj.updateMatrixWorld(true);
      p.onTransformChanged?.();
      this._updateHelpers();
      this._syncDialog(true);
      this.mainApp._showEventToast(`📐 Snapped "${p.name}" onto surface`, 'info');
    }
  }

  rememberSelectedProp(roleOverride = null) {
      const p = this.getSelectedProp();
      if (!p) {
        this._toast('Select a prop, Console, or DJ Controller first!', 'info');
        return;
      }
      if (p.id === 'analog_console_3d') {
        this._getAnalogConsole()?.savePose?.();
        this._toast('💾 Saved 3D Control Panel position & rotation!', 'pleasure');
        return;
      }
      if (p.id === 'dj_controller_3d') {
        const bus = this.mainApp?.pluginBus || this.mainApp?._pluginBus || this.mainApp?._embeddedMachine?.pluginBus;
        const obj = p.getObject3D?.();
        if (bus && obj) {
          bus._djCustomPose = {
            position: [obj.position.x, obj.position.y, obj.position.z],
            rotationY: obj.rotation.y,
            scale: obj.scale.x,
            useStand: Boolean(bus.djController?.standGroup?.visible)
          };
          bus._saveState();
          this._toast('💾 Saved 3D DJ Controller position & rotation!', 'pleasure');
        }
        return;
      }
      if (p.kind !== 'glb') {
        this._toast('Move built-in sockets or drop a GLB to save persistent spots!', 'info');
        return;
      }
      const obj = p.getObject3D();
      if (!obj) return;
      if (roleOverride && p.setRole) p.setRole(roleOverride);
      const r = (v) => Math.round(v * 10000) / 10000;
      const recipe = {
        signature: p.signature,
        fileName: p.fileName,
        label: p.name,
        byteLength: p.byteLength,
        role: p.role,
        position: [r(obj.position.x), r(obj.position.y), r(obj.position.z)],
        rotation: [r(obj.rotation.x), r(obj.rotation.y), r(obj.rotation.z)],
        scale: r(obj.scale.x),
        autoRestore: true,
        savedAt: new Date().toISOString()
      };
      this._recipes[p.signature] = recipe;
      this._saveRecipes();
      this._toast(`💾 Remembered "${p.fileName}" as ${p.role}!`, 'pleasure');
      this._syncDialog();
    }
  flyAndActivateSelected() {
    const p = this.getSelectedProp();
    if (!p) return;
    const pose = p.getCameraFocusPose?.();
    if (pose && this.mainApp?.animateCameraTo) {
      this.mainApp.animateCameraTo(pose.camPos, pose.lookPos, 700);
    }
    p.onActivate?.();
  }

  removeProp(propId, forgetRecipe = true) {
    const idx = this.props.findIndex((p) => p.id === propId);
    if (idx < 0) return;
    const p = this.props[idx];
    const obj = p.getObject3D();
    if (p.role === 'console_mic') {
      this.mainApp?.analogConsole?.setCustomMicrophone(null);
    }
    if (obj) {
      if (obj.parent) obj.parent.remove(obj);
      obj.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) {
          if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
          else c.material.dispose();
        }
      });
    }
    this._mixers = this._mixers.filter((m) => m.propId !== propId);
    if (forgetRecipe && p.signature) {
      delete this._recipes[p.signature];
      this._saveRecipes();
      this._deleteBlob(p.signature);
    }
    this.props.splice(idx, 1);
    if (this.selectedId === propId) this.selectedId = null;
    this._updateHelpers();
    this._syncDialog();
  }

  _updateHelpers() {
    if (!this.app?.scene || !this.app?.THREE) return;
    const THREE = this.app.THREE;
    const p = this.getSelectedProp();
    const obj = p?.getObject3D();

    if (!obj || this.editMode === 'off') {
      if (this._boxHelper) this._boxHelper.visible = false;
      if (this._planeRing) this._planeRing.visible = false;
      return;
    }

    if (!this._boxHelper) {
      this._boxHelper = new THREE.BoxHelper(obj, 0x22d3ee);
      this._boxHelper.raycast = () => {};
      this.app.scene.add(this._boxHelper);
    } else {
      this._boxHelper.setFromObject(obj);
    }
    this._boxHelper.visible = true;

    if (!this._planeRing) {
      this._planeRing = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.27, 32),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
      );
      this._planeRing.raycast = () => {};
      this.app.scene.add(this._planeRing);
    }
    const wp = new THREE.Vector3();
    obj.getWorldPosition(wp);
    this._planeRing.position.copy(wp);
    if (this.editMode === 'move-vert') {
      this._planeRing.material.color.setHex(0xf59e0b);
      this._planeRing.quaternion.copy(this.app.camera.quaternion);
    } else {
      this._planeRing.material.color.setHex(this.editMode === 'rotate' ? 0xa855f7 : 0x22d3ee);
      this._planeRing.rotation.set(-Math.PI / 2, 0, 0);
    }
    this._planeRing.visible = true;
  }

  setEditMode(mode) {
    this.editMode = mode || 'off';
    const dom = this.app?.renderer?.domElement;
    if (dom) {
      dom.style.cursor = this.editMode === 'off' ? '' : (this.editMode === 'rotate' ? 'ew-resize' : 'grab');
    }
    this._updateHelpers();
    this._syncDialog();
  }

  openDialog() {
      this.registerBuiltInAdapters();
      if (this.dialog && this.dialog.element && document.body.contains(this.dialog.element)) {
        this.dialog.bringToFront();
        this._syncDialog();
        return;
      }

      const fileInput = makeElement('input', {
        type: 'file', accept: '.glb,.gltf', style: { display: 'none' },
        onchange: async (e) => {
          const f = e.target.files?.[0];
          if (f) await this.loadGLBBuffer(await f.arrayBuffer(), f.name);
          e.target.value = '';
        }
      });

      const listEl = makeElement('div', {
        style: {
          maxHeight: '112px', overflowY: 'auto', background: '#0b1018',
          border: '1px solid #243044', borderRadius: '5px', padding: '4px', marginBottom: '6px'
        }
      });

      const mkBtn = (txt, bg, fn) => makeElement('button', {
        style: {
          flex: '1', padding: '6px 4px', background: bg, color: '#e2e8f0',
          border: '1px solid #334155', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer'
        },
        onclick: fn
      }, txt);

      const btnModeOff = mkBtn('Play', '#1e293b', () => this.setEditMode('off'));
      const btnModeXZ = mkBtn('Top Plane', '#0c4a6e', () => this.setEditMode('move-xz'));
      const btnModeVert = mkBtn('Side Plane', '#78350f', () => this.setEditMode('move-vert'));
      const btnModeRot = mkBtn('Rotate Y', '#4c1d95', () => this.setEditMode('rotate'));

      const roleSelect = makeElement('select', {
        style: {
          width: '100%', padding: '5px', background: '#0e141f', color: '#e2e8f0',
          border: '1px solid #334155', borderRadius: '4px', fontSize: '11px', marginBottom: '6px'
        },
        onchange: (e) => {
          const p = this.getSelectedProp();
          if (p?.setRole) {
            p.setRole(e.target.value);
            this._syncDialog();
          }
        }
      }, [
        makeElement('option', { value: 'world_prop' }, 'Role: Scene / Desk Prop'),
        makeElement('option', { value: 'console_mic' }, 'Role: Replace Console Microphone')
      ]);

      const mkAxis = (label, min, max, step, onChange) => {
        const valEl = makeElement('span', { style: { float: 'right', color: '#7dd3fc' } }, '0');
        const inp = makeElement('input', {
          type: 'range', min: String(min), max: String(max), step: String(step), value: '0',
          style: { width: '100%', accentColor: '#22d3ee', marginBottom: '2px' },
          oninput: (e) => { const v = parseFloat(e.target.value); valEl.textContent = v.toFixed(2); onChange(v); }
        });
        return { inp, valEl, row: makeElement('div', { style: { fontSize: '10.5px', color: '#cbd5e1' } }, [label, valEl, inp]) };
      };

      const sRotX = mkAxis('Pitch (X rad)', -3.14, 3.14, 0.05, (v) => {
        const p = this.getSelectedProp(); const obj = p?.getObject3D();
        if (obj) { obj.rotation.x = v; obj.updateMatrixWorld(true); p.onTransformChanged?.(); this._updateHelpers(); }
      });
      const sRotY = mkAxis('Yaw (Y rad)', -3.14, 3.14, 0.05, (v) => {
        const p = this.getSelectedProp(); const obj = p?.getObject3D();
        if (obj) { obj.rotation.y = v; obj.updateMatrixWorld(true); p.onTransformChanged?.(); this._updateHelpers(); }
      });
      const sRotZ = mkAxis('Roll (Z rad)', -3.14, 3.14, 0.05, (v) => {
        const p = this.getSelectedProp(); const obj = p?.getObject3D();
        if (obj) { obj.rotation.z = v; obj.updateMatrixWorld(true); p.onTransformChanged?.(); this._updateHelpers(); }
      });
      const sScale = mkAxis('Scale', 0.2, 3.5, 0.05, (v) => {
        const p = this.getSelectedProp(); const obj = p?.getObject3D();
        if (obj) { obj.scale.setScalar(v); obj.updateMatrixWorld(true); p.onTransformChanged?.(); this._updateHelpers(); }
      });
      const sPosY = mkAxis('Elevation (Y)', -1.5, 2.5, 0.02, (v) => {
        const p = this.getSelectedProp(); const obj = p?.getObject3D();
        if (obj) { obj.position.y = v; obj.updateMatrixWorld(true); p.onTransformChanged?.(); this._updateHelpers(); }
      });

      const infoEl = makeElement('div', { style: { fontSize: '10px', fontFamily: 'monospace', color: '#94a3b8', marginBottom: '5px', lineHeight: '1.35' } }, 'Drop .glb files onto the 3D scene.');

      const content = makeElement('div', {}, [
        makeElement('div', { style: { display: 'flex', gap: '4px', marginBottom: '4px' } }, [
          mkBtn('📦 Import .GLB', '#0f4c5c', () => fileInput.click()),
          mkBtn('🎙 Bind Mic', '#7f1d1d', () => {
            const p = this.getSelectedProp();
            if (p?.setRole) {
              p.setRole('console_mic');
              this._syncDialog();
              this._toast(`🎙 Mounted "${p.name}" onto Console Mic!`, 'pleasure');
            }
          }),
          mkBtn('🍵 Teacup', '#2a2214', () => this.spawnNurbsTeacup())
        ]),
        makeElement('div', { style: { display: 'flex', gap: '4px', marginBottom: '4px' } }, [
          mkBtn('🎲 Desk Spot', '#1e293b', () => this.placeOnRandomOpenDeskSpot()),
          mkBtn('📐 Snap', '#1e293b', () => this.snapSelectedToSurface()),
          mkBtn('🔍 Copy Spec', '#1e3a5f', () => this.inspectSelectedProp())
        ]),
        makeElement('div', { style: { display: 'flex', gap: '4px', marginBottom: '6px' } }, [
          mkBtn('🎬 Fly & Act', '#3b2810', () => this.flyAndActivateSelected()),
          mkBtn('🤖 Ask LLM', '#312e81', () => (this.mainApp?.openLLMBridge || this.mainApp?._openLLMBridge)?.call(this.mainApp))
        ]),
        fileInput,
        listEl,
        makeElement('div', { style: { display: 'flex', gap: '4px', marginBottom: '6px' } }, [btnModeOff, btnModeXZ, btnModeVert, btnModeRot]),
        roleSelect,
        sRotX.row,
        sRotY.row,
        sRotZ.row,
        sScale.row,
        sPosY.row,
        infoEl,
        makeElement('div', { style: { display: 'flex', gap: '4px' } }, [
          mkBtn('💾 Remember Spot', '#065f46', () => this.rememberSelectedProp()),
          mkBtn('🗑 Remove', '#7f1d1d', () => { if (this.selectedId) this.removeProp(this.selectedId, true); })
        ])
      ]);

      this.refs = { listEl, btnModeOff, btnModeXZ, btnModeVert, btnModeRot, roleSelect, sRotX, sRotY, sRotZ, sScale, sPosY, infoEl };
      this.dialog = UITools.makeDialog({
        env: this.mainApp.env,
        title: '🧰 Prop & GLB Studio',
        contentElement: content,
        size: [345, 'auto'],
        position: [26, 76],
        onClose: () => { this.dialog = null; this.setEditMode('off'); }
      });
      this._syncDialog();
    }

  _syncDialog(transformOnly = false) {
      const r = this.refs;
      if (!r.listEl || !this.dialog) return;

      const p = this.getSelectedProp();
      const obj = p?.getObject3D();
      if (obj) {
        if (r.sRotX) { r.sRotX.inp.value = String(obj.rotation.x); r.sRotX.valEl.textContent = obj.rotation.x.toFixed(2); }
        if (r.sRotY) { r.sRotY.inp.value = String(obj.rotation.y); r.sRotY.valEl.textContent = obj.rotation.y.toFixed(2); }
        if (r.sRotZ) { r.sRotZ.inp.value = String(obj.rotation.z); r.sRotZ.valEl.textContent = obj.rotation.z.toFixed(2); }
        r.sScale.inp.value = String(obj.scale.x);
        r.sScale.valEl.textContent = obj.scale.x.toFixed(2);
        r.sPosY.inp.value = String(obj.position.y);
        r.sPosY.valEl.textContent = obj.position.y.toFixed(2);
        if (r.infoEl) {
          const dims = p.inspection?.rawSize ? ` | Raw [${p.inspection.rawSize.join('×')}] (${p.inspection.dominantAxis?.toUpperCase()}-up)` : '';
          r.infoEl.textContent = `Pos (${obj.position.x.toFixed(2)}, ${obj.position.y.toFixed(2)}, ${obj.position.z.toFixed(2)})${dims}`;
        }
      }
      if (transformOnly) return;

      const modeMap = {
        off: r.btnModeOff,
        'move-xz': r.btnModeXZ,
        'move-vert': r.btnModeVert,
        rotate: r.btnModeRot
      };
      Object.entries(modeMap).forEach(([k, btn]) => {
        if (btn) btn.style.outline = this.editMode === k ? '2px solid #22d3ee' : 'none';
      });

      if (r.roleSelect) {
        r.roleSelect.disabled = !p || p.kind !== 'glb';
        if (p?.role === 'console_mic' || p?.role === 'world_prop') {
          r.roleSelect.value = p.role;
        }
      }

      r.listEl.innerHTML = '';
      this.props.forEach((item) => {
        const sel = item.id === this.selectedId;
        const isRec = item.signature && Boolean(this._recipes[item.signature]);
        r.listEl.appendChild(makeElement('div', {
          style: {
            padding: '4px 6px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            background: sel ? 'rgba(34, 211, 238, 0.18)' : 'transparent',
            color: sel ? '#cffafe' : '#cbd5e1'
          },
          onclick: () => { this.selectedId = item.id; this._updateHelpers(); this._syncDialog(); }
        }, [
          makeElement('span', {}, `${item.kind === 'glb' ? '📦' : '⚙'} ${item.name}`),
          makeElement('span', { style: { fontSize: '9.5px', color: isRec ? '#4ade80' : '#94a3b8' } }, item.role === 'console_mic' ? 'MIC SLOT' : (isRec ? 'SAVED' : item.kind.toUpperCase()))
        ]));
      });
    }
  getRecipesSummary() {
    return Object.values(this._recipes).map((r) => ({
      fileName: r.fileName,
      signature: r.signature,
      role: r.role,
      position: r.position,
      rotation: r.rotation,
      scale: r.scale
    }));
  }

  update(dtSec) {
    for (const m of this._mixers) {
      if (m.playing && m.mixer) m.mixer.update(dtSec);
    }
    if (this._boxHelper?.visible) {
      const p = this.getSelectedProp();
      const obj = p?.getObject3D();
      if (obj) this._boxHelper.setFromObject(obj);
    }
  }

  destroy() {
    if (this.dialog) {
      try { this.dialog.close(); } catch (e) {}
      this.dialog = null;
    }
    if (this._dropOverlay && this._dropOverlay.parentElement) {
      this._dropOverlay.parentElement.removeChild(this._dropOverlay);
    }
    this._dropOverlay = null;
    for (const h of ['_boxHelper', '_planeRing']) {
      if (this[h]) {
        if (this[h].parent) this[h].parent.remove(this[h]);
        this[h].geometry?.dispose();
        this[h].material?.dispose();
        this[h] = null;
      }
    }
    this.props = [];
    this._mixers = [];
  }

  _extractGLBInspection(gltf, rawScene) {
      const THREE = this.app.THREE;
      rawScene.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(rawScene);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      const rawCenter = rawBox.getCenter(new THREE.Vector3());
      const maxDim = Math.max(0.001, rawSize.x, rawSize.y, rawSize.z);
      const r4 = (v) => Math.round(v * 10000) / 10000;

      let dominantAxis = 'y';
      if (rawSize.x >= rawSize.y && rawSize.x >= rawSize.z) dominantAxis = 'x';
      else if (rawSize.z >= rawSize.y && rawSize.z >= rawSize.x) dominantAxis = 'z';

      const meshes = [];
      const materials = [];
      const seenMat = new Set();
      rawScene.traverse((c) => {
        if (c.isMesh) {
          const b = new THREE.Box3().setFromObject(c);
          const s = b.getSize(new THREE.Vector3());
          const ctr = b.getCenter(new THREE.Vector3());
          const verts = c.geometry?.attributes?.position?.count || 0;
          const mList = Array.isArray(c.material) ? c.material : [c.material];
          mList.forEach((m) => {
            if (m && !seenMat.has(m)) {
              seenMat.add(m);
              materials.push({
                name: m.name || '(unnamed_mat)',
                color: m.color ? '#' + m.color.getHexString() : null,
                metalness: m.metalness !== undefined ? r4(m.metalness) : null,
                roughness: m.roughness !== undefined ? r4(m.roughness) : null
              });
            }
          });
          meshes.push({
            name: c.name || '(unnamed_mesh)',
            vertices: verts,
            size: [r4(s.x), r4(s.y), r4(s.z)],
            center: [r4(ctr.x), r4(ctr.y), r4(ctr.z)],
            minY: r4(b.min.y),
            maxY: r4(b.max.y)
          });
        }
      });

      let nodeCount = 0;
      const summarizeNode = (node, depth = 0) => {
        if (depth > 4 || nodeCount > 40) return null;
        nodeCount++;
        const out = {
          name: node.name || '(node)',
          type: node.type,
          pos: [r4(node.position.x), r4(node.position.y), r4(node.position.z)],
          rot: [r4(node.rotation.x), r4(node.rotation.y), r4(node.rotation.z)]
        };
        if (node.children && node.children.length > 0 && depth < 4) {
          out.children = node.children.map((ch) => summarizeNode(ch, depth + 1)).filter(Boolean);
        }
        return out;
      };

      const animations = (gltf.animations || []).map((a) => ({
        name: a.name || '(clip)',
        durationSec: r4(a.duration || 0)
      }));

      return {
        rawSize: [r4(rawSize.x), r4(rawSize.y), r4(rawSize.z)],
        rawMin: [r4(rawBox.min.x), r4(rawBox.min.y), r4(rawBox.min.z)],
        rawMax: [r4(rawBox.max.x), r4(rawBox.max.y), r4(rawBox.max.z)],
        rawCenter: [r4(rawCenter.x), r4(rawCenter.y), r4(rawCenter.z)],
        dominantAxis,
        recommendedDeskNormScale: r4(0.22 / maxDim),
        recommendedMicNormScale: r4(0.26 / maxDim),
        meshCount: meshes.length,
        meshes: meshes.slice(0, 32),
        materials: materials.slice(0, 16),
        nodeTree: summarizeNode(rawScene, 0),
        animations
      };
    }

  _findOpenDeskSpot(footprintRadius = 0.16) {
      const THREE = this.app.THREE;
      const ws = this._getWorkshopScene();
      if (!this._isWorkshopActive() || !ws) {
        const angle = Math.random() * Math.PI * 2;
        const r = 0.85 + Math.random() * 0.35;
        const baseY = this.mainApp?.bbox ? this.mainApp.bbox.min.y : 0;
        return new THREE.Vector3(Math.cos(angle) * r, baseY, Math.sin(angle) * r);
      }

      const zones = typeof ws.getDeskDropZones === 'function'
        ? ws.getDeskDropZones()
        : [{ xMin: -1.12, xMax: 0.48, zMin: -2.28, zMax: -1.72, y: 0.895, reserved: [] }];

      const existingCenters = [];
      for (const z of zones) {
        if (Array.isArray(z.reserved)) {
          for (const r of z.reserved) existingCenters.push(r);
        }
      }
      for (const p of this.props) {
        if (p.kind !== 'glb' || p.role === 'console_mic') continue;
        const obj = p.getObject3D?.();
        if (obj) {
          const wp = new THREE.Vector3();
          obj.getWorldPosition(wp);
          existingCenters.push({ x: wp.x, z: wp.z, r: 0.16 });
        }
      }

      let bestSpot = null;
      let bestClearance = -Infinity;

      for (let attempt = 0; attempt < 48; attempt++) {
        const zone = zones[attempt % zones.length];
        const pad = Math.min(0.10, (zone.xMax - zone.xMin) * 0.18);
        const x = zone.xMin + pad + Math.random() * Math.max(0.05, (zone.xMax - zone.xMin) - pad * 2);
        const z = zone.zMin + pad + Math.max(0, Math.random() * Math.max(0.05, (zone.zMax - zone.zMin) - pad * 2));

        let minClear = Infinity;
        for (const item of existingCenters) {
          const dist = Math.hypot(x - item.x, z - item.z) - (item.r || 0.14) - footprintRadius;
          if (dist < minClear) minClear = dist;
        }

        if (minClear > bestClearance) {
          bestClearance = minClear;
          bestSpot = new THREE.Vector3(x, zone.y, z);
        }
        if (minClear >= 0.08 && attempt >= 10) break;
      }

      return bestSpot || new THREE.Vector3(-0.32, 0.895, -1.85);
    }
  async inspectSelectedProp() {
      const p = this.getSelectedProp();
      if (!p) {
        this.mainApp?._showEventToast('Select a prop in Prop Studio first.', 'info');
        return null;
      }
      const obj = p.getObject3D?.();
      const payload = {
        id: p.id,
        name: p.name,
        fileName: p.fileName || null,
        role: p.role,
        currentTransform: obj ? {
          position: [Number(obj.position.x.toFixed(4)), Number(obj.position.y.toFixed(4)), Number(obj.position.z.toFixed(4))],
          rotation: [Number(obj.rotation.x.toFixed(4)), Number(obj.rotation.y.toFixed(4)), Number(obj.rotation.z.toFixed(4))],
          scale: Number(obj.scale.x.toFixed(4))
        } : null,
        inspection: p.inspection || null
      };
      const fence = '\x60\x60\x60';
      const text = `${fence}json\n${JSON.stringify(payload, null, 2)}\n${fence}`;
      try {
        await navigator.clipboard.writeText(text);
        this.mainApp?._showEventToast(`🔍 Copied "${p.name}" GLB geometry spec to clipboard!`, 'pleasure');
      } catch (e) {
        console.log('[PropStudio Inspection]', text);
        this.mainApp?._showEventToast(`🔍 Logged "${p.name}" spec to console.`, 'info');
      }
      return payload;
    }

  placeOnRandomOpenDeskSpot() {
      const p = this.getSelectedProp();
      const obj = p?.getObject3D?.();
      if (!p || !obj) return;
      if (p.role === 'console_mic' && p.setRole) {
        p.setRole('world_prop');
      }
      const spot = this._findOpenDeskSpot(0.14);
      obj.position.copy(spot);
      obj.rotation.set(0, (Math.random() - 0.5) * 0.6, 0);
      obj.updateMatrixWorld(true);
      p.onTransformChanged?.();
      this._updateHelpers();
      this._syncDialog(true);
      this.mainApp?._showEventToast(`🎲 Moved "${p.name}" to open desk spot`, 'info');
    }

  _getWorkshopScene() {
      return this.mainApp?.workshopScene || null;
    }

  _isWorkshopActive() {
      return Boolean(this.mainApp?.workshopEnabled || this.mainApp?.workshopScene);
    }

  _getAnalogConsole() {
      return this.mainApp?.analogConsole || this.mainApp?._embeddedMachine?.analogConsole || null;
    }

  _toast(msg, variant = 'info') {
      if (typeof this.mainApp?._showEventToast === 'function') {
        this.mainApp._showEventToast(msg, variant);
      } else if (this.mainApp?._feedbackEl) {
        this.mainApp._feedbackEl.textContent = msg;
      }
    }

  async spawnNurbsTeacup() {
      if (!this.app?.THREE) return null;
      const THREE = this.app.THREE;
      if (typeof globalThis.Teacup === 'undefined' && typeof this.mainApp?._resolveCrossAppUrl === 'function') {
        const url = this.mainApp._resolveCrossAppUrl('teacup/src/Teacup.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load ' + url));
          document.head.appendChild(s);
        }).catch(() => {});
      }
      if (typeof globalThis.Teacup === 'undefined') {
        this._toast('Teacup module not reachable.', 'info');
        return null;
      }

      const existing = this.props.find((p) => p.id === 'prop_nurbs_teacup');
      if (existing) {
        this.selectedId = existing.id;
        this.placeOnRandomOpenDeskSpot();
        return existing;
      }

      const tc = new globalThis.Teacup();
      tc.THREE = THREE;
      tc.app = { THREE, modules: {} };
      tc.material = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#c81e2a'),
        metalness: 0.12,
        roughness: 0.14,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        side: THREE.DoubleSide
      });
      tc.surfaceGroup = new THREE.Group();
      tc.controlHelpersGroup = new THREE.Group();
      tc.params.resolution = 16;
      tc._rebuildTeacup();

      const wrapper = tc.surfaceGroup;
      wrapper.name = 'Prop_NurbsTeacup';
      wrapper.scale.setScalar(0.115);
      const spot = this._findOpenDeskSpot(0.12);
      wrapper.position.copy(spot);
      wrapper.rotation.y = (Math.random() - 0.5) * 1.2;
      this.app.scene.add(wrapper);
      wrapper.updateMatrixWorld(true);

      const palette = ['#c81e2a', '#0ea5e9', '#10b981', '#f59e0b', '#e2e8f0', '#8b5cf6'];
      let colorIdx = 0;

      const adapter = {
        id: 'prop_nurbs_teacup',
        name: '🍵 NURBS Ceramic Teacup',
        kind: 'subapp',
        role: 'world_prop',
        getObject3D: () => wrapper,
        onTransformChanged: () => wrapper.updateMatrixWorld(true),
        onActivate: () => {
          colorIdx = (colorIdx + 1) % palette.length;
          tc.material.color.set(palette[colorIdx]);
          tc.params.handleStretch = 0.45 + Math.random() * 0.55;
          tc.params.cupSquareness = Math.random() * 0.65;
          tc._rebuildTeacup();
          this.mainApp?._playPropSound?.('holo');
          this._toast(`🍵 Teacup Glaze & NURBS Morph (${palette[colorIdx]})`, 'pleasure');
        },
        getCameraFocusPose: () => {
          const p = new THREE.Vector3();
          wrapper.getWorldPosition(p);
          return { camPos: [p.x + 0.36, p.y + 0.28, p.z + 0.42], lookPos: [p.x, p.y + 0.06, p.z] };
        }
      };

      this.registerAdapter(adapter);
      this.selectedId = adapter.id;
      this._updateHelpers();
      this._syncDialog();
      this._toast('🍵 Placed NURBS Ceramic Teacup on an open desk spot!', 'pleasure');
      return adapter;
    }
}

globalThis.PropStudio = PropStudio;
if (typeof module !== "undefined" && module.exports) module.exports = PropStudio;