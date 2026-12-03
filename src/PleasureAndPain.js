class PleasureAndPain {
  getThemeColors() {
      const THREE = this.app.THREE;
      return [
        new THREE.Color(0xff0000), 
        new THREE.Color(0x00ff00), 
        new THREE.Color(0x0044ff), 
        new THREE.Color(0xffff00), 
        new THREE.Color(0x8800ff), 
        new THREE.Color(0xff00ff), 
        new THREE.Color(0x00ffff), 
      ];
    }

  constructor() {
          this.app = null;
          this.meshes = [];
          this.loadedModel = null;
          this.sharedNeuronMaterial = null;
          this.neuronGrid = null;
          this.gridWalker = null;
          this.feedbackWave = null;
          this.fluidReservoirs = null;
          this.droneCam = null;
          this.droneCamEnabled = false;
          this.devices = null;
          this.autoTrainer = null;
          this.trainingLab = null;
          this.analogConsole = null;
          this.analogDialog = null;
          this._workshopBridge = null;
          this.turntableEnabled = false;
          this.turntableSpeed = 0.24;
          this.dictatedNotes = '';
          this.aiQueue = [];
          this.userInteractionLog = [];
          this.manualStats = { buttonPresses: 0, hits: 0, matchedColorHits: 0, wrongBulbs: 0, timeouts: 0, rewards: 0, punishes: 0 };

          this._voiceActive = false;
          this._voiceRec = null;
          this._micStream = null;
          this._micAudioCtx = null;
          this._micAnalyser = null;
          this._micDataArray = null;
          this._voiceLevel = 0;

          this.midiAccess = null;
          this.midiDeviceName = null;
          this.midiLearnTarget = null;
          this.midiLastEvent = '';
          this.midiPulseAt = 0;
          this.midiMappings = this._loadMidiMappings ? this._loadMidiMappings() : {};

          this.showPathways = true;
          this.activeTargetBulb = null;
          this.ui = null;
          this.hudElement = null;
          this.hudStatusEl = null;
          this.hudAutoTrainMeta = null;
          this.hudProgressFill = null;
          this.hudRewardBtn = null;
          this.hudPunishBtn = null;
          this.hudAutoTrainBtn = null;
          this.hudBloomBtn = null;
          this.hudWorkshopBtn = null;
          this.hudFlyInBtn = null;
          this.hudOscBtn = null;
          this.hudDepthBtn = null;

          this._toastEl = null;
          this._toastTimer = null;
          this._toastRepeatCount = 0;
          this._toastLastKey = null;
          this._toastLastTime = 0;

          this.clickPivotMode = false;
          this._depthReticle = null;
          this._depthBoxHelper = null;
          this._depthHoveredMesh = null;
          this._pivotMarker = null;
          this._pivotMarkerTimer = 0;
          this._camAnim = null;

          this.machineRoot = null;
          this.frameGroup = null;
          this._frameParts = null;
          this._conduitGroup = null;
          this.cornerGizmo = null;
          this.workshopScene = null;
          this.workshopEnabled = false;
          this.workshopMount = 'floor-pedestal';
          this.workshopScale = 0.42;
          this.workshopRenderMode = 'shaded-edges';
          this.workshopLightLevel = 0.45;
          this.workshopAutoCutaway = true;
          this.studioLightsEnabled = true;
          this._currentMachineRenderMode = null;
          this._suppressBloomForWireframe = false;
          this._embeddedMode = false;
          this._statusCallback = null;
          this._modeMats = null;
          this.onGridRebuilt = null;
          this.onBloomStateChange = null;
          this._flyInState = null;
          this._bootState = null;
          this.showreel = null;

          this.oscillationEnabled = false;
          this.oscillationRadius = 0.10;
          this.oscillationSpeed = 0.32;
          this._oscPhase = 0;
          this._oscBlend = 0;
          this._oscLastTime = 0;
          this._appliedOscDelta = null;

          this.activeSequence = null;

          this.colorsRandomized = false;
          this.strengthRandomized = true;
          this.directionalityRandomized = false;
          this.bloomEnabled = false;
          this.bloomStrength = 1.15;
          this.bloomThreshold = 1.12;
          this.composer = null;
          this._hasActiveStrengthAnim = false;

          this.weightPow = 3.4;
          this.speed = 95;
          this.maxSteps = 180;
          this.pathFadeSeconds = 4.5;
          this.terminologyMode = 'punish/reward';

          this.warmthDecay = 1;
          this.cooldownInterval = 100;
          this.backtrackPenalty = 6.5;
          this.forwardBonus = 2.8;
          this.randomChoiceRatio = 0.05;
          this.bulbDetectionRange = 0.24;
          this.bulbAttractionRange = 0.54;
          this.bulbAttractionStrength = 2.8;

          this.trainingConfig = {
            name: 'Bio_MassBalanced_v3',
            minStrength: 0.12,
            maxStrength: 1.85,
            baselineStrength: 0.46,
            targetMeanStrength: 0.48,
            rewardRate: 0.44,
            punishRate: 0.34,
            directionalityRate: 0.30,
            lateralPullRate: 0.36,
            lateralThreshold: 0.72,
            inertiaFactor: 1.4,
            consolidationRate: 0.22,
            consolidationShield: 2.2,
            consolidationPull: 0.45,
            exitFloor: 0.30,
            homeostasisRate: 0.0003,
            interiorBias: 0.30,
            axonPolarityWeight: 4.1,
            efficiencyGateLateral: true,
            pathTailBias: true,
            weightPow: 3.4,
            forwardBonus: 2.8,
            backtrackPenalty: 6.5,
            bulbAttractionRange: 0.54,
            bulbAttractionStrength: 2.8
          };

          this.gridParams = {
            nx: 7,
            ny: 15,
            nz: 15,
            radius: 0.046,
            transparency: 0.72,
          };

          this.externalCount = 10;
        }
  _setupUI() {
      this.ui = new NetworkControlsUI(this);
      this.controlsDialog = this.ui.build();
    }

  _clearSceneGeometry() {
          this._clearNetworkFrame();
          this._frameParts = null;
          this._clearExternalElements();
          if (this.neuronGrid) {
            this.neuronGrid.clear();
          }

          if (this.loadedModel) {
            this.app.remove(this.loadedModel);
            this.loadedModel = null;
          }
        }
  _generateSaturatedColor() {
      const THREE = this.app.THREE;
      const c = new THREE.Color(),
        v = [0, 1, Math.random()];
      v.sort(() => Math.random() - 0.5);
      return c.setRGB(v[0], v[1], v[2]), c;
    }

  _applyPaintToObject(intersect) {
      const THREE = this.app.THREE;
      const object = intersect.object;
      if (!object) return;

      object.userData.locked = true;

      if (object.isMesh) {
        const newMaterial = new THREE.MeshStandardMaterial({});
        newMaterial.color.set(this._generateSaturatedColor());

        if (Math.random() > 0.4) {
          newMaterial.metalness = Math.random();
          newMaterial.roughness = Math.random() * 0.4;
        } else {
          newMaterial.metalness = 0.0;
          newMaterial.roughness = 0.9;
        }

        const oldMaterial = object.material;
        object.material = newMaterial;
        if (oldMaterial && oldMaterial !== this.sharedNeuronMaterial) {
          oldMaterial.dispose();
        }
      }
    }

  destroy() {
        this.destroyed = true;
        this.cancelWorkshopFlyIn(true);
        this._finishBootSequence(false);
        this.setWorkshopRenderMode('shaded-edges');
        this._disposeModeMats();

        if (this.cornerGizmo) {
          this.cornerGizmo.dispose();
          this.cornerGizmo = null;
        }
        if (this.steampunkPedestal) {
          this.steampunkPedestal.dispose();
          this.steampunkPedestal = null;
        }

        if (this.midiAccess) {
          try {
            for (const inp of this.midiAccess.inputs.values()) inp.onmidimessage = null;
          } catch (e) {}
          this.midiAccess = null;
        }

        if (this._voiceActive) {
          this._voiceActive = false;
          try { this._voiceRec?.stop(); } catch (e) {}
        }
        if (this._micStream) {
          this._micStream.getTracks().forEach((t) => t.stop());
          this._micStream = null;
        }
        if (this._micAudioCtx && this._micAudioCtx.state !== 'closed') {
          try { this._micAudioCtx.close(); } catch (e) {}
        }
        this._micAudioCtx = null;
        this._micAnalyser = null;

        if (this.pluginBus) {
          this.pluginBus.destroy();
          this.pluginBus = null;
        }
        if (this.llmBridge) {
          this.llmBridge.destroy();
          this.llmBridge = null;
        }
        if (this.propStudio) {
          this.propStudio.destroy();
          this.propStudio = null;
        }
        if (this.analogDialog) {
          this.analogDialog.close();
          this.analogDialog = null;
        }
        if (this.analogConsole) {
          this.analogConsole.dispose();
          this.analogConsole = null;
        }
        if (this.trainingLab) {
          this.trainingLab.destroy();
          this.trainingLab = null;
        }
        if (this.showreel) {
          this.showreel.destroy();
          this.showreel = null;
        }
        if (this._toastTimer) {
          clearTimeout(this._toastTimer);
          this._toastTimer = null;
        }
        if (this._toastEl && this._toastEl.parentElement) {
          this._toastEl.parentElement.removeChild(this._toastEl);
        }
        this._toastEl = null;

        for (const key of ['_pivotMarker', '_depthReticle', '_depthBoxHelper']) {
          if (this[key]) {
            if (this[key].parent) this[key].parent.remove(this[key]);
            this[key].traverse?.((c) => {
              if (c.geometry) c.geometry.dispose();
              if (c.material) c.material.dispose();
            });
            this[key] = null;
          }
        }
        this._camAnim = null;

        if (this.gearsExhibit) {
          this.gearsExhibit.destroy();
          this.gearsExhibit = null;
        }
        if (this.autoTrainer) {
          this.autoTrainer.destroy();
          this.autoTrainer = null;
        }
        this.activeTargetBulb = null;

        if (this.droneCam) {
          this.droneCam.dispose();
          this.droneCam = null;
        }
        if (this.workshopScene) {
          try { this.workshopScene.dispose(); } catch (e) {}
          this.workshopScene = null;
        }
        this.workshopEnabled = false;

        if (this.fluidReservoirs) {
          this.fluidReservoirs.destroy();
          this.fluidReservoirs = null;
        }
        if (this.feedbackWave) {
          this.feedbackWave.destroy();
          this.feedbackWave = null;
        }
        if (this.gridWalker) {
          this.gridWalker.destroy();
          this.gridWalker = null;
        }
        if (this.ui) {
          this.ui.close();
          this.ui = null;
        }
        if (this.hudElement && this.hudElement.parentElement) {
          this.hudElement.parentElement.removeChild(this.hudElement);
        }
        this.hudElement = null;
        if (this.composer && typeof this.composer.dispose === 'function') {
          try { this.composer.dispose(); } catch (e) {}
        }
        this.composer = null;

        this.cleanupHighlightSequence();
        this._clearSceneGeometry();
        if (this.devices) {
          this.devices.destroy();
          this.devices = null;
        }
        if (this.machineRoot && this.machineRoot.parent) {
          this.machineRoot.parent.remove(this.machineRoot);
        }
        this.machineRoot = null;

        if (Array.isArray(this.cleanupFns)) {
          for (const cleanup of this.cleanupFns.splice(0)) {
            try { cleanup(); } catch (error) {}
          }
        }

        if (this.app && typeof this.app.destroy === 'function') {
          try { this.app.destroy(); } catch (error) {}
        }

        if (this.rootElement && this.rootElement.parentElement) {
          this.rootElement.parentElement.removeChild(this.rootElement);
        }

        this.rootElement = null;
        this.app = null;
        this.meshes = [];
        this.loadedModel = null;

        if (window.basic3d === this) {
          window.basic3d = null;
        }
      }
  async run(env) {
          if (this.rootElement) {
            this.destroy();
          }

          this.destroyed = false;
          this.cleanupFns = [];
          this.env = env;

          if (!env || !env.container) {
            throw new Error(
              '[PleasureAndPain] run() requires an environment object with a valid container.'
            );
          }

          const parentElement = env.container;
          if (parentElement === document.body) {
            document.documentElement.style.height = '100%';
            document.documentElement.style.width = '100%';
            document.documentElement.style.margin = '0';
            document.body.style.height = '100%';
            document.body.style.width = '100%';
            document.body.style.margin = '0';
          }

          parentElement.style.position = 'relative';
          parentElement.style.width = '100%';
          parentElement.style.height = '100%';
          parentElement.style.margin = '0';
          parentElement.style.padding = '0';
          parentElement.style.overflow = 'hidden';
          parentElement.style.background = '#06090f';

          const canvasId = 'basic3d-canvas-' + Math.random().toString(36).slice(2);
          const canvasContainer = makeElement('div', {
            id: canvasId,
            style: {
              position: 'absolute',
              top: '0',
              left: '0',
              right: '0',
              bottom: '0',
              overflow: 'hidden',
              background: '#06090f'
            }
          });
          parentElement.appendChild(canvasContainer);
          this.rootElement = canvasContainer;

          if (parentElement._vibesAppResizeObserver) {
            try { parentElement._vibesAppResizeObserver.disconnect(); } catch (e) {}
            parentElement._vibesAppResizeObserver = null;
          }

          if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver((entries) => {
              for (const entry of entries) {
                if (!this.destroyed && typeof this.onResize === 'function') {
                  this.onResize(entry.contentRect.width, entry.contentRect.height);
                }
              }
            });
            ro.observe(parentElement);
            parentElement._vibesAppResizeObserver = ro;
            this.cleanupFns.push(() => {
              ro.disconnect();
              if (parentElement._vibesAppResizeObserver === ro) {
                parentElement._vibesAppResizeObserver = null;
              }
            });
          }

          this.app = new ThreeJSLoader(canvasId, {
            cameraPos: { x: 0.8, y: 1.5, z: 2.2 },
            enableControls: true,
            useThickLines: false,
            useRaycaster: true,
            commonLoaders: true,
            environment: false,
            hdrPath: ''
          });

          await this.app.init(canvasContainer);
          if (this.destroyed) return this;

          const THREE = this.app.THREE;
          if (this.app.scene) {
            this.app.scene.background = new THREE.Color(0x06090f);
            if (Array.isArray(this.app.studioLights)) {
              if (this.app.studioLights[0]) {
                this.app.studioLights[0].intensity = 0.95;
                this.app.studioLights[0].groundColor.setHex(0x4a5d80);
              }
              if (this.app.studioLights[1]) this.app.studioLights[1].intensity = 1.15;
              if (this.app.studioLights[2]) this.app.studioLights[2].intensity = 0.65;
            }
            const rimFill = new THREE.DirectionalLight(0x99c2ff, 0.65);
            rimFill.position.set(-2, -5, -5);
            this.app.scene.add(rimFill);
          }

          const initialRect = parentElement.getBoundingClientRect();
          if (initialRect.width > 0 && initialRect.height > 0 && typeof this.onResize === 'function') {
            this.onResize(initialRect.width, initialRect.height);
          }

          this.pointer = new THREE.Vector2();
          this.machineRoot = new THREE.Group();
          this.machineRoot.name = 'PleasureAndPainMachineRoot';
          this.app.scene.add(this.machineRoot);

          this.devices = new ExternalDeviceManager(this.app, this);
          this.gridWalker = new GridWalker(this.app, this);
          this.feedbackWave = typeof FeedbackWave !== 'undefined' ? new FeedbackWave(this.app, this) : null;
          this.fluidReservoirs = typeof FluidReservoirs !== 'undefined' ? new FluidReservoirs(this.app, this) : null;
          this.autoTrainer = typeof AutoTrainer !== 'undefined' ? new AutoTrainer(this) : null;

          this.trainingConfig.maxStrength = 2.55;
          await this._ensureNeuronShapeGeometry();
          if (this.destroyed) return this;

          this._buildHexagonalGrid(true);
          this._ensureFeedbackWave();
          this._ensureFluidReservoirs();
          await this._ensureSteampunkPedestal();
          await this._ensureCornerGizmo();
          this._ensureTrainingLab();
          await this._ensureAnalogConsole();
          await this._ensurePropStudio();
          this._setupUI();
          this._setupQuickHUD(canvasContainer);
          this._setupRaycasting();
          this._installCameraOscillation();

          if (this.bloomEnabled) {
            this._setupBloomPostProcessing().catch((err) => console.error(err));
          }

          this.app.onUpdateCallback = () => {
            this._updateAnimations();
          };

          this.app.renderer.setAnimationLoop(() => {
            if (this.destroyed) return;
            if (this.app.controls) this.app.controls.update();
            if (this.app.onUpdateCallback) this.app.onUpdateCallback();

            if (this.bloomEnabled && this.composer && !this._suppressBloomForWireframe) {
              this.composer.render();
            } else {
              this.app.renderer.render(this.app.scene, this.app.camera);
            }
          });

          if (env && typeof env.requestKeystrokeControl === 'function') {
            env.requestKeystrokeControl((active) => {
              this.isKeystrokeCaptureActive = active;
            });
          } else {
            this.isKeystrokeCaptureActive = true;
          }

          window.threeApp = this.app;
          window.basic3d = this;
          return this;
        }
  onResize(width, height) {
        if (this.app && typeof this.app.resize === 'function') {
          this.app.resize(width, height);
        }
        if (this.composer && width > 0 && height > 0) {
          this.composer.setSize(width, height);
        }
      }

  _buildHexagonalGrid(adjustCamera = false, options = {}) {
          this._finishBootSequence(true);
          this.cleanupHighlightSequence();
          this._clearSceneGeometry();

          if (this.gridWalker) {
            this.gridWalker.clearWalkers();
          }

          const container = this.getMachineContainer();
          if (!this.neuronGrid) {
            this.neuronGrid = new NeuronGrid(this.app, container);
          } else {
            this.neuronGrid.setParentGroup(container);
          }

          this.neuronGrid.build(
            this.gridParams.nx,
            this.gridParams.ny,
            this.gridParams.nz,
            this.gridParams.radius,
            this.gridParams.transparency
          );

          this.meshes = this.neuronGrid.meshes;
          this.sharedNeuronMaterial = this.neuronGrid.sharedMaterial;

          const THREE = this.app.THREE;
          const rawBbox = this.neuronGrid.bbox;
          const center = new THREE.Vector3();
          rawBbox.getCenter(center);

          this.bbox = rawBbox.clone();
          this.bbox.min.sub(center);
          this.bbox.max.sub(center);

          const resampled = options.resampledGrid;
          if (resampled && resampled.nodes?.length) {
            const { nx: onx, ny: ony, nz: onz, nodes } = resampled;
            const nnx = this.gridParams.nx;
            const nny = this.gridParams.ny;
            const nnz = this.gridParams.nz;
            for (const m of this.meshes) {
              const g = m.userData.gridCoords || { i: 0, j: 0, k: 0 };
              const oi = onx > 1 && nnx > 1 ? Math.round((g.i / (nnx - 1)) * (onx - 1)) : 0;
              const oj = ony > 1 && nny > 1 ? Math.round((g.j / (nny - 1)) * (ony - 1)) : 0;
              const ok = onz > 1 && nnz > 1 ? Math.round((g.k / (nnz - 1)) * (onz - 1)) : 0;
              const src = nodes[oi + oj * onx + ok * onx * ony];
              if (src) {
                m.userData.strength = src.s;
                m.userData.targetStrength = src.ts;
                m.userData.consolidation = src.c;
                m.userData.rewardScore = src.rs;
                m.userData.directionality = src.d;
                m.userData.targetDirectionality = src.td;
                m.userData.flowStrength = src.fs;
                m.userData.flowDir = src.fd ? src.fd.clone() : null;
                m.userData.targetDirVec = src.tdv ? src.tdv.clone() : null;
              }
            }
          } else {
            this.meshes.forEach((m) => {
              const s = this.strengthRandomized ? (0.30 + Math.random() * 0.46) : 0.5;
              m.userData.strength = s;
              m.userData.targetStrength = s;
              if (this.directionalityRandomized) {
                const d = 0.25 + Math.random() * 0.75;
                const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
                if (v.lengthSq() < 1e-4) v.set(0, 0, 1);
                v.normalize();
                m.userData.directionality = d;
                m.userData.targetDirectionality = d;
                m.userData.flowDir = v;
                m.userData.targetDirVec = v.clone().multiplyScalar(d);
              }
            });
          }

          if (this.colorsRandomized) {
            const colors = this.getThemeColors();
            this.meshes.forEach((m) => {
              if (m.userData.locked !== true) {
                const randomColor = colors[Math.floor(Math.random() * colors.length)];
                m.userData.originalColor = randomColor.clone();
                this._ensureUniqueMaterial(m);
                m.material.color.copy(randomColor);
              }
            });
          }

          this._applyStrengthAndOpacity();
          this._buildNetworkFrame();
          if (options.deviceSnapshots && this.devices?.restoreDevicesFromSnapshots) {
            this.devices.restoreDevicesFromSnapshots(options.deviceSnapshots);
            this._assignDeviceAnchors();
            this._buildDeviceConduits();
            if (this.autoTrainer) {
              this.autoTrainer.onDevicesChanged();
            }
          } else {
            this._spawnExternalElements(this.externalCount);
          }

          if (this.workshopEnabled && this.workshopScene) {
            this.setWorkshopMount(this.workshopScale, false);
          } else if (typeof this.onGridRebuilt === 'function') {
            this.onGridRebuilt(this._getFrameDims());
          }

          if (this._currentMachineRenderMode) {
            this.setWorkshopRenderMode(this._currentMachineRenderMode);
          }

          this.cornerGizmo?.refreshBounds(this._getFrameDims());

          if (adjustCamera) {
            this._adjustCameraToFit(this.bbox);
          }
        }
  _adjustCameraToFit(bbox) {
      const THREE = this.app.THREE;
      if (!bbox) return;

      if (this.app.camera) {
        this.app.camera.far = 1000;
        this.app.camera.updateProjectionMatrix();
      }

      const size = new THREE.Vector3();
      bbox.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 1.0);

      const fov = this.app.camera.fov * (Math.PI / 180);
      let cameraDistance = Math.abs(maxDim / 2 / Math.tan(fov / 2));
      cameraDistance *= 1.8;

      this.app.camera.position.set(maxDim * 1.0, maxDim * 0.9, cameraDistance);
      if (this.app.controls) {
        this.app.controls.target.set(0, 0, 0);
        this.app.controls.update();
      }
    }

  _ensureUniqueMaterial(mesh) {
      if (mesh.material === this.sharedNeuronMaterial) {
        mesh.material = this.sharedNeuronMaterial.clone();
      }
    }

  getAdjacentSpheres(targetMesh) {
      const D = 0.16;
      const tolerance = D * 1.15;
      const neighbors = [];
      const targetPos = targetMesh.position;

      this.meshes.forEach((mesh) => {
        if (mesh !== targetMesh) {
          const dist = targetPos.distanceTo(mesh.position);
          if (dist < tolerance) {
            neighbors.push(mesh);
          }
        }
      });
      return neighbors;
    }

  _updateSphereOpacity() {
      const val = this.gridParams.transparency;
      const isTransparent = val < 1.0;

      if (this.sharedSphereMaterial) {
        this.sharedSphereMaterial.transparent = isTransparent;
        this.sharedSphereMaterial.opacity = val;
        this.sharedSphereMaterial.needsUpdate = true;
      }

      this.meshes.forEach((mesh) => {
        const inActiveSeq =
          this.activeSequence &&
          (mesh === this.activeSequence.centerSphere ||
            this.activeSequence.adjSpheres.includes(mesh));
        if (!inActiveSeq) {
          mesh.material.transparent = isTransparent;
          mesh.material.opacity = val;
        }
      });
    }

  findAdjacentSpheres(targetMesh) {
      if (this.neuronGrid) {
        return this.neuronGrid.findAdjacentSpheres(targetMesh);
      }
      return [];
    }

  triggerHighlightSequence() {
      if (this.buttonInstances && this.buttonInstances.length > 0) {
        const randomBtn =
          this.buttonInstances[
            Math.floor(Math.random() * this.buttonInstances.length)
          ];
        this.startWalkerFromButton(randomBtn);
      } else if (this.meshes.length > 0) {
        const randomNeuron =
          this.meshes[Math.floor(Math.random() * this.meshes.length)];
        this.startWalkerFromNeuron(randomNeuron);
      }
    }

  _updateAnimations() {
        const THREE = this.app.THREE;
        const now = performance.now();
        if (!this.lastAnimTime) this.lastAnimTime = now;
        const dtSec = Math.min(0.1, (now - this.lastAnimTime) / 1000);
        this.lastAnimTime = now;

        if (this.flyIn) this.flyIn.update(dtSec);
        if (this.showreel) this.showreel.update(dtSec);

        if (this.turntableEnabled && this.machineRoot) {
          this.machineRoot.rotation.y = (this.machineRoot.rotation.y + dtSec * this.turntableSpeed) % (Math.PI * 2);
        }

        if (this._camAnim && this.app?.camera && this.app?.controls) {
          this._camAnim.elapsed += dtSec;
          const rawT = Math.min(1, this._camAnim.elapsed / this._camAnim.duration);
          const t = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
          this.app.camera.position.lerpVectors(this._camAnim.startPos, this._camAnim.endPos, t);
          this.app.controls.target.lerpVectors(this._camAnim.startTarget, this._camAnim.endTarget, t);
          this.app.controls.update();
          if (rawT >= 1) this._camAnim = null;
        }

        if (this._pivotMarker && this._pivotMarker.visible) {
          this._pivotMarkerTimer -= dtSec;
          if (this._pivotMarkerTimer <= 0) {
            this._pivotMarker.visible = false;
          } else {
            this._pivotMarker.scale.setScalar(0.85 + 0.3 * Math.sin(now * 0.012));
          }
        }

        if (this.workshopEnabled && this.workshopScene) {
          if (typeof this.workshopScene.update === 'function') {
            this.workshopScene.update(dtSec);
          }
          if (
            typeof this.workshopScene.updateAutoCutaway === 'function' &&
            this.workshopAutoCutaway !== false &&
            this.app?.camera
          ) {
            this.workshopScene.updateAutoCutaway(this.app.camera.position, this.workshopLayers || {});
          }
        }

        if (!this._tmpBlack) this._tmpBlack = new THREE.Color(0x000000);
        if (!this._tmpWhite) this._tmpWhite = new THREE.Color(0xffffff);
        if (!this._tmpColor) this._tmpColor = new THREE.Color();

        if (this.feedbackWave) this.feedbackWave.update(dtSec);
        if (this.fluidReservoirs) this.fluidReservoirs.update(dtSec);
        if (this.steampunkPedestal) this.steampunkPedestal.update(dtSec);
        if (this.cornerGizmo) this.cornerGizmo.update(dtSec);
        if (this.hologramReadout) this.hologramReadout.update(dtSec);
        if (this.gearsExhibit) this.gearsExhibit.step(dtSec);
        if (this.pluginBus) this.pluginBus.update(dtSec);

        const isBooting = Boolean(this.flyIn && this.flyIn.isBooting);
        const animChanged = this._stepNeuronStrengthAnims(dtSec);
        const warmChanged = this._stepWarmthAndProgress(now, dtSec, isBooting);
        if (animChanged || warmChanged) {
          this._applyStrengthAndOpacity();
        }

        if (this.gridWalker) this.gridWalker.update();
        if (this.autoTrainer) this.autoTrainer.update();
        if (this.trainingLab) this.trainingLab.update(dtSec);
        if (this.analogConsole) this.analogConsole.update(dtSec);
        if (this.analogDialog) this.analogDialog.update(dtSec);
        if (this.propStudio) this.propStudio.update(dtSec);
        this._stepDevicesVisuals(now, dtSec);

        if (this.workshopEnabled && this.droneCam && !this._suppressBloomForWireframe) {
          this.droneCam.captureFrame();
        }

        this._stepHighlightSequence(now);
      }
  cleanupHighlightSequence() {
      if (this.activeSequence) {
        const seq = this.activeSequence;

        if (seq.centerSphere) {
          seq.centerSphere.scale.setScalar(1.0);
          seq.centerSphere.material.color.copy(seq.centerBaseColor);
          seq.centerSphere.material.opacity = seq.baseOpacity;
          seq.centerSphere.material.transparent = seq.baseOpacity < 1.0;

          if (seq.centerSphere.material.emissive) {
            seq.centerSphere.material.emissive.setHex
              ? seq.centerSphere.material.emissive.setHex(0x000000)
              : null;
            seq.centerSphere.material.emissiveIntensity = 0.0;
          }
        }

        if (seq.adjSpheres) {
          seq.adjSpheres.forEach((m, idx) => {
            const originalColor = seq.neighborBaseColors[idx];
            m.material.color.copy(originalColor);
            m.material.opacity = seq.baseOpacity;
            m.material.transparent = seq.baseOpacity < 1.0;

            if (m.material.emissive) {
              m.material.emissive.setHex
                ? m.material.emissive.setHex(0x000000)
                : null;
              m.material.emissiveIntensity = 0.0;
            }
          });
        }

        this.activeSequence = null;
      }
    }

  _toggleRandomColors(feedback) {
        const THREE = this.app.THREE;
        this.colorsRandomized = !this.colorsRandomized;

        if (this.colorsRandomized) {
          const colors = this.getThemeColors();
          this.meshes.forEach((m) => {
            if (m.userData.locked !== true) {
              const randomColor = colors[Math.floor(Math.random() * colors.length)];
              m.userData.originalColor = randomColor.clone();
              this._ensureUniqueMaterial(m);
              m.material.color.copy(randomColor);
            }
          });
          if (feedback) feedback.textContent = 'Randomized neuron colors applied.';
        } else {
          const defaultBlue = new THREE.Color(0x1e78ff);
          this.meshes.forEach((m) => {
            if (m.userData.locked !== true) {
              m.userData.originalColor = defaultBlue.clone();
              m.material.color.copy(defaultBlue);
            }
          });
          if (feedback) feedback.textContent = 'Returned to uniform neuron colors.';
        }
        this._applyStrengthAndOpacity();
      }
  _updateNeuronOpacity() {
      this._applyStrengthAndOpacity();
    }

  _toggleRandomStrength(feedbackElement) {
            this.strengthRandomized = !this.strengthRandomized;
            this._hasActiveStrengthAnim = false;
            if (this.strengthRandomized) {
              this.meshes.forEach((m) => {
                const s = 0.30 + Math.random() * 0.46;
                m.userData.strength = s;
                m.userData.targetStrength = s;
              });
              if (feedbackElement) feedbackElement.textContent = 'Random strengths ON (0.30–0.76).';
            } else {
              this.meshes.forEach((m) => {
                m.userData.strength = 0.5;
                m.userData.targetStrength = 0.5;
              });
              if (feedbackElement) feedbackElement.textContent = 'Uniform strengths ON (0.50).';
            }
            this._applyStrengthAndOpacity();
          }

  _applyStrengthAndOpacity() {
        const baseOpacity = 1.0 - this.gridParams.transparency;
        const restOpacity = Math.min(1.0, Math.max(0.06, baseOpacity * 0.65));
        const inModeOverride = Boolean(this._currentMachineRenderMode);

        if (!inModeOverride && this.sharedNeuronMaterial) {
          this.sharedNeuronMaterial.transparent = restOpacity < 0.99;
          this.sharedNeuronMaterial.opacity = restOpacity;
          this.sharedNeuronMaterial.depthWrite = restOpacity >= 0.85;
          this.sharedNeuronMaterial.needsUpdate = true;
        }

        const isBooting = Boolean(this.flyIn && this.flyIn.isBooting);

        this.meshes.forEach((mesh) => {
          const strength = mesh.userData.strength !== undefined ? mesh.userData.strength : 0.5;
          const morphPulse = mesh.userData.morphPulse || 0;
          const morphDir = mesh.userData.morphDir || 1;
          const elasticOffset = morphPulse > 0.01
            ? Math.sin(morphPulse * Math.PI) * (morphDir > 0 ? 0.18 : -0.10) * Math.max(0.35, strength)
            : 0;
          const visualScale = Math.max(0.10, strength + elasticOffset);

          if (isBooting && mesh.userData._bootScale !== undefined) {
            mesh.scale.setScalar(mesh.userData._bootScale);
          } else {
            mesh.scale.setScalar(visualScale);
          }

          if (this.neuronGrid && typeof this.neuronGrid.updateNeuronGeometry === 'function') {
            this.neuronGrid.updateNeuronGeometry(mesh);
          }

          if (inModeOverride) return;

          const warmth = mesh.userData.warmth || 0;
          const flash = mesh.userData.feedbackFlash || 0;
          const isTrained = Math.abs(strength - 0.5) > 0.03;
          const isDirectional = (mesh.userData.directionality || 0) > 0.015;

          if (warmth > 0 || flash > 0.01 || morphPulse > 0.01 || isTrained || isDirectional || this.colorsRandomized || mesh.userData.locked) {
            this._ensureUniqueMaterial(mesh);
            if (this.neuronGrid) {
              this.neuronGrid.updateNeuronAppearance(mesh, baseOpacity);
            }
            if (isBooting && mesh.userData._bootScale !== undefined) {
              mesh.scale.setScalar(mesh.userData._bootScale);
            } else {
              mesh.scale.setScalar(visualScale);
            }
          } else {
            const oldMat = mesh.material;
            if (oldMat !== this.sharedNeuronMaterial) {
              mesh.material = this.sharedNeuronMaterial;
              oldMat.dispose();
            }
          }
        });
      }
  async _setupBloomPostProcessing() {
            if (!this.app || typeof this.app.setupBloom !== 'function' || this.destroyed) return;
            // Selective HDR threshold so only plasma & lit bulb filaments bloom without washing out the scene
            const composer = await this.app.setupBloom({
              strength: 0.45,
              radius: 0.48,
              threshold: 1.02
            });
            if (this.destroyed) {
              if (composer && typeof composer.dispose === 'function') composer.dispose();
              return;
            }
            if (composer) {
              this.composer = composer;
              const rect = this.app.renderer.domElement.getBoundingClientRect();
              if (rect.width > 0 && rect.height > 0) {
                this.composer.setSize(rect.width, rect.height);
              }
            }
          }
  _toggleBloom(feedbackElement) {
        this.bloomEnabled = !this.bloomEnabled;
        if (this.app && typeof this.app.setBloom === 'function') {
          this.app.setBloom(this.bloomEnabled);
        }
        if (this.bloomEnabled) {
          if (!this.composer) {
            if (feedbackElement) feedbackElement.textContent = 'Loading glow post-processing...';
            this._setupBloomPostProcessing()
              .then(() => {
                if (feedbackElement) feedbackElement.textContent = 'Glow effect activated.';
              })
              .catch((err) => {
                console.error(err);
                if (feedbackElement) feedbackElement.textContent = 'Error loading post-processing.';
                this.bloomEnabled = false;
              });
          } else {
            if (feedbackElement) feedbackElement.textContent = 'Glow effect activated.';
          }
        } else {
          if (feedbackElement) feedbackElement.textContent = 'Glow effect deactivated.';
        }
      }
  _clearExternalElements() {
      if (this.devices) {
        this.devices.clearDevices();
      }
    }

  _spawnExternalElements(count) {
        if (this.devices) {
          this.devices.spawnDevices(count);
          this._assignDeviceAnchors();
          this._buildDeviceConduits();
          if (this.autoTrainer) {
            this.autoTrainer.onDevicesChanged();
          }
        }
      }
  

  

  

  

  triggerHighlightSequenceAtNeuron(centerSphere) {
      if (!centerSphere) return;
      this.cleanupHighlightSequence();

      const THREE = this.app.THREE;
      const adjSpheres = this.findAdjacentSpheres(centerSphere);

      this._ensureUniqueMaterial(centerSphere);
      adjSpheres.forEach((m) => this._ensureUniqueMaterial(m));

      const centerBaseColor = centerSphere.material.color.clone();
      const neighborBaseColors = adjSpheres.map((m) => m.material.color.clone());
      const baseOpacity = 1.0 - this.gridParams.transparency;

      this.activeSequence = {
        startTime: performance.now(),
        centerSphere: centerSphere,
        adjSpheres: adjSpheres,
        centerBaseColor: centerBaseColor,
        neighborBaseColors: neighborBaseColors,
        baseOpacity: baseOpacity,
      };
    }

  _setupRaycasting(canInteractFn = null) {
        const THREE = this.app.THREE;
        let pointerDownPos = null;

        const findTeacup = (obj) => {
          let cur = obj;
          while (cur) {
            if (cur.userData?.teacupInstance) return cur.userData.teacupInstance;
            cur = cur.parent;
          }
          return null;
        };

        const onPointerMove = (event) => {
          if (this.clickPivotMode) {
            this._updateDepthHover(event.clientX, event.clientY);
            return;
          }
          if (!this.app?.renderer || !this.app?.camera) return;
          if (this.propStudio && this.propStudio.editMode !== 'off') return;
          if (this.cornerGizmo && (this.cornerGizmo.hoveredHandle || this.cornerGizmo._drag)) return;
          if (this.steampunkPedestal && (this.steampunkPedestal._hoveredTarget || this.steampunkPedestal._rotateDrag)) return;

          const rect = this.app.renderer.domElement.getBoundingClientRect();
          const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
          const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
          const rc = new THREE.Raycaster();
          rc.setFromCamera(new THREE.Vector2(x, y), this.app.camera);

          let hovered = false;
          if (this.analogConsole?.group?.visible) {
            const hits = rc.intersectObject(this.analogConsole.group, true);
            const hit = hits.find((h) => h.object?.userData?.consoleAction);
            this.analogConsole.setHoveredAction?.(hit ? hit.object.userData.consoleAction : null);
            if (hit) hovered = true;
          }
          if (!hovered && this.workshopEnabled && this.workshopScene?.teacups?.length) {
            const cupObjs = this.workshopScene.teacups.map((t) => t.getObject3D()).filter(Boolean);
            const cupHits = rc.intersectObjects(cupObjs, true);
            if (cupHits.some((h) => findTeacup(h.object))) hovered = true;
          }
          this.app.renderer.domElement.style.cursor = hovered ? 'pointer' : '';
        };

        const onKeyDown = (event) => {
          const tag = document.activeElement?.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
          if (event.key === 'd' || event.key === 'D') {
            this.setDepthMode(!this.clickPivotMode);
          } else if (event.key === 'Escape' && this.clickPivotMode) {
            this.setDepthMode(false);
          } else if (event.key === 'm' || event.key === 'M') {
            this.toggleVoiceInput();
          }
        };

        const onPointerDown = (event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return;
          pointerDownPos = { x: event.clientX, y: event.clientY };
        };

        const onPointerUp = (event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return;
          if (!pointerDownPos) return;
          const dx = event.clientX - pointerDownPos.x;
          const dy = event.clientY - pointerDownPos.y;
          pointerDownPos = null;
          if (dx * dx + dy * dy > 64) return;
          if (this.cornerGizmo?.wasRecentlyInteracted()) return;
          if (this.steampunkPedestal?.wasRecentlyInteracted()) return;
          if (typeof canInteractFn === 'function' && !canInteractFn()) return;
          if (!this.app || !this.app.renderer || !this.app.camera) return;

          const rect = this.app.renderer.domElement.getBoundingClientRect();
          const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
          const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

          const raycaster = new THREE.Raycaster();
          raycaster.setFromCamera(new THREE.Vector2(x, y), this.app.camera);

          if (this.clickPivotMode || event.altKey) {
            const targets = [];
            if (this.meshes) targets.push(...this.meshes);
            if (this.devices?.interactiveMeshes) targets.push(...this.devices.interactiveMeshes);
            if (this.analogConsole?.group?.visible) targets.push(this.analogConsole.group);
            if (this.gearsExhibit?.mountGroup) targets.push(this.gearsExhibit.mountGroup);
            if (this.workshopScene?.root) targets.push(this.workshopScene.root);
            const hits = raycaster.intersectObjects(targets.filter((o) => o && o.visible), true);
            const hit = hits.find((h) => h.object && h.object.isMesh && !h.object.userData?.isGlass);
            if (hit) {
              const pt = hit.point;
              this._showPivotMarker(pt);
              this.animateCameraTo(
                [this.app.camera.position.x, this.app.camera.position.y, this.app.camera.position.z],
                [pt.x, pt.y, pt.z],
                260
              );
              this._showEventToast(`🎯 Depth locked: (${pt.x.toFixed(2)}, ${pt.y.toFixed(2)}, ${pt.z.toFixed(2)})`, 'info');
              if (!event.altKey && !event.shiftKey) {
                this.setDepthMode(false);
              }
              return;
            }
          }

          if (this.analogConsole?.group?.visible) {
            const conHits = raycaster.intersectObject(this.analogConsole.group, true);
            const cHit = conHits.find((h) => h.object && h.object.userData?.consoleAction);
            if (cHit) {
              this.analogConsole.handleAction(cHit.object.userData.consoleAction);
              return;
            }
          }

          if (this.devices && this.devices.interactiveMeshes.length > 0) {
            const deviceHits = raycaster.intersectObjects(this.devices.interactiveMeshes, false);
            if (deviceHits.length > 0) {
              const clickedObj = deviceHits[0].object;
              for (const bulb of this.devices.bulbInstances) {
                let matches = clickedObj === bulb.glassMesh || clickedObj === bulb.coreMesh || clickedObj === bulb.baseMesh;
                if (!matches) clickedObj.traverseAncestors((a) => { if (a === bulb.group) matches = true; });
                if (matches) {
                  this.devices.toggleBulbInstance(bulb);
                  return;
                }
              }
              for (const btn of this.devices.buttonInstances) {
                let matches = clickedObj === btn.plungerMesh || clickedObj === btn.baseMesh || clickedObj === btn.collarMesh;
                if (!matches) clickedObj.traverseAncestors((a) => { if (a === btn.group) matches = true; });
                if (matches) {
                  this.devices.pressButtonInstance(btn);
                  return;
                }
              }
            }
          }

          if (this.gearsExhibit?.isMounted && this.gearsExhibit.mountGroup?.visible) {
            const gearHits = raycaster.intersectObject(this.gearsExhibit.mountGroup, true);
            const gHit = gearHits.find((h) => h.object && h.object.isMesh);
            if (gHit) {
              if (gHit.object.userData?.gearAction === 'toggleMotor') {
                const on = this.gearsExhibit.setMotorEnabled(!this.gearsExhibit.motorEnabled);
                this._playPropSound(on ? 'motorOn' : 'motorOff');
                this._showEventToast(on ? '⚡ Hypoid Motor: ON' : '⏹ Hypoid Motor: OFF', on ? 'pleasure' : 'info');
              } else {
                this.gearsExhibit.openSettingsDialog();
              }
              return;
            }
          }

          if (this.workshopEnabled && this.workshopScene?.root) {
            const wsHits = raycaster.intersectObject(this.workshopScene.root, true);
            const cupHit = wsHits.find((h) => h.object?.isMesh && findTeacup(h.object));
            if (cupHit) {
              const tc = findTeacup(cupHit.object);
              tc.openControlsDialog(this.env);
              this._playPropSound?.('holo');
              this._showEventToast(`☕ Editing ${tc.title?.replace('Teacup Factory — ', '') || 'Coffee Cup'}`, 'info');
              return;
            }

            const propHit = wsHits.find((h) => h.object && h.object.isMesh && h.object.userData?.workshopAction);
            if (propHit) {
              this._handleWorkshopPropClick(propHit.object.userData.workshopAction);
              return;
            }
          }

          if (this.meshes && this.meshes.length > 0) {
            const neuronHits = raycaster.intersectObjects(this.meshes, false);
            if (neuronHits.length > 0) {
              this.triggerHighlightSequenceAtNeuron(neuronHits[0].object);
            }
          }
        };

        const domElement = this.app.renderer.domElement;
        domElement.addEventListener('pointermove', onPointerMove);
        domElement.addEventListener('pointerdown', onPointerDown);
        domElement.addEventListener('pointerup', onPointerUp);
        window.addEventListener('keydown', onKeyDown);

        this.cleanupFns.push(() => {
          domElement.removeEventListener('pointermove', onPointerMove);
          domElement.removeEventListener('pointerdown', onPointerDown);
          domElement.removeEventListener('pointerup', onPointerUp);
          window.removeEventListener('keydown', onKeyDown);
        });
      }
  startWalkerFromButton(btn, options = {}) {
        if (this.gridWalker) {
          return this.gridWalker.startFromButton(btn, options);
        }
        return null;
      }
  startWalkerFromNeuron(startNeuron) {
      if (this.gridWalker) {
        this.gridWalker.startFromNeuron(startNeuron);
      }
    }

  rewardPunish(isReward, options = {}) {
      if (this.gridWalker) {
        return this.gridWalker.rewardPunish(isReward, options);
      }
      return 0;
    }
  

  get bulbInstances() {
      return this.devices ? this.devices.bulbInstances : [];
    }

  get buttonInstances() {
      return this.devices ? this.devices.buttonInstances : [];
    }

  get interactiveMeshes() {
      return this.devices ? this.devices.interactiveMeshes : [];
    }

  _playSwitchSound(state) {
      if (this.devices) {
        this.devices.playSwitchSound(state);
      }
    }

  _playClickSound() {
      if (this.devices) {
        this.devices.playClickSound();
      }
    }

  setNeuronWarmth(mesh, warmth) {
      if (this.neuronGrid) {
        this.neuronGrid.setWarmth(mesh, warmth);
      } else {
        mesh.userData.warmth = warmth;
      }
    }

  _assignDeviceAnchors() {
      if (!this.devices || !this.meshes || this.meshes.length === 0) return;
      for (const m of this.meshes) {
        m.userData.isButtonExit = false;
        m.userData.isBulbDock = false;
      }
      const findClosest = (pos) => {
        let best = null;
        let minD = Infinity;
        for (const m of this.meshes) {
          const d = m.position.distanceToSquared(pos);
          if (d < minD) {
            minD = d;
            best = m;
          }
        }
        return best;
      };
      for (const bulb of this.devices.bulbInstances) {
        bulb.anchorNeuron = findClosest(bulb.group.position);
        if (bulb.anchorNeuron) {
          bulb.anchorNeuron.userData.isBulbDock = true;
        }
      }
      for (const btn of this.devices.buttonInstances) {
        btn.anchorNeuron = findClosest(btn.group.position);
        if (btn.anchorNeuron) {
          btn.anchorNeuron.userData.isButtonExit = true;
          const nbs = btn.anchorNeuron.userData.neighbors || [];
          for (const nb of nbs) {
            nb.userData.isButtonExit = true;
          }
        }
      }
    }
  swapBulbStyle(style) {
        if (this.devices) {
          const oldBulbs = this.devices.bulbInstances ? this.devices.bulbInstances.slice() : [];
          this.devices.swapBulbStyle(style);
          this._assignDeviceAnchors();
          this._buildDeviceConduits();
          if (this.autoTrainer) {
            this.autoTrainer.rebindBulbs(oldBulbs, this.devices.bulbInstances);
          }
        }
      }
  setDeviceScale(scale) {
        if (this.devices) {
          this.devices.setDeviceScale(scale);
        }
      }

  _setupQuickHUD(parentContainer) {
        if (this.hudElement && this.hudElement.parentElement) {
          this.hudElement.parentElement.removeChild(this.hudElement);
        }

        const statusEl = makeElement('div', {
          style: {
            fontSize: '11.5px', color: '#d0d7de', flex: '1',
            textAlign: 'left', fontWeight: '600', letterSpacing: '0.01em',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
          }
        }, 'Drop .GLB props anywhere, drag upper cage corners, or plug in DJ/MIDI');

        let isMinimized = false;
        const bodyWrap = makeElement('div', { style: { marginTop: '6px' } });

        const btnMin = makeElement('button', {
          title: 'Minimize / Expand Deck',
          style: {
            background: 'rgba(255,255,255,0.08)', color: '#cbd5e1', border: '1px solid rgba(255,255,255,0.16)',
            borderRadius: '4px', width: '22px', height: '20px', cursor: 'pointer', fontSize: '11px', lineHeight: '1', flexShrink: '0'
          },
          onclick: (e) => {
            e.stopPropagation();
            isMinimized = !isMinimized;
            bodyWrap.style.display = isMinimized ? 'none' : 'block';
            btnMin.textContent = isMinimized ? '□' : '▁';
          }
        }, '▁');

        const dragHandle = makeElement('div', {
          title: 'Drag to move panel',
          style: {
            display: 'flex', alignItems: 'center', gap: '8px', cursor: 'move',
            userSelect: 'none', touchAction: 'none', paddingBottom: '4px',
            borderBottom: '1px solid rgba(255,255,255,0.10)'
          }
        }, [
          makeElement('span', { style: { fontSize: '11px', color: '#7dd3fc', fontWeight: '800', letterSpacing: '0.04em', flexShrink: '0' } }, '⋮⋮ NEURO DECK'),
          statusEl,
          btnMin
        ]);

        const autoTrainMeta = makeElement('div', {
          style: {
            display: 'none', justifyContent: 'center', alignItems: 'center',
            gap: '8px', fontSize: '11px', color: '#a5f3fc', marginBottom: '6px', flexWrap: 'wrap'
          }
        });

        const progressTrack = makeElement('div', {
          style: {
            width: '100%', height: '4px', background: 'rgba(255,255,255,0.1)',
            borderRadius: '2px', overflow: 'hidden', marginBottom: '7px'
          }
        });
        const progressFill = makeElement('div', {
          style: { width: '0%', height: '100%', background: '#ffaa00', transition: 'width 0.08s linear' }
        });
        progressTrack.appendChild(progressFill);

        const mkBtn = (label, bg, color, onClick, compact = false) => {
          const b = makeElement('button', {
            style: {
              padding: compact ? '5px 8px' : '6px 10px', background: bg, color, border: 'none',
              borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: compact ? '11px' : '11.5px', whiteSpace: 'nowrap'
            }
          }, label);
          b.onclick = onClick;
          return b;
        };

        const btnReward = mkBtn('Reward 👍', '#2ecc71', '#081c10', () => this.rewardPunish(true));
        const btnPunish = mkBtn('Punish 👎', '#e74c3c', '#ffffff', () => this.rewardPunish(false));
        const btnFire = mkBtn('⚡ Fire', '#ffdd00', '#111111', () => this.triggerHighlightSequence());
        const btnAutoTrain = mkBtn('🤖 Auto-Play', '#1e3a5f', '#7dd3fc', () => this.toggleAutoTrain());
        const btnEvolve = mkBtn('🧬 Evolve', '#3b1c63', '#e9d5ff', () => this.toggleLiveEvolution());

        const hudLightVal = makeElement('span', { style: { fontSize: '10.5px', fontFamily: 'monospace', color: '#fbbf24', minWidth: '30px' } }, `${Math.round((this.workshopLightLevel ?? 0.45) * 100)}%`);
        const hudLightSlider = makeElement('input', {
          type: 'range', min: '0.0', max: '1.5', step: '0.05', value: String(this.workshopLightLevel ?? 0.45),
          style: { width: '76px', accentColor: '#fbbf24', cursor: 'pointer' },
          oninput: (e) => {
            const v = parseFloat(e.target.value);
            this.setWorkshopLightLevel(v);
          }
        });
        const hudLightRow = makeElement('div', {
          style: {
            display: this.workshopEnabled ? 'inline-flex' : 'none',
            alignItems: 'center', gap: '4px', padding: '3px 7px',
            background: 'rgba(255,255,255,0.06)', borderRadius: '6px', border: '1px solid rgba(251, 191, 36, 0.35)'
          }
        }, [
          makeElement('span', { style: { fontSize: '11px' } }, '💡'),
          hudLightSlider,
          hudLightVal
        ]);

        const btnWorkshop = mkBtn('🏭 Workshop', '#0f4c5c', '#e0f2fe', () => {
          this.toggleWorkshopEnvironment().catch((err) => this.updateStatusHUD('Workshop load error: ' + err.message));
        });

        const primaryRow = makeElement('div', {
          style: { display: 'flex', gap: '5px', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', marginBottom: '5px' }
        }, [btnReward, btnPunish, btnFire, btnAutoTrain, btnEvolve, hudLightRow, btnWorkshop]);

        const curCornerMode = this.cornerDragMode || 'planeFlip';
        const btnCornerMode = mkBtn(
          curCornerMode === 'axisGesture' ? '📐 Drag: Axis' : '📐 Drag: Plane',
          curCornerMode === 'axisGesture' ? '#312e81' : '#1e3a5f',
          '#e0f2fe',
          () => this.toggleCornerDragMode(),
          true
        );
        btnCornerMode.title = 'Switch Corner 3D Drag Mode: Plane Flipper vs Smart Axis Gesture';

        const btnDeck = mkBtn('🎛 Deck', '#3b2810', '#fde68a', () => this.openAnalogPanel(), true);
        const btnProps = mkBtn('🧰 Props', '#164e63', '#cffafe', () => this.openPropStudio(), true);
        const btnPlugins = mkBtn('🧩 Plugins', '#0f3d4c', '#67e8f9', () => this.openPluginBus(), true);
        const btnLLM = mkBtn('🤖 LLM', '#312e81', '#e0e7ff', () => this.openLLMBridge(), true);
        const btnPanel = mkBtn('⚙ UI', '#1f2937', '#cbd5e1', () => this.openControlsUI(), true);
        const btnDepth = mkBtn('🎯 Depth', '#1f2937', '#7dd3fc', () => this.setDepthMode(!this.clickPivotMode), true);
        const btnCenter = mkBtn('⌖ Center', '#1f2937', '#e2e8f0', () => {
          this.focusOnMachine(true);
          this.updateStatusHUD('Centered view pivot on machine.');
        }, true);
        const btnOsc = mkBtn(this.oscillationEnabled ? '🌀 Wobble ON' : '🌀 Wobble', this.oscillationEnabled ? '#0f4c5c' : '#1f2937', '#a5f3fc', () => {
          this.setOscillation(!this.oscillationEnabled);
        }, true);
        const btnFlyIn = mkBtn('🎬 Fly-In', '#1f2937', '#fde68a', () => {
          this.startWorkshopFlyIn().catch((err) => this.updateStatusHUD('Fly-In error: ' + err.message));
        }, true);

        const secondaryRow = makeElement('div', {
          style: { display: 'flex', gap: '4px', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }
        }, [btnCornerMode, btnDeck, btnProps, btnPlugins, btnLLM, btnPanel, btnDepth, btnCenter, btnOsc, btnFlyIn]);

        bodyWrap.append(autoTrainMeta, progressTrack, primaryRow, secondaryRow);

        const hud = makeElement('div', {
          style: {
            position: 'absolute', bottom: '14px', left: '50%', transform: 'translateX(-50%)',
            zIndex: '100', background: 'rgba(18, 22, 29, 0.90)', backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255,255,255,0.16)', borderRadius: '12px', padding: '8px 12px',
            minWidth: '500px', maxWidth: '96%', boxShadow: '0 8px 28px rgba(0,0,0,0.55)', pointerEvents: 'auto'
          }
        }, [dragHandle, bodyWrap]);

        const startDrag = (ev) => {
          if (ev.target.closest('button, input, select')) return;
          const pt = ev.touches?.[0] || ev;
          const hostRect = parentContainer.getBoundingClientRect();
          const hudRect = hud.getBoundingClientRect();
          const initLeft = hudRect.left - hostRect.left;
          const initTop = hudRect.top - hostRect.top;
          hud.style.left = `${initLeft}px`;
          hud.style.top = `${initTop}px`;
          hud.style.bottom = 'auto';
          hud.style.transform = 'none';
          const startX = pt.clientX;
          const startY = pt.clientY;

          const onMove = (mEv) => {
            const mp = mEv.touches?.[0] || mEv;
            const maxLeft = Math.max(4, hostRect.width - hud.offsetWidth - 4);
            const maxTop = Math.max(4, hostRect.height - hud.offsetHeight - 4);
            const nx = Math.max(4, Math.min(maxLeft, initLeft + (mp.clientX - startX)));
            const ny = Math.max(4, Math.min(maxTop, initTop + (mp.clientY - startY)));
            hud.style.left = `${nx}px`;
            hud.style.top = `${ny}px`;
          };
          const onEnd = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onEnd);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onEnd);
        };
        dragHandle.addEventListener('pointerdown', startDrag);

        parentContainer.appendChild(hud);
        this.hudElement = hud;
        this.hudStatusEl = statusEl;
        this.hudAutoTrainMeta = autoTrainMeta;
        this.hudProgressFill = progressFill;
        this.hudRewardBtn = btnReward;
        this.hudPunishBtn = btnPunish;
        this.hudAutoTrainBtn = btnAutoTrain;
        this.hudEvolveBtn = btnEvolve;
        this.hudCornerModeBtn = btnCornerMode;
        this.hudLightSlider = hudLightSlider;
        this.hudLightVal = hudLightVal;
        this.hudLightRow = hudLightRow;
        this.hudDepthBtn = btnDepth;
        this.hudOscBtn = btnOsc;
        this.hudBloomBtn = null;
        this.hudFlyInBtn = btnFlyIn;
        this.hudWorkshopBtn = btnWorkshop;
        this.updateStatusHUD();
        this.updateAutoTrainHUD();
      }
  updateStatusHUD(message) {
          if (this.hudStatusEl && typeof message === 'string') {
            this.hudStatusEl.textContent = message;
          }
          if (this._statusCallback && typeof message === 'string') {
            this._statusCallback(message);
          }
          if (this.hudRewardBtn && this.hudPunishBtn) {
            if (this.terminologyMode === 'pain/pleasure') {
              this.hudRewardBtn.textContent = 'Give Pleasure 🍯';
              this.hudPunishBtn.textContent = 'Inflict Pain ⚡';
            } else if (this.terminologyMode === 'happy/unhappy') {
              this.hudRewardBtn.textContent = 'Make Happy 😊';
              this.hudPunishBtn.textContent = 'Make Unhappy 😢';
            } else {
              this.hudRewardBtn.textContent = 'Reward 👍';
              this.hudPunishBtn.textContent = 'Punish 👎';
            }
          }
        }
  getMachineContainer() {
      return this.machineRoot || (this.app ? this.app.scene : null);
    }

  getMachineScale() {
      return this.machineRoot ? this.machineRoot.scale.x : 1.0;
    }

  setMountTransform(pos = [0, 0, 0], scale = 1.0) {
      if (!this.machineRoot) return;
      this.machineRoot.position.set(pos[0], pos[1], pos[2]);
      this.machineRoot.scale.setScalar(scale);
      this.machineRoot.updateMatrixWorld(true);
    }

  mountInto(app, parentGroup, options = {}) {
          const THREE = app.THREE;
          this.app = app;
          this._embeddedMode = true;
          this.destroyed = false;
          this.cleanupFns = [];
          this.bloomEnabled = false;
          this._statusCallback = typeof options.onStatus === 'function' ? options.onStatus : null;
          this.onGridRebuilt = typeof options.onGridRebuilt === 'function' ? options.onGridRebuilt : null;

          if (options.workshopScene) {
            this.workshopScene = options.workshopScene;
            this.workshopEnabled = true;
          }

          if (!this.machineRoot) {
            this.machineRoot = new THREE.Group();
            this.machineRoot.name = 'PleasureAndPainMachineRoot';
          }
          (parentGroup || app.scene).add(this.machineRoot);

          const pos = options.pos || [0, 0, 0];
          const scale = options.scale !== undefined ? options.scale : 0.42;
          this.setMountTransform(pos, scale);

          this.devices = new ExternalDeviceManager(this.app, this);
          this.gridWalker = new GridWalker(this.app, this);
          this.feedbackWave = typeof FeedbackWave !== 'undefined' ? new FeedbackWave(this.app, this) : null;
          this.fluidReservoirs = typeof FluidReservoirs !== 'undefined' ? new FluidReservoirs(this.app, this) : null;
          this.autoTrainer = typeof AutoTrainer !== 'undefined' ? new AutoTrainer(this) : null;

          this._buildHexagonalGrid(false);
          this._ensureNeuronShapeGeometry().then((NSG) => {
            if (NSG && !this.destroyed && this.neuronGrid) {
              this.neuronGrid.refreshShapePool();
              this._applyStrengthAndOpacity();
            }
          });
          this._ensureFeedbackWave();
          this._ensureFluidReservoirs();
          this._ensureSteampunkPedestal();
          this._ensureCornerGizmo();
          this._setupRaycasting(options.canInteract);
          if (options.installOscillation !== false) {
            this._installCameraOscillation();
          }

          if (options.includeConsole) {
            this.mountConsoleInto(app, options.consoleParent || parentGroup || app.scene, {
              mountSpec: options.consoleMount || null
            });
          }
          if (options.enablePropStudio) {
            this._ensurePropStudio();
          }

          return this;
        }

  unmountEmbedded() {
        this.destroyed = true;
        this.cancelWorkshopFlyIn(true);
        this._finishBootSequence(false);
        this.setWorkshopRenderMode('shaded-edges');
        this._disposeModeMats();

        if (this.cornerGizmo) {
          this.cornerGizmo.dispose();
          this.cornerGizmo = null;
        }
        if (this.steampunkPedestal) {
          this.steampunkPedestal.dispose();
          this.steampunkPedestal = null;
        }

        if (this._toastTimer) {
          clearTimeout(this._toastTimer);
          this._toastTimer = null;
        }
        if (this._toastEl && this._toastEl.parentElement) {
          this._toastEl.parentElement.removeChild(this._toastEl);
        }
        this._toastEl = null;

        if (this.llmBridge) {
          this.llmBridge.destroy();
          this.llmBridge = null;
        }
        if (this.propStudio) {
          this.propStudio.destroy();
          this.propStudio = null;
        }
        if (this.analogDialog) {
          this.analogDialog.close();
          this.analogDialog = null;
        }
        if (this.analogConsole) {
          this.analogConsole.dispose();
          this.analogConsole = null;
        }
        if (this.autoTrainer) {
          this.autoTrainer.destroy();
          this.autoTrainer = null;
        }
        this.activeTargetBulb = null;

        if (this.droneCam) {
          this.droneCam.dispose();
          this.droneCam = null;
        }
        if (this.fluidReservoirs) {
          this.fluidReservoirs.destroy();
          this.fluidReservoirs = null;
        }
        if (this.feedbackWave) {
          this.feedbackWave.destroy();
          this.feedbackWave = null;
        }
        if (this.gridWalker) {
          this.gridWalker.destroy();
          this.gridWalker = null;
        }
        this.cleanupHighlightSequence();
        this._clearSceneGeometry();
        if (this.devices) {
          this.devices.destroy();
          this.devices = null;
        }
        if (Array.isArray(this.cleanupFns)) {
          for (const cleanup of this.cleanupFns.splice(0)) {
            try { cleanup(); } catch (e) {}
          }
        }
        if (this.machineRoot && this.machineRoot.parent) {
          this.machineRoot.parent.remove(this.machineRoot);
        }
        this.machineRoot = null;
        this.meshes = [];
        this.app = null;
      }
  _resolveCrossAppUrl(relPath) {
      const clean = String(relPath || '').replace(/^\/+/, '');
      const resolveFromLoc = (loc) => {
        if (!loc) return null;
        const origin = loc.origin && loc.origin !== 'null' ? loc.origin : '';
        const pathname = loc.pathname || '';
        const marker = pathname.indexOf('/PleasureAndPain/') !== -1
          ? '/PleasureAndPain/'
          : (pathname.indexOf('/Workshop/') !== -1 ? '/Workshop/' : null);
        if (marker && origin) {
          const prefix = pathname.slice(0, pathname.indexOf(marker));
          return `${origin}${prefix}/${clean}`;
        }
        const host = loc.hostname || '';
        if (host.endsWith('.github.io')) {
          const user = host.split('.')[0] || 'karmatics';
          return `https://${user}.github.io/${clean}`;
        }
        return origin ? `${origin}/${clean}` : null;
      };

      if (typeof window !== 'undefined' && window.location) {
        if (window.location.protocol === 'about:') {
          try {
            const parentUrl = resolveFromLoc(window.parent?.location);
            if (parentUrl) return parentUrl;
          } catch (e) {}
          return `https://karmatics.github.io/${clean}`;
        }
        const directUrl = resolveFromLoc(window.location);
        if (directUrl) return directUrl;
      }
      return `/${clean}`;
    }
  _readWorkshopSettings() {
      try {
        const raw = localStorage.getItem('luno_workshop_settings_v1');
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

  async toggleWorkshopEnvironment(forceState = null) {
        const target = forceState === null ? !this.workshopEnabled : Boolean(forceState);
        if (target === this.workshopEnabled) return this.workshopEnabled;

        if (!target) {
          this.showreel?.stop();
          this.gearsExhibit?.unmount();
          this.propStudio?.unregisterAdapter('gears_exhibit');
          this.workshopEnabled = false;
          if (this.droneCam) {
            this.droneCam.setVisible(false);
          }
          this.setWorkshopRenderMode('shaded-edges');
          if (this.workshopScene) {
            this.workshopScene.dispose();
            this.workshopScene = null;
          }
          this.studioLightsEnabled = true;
          this.setWorkshopLightLevel(1.0);
          this.setMountTransform([0, 0, 0], 1.0);
          this._buildNetworkFrame();
          this.steampunkPedestal?.rebuildForBounds(this._getFrameDims());
          this.analogConsole?.updatePlacement(this.isWorkshopAttached());
          if (!this.isWorkshopAttached()) this.openAnalogPanel();
          this.propStudio?.registerBuiltInAdapters();
          if (this.app && this.app.scene) {
            this.app.scene.background = new this.app.THREE.Color(0x06090f);
          }
          if (this.app && this.app.camera) {
            this.app.camera.fov = 50;
            this.app.camera.updateProjectionMatrix();
          }
          this._adjustCameraToFit(this.bbox);
          if (this.hudWorkshopBtn) {
            this.hudWorkshopBtn.textContent = '🏭 Workshop';
            this.hudWorkshopBtn.style.background = '#1f2937';
          }
          this._syncHudLightSlider();
          this.updateStatusHUD('Returned to isolated neural network view.');
          return false;
        }

        this.updateStatusHUD('Loading Cyberpunk Workshop environment...');
        if (typeof globalThis.CyberpunkWorkshop === 'undefined') {
          const url = this._resolveCrossAppUrl('Workshop/CyberpunkWorkshop.js');
          await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('Could not load ' + url));
            document.head.appendChild(s);
          });
        }
        if (this.destroyed) return false;

        const THREE = this.app.THREE;
        if (this.app.renderer) {
          this.app.renderer.shadowMap.enabled = true;
          this.app.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }

        const saved = this._readWorkshopSettings();
        if (saved) {
          if (saved.machineScale) this.workshopScale = Number(saved.machineScale);
          if (saved.renderMode) this.workshopRenderMode = saved.renderMode;
        }
        this.workshopLayers = saved && saved.layers ? { ...saved.layers } : {};
        this.workshopAutoCutaway = saved && saved.autoCutaway !== undefined ? Boolean(saved.autoCutaway) : true;
        this.studioLightsEnabled = saved && saved.studioLightsEnabled !== undefined ? Boolean(saved.studioLightsEnabled) : false;

        this.workshopScene = new CyberpunkWorkshop();
        this.workshopScene.build(this.app, this.app.scene);
        this.workshopEnabled = true;

        if (saved && saved.layers) {
          Object.entries(saved.layers).forEach(([k, v]) => this.workshopScene.setLayerVisibility(k, v));
        }
        if (saved && saved.fov && this.app.camera) {
          this.app.camera.fov = Number(saved.fov);
          this.app.camera.updateProjectionMatrix();
        }

        this._buildNetworkFrame();
        this.setWorkshopMount(this.workshopScale, true);
        this.steampunkPedestal?.rebuildForBounds(this._getFrameDims());
        const customMount = this.workshopScene?.getAnalogConsoleMount?.() || this._workshopBridge?.getAnalogConsoleMount?.() || null;
        this.analogConsole?.updatePlacement(true, customMount);
        this.focusOnMachine(true);
        this.setWorkshopRenderMode(this.workshopRenderMode || 'shaded-edges');
        const lvl = saved && saved.lightLevel !== undefined ? Number(saved.lightLevel) : 0.45;
        this.setWorkshopLightLevel(lvl);
        this._syncHudLightSlider();
        await this._ensureDroneCam();
        this.setDroneCamEnabled(this.droneCamEnabled);
        await this.workshopScene.buildStudioTeacups?.(this.env, (p) => this._resolveCrossAppUrl(p));
        await this.toggleGearsExhibit(true, { skipCameraMove: true, silent: true }).catch(() => false);
        this.propStudio?.registerBuiltInAdapters();

        if (this.hudWorkshopBtn) {
          this.hudWorkshopBtn.textContent = '🌌 Isolate Net';
          this.hudWorkshopBtn.style.background = '#0f4c5c';
        }
        this.updateStatusHUD('🏭 Workshop Ready — Drag upper corners or spin the brass base wheel!');
        return true;
      }
  setWorkshopMount(scale = null, frameCamera = false) {
        if (scale !== null && scale !== undefined) {
          this.workshopScale = Number(scale);
        }
        if (!this.workshopScene) return;

        const chosenScale = this.workshopScale || 0.42;
        this.workshopScene.setIslandPropVisible(true);
        const dims = this._getFrameDims();
        const placement = this.workshopScene.buildMachineCradle('floor-pedestal', chosenScale, dims, { placementOnly: true });
        if (placement) {
          this.setMountTransform([placement.x, placement.y, placement.z], placement.scale);
          this.steampunkPedestal?.rebuildForBounds(dims);
          this.cornerGizmo?.refreshBounds(dims);
          if (frameCamera && this.app?.camera && this.app?.controls) {
            this.app.camera.position.set(placement.camPos[0], placement.camPos[1], placement.camPos[2]);
            this.app.controls.target.set(placement.camTarget[0], placement.camTarget[1], placement.camTarget[2]);
            this.app.controls.update();
          }
        }
      }
  setWorkshopCameraPreset(presetKey) {
      if (!this.workshopScene || !this.app?.camera || !this.app?.controls) return;
      const presets = this.workshopScene.getCameraPresets();
      const p = presets[presetKey];
      if (!p) return;
      this.app.camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
      this.app.controls.target.set(p.target[0], p.target[1], p.target[2]);
      this.app.controls.update();
      if (p.layers) {
        Object.entries(p.layers).forEach(([k, v]) => this.workshopScene.setLayerVisibility(k, v));
      }
    }

  _disposeModeMats() {
      if (!this._modeMats) return;
      Object.values(this._modeMats).forEach((m) => m?.dispose?.());
      this._modeMats = null;
    }

  setWorkshopRenderMode(mode = 'shaded-edges') {
      this.workshopRenderMode = mode;
      if (this.workshopScene) {
        this.workshopScene.setRenderMode(mode);
      }

      const isNonShaded = mode && mode !== 'shaded-edges' && mode !== 'shaded';
      this._currentMachineRenderMode = isNonShaded ? mode : null;
      this._suppressBloomForWireframe = (mode === 'wireframe-white' || mode === 'xray-white' || mode === 'clay-edges');

      const THREE = this.app ? this.app.THREE : null;
      if (!THREE) return;

      const restoreDev = (dev) => {
        if (!dev || !dev.group) return;
        const toRemove = [];
        dev.group.traverse((child) => {
          if (child.userData && child.userData._isModeEdge) {
            toRemove.push(child);
            return;
          }
          if (child.isSprite) {
            child.visible = true;
          } else if (child.isMesh && child.userData && child.userData._savedMat) {
            child.material = child.userData._savedMat;
            delete child.userData._savedMat;
          }
        });
        toRemove.forEach((edge) => {
          if (edge.parent) edge.parent.remove(edge);
          if (edge.geometry) edge.geometry.dispose();
        });
      };

      if (!isNonShaded) {
        this.bulbInstances.forEach(restoreDev);
        this.buttonInstances.forEach(restoreDev);
        if (this.frameGroup) restoreDev({ group: this.frameGroup });
        if (this.meshes) {
          this.meshes.forEach((m) => {
            if (m.userData && m.userData._savedModeMat) {
              m.material = m.userData._savedModeMat;
              delete m.userData._savedModeMat;
            }
          });
        }
        this._applyStrengthAndOpacity();
        return;
      }

      if (!this._modeMats) {
        this._modeMats = {
          clay: new THREE.MeshStandardMaterial({ color: 0xd4d7dc, roughness: 0.85, metalness: 0.05 }),
          wireWhite: new THREE.MeshBasicMaterial({ color: 0x1a1f29, wireframe: true, transparent: true, opacity: 0.36 }),
          wireDark: new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true, transparent: true, opacity: 0.42 }),
          devWhite: new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }),
          devDark: new THREE.MeshBasicMaterial({ color: 0x0b1017, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }),
          xray: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
          edgeBlack: new THREE.LineBasicMaterial({ color: 0x111111 }),
          edgeCyan: new THREE.LineBasicMaterial({ color: 0x00e5ff }),
          edgeClay: new THREE.LineBasicMaterial({ color: 0x14181f, transparent: true, opacity: 0.68 })
        };
      }

      const isWhite = mode === 'wireframe-white' || mode === 'xray-white';
      const isClay = mode === 'clay-edges';
      const isXray = mode === 'xray-white' || mode === 'xray-dark';

      const neuronMat = isClay ? this._modeMats.clay : (isWhite ? this._modeMats.wireWhite : this._modeMats.wireDark);
      const devMat = isClay ? this._modeMats.clay : (isXray ? this._modeMats.xray : (isWhite ? this._modeMats.devWhite : this._modeMats.devDark));
      const edgeMat = isClay ? this._modeMats.edgeClay : (isWhite ? this._modeMats.edgeBlack : this._modeMats.edgeCyan);

      if (this.meshes) {
        this.meshes.forEach((m) => {
          if (!m.userData._savedModeMat) {
            m.userData._savedModeMat = m.material;
          }
          m.material = neuronMat;
        });
      }

      const applyDevMode = (dev) => {
        if (!dev || !dev.group) return;
        const meshesToEdge = [];
        const oldEdges = [];
        dev.group.traverse((child) => {
          if (child.userData && child.userData._isModeEdge) {
            oldEdges.push(child);
            return;
          }
          if (child.isSprite) {
            child.visible = false;
          } else if (child.isMesh) {
            if (!child.userData._savedMat) {
              child.userData._savedMat = child.material;
            }
            child.material = devMat;
            meshesToEdge.push(child);
          }
        });
        oldEdges.forEach((e) => {
          if (e.parent) e.parent.remove(e);
          if (e.geometry) e.geometry.dispose();
        });
        meshesToEdge.forEach((m) => {
          if (!m.geometry) return;
          const edgeGeo = new THREE.EdgesGeometry(m.geometry, 22);
          const line = new THREE.LineSegments(edgeGeo, edgeMat);
          line.userData._isModeEdge = true;
          m.add(line);
        });
      };

      this.bulbInstances.forEach(applyDevMode);
      this.buttonInstances.forEach(applyDevMode);
      if (this.frameGroup) applyDevMode({ group: this.frameGroup });
    }
  exportSnapshot() {
      if (!this.app?.renderer || !this.app?.scene || !this.app?.camera) return;
      if (this.bloomEnabled && this.composer && !this._suppressBloomForWireframe) {
        this.composer.render();
      } else {
        this.app.renderer.render(this.app.scene, this.app.camera);
      }
      const dataUrl = this.app.renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `pleasure-pain-${this.workshopEnabled ? (this.workshopRenderMode || 'workshop') : 'network'}.png`;
      a.click();
      this.updateStatusHUD('📷 Saved PNG snapshot!');
    }

  _clearNetworkFrame() {
      if (!this.frameGroup) return;
      if (this.frameGroup.parent) this.frameGroup.parent.remove(this.frameGroup);
      const geos = new Set();
      const mats = new Set();
      this.frameGroup.traverse((child) => {
        if (child.geometry) geos.add(child.geometry);
        if (child.material) mats.add(child.material);
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      this.frameGroup = null;
    }

  _buildNetworkFrame() {
        this._clearNetworkFrame();
        const dims = this._getFrameDims();
        if (!dims || !this.app || !this.app.THREE) return;

        const THREE = this.app.THREE;
        const container = this.getMachineContainer();
        if (!container) return;

        const { minX, maxX, minY, maxY, minZ, maxZ, dx, dy, dz, cx, cy, cz } = dims;

        const group = new THREE.Group();
        group.name = 'NetworkContainmentFrame';
        group.raycast = () => {};

        const railMat = new THREE.MeshStandardMaterial({
          color: 0x3b4656,
          roughness: 0.36,
          metalness: 0.78,
          emissive: 0x091220,
          emissiveIntensity: 0.22
        });
        const cornerMat = new THREE.MeshStandardMaterial({
          color: 0x74849a,
          roughness: 0.28,
          metalness: 0.85
        });
        const pipMat = new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.65,
          roughness: 0.25
        });

        const railR = 0.008;
        const unitGeoX = new THREE.CylinderGeometry(railR, railR, 1.0, 10);
        unitGeoX.rotateZ(Math.PI * 0.5);
        const unitGeoY = new THREE.CylinderGeometry(railR, railR, 1.0, 10);
        const unitGeoZ = new THREE.CylinderGeometry(railR, railR, 1.0, 10);
        unitGeoZ.rotateX(Math.PI * 0.5);

        const addPart = (geo, mat, x, y, z) => {
          const m = new THREE.Mesh(geo, mat);
          m.position.set(x, y, z);
          m.raycast = () => {};
          m.userData.isNetworkFrame = true;
          group.add(m);
          return m;
        };

        const parts = {
          topRailsX: [],
          vertRailsY: [],
          topRailsZ: [],
          corners: [],
          pips: [],
          feet: [],
          crossRailsX: [],
          spineZ: null,
          pods: [],
          topLedsX: [],
          topLedsZ: [],
          crossLedsX: [],
          vertLedsY: [],
          standaloneBase: null
        };

        [[maxY, minZ], [maxY, maxZ]].forEach(([y, z], idx) => {
          const m = addPart(unitGeoX, railMat, cx, y, z);
          m.scale.x = dx;
          parts.topRailsX.push({ mesh: m, zSign: idx === 0 ? -1 : 1 });
        });

        [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
          const x = sx < 0 ? minX : maxX;
          const z = sz < 0 ? minZ : maxZ;
          const m = addPart(unitGeoY, railMat, x, cy, z);
          m.scale.y = dy;
          parts.vertRailsY.push({ mesh: m, sx, sz });
        });

        [[minX, maxY], [maxX, maxY]].forEach(([x, y], idx) => {
          const m = addPart(unitGeoZ, railMat, x, y, cz);
          m.scale.z = dz;
          parts.topRailsZ.push({ mesh: m, xSign: idx === 0 ? -1 : 1 });
        });

        const cornerGeo = new THREE.BoxGeometry(0.038, 0.038, 0.038);
        const pipGeo = new THREE.BoxGeometry(0.044, 0.012, 0.044);
        const footGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.026, 16);
        [-1, 1].forEach((sx) => {
          [-1, 1].forEach((sz) => {
            const x = sx < 0 ? minX : maxX;
            const z = sz < 0 ? minZ : maxZ;
            parts.corners.push({ mesh: addPart(cornerGeo, cornerMat, x, maxY, z), sx, sz });
            parts.pips.push({ mesh: addPart(pipGeo, pipMat, x, maxY, z), sx, sz });
            parts.feet.push({ mesh: addPart(footGeo, cornerMat, x, minY + 0.013, z), sx, sz });
          });
        });

        const crossGeoX = new THREE.CylinderGeometry(0.0065, 0.0065, 1.0, 10);
        crossGeoX.rotateZ(Math.PI * 0.5);
        const spineGeoZ = new THREE.CylinderGeometry(0.008, 0.008, 1.0, 10);
        spineGeoZ.rotateX(Math.PI * 0.5);

        const zFrontBar = cz + dz * 0.24;
        const zBackBar = cz - dz * 0.24;
        const cF = addPart(crossGeoX, railMat, cx, maxY, zFrontBar); cF.scale.x = dx;
        const cB = addPart(crossGeoX, railMat, cx, maxY, zBackBar); cB.scale.x = dx;
        parts.crossRailsX.push({ mesh: cF, zFrac: 0.24 }, { mesh: cB, zFrac: -0.24 });

        const spZ = addPart(spineGeoZ, railMat, cx, maxY, cz); spZ.scale.z = dz;
        parts.spineZ = spZ;

        const emitterLensMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.22,
          roughness: 0.20,
          metalness: 0.35
        });
        const emitterStripMat = new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.16,
          roughness: 0.24,
          metalness: 0.42
        });

        const podSpecs = [
          { xFrac: 0, zFrac: 0 },
          { xFrac: -0.24, zFrac: 0.24 },
          { xFrac: 0.24, zFrac: 0.24 },
          { xFrac: -0.24, zFrac: -0.24 },
          { xFrac: 0.24, zFrac: -0.24 }
        ];
        const podOffsets = podSpecs.map((ps) => new THREE.Vector3(cx + dx * ps.xFrac, maxY, cz + dz * ps.zFrac));
        const podBodyGeo = new THREE.CylinderGeometry(0.023, 0.017, 0.026, 16);
        const podLensGeo = new THREE.CylinderGeometry(0.015, 0.011, 0.010, 16);
        podSpecs.forEach((ps, i) => {
          const podPos = podOffsets[i];
          const body = addPart(podBodyGeo, cornerMat, podPos.x, maxY + 0.002, podPos.z);
          const lens = addPart(podLensGeo, emitterLensMat, podPos.x, maxY - 0.012, podPos.z);
          parts.pods.push({ body, lens, ...ps });
        });

        const stripR = 0.0046;
        const outOff = 0.0072;
        const topLedGeoX = new THREE.CylinderGeometry(stripR, stripR, 1.0, 8);
        topLedGeoX.rotateZ(Math.PI * 0.5);
        const topLedGeoZ = new THREE.CylinderGeometry(stripR, stripR, 1.0, 8);
        topLedGeoZ.rotateX(Math.PI * 0.5);
        const vertLedGeoY = new THREE.CylinderGeometry(stripR, stripR, 1.0, 8);

        [[-1, minZ - outOff], [1, maxZ + outOff]].forEach(([sz, z]) => {
          const m = addPart(topLedGeoX, emitterStripMat, cx, maxY + 0.004, z);
          m.scale.x = dx * 0.96;
          parts.topLedsX.push({ mesh: m, sz });
        });
        [[-1, minX - outOff], [1, maxX + outOff]].forEach(([sx, x]) => {
          const m = addPart(topLedGeoZ, emitterStripMat, x, maxY + 0.004, cz);
          m.scale.z = dz * 0.96;
          parts.topLedsZ.push({ mesh: m, sx });
        });
        [{ z: zFrontBar, zFrac: 0.24 }, { z: zBackBar, zFrac: -0.24 }].forEach((spec) => {
          const m = addPart(topLedGeoX, emitterStripMat, cx, maxY - 0.006, spec.z);
          m.scale.x = dx * 0.96;
          parts.crossLedsX.push({ mesh: m, zFrac: spec.zFrac });
        });
        [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
          const x = sx < 0 ? minX - outOff : maxX + outOff;
          const z = sz < 0 ? minZ - outOff : maxZ + outOff;
          const m = addPart(vertLedGeoY, emitterStripMat, x, cy, z);
          m.scale.y = dy * 0.97;
          parts.vertLedsY.push({ mesh: m, sx, sz });
        });

        this._frameParts = parts;
        this._frameRailMat = railMat;
        this._frameJointMat = cornerMat;
        this._emitterLensMats = [emitterLensMat];
        this._emitterStripMats = [emitterStripMat];
        this._emitterPodOffsets = podOffsets;
        this._lastFrameDims = dims;

        container.add(group);
        this.frameGroup = group;

        if (this.feedbackWave) {
          this.feedbackWave.registerFrameEmitters(this._emitterLensMats, this._emitterStripMats, podOffsets);
          this.feedbackWave.rebuildForBounds(dims);
        }

        if (this.fluidReservoirs) {
          this.fluidReservoirs.rebuildForBounds(dims);
        }

        if (this.steampunkPedestal) {
          this.steampunkPedestal.rebuildForBounds(dims);
        }

        this._buildDeviceConduits();
      }
  setWorkshopLightLevel(level = 0.45) {
      const clamped = Math.max(0.0, Math.min(2.0, Number(level)));
      this.workshopLightLevel = clamped;
      if (this.workshopScene && typeof this.workshopScene.setLightLevel === 'function') {
        this.workshopScene.setLightLevel(clamped);
      }
      if (this.app && this.app.scene) {
        const wsLights = new Set(this.workshopScene ? this.workshopScene.lights : []);
        const bulbLights = new Set(this.devices ? this.devices._bulbLightPool : []);
        const btnLight = this.devices ? this.devices._buttonLight : null;
        const walkerLight = this.gridWalker ? this.gridWalker.walkerLight : null;

        let studioFactor = 1.0;
        if (this.workshopEnabled) {
          if (this.studioLightsEnabled) {
            studioFactor = clamped <= 0.10 ? 0.0 : Math.min(0.45, clamped * 0.36);
          } else {
            studioFactor = clamped <= 0.85 ? 0.0 : Math.min(0.24, ((clamped - 0.85) / 0.65) * 0.24);
          }
        } else {
          studioFactor = this.studioLightsEnabled ? 1.0 : 0.0;
        }

        this.app.scene.traverse((obj) => {
          if (!obj.isLight) return;
          if (wsLights.has(obj) || bulbLights.has(obj) || obj === btnLight || obj === walkerLight) return;
          if (obj.userData.studioBaseIntensity === undefined) {
            obj.userData.studioBaseIntensity = obj.intensity;
          }
          obj.intensity = obj.userData.studioBaseIntensity * studioFactor;
        });
      }
      this._syncHudLightSlider?.();
    }
  _getFrameDims() {
      if (!this.bbox) return null;
      const r = (this.gridParams && this.gridParams.radius) ? this.gridParams.radius : 0.046;
      const pad = r * 1.15;
      const minX = this.bbox.min.x - pad;
      const maxX = this.bbox.max.x + pad;
      const minY = this.bbox.min.y - pad;
      const maxY = this.bbox.max.y + pad;
      const minZ = this.bbox.min.z - pad;
      const maxZ = this.bbox.max.z + pad;
      return {
        minX, maxX, minY, maxY, minZ, maxZ,
        dx: Math.max(0.1, maxX - minX),
        dy: Math.max(0.1, maxY - minY),
        dz: Math.max(0.1, maxZ - minZ),
        cx: (minX + maxX) * 0.5,
        cy: (minY + maxY) * 0.5,
        cz: (minZ + maxZ) * 0.5
      };
    }

  _buildDeviceConduits(dimsOverride = null) {
        if (!this.frameGroup || !this.app || !this.app.THREE) return;
        const THREE = this.app.THREE;
        const dims = dimsOverride || this._getFrameDims();
        if (!dims) return;

        if (this._conduitGroup && this._conduitGroup.parent) {
          this._conduitGroup.parent.remove(this._conduitGroup);
          this._conduitGroup.traverse((c) => { if (c.geometry) c.geometry.dispose(); });
        }

        const cg = new THREE.Group();
        cg.name = 'DeviceConduits';
        cg.raycast = () => {};

        const railMat = this._frameRailMat || new THREE.MeshStandardMaterial({ color: 0x3b4656, roughness: 0.36, metalness: 0.78 });
        const jointMat = this._frameJointMat || new THREE.MeshStandardMaterial({ color: 0x74849a, roughness: 0.28, metalness: 0.85 });
        const { minX, maxX, minY, maxY, minZ, maxZ } = dims;
        const railR = 0.0052;
        const halfTwinGap = 0.014;
        const up = new THREE.Vector3(0, 1, 0);
        const devScaleBase = this.devices ? this.devices.deviceScale : 0.72;

        const addSeg = (pA, pB) => {
          const delta = new THREE.Vector3().subVectors(pB, pA);
          const len = delta.length();
          if (len < 0.004) return;
          const geo = new THREE.CylinderGeometry(railR, railR, len, 6);
          const mesh = new THREE.Mesh(geo, railMat);
          mesh.position.copy(pA).addScaledVector(delta, 0.5);
          mesh.quaternion.setFromUnitVectors(up, delta.normalize());
          mesh.raycast = () => {};
          mesh.userData.isNetworkFrame = true;
          cg.add(mesh);
        };

        const addSleeve = (pt) => {
          const geo = new THREE.SphereGeometry(0.009, 8, 6);
          const mesh = new THREE.Mesh(geo, jointMat);
          mesh.position.copy(pt);
          mesh.raycast = () => {};
          mesh.userData.isNetworkFrame = true;
          cg.add(mesh);
        };

        const allDevs = [...(this.bulbInstances || []), ...(this.buttonInstances || [])];
        for (const dev of allDevs) {
          if (!dev || !dev.group) continue;
          const p = dev.group.position;
          const ori = (dev.orientation || 'top').toLowerCase();
          const s = devScaleBase * (dev.scaleFactor || 1.0);
          const baseRadius = 0.165 * s;
          const baseLipY = 0.015 * s;

          let facePt;
          let normal;
          let edgeCandidates = [];

          if (ori === 'left') {
            facePt = new THREE.Vector3(minX, p.y, p.z);
            normal = new THREE.Vector3(-1, 0, 0);
            edgeCandidates = [
              new THREE.Vector3(minX, maxY, p.z),
              new THREE.Vector3(minX, minY, p.z),
              new THREE.Vector3(minX, p.y, minZ),
              new THREE.Vector3(minX, p.y, maxZ)
            ];
          } else if (ori === 'right') {
            facePt = new THREE.Vector3(maxX, p.y, p.z);
            normal = new THREE.Vector3(1, 0, 0);
            edgeCandidates = [
              new THREE.Vector3(maxX, maxY, p.z),
              new THREE.Vector3(maxX, minY, p.z),
              new THREE.Vector3(maxX, p.y, minZ),
              new THREE.Vector3(maxX, p.y, maxZ)
            ];
          } else if (ori === 'front') {
            facePt = new THREE.Vector3(p.x, p.y, maxZ);
            normal = new THREE.Vector3(0, 0, 1);
            edgeCandidates = [
              new THREE.Vector3(p.x, maxY, maxZ),
              new THREE.Vector3(p.x, minY, maxZ),
              new THREE.Vector3(minX, p.y, maxZ),
              new THREE.Vector3(maxX, p.y, maxZ)
            ];
          } else if (ori === 'back') {
            facePt = new THREE.Vector3(p.x, p.y, minZ);
            normal = new THREE.Vector3(0, 0, -1);
            edgeCandidates = [
              new THREE.Vector3(p.x, maxY, minZ),
              new THREE.Vector3(p.x, minY, minZ),
              new THREE.Vector3(minX, p.y, minZ),
              new THREE.Vector3(maxX, p.y, minZ)
            ];
          } else {
            facePt = new THREE.Vector3(p.x, maxY, p.z);
            normal = new THREE.Vector3(0, 1, 0);
            edgeCandidates = [
              new THREE.Vector3(minX, maxY, p.z),
              new THREE.Vector3(maxX, maxY, p.z),
              new THREE.Vector3(p.x, maxY, minZ),
              new THREE.Vector3(p.x, maxY, maxZ)
            ];
          }

          let bestEdge = edgeCandidates[0];
          let bestDistSq = Infinity;
          for (const c of edgeCandidates) {
            const dSq = facePt.distanceToSquared(c);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestEdge = c;
            }
          }

          const dir = new THREE.Vector3().subVectors(bestEdge, facePt);
          const dist = dir.length();
          if (dist > 0.004) {
            dir.normalize();
            const twinTan = new THREE.Vector3().crossVectors(normal, dir).normalize();
            const offsetFromCenter = Math.min(baseRadius, Math.max(0.02, dist - 0.015));
            const baseRimCenter = facePt
              .clone()
              .addScaledVector(dir, offsetFromCenter)
              .addScaledVector(normal, baseLipY);
            const railEntryCenter = bestEdge.clone().addScaledVector(normal, baseLipY * 0.5);

            for (const side of [-1, 1]) {
              const pRim = baseRimCenter.clone().addScaledVector(twinTan, side * halfTwinGap);
              const pEntry = railEntryCenter.clone().addScaledVector(twinTan, side * halfTwinGap);
              const pEdge = bestEdge.clone().addScaledVector(twinTan, side * halfTwinGap);
              addSleeve(pRim);
              addSeg(pRim, pEntry);
              addSeg(pEntry, pEdge);
              addSleeve(pEdge);
            }
          }
        }

        this.frameGroup.add(cg);
        this._conduitGroup = cg;
      }
  _installCameraOscillation() {
      if (!this.app || !this.app.controls || !this.app.camera || !this.app.THREE) return;
      if (this._oscInstalled) return;
      this._oscInstalled = true;

      const THREE = this.app.THREE;
      const controls = this.app.controls;
      const camera = this.app.camera;
      const origUpdate = controls.update.bind(controls);
      this._appliedOscDelta = new THREE.Vector3();

      const offset = new THREE.Vector3();
      const forward = new THREE.Vector3();
      const right = new THREE.Vector3();
      const up = new THREE.Vector3();
      const oscDir = new THREE.Vector3();

      controls.update = () => {
        if (this._appliedOscDelta.lengthSq() > 0) {
          camera.position.sub(this._appliedOscDelta);
          this._appliedOscDelta.set(0, 0, 0);
        }

        const res = origUpdate();

        const now = performance.now();
        const dtSec = this._oscLastTime ? Math.min(0.1, (now - this._oscLastTime) / 1000) : 0.016;
        this._oscLastTime = now;

        if (this.oscillationEnabled) {
          this._oscBlend = Math.min(1.0, (this._oscBlend || 0) + dtSec * 0.75);
        } else {
          this._oscBlend = Math.max(0.0, (this._oscBlend || 0) - dtSec * 2.5);
        }

        const effectiveRadius = this.oscillationRadius * (this._oscBlend * this._oscBlend * (3 - 2 * this._oscBlend));
        if (effectiveRadius > 0.0005) {
          this._oscPhase += dtSec * this.oscillationSpeed * Math.PI * 2 * 0.35;
          offset.copy(camera.position).sub(controls.target);
          const dist = offset.length();
          if (dist > 0.05) {
            forward.copy(offset).divideScalar(dist);
            right.crossVectors(camera.up, forward);
            if (right.lengthSq() < 1e-6) {
              right.set(1, 0, 0);
            } else {
              right.normalize();
            }
            up.crossVectors(forward, right).normalize();

            const ox = Math.cos(this._oscPhase) * effectiveRadius;
            const oy = Math.sin(this._oscPhase) * effectiveRadius;
            oscDir.copy(forward).addScaledVector(right, ox).addScaledVector(up, oy).normalize();

            this._appliedOscDelta.copy(oscDir).multiplyScalar(dist).sub(offset);
            camera.position.add(this._appliedOscDelta);
            camera.lookAt(controls.target);
          }
        }
        return res;
      };

      this.cleanupFns.push(() => {
        if (this._appliedOscDelta && this._appliedOscDelta.lengthSq() > 0) {
          camera.position.sub(this._appliedOscDelta);
          this._appliedOscDelta.set(0, 0, 0);
        }
        controls.update = origUpdate;
        this._oscInstalled = false;
      });
    }

  setOscillation(enabled, radius = null, speed = null) {
      const wasEnabled = this.oscillationEnabled;
      this.oscillationEnabled = Boolean(enabled);
      if (radius !== null && radius !== undefined) this.oscillationRadius = Number(radius);
      if (speed !== null && speed !== undefined) this.oscillationSpeed = Number(speed);
      this._oscLastTime = performance.now();

      if (this.oscillationEnabled) {
        if (!wasEnabled) {
          this._oscBlend = 0;
          this._oscPhase = 0;
        }
        this.focusOnMachine(false);
      } else if (this._appliedOscDelta && this._appliedOscDelta.lengthSq() > 0 && this.app?.camera && this.app?.controls) {
        this._oscBlend = 0;
        this.app.camera.position.sub(this._appliedOscDelta);
        this._appliedOscDelta.set(0, 0, 0);
        this.app.camera.lookAt(this.app.controls.target);
      }
      if (this.hudOscBtn) {
        this.hudOscBtn.style.background = this.oscillationEnabled ? '#0f4c5c' : '#1f2937';
        this.hudOscBtn.textContent = this.oscillationEnabled ? '🌀 Wobble ON' : '🌀 Wobble';
      }
      const chk = typeof document !== 'undefined' ? document.getElementById('ppOscToggle') : null;
      if (chk) chk.checked = this.oscillationEnabled;
    }
  setStudioLightsEnabled(enabled = false) {
      this.studioLightsEnabled = Boolean(enabled);
      this.setWorkshopLightLevel(this.workshopLightLevel ?? 0.45);
    }

  focusOnMachine(repositionCamera = false) {
      if (!this.app || !this.app.controls || !this.app.camera) return;
      if (this.workshopEnabled && this.machineRoot) {
        const mp = this.machineRoot.position;
        if (repositionCamera) {
          this.animateCameraTo(
            [mp.x + 1.15, mp.y + 0.16, mp.z + 1.12],
            [mp.x, mp.y, mp.z],
            480
          );
        } else {
          this.app.controls.target.set(mp.x, mp.y, mp.z);
          this.app.controls.update();
        }
      } else {
        this.app.controls.target.set(0, 0, 0);
        if (repositionCamera && this.bbox) {
          this._adjustCameraToFit(this.bbox);
        } else {
          this.app.controls.update();
        }
      }
    }
  toggleAutoTrain() {
        if (!this.autoTrainer) return false;
        const running = this.autoTrainer.toggle();
        this.updateAutoTrainHUD();
        return running;
      }

  updateAutoTrainHUD() {
      const at = this.autoTrainer;
      if (this.hudAutoTrainBtn) {
        if (at && at.isRunning && !at.metaEvolutionMode) {
          this.hudAutoTrainBtn.textContent = '⏹ Stop Auto';
          this.hudAutoTrainBtn.style.background = '#0ea5e9';
          this.hudAutoTrainBtn.style.color = '#06141f';
        } else {
          this.hudAutoTrainBtn.textContent = '🤖 Auto-Play';
          this.hudAutoTrainBtn.style.background = '#1e3a5f';
          this.hudAutoTrainBtn.style.color = '#7dd3fc';
        }
      }
      if (this.hudEvolveBtn) {
        if (at && at.isRunning && at.metaEvolutionMode) {
          this.hudEvolveBtn.textContent = '⏹ Stop Evolve';
          this.hudEvolveBtn.style.background = '#9333ea';
          this.hudEvolveBtn.style.color = '#ffffff';
        } else {
          this.hudEvolveBtn.textContent = '🧬 Evolve';
          this.hudEvolveBtn.style.background = '#3b1c63';
          this.hudEvolveBtn.style.color = '#e9d5ff';
        }
      }

      if (!this.hudAutoTrainMeta) return;
      if (!at || (!at.isRunning && at.totalTrials === 0)) {
        this.hudAutoTrainMeta.style.display = 'none';
        this.hudAutoTrainMeta.textContent = '';
        return;
      }

      this.hudAutoTrainMeta.style.display = 'flex';
      this.hudAutoTrainMeta.innerHTML = '';

      const activePair = at.currentTrial ? at.currentTrial.pair : null;
      if (activePair) {
        const btnDot = makeElement('span', {
          style: {
            display: 'inline-block', width: '9px', height: '9px', borderRadius: '50%',
            background: activePair.buttonColor, border: '1px solid rgba(255,255,255,0.65)', verticalAlign: 'middle'
          }
        });
        const bulbDot = makeElement('span', {
          style: {
            display: 'inline-block', width: '9px', height: '9px', borderRadius: '50%',
            background: activePair.bulbColor, boxShadow: `0 0 6px ${activePair.bulbColor}`,
            border: '1px solid rgba(255,255,255,0.8)', verticalAlign: 'middle'
          }
        });
        this.hudAutoTrainMeta.appendChild(
          makeElement('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#e2e8f0' } }, [
            btnDot,
            `Btn #${activePair.buttonIndex + 1} →`,
            bulbDot,
            `Bulb #${activePair.bulbIndex + 1}`
          ])
        );
      }

      const acc = at.totalTrials > 0 ? Math.round((at.totalHits / at.totalTrials) * 100) : 0;
      const stab = at.getStabilizedCount();
      const totalPairs = at.pairs.length;
      const evoTag = at.metaEvolutionMode ? `${at.getEvolutionStatusText?.() || 'Evolving'} • ` : '';
      const statusText = `${evoTag}Trials: ${at.totalTrials} • Hits: ${at.totalHits} (${acc}%) • Stable: ${stab}/${totalPairs}`;
      this.hudAutoTrainMeta.appendChild(
        makeElement('span', { style: { color: '#93c5fd' } }, statusText)
      );
    }
  async _ensureFeedbackWave() {
      if (this.destroyed || !this.app) return null;
      if (this.feedbackWave) return this.feedbackWave;

      if (typeof globalThis.FeedbackWave === 'undefined') {
        if (!this._feedbackWavePromise) {
          const url = this._resolveCrossAppUrl('PleasureAndPain/src/FeedbackWave.js');
          this._feedbackWavePromise = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve(globalThis.FeedbackWave || null);
            s.onerror = () => reject(new Error('Could not load ' + url));
            document.head.appendChild(s);
          }).catch((err) => {
            console.warn('[PleasureAndPain] FeedbackWave load note:', err.message);
            return null;
          });
        }
        await this._feedbackWavePromise;
      }

      if (this.destroyed || !this.app || typeof globalThis.FeedbackWave === 'undefined') {
        return null;
      }

      if (!this.feedbackWave) {
        this.feedbackWave = new globalThis.FeedbackWave(this.app, this);
        const dims = this._lastFrameDims || this._getFrameDims();
        if (dims) {
          this.feedbackWave.rebuildForBounds(dims);
        }
        if (this._emitterLensMats || this._emitterStripMats || this._emitterPodOffsets) {
          this.feedbackWave.registerFrameEmitters(
            this._emitterLensMats || [],
            this._emitterStripMats || [],
            this._emitterPodOffsets || []
          );
        }
        if (Array.isArray(this._pendingWaveTriggers) && this._pendingWaveTriggers.length > 0) {
          const queued = this._pendingWaveTriggers.splice(0);
          for (const isRew of queued) {
            this.feedbackWave.trigger(isRew);
          }
        }
      }
      return this.feedbackWave;
    }

  _triggerFeedbackWave(isReward) {
        if (this.fluidReservoirs) {
          this.fluidReservoirs.trigger(Boolean(isReward));
        }
        if (this.steampunkPedestal) {
          this.steampunkPedestal.triggerFeedbackSurge(Boolean(isReward));
        }
        if (this.feedbackWave) {
          return this.feedbackWave.trigger(Boolean(isReward));
        }
        if (!Array.isArray(this._pendingWaveTriggers)) {
          this._pendingWaveTriggers = [];
        }
        this._pendingWaveTriggers.push(Boolean(isReward));
        this._ensureFeedbackWave();
        return null;
      }
  _showEventToast(message, variant = 'info', repeatKey = null) {
      if (typeof document === 'undefined') return;
      const host = this.rootElement || (this.hudElement ? this.hudElement.parentElement : null);
      if (!host) return;

      const now = performance.now();
      if (repeatKey && this._toastLastKey === repeatKey && now - this._toastLastTime < 2200) {
        this._toastRepeatCount++;
      } else {
        this._toastRepeatCount = 1;
        this._toastLastKey = repeatKey;
      }
      this._toastLastTime = now;

      if (!this._toastEl) {
        this._toastEl = makeElement('div', {
          style: {
            position: 'absolute',
            top: '16px',
            left: '50%',
            transform: 'translateX(-50%) translateY(-6px)',
            zIndex: '220',
            padding: '8px 16px',
            borderRadius: '999px',
            fontSize: '12px',
            fontWeight: '700',
            letterSpacing: '0.02em',
            color: '#f8fafc',
            background: 'rgba(12, 18, 28, 0.90)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(56, 189, 248, 0.55)',
            boxShadow: '0 6px 24px rgba(0,0,0,0.65)',
            pointerEvents: 'none',
            opacity: '0',
            transition: 'opacity 0.16s ease, transform 0.16s ease',
            whiteSpace: 'nowrap',
            maxWidth: '90%',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }
        });
        host.appendChild(this._toastEl);
      }

      const suffix = this._toastRepeatCount > 1 ? ` (×${this._toastRepeatCount})` : '';
      this._toastEl.textContent = message + suffix;

      if (variant === 'pleasure') {
        this._toastEl.style.borderColor = 'rgba(16, 255, 128, 0.85)';
        this._toastEl.style.boxShadow = '0 0 22px rgba(16, 255, 128, 0.35), 0 6px 24px rgba(0,0,0,0.65)';
        this._toastEl.style.color = '#d1fae5';
      } else if (variant === 'pain') {
        this._toastEl.style.borderColor = 'rgba(255, 32, 48, 0.90)';
        this._toastEl.style.boxShadow = '0 0 22px rgba(255, 24, 42, 0.40), 0 6px 24px rgba(0,0,0,0.65)';
        this._toastEl.style.color = '#ffe4e6';
      } else {
        this._toastEl.style.borderColor = 'rgba(56, 189, 248, 0.65)';
        this._toastEl.style.boxShadow = '0 0 18px rgba(56, 189, 248, 0.25), 0 6px 24px rgba(0,0,0,0.65)';
        this._toastEl.style.color = '#e0f2fe';
      }

      this._toastEl.style.opacity = '1';
      this._toastEl.style.transform = 'translateX(-50%) translateY(0px)';

      if (this._toastTimer) clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        if (this._toastEl) {
          this._toastEl.style.opacity = '0';
          this._toastEl.style.transform = 'translateX(-50%) translateY(-6px)';
        }
      }, 2600);
    }

  async startWorkshopFlyIn() {
      const ctrl = await this._ensureFlyIn();
      if (ctrl) {
        await ctrl.start();
      }
    }

  cancelWorkshopFlyIn(completed = false) {
      if (this.flyIn) {
        this.flyIn.cancel(completed);
      }
    }
  _updateFlyIn(dtSec) {
      const st = this._flyInState;
      if (!st || !st.active || !this.app || !this.app.camera || !this.app.controls) return;

      st.elapsed += dtSec;
      const rawT = Math.min(1.0, st.elapsed / st.duration);
      const t = rawT * rawT * rawT * (rawT * (rawT * 6 - 15) + 10);

      // Smoothly dim from moody 0.55 down to dramatic 0.12 as we descend onto the machine
      if (rawT >= 0.34) {
        const dimT = Math.min(1.0, (rawT - 0.34) / 0.48);
        if (!st.dimStarted) {
          st.dimStarted = true;
          this._showEventToast('🌑 Dimming Lights — Holographic Boot Sequence', 'info');
        }
        const lvl = 0.55 * (1.0 - dimT) + 0.12 * dimT;
        this.setWorkshopLightLevel(lvl);
      }

      if (!st.cameraYieldedToUser) {
        const camPos = st.posCurve.getPoint(t);
        const lookPos = st.lookCurve.getPoint(t);

        this.app.camera.position.copy(camPos);
        this.app.controls.target.copy(lookPos);
        this.app.camera.lookAt(lookPos);
      }

      if (rawT >= 1.0) {
        const userTookCamera = st.cameraYieldedToUser;
        this.cancelWorkshopFlyIn(true);
        this.setStudioLightsEnabled(false);
        this.setWorkshopLightLevel(0.12);
        if (!userTookCamera) {
          this.app.controls.target.copy(st.finalLook || st.mp);
          this.app.controls.update();
          this._oscBlend = 0;
          this._oscPhase = 0;
          this.oscillationEnabled = true;
          this._oscLastTime = performance.now();
          if (this.hudOscBtn) {
            this.hudOscBtn.style.background = '#0f4c5c';
            this.hudOscBtn.textContent = '🌀 Wobble ON';
          }
          const chk = typeof document !== 'undefined' ? document.getElementById('ppOscToggle') : null;
          if (chk) chk.checked = true;
        }
        this.updateStatusHUD('🌀 Machine ready — All bulbs lit, Wobble ON! Click any 3D button to begin.');
        this._showEventToast('✨ Ready! Click any 3D button or Reward/Punish', 'pleasure');
      }
    }
  _startMachineBootSequence() {
      if (!this.app || !this.app.THREE || !this.meshes) return;
      this._finishBootSequence(true);

      const dims = this._lastFrameDims || this._getFrameDims();
      const minY = dims ? dims.minY : -1.0;
      const maxY = dims ? dims.maxY : 1.0;
      const spanY = Math.max(0.2, maxY - minY);

      if (this.bulbInstances) {
        for (const b of this.bulbInstances) {
          b.isOn = false;
          b.autoLit = false;
          if (b.coreMesh && b.coreMesh.material) b.coreMesh.material.emissiveIntensity = 0;
          if (b.glassMesh && b.glassMesh.material) b.glassMesh.material.emissiveIntensity = 0;
          if (b.glowMesh && b.glowMesh.material) b.glowMesh.material.opacity = 0;
        }
      }

      const entries = [];
      for (let i = 0; i < this.meshes.length; i++) {
        const m = this.meshes[i];
        const home = m.position.clone();
        const targetS = m.userData.targetStrength !== undefined ? m.userData.targetStrength : (m.userData.strength || 0.5);
        const normY = Math.max(0, Math.min(1, (home.y - minY) / spanY));
        // Emerge only once the rafters + desk sweep brings the machine cleanly into view (~5.9s)
        const delay = 5.85 + normY * 2.25 + Math.random() * 0.55;
        const dur = 1.15 + Math.random() * 0.45;

        m.userData._homePos = home;
        m.userData._bootScale = 0.008;
        m.position.set(home.x * 0.72, minY - 0.05, home.z * 0.72);
        m.scale.setScalar(0.008);
        this.setNeuronWarmth(m, 0);

        entries.push({
          mesh: m,
          home,
          targetS,
          delay,
          dur,
          phase: Math.random() * Math.PI * 2,
          swirlR: 0.024 + Math.random() * 0.042,
          settled: false
        });
      }

      this._bootState = {
        active: true,
        elapsed: 0,
        flickerStart: 4.95,
        flickerEnd: 6.40,
        allLitLocked: false,
        entries,
        minY
      };
    }
  _updateBootSequence(dtSec) {
      const bs = this._bootState;
      if (!bs || !bs.active) return;

      bs.elapsed += dtSec;
      const t = bs.elapsed;

      // Phase 1: Holographic light flicker-in -> then lock ALL bulbs ON
      if (t >= bs.flickerStart && t < bs.flickerEnd) {
        const ft = (t - bs.flickerStart) / (bs.flickerEnd - bs.flickerStart);
        if (this.bulbInstances) {
          for (let i = 0; i < this.bulbInstances.length; i++) {
            const b = this.bulbInstances[i];
            const pulse = Math.sin(t * 28.0 + i * 2.1) * Math.cos(t * 17.0 + i * 1.3);
            const on = (pulse + ft * 1.25) > 0.42;
            b.isOn = on;
            b.autoLit = false;
          }
        }
        if (this.feedbackWave) {
          this.feedbackWave.emitterIsReward = true;
          this.feedbackWave.emitterSurge = Math.max(this.feedbackWave.emitterSurge, 0.25 + ft * 0.75 * (Math.random() < 0.45 ? 1.2 : 0.4));
        }
      } else if (t >= bs.flickerEnd && !bs.allLitLocked) {
        bs.allLitLocked = true;
        if (this.bulbInstances) {
          for (const b of this.bulbInstances) {
            b.isOn = true;
            b.autoLit = false;
          }
        }
        if (this.feedbackWave) {
          this.feedbackWave.emitterIsReward = true;
          this.feedbackWave.emitterSurge = 1.1;
        }
        this._showEventToast('💡 Holographic Power Online — Neurons Emerging...', 'pleasure');
      }

      // Phase 2: Neurons float up like holographic bubbles from the base mechanism and settle
      let allSettled = t >= bs.flickerEnd;
      let warmthChanged = false;

      for (const ent of bs.entries) {
        if (ent.settled) continue;
        if (t < ent.delay) {
          allSettled = false;
          continue;
        }

        const rawP = Math.min(1.0, (t - ent.delay) / ent.dur);
        // Smooth cubic ease-out settling
        const p = 1.0 - Math.pow(1.0 - rawP, 3);

        const swirlFade = 1.0 - p;
        const sx = ent.home.x * (0.72 + 0.28 * p) + Math.cos(ent.phase + t * 4.5) * ent.swirlR * swirlFade;
        const sz = ent.home.z * (0.72 + 0.28 * p) + Math.sin(ent.phase + t * 4.5) * ent.swirlR * swirlFade;
        const startY = bs.minY - 0.05;
        const sy = startY + (ent.home.y - startY) * p;

        ent.mesh.position.set(sx, sy, sz);
        const curScale = 0.015 + (ent.targetS - 0.015) * p;
        ent.mesh.userData._bootScale = curScale;
        ent.mesh.scale.setScalar(curScale);

        if (rawP < 0.88) {
          if ((ent.mesh.userData.warmth || 0) < 4) {
            this.setNeuronWarmth(ent.mesh, 5.5);
            warmthChanged = true;
          }
          allSettled = false;
        } else if (rawP < 1.0) {
          this.setNeuronWarmth(ent.mesh, Math.max(0, (1.0 - rawP) * 28));
          warmthChanged = true;
          allSettled = false;
        } else {
          ent.mesh.position.copy(ent.home);
          ent.mesh.scale.setScalar(ent.targetS);
          delete ent.mesh.userData._bootScale;
          delete ent.mesh.userData._homePos;
          this.setNeuronWarmth(ent.mesh, 0);
          ent.settled = true;
          warmthChanged = true;
        }
      }

      if (warmthChanged) {
        this._applyStrengthAndOpacity();
      }

      if (allSettled) {
        this._finishBootSequence(false);
      }
    }

  _finishBootSequence(snapNeurons = true) {
      if (this.flyIn) {
        this.flyIn._finishBoot(snapNeurons);
      }
    }
  _findOrganicPath(startNeuron, endNeuron, sharedUseCount = new Map()) {
      if (!startNeuron || !endNeuron || startNeuron === endNeuron) {
        return startNeuron ? [startNeuron] : [];
      }

      const open = [startNeuron];
      const openSet = new Set([startNeuron]);
      const closed = new Set();
      const cameFrom = new Map();
      const gScore = new Map([[startNeuron, 0]]);
      const fScore = new Map([[startNeuron, startNeuron.position.distanceTo(endNeuron.position)]]);

      let iterations = 0;
      const maxIterations = Math.max(400, this.meshes.length * 2);

      while (open.length > 0 && iterations < maxIterations) {
        iterations++;
        let bestIdx = 0;
        let bestF = fScore.get(open[0]) ?? Infinity;
        for (let i = 1; i < open.length; i++) {
          const f = fScore.get(open[i]) ?? Infinity;
          if (f < bestF) {
            bestF = f;
            bestIdx = i;
          }
        }

        const current = open.splice(bestIdx, 1)[0];
        openSet.delete(current);

        if (current === endNeuron) {
          const path = [current];
          let curr = current;
          while (cameFrom.has(curr)) {
            curr = cameFrom.get(curr);
            path.unshift(curr);
          }
          return path;
        }

        closed.add(current);
        const neighbors = this.findAdjacentSpheres(current);

        for (const nb of neighbors) {
          if (closed.has(nb)) continue;
          const stepDist = current.position.distanceTo(nb.position);
          const reusePenalty = (sharedUseCount.get(nb) || 0) * 0.14;
          const organicWiggle = Math.random() * 0.11;
          const tentativeG = (gScore.get(current) ?? Infinity) + stepDist + reusePenalty + organicWiggle;

          if (!openSet.has(nb)) {
            open.push(nb);
            openSet.add(nb);
          } else if (tentativeG >= (gScore.get(nb) ?? Infinity)) {
            continue;
          }

          cameFrom.set(nb, current);
          gScore.set(nb, tentativeG);
          fScore.set(nb, tentativeG + nb.position.distanceTo(endNeuron.position) * 1.05);
        }
      }

      return [];
    }

  loadPretrainedDemoModel() {
        if (!this.meshes || this.meshes.length === 0) return 0;

        if (this.autoTrainer && (!this.autoTrainer._arePairsValid || !this.autoTrainer._arePairsValid())) {
          this.autoTrainer.assignRandomPairs();
        }

        const pairs = this.autoTrainer ? this.autoTrainer.pairs : [];
        const sharedUseCount = new Map();
        const trunkNeurons = new Set();
        const haloNeurons = new Set();

        // Reset baseline with subtle organic suppression on unused background nodes
        for (const m of this.meshes) {
          const plast = m.userData.plasticity !== undefined
            ? m.userData.plasticity
            : (m.userData.plasticity = 0.72 + Math.random() * 0.56);
          const lowRoll = Math.random();
          const base = lowRoll < 0.35
            ? (0.20 + Math.random() * 0.16)
            : (0.34 + Math.random() * 0.14 * plast);
          m.userData.targetStrength = base;
          m.userData.targetDirectionality = 0;
          m.userData.targetDirVec = null;
          m.userData.punishDirVec = null;
          m.userData.flowDir = null;
          m.userData.flowStrength = 0;
          m.userData.lastFiredDir = null;
          this.setNeuronWarmth(m, 0);
        }

        let trainedPairs = 0;
        for (const pair of pairs) {
          const startN = pair.button?.anchorNeuron;
          const endN = pair.targetBulb?.anchorNeuron;
          if (!startN || !endN) continue;

          const path = this._findOrganicPath(startN, endN, sharedUseCount);
          if (path.length >= 2) {
            trainedPairs++;
            for (let idx = 0; idx < path.length; idx++) {
              const m = path[idx];
              sharedUseCount.set(m, (sharedUseCount.get(m) || 0) + 1);
              trunkNeurons.add(m);
              const plast = m.userData.plasticity || 1.0;
              const cap = 1.62 + (plast - 1.0) * 0.52;
              const strength = Math.min(cap, 1.12 + Math.random() * 0.42 * plast);
              m.userData.targetStrength = Math.max(m.userData.targetStrength || 0.5, strength);
              m.userData.feedbackFlash = 0.85;
              m.userData.feedbackType = 'reward';

              const prevNode = path[Math.max(0, idx - 1)];
              const nextNode = path[Math.min(path.length - 1, idx + 1)];
              const dir = nextNode.position.clone().sub(prevNode.position);
              if (dir.lengthSq() > 1e-6) {
                dir.normalize();
                m.userData.flowDir = m.userData.flowDir ? m.userData.flowDir.lerp(dir, 0.5).normalize() : dir;
                m.userData.flowStrength = Math.min(1.0, (m.userData.flowStrength || 0.5) + 0.35);
                m.userData.targetDirectionality = Math.max(m.userData.targetDirectionality || 0, 0.52 + Math.random() * 0.36);
                m.userData.targetDirVec = m.userData.flowDir.clone().multiplyScalar(m.userData.targetDirectionality);
              }

              // Organic side halo thickening
              if (idx > 0 && idx < path.length - 1 && Math.random() < 0.45) {
                const nbs = this.findAdjacentSpheres(m);
                if (nbs.length > 0) {
                  const halo = nbs[Math.floor(Math.random() * nbs.length)];
                  if (!trunkNeurons.has(halo)) {
                    haloNeurons.add(halo);
                    halo.userData.targetStrength = Math.max(halo.userData.targetStrength || 0.5, 0.68 + Math.random() * 0.28);
                    if (dir.lengthSq() > 1e-6) {
                      const hd = Math.max(halo.userData.targetDirectionality || 0, 0.22 + Math.random() * 0.18);
                      halo.userData.flowDir = dir.clone();
                      halo.userData.targetDirectionality = hd;
                      halo.userData.targetDirVec = dir.clone().multiplyScalar(hd);
                    }
                  }
                }
              }
            }

            // Populate realistic AutoTrainer stats
            const att = 5 + Math.floor(Math.random() * 5);
            const hits = att - (Math.random() < 0.35 ? 1 : 0);
            pair.attempts = att;
            pair.hits = hits;
            pair.wrongBulbs = att - hits;
            pair.timeouts = 0;
            pair.consecutiveFails = 0;
            pair.consecutiveFastHits = 2;
            pair.bestSteps = path.length;
            pair.lastSteps = path.length;
            pair.recentResults = Array.from({ length: Math.min(6, att) }, (_, i) => i < hits);
          }
        }

        if (this.autoTrainer) {
          this.autoTrainer.totalTrials = pairs.reduce((s, p) => s + p.attempts, 0);
          this.autoTrainer.totalHits = pairs.reduce((s, p) => s + p.hits, 0);
          this.autoTrainer.totalWrongBulbs = pairs.reduce((s, p) => s + p.wrongBulbs, 0);
          this.autoTrainer.totalTimeouts = 0;
          this.autoTrainer.lastEventSummary = `Loaded pre-trained brain (${trainedPairs} routes)`;
          this.autoTrainer._notify();
        }

        this._hasActiveStrengthAnim = true;
        this._applyStrengthAndOpacity();
        this._triggerFeedbackWave(true);
        this.updateStatusHUD(`🧠 Loaded Pre-Trained Demo Brain (${trainedPairs} learned button → bulb routes)!`);
        this._showEventToast(`🧠 Pre-Trained Brain Loaded (${trunkNeurons.size} trunk neurons)`, 'pleasure');
        return trainedPairs;
      }

  exportNetworkModel() {
        const neurons = this.meshes.map((m) => {
          const fd = m.userData.flowDir;
          const pv = m.userData.punishDirVec;
          return {
            s: Number((m.userData.targetStrength ?? m.userData.strength ?? 0.5).toFixed(4)),
            p: Number((m.userData.plasticity ?? 1.0).toFixed(4)),
            d: Number((m.userData.targetDirectionality ?? m.userData.directionality ?? 0).toFixed(4)),
            fs: Number((m.userData.flowStrength ?? 0).toFixed(4)),
            fd: fd ? [Number(fd.x.toFixed(4)), Number(fd.y.toFixed(4)), Number(fd.z.toFixed(4))] : null,
            pv: (pv && pv.lengthSq() > 1e-5) ? [Number(pv.x.toFixed(4)), Number(pv.y.toFixed(4)), Number(pv.z.toFixed(4))] : null
          };
        });
        const pairs = (this.autoTrainer?.pairs || []).map((p) => ({
          buttonIndex: p.buttonIndex,
          bulbIndex: p.bulbIndex,
          attempts: p.attempts,
          hits: p.hits,
          wrongBulbs: p.wrongBulbs,
          timeouts: p.timeouts,
          bestSteps: Number.isFinite(p.bestSteps) ? p.bestSteps : null
        }));

        return {
          version: 2,
          gridParams: { ...this.gridParams },
          externalCount: this.externalCount,
          neurons,
          pairs
        };
      }

  importNetworkModel(data) {
        if (!data || !Array.isArray(data.neurons)) {
          this._showEventToast('Invalid brain model file.', 'pain');
          return false;
        }

        if (data.neurons.length !== this.meshes.length && data.gridParams) {
          this.gridParams = { ...this.gridParams, ...data.gridParams };
          if (data.externalCount) this.externalCount = data.externalCount;
          this._buildHexagonalGrid(false);
        }

        if (data.neurons.length !== this.meshes.length) {
          this._showEventToast(`Model size mismatch (${data.neurons.length} vs ${this.meshes.length}).`, 'pain');
          return false;
        }

        const THREE = this.app.THREE;
        for (let i = 0; i < this.meshes.length; i++) {
          const m = this.meshes[i];
          const item = data.neurons[i];
          const s = typeof item === 'number' ? item : (item?.s ?? 0.5);
          m.userData.targetStrength = s;
          if (item && typeof item === 'object') {
            if (item.p !== undefined) m.userData.plasticity = item.p;
            m.userData.targetDirectionality = item.d !== undefined ? item.d : 0;
            m.userData.flowStrength = item.fs !== undefined ? item.fs : 0;
            m.userData.flowDir = Array.isArray(item.fd) && item.fd.length === 3
              ? new THREE.Vector3(item.fd[0], item.fd[1], item.fd[2]).normalize()
              : null;
            m.userData.targetDirVec = m.userData.flowDir
              ? m.userData.flowDir.clone().multiplyScalar(m.userData.targetDirectionality)
              : null;
            m.userData.punishDirVec = Array.isArray(item.pv) && item.pv.length === 3
              ? new THREE.Vector3(item.pv[0], item.pv[1], item.pv[2])
              : null;
          }
          if (s > 0.72) {
            m.userData.feedbackFlash = 0.75;
            m.userData.feedbackType = 'reward';
          }
        }

        if (this.autoTrainer && Array.isArray(data.pairs) && data.pairs.length > 0) {
          const buttons = this.buttonInstances || [];
          const bulbs = this.bulbInstances || [];
          const restored = [];
          for (let i = 0; i < data.pairs.length; i++) {
            const sp = data.pairs[i];
            const btn = buttons[sp.buttonIndex];
            const bulb = bulbs[sp.bulbIndex];
            if (!btn || !bulb) continue;
            restored.push({
              id: i,
              buttonIndex: sp.buttonIndex,
              bulbIndex: sp.bulbIndex,
              button: btn,
              targetBulb: bulb,
              buttonColor: btn.color ? '#' + btn.color.getHexString() : '#ff5555',
              bulbColor: bulb.color ? '#' + bulb.color.getHexString() : '#ffaa00',
              attempts: sp.attempts || 0,
              hits: sp.hits || 0,
              wrongBulbs: sp.wrongBulbs || 0,
              timeouts: sp.timeouts || 0,
              recentResults: Array.from({ length: Math.min(6, sp.attempts || 0) }, (_, idx) => idx < (sp.hits || 0)),
              consecutiveFails: 0,
              consecutiveFastHits: (sp.hits || 0) >= 2 ? 2 : 0,
              bestSteps: sp.bestSteps || Infinity,
              lastSteps: sp.bestSteps || null
            });
          }
          if (restored.length > 0) {
            this.autoTrainer.pairs = restored;
            this.autoTrainer.totalTrials = restored.reduce((s, p) => s + p.attempts, 0);
            this.autoTrainer.totalHits = restored.reduce((s, p) => s + p.hits, 0);
            this.autoTrainer.totalWrongBulbs = restored.reduce((s, p) => s + p.wrongBulbs, 0);
            this.autoTrainer.totalTimeouts = restored.reduce((s, p) => s + p.timeouts, 0);
            this.autoTrainer._notify();
          }
        }

        this._hasActiveStrengthAnim = true;
        this._applyStrengthAndOpacity();
        this._triggerFeedbackWave(true);
        this.updateStatusHUD('📂 Imported saved neural brain model!');
        this._showEventToast('📂 Brain Model Loaded!', 'pleasure');
        return true;
      }
  saveLocalModel() {
      try {
        const data = this.exportNetworkModel();
        localStorage.setItem('pp_saved_brain_v1', JSON.stringify(data));
        this.updateStatusHUD('💾 Saved current neural brain to browser storage.');
        this._showEventToast('💾 Brain Saved to Local Storage', 'info');
        return true;
      } catch (e) {
        this._showEventToast('Save failed: ' + e.message, 'pain');
        return false;
      }
    }

  loadLocalModel() {
      try {
        const raw = localStorage.getItem('pp_saved_brain_v1');
        if (!raw) {
          this._showEventToast('No saved brain found yet — try Pre-Trained Demo or Save first!', 'info');
          return false;
        }
        return this.importNetworkModel(JSON.parse(raw));
      } catch (e) {
        this._showEventToast('Load failed: ' + e.message, 'pain');
        return false;
      }
    }

  async _ensureDroneCam() {
      if (this.destroyed || !this.app) return null;
      if (!this.droneCam) {
        if (typeof globalThis.DroneCamMonitor === 'undefined') {
          if (!this._droneCamPromise) {
            const url = this._resolveCrossAppUrl('PleasureAndPain/src/DroneCamMonitor.js');
            this._droneCamPromise = new Promise((resolve, reject) => {
              const s = document.createElement('script');
              s.src = url;
              s.onload = () => resolve(globalThis.DroneCamMonitor || null);
              s.onerror = () => reject(new Error('Could not load ' + url));
              document.head.appendChild(s);
            }).catch((err) => {
              console.warn('[PleasureAndPain] DroneCamMonitor load note:', err.message);
              return null;
            });
          }
          await this._droneCamPromise;
        }
        if (!this.destroyed && typeof globalThis.DroneCamMonitor !== 'undefined') {
          this.droneCam = new globalThis.DroneCamMonitor(this.app, this);
        }
      }

      if (this.droneCam && this.workshopEnabled && this.workshopScene) {
        // Reuse the existing center workbench monitor screen!
        if (this.workshopScene.droneCamScreenMesh) {
          this.droneCam.attachToExistingScreen(this.workshopScene.droneCamScreenMesh);
        } else {
          const presets = typeof this.workshopScene.getCameraPresets === 'function'
            ? this.workshopScene.getCameraPresets()
            : {};
          const THREE = this.app.THREE;
          const wbTarget = presets['workbench']?.target
            ? new THREE.Vector3(...presets['workbench'].target)
            : null;
          const wbPos = presets['workbench']?.pos
            ? new THREE.Vector3(...presets['workbench'].pos)
            : null;
          this.droneCam.placeOnWorkbench(wbTarget, wbPos, this.machineRoot);
        }
        this.droneCam.setVisible(true);
      }
      return this.droneCam;
    }
  async _ensureFlyIn() {
      if (this.destroyed) return null;
      if (this.flyIn) return this.flyIn;

      if (typeof globalThis.WorkshopFlyIn === 'undefined') {
        if (!this._flyInPromise) {
          const url = this._resolveCrossAppUrl('PleasureAndPain/src/WorkshopFlyIn.js');
          this._flyInPromise = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve(globalThis.WorkshopFlyIn || null);
            s.onerror = () => reject(new Error('Could not load ' + url));
            document.head.appendChild(s);
          }).catch((err) => {
            console.warn('[PleasureAndPain] WorkshopFlyIn load note:', err.message);
            return null;
          });
        }
        await this._flyInPromise;
      }

      if (!this.destroyed && typeof globalThis.WorkshopFlyIn !== 'undefined' && !this.flyIn) {
        this.flyIn = new globalThis.WorkshopFlyIn(this);
      }
      return this.flyIn;
    }

  setDroneCamEnabled(enabled) {
      this.droneCamEnabled = Boolean(enabled);
      if (this.droneCam) {
        this.droneCam.setFeedActive(this.droneCamEnabled);
      }
      const chk = typeof document !== 'undefined' ? document.getElementById('ppDroneCamToggle') : null;
      if (chk) chk.checked = this.droneCamEnabled;
    }

  _stepNeuronStrengthAnims(dtSec) {
        if (!this._hasActiveStrengthAnim) return false;
        let stillAnimating = false;
        let needsAppearanceUpdate = false;
        const rate = Math.min(1.0, dtSec * 4.6);

        for (const mesh of this.meshes) {
          const target = mesh.userData.targetStrength !== undefined ? mesh.userData.targetStrength : 0.48;
          const curr = mesh.userData.strength !== undefined ? mesh.userData.strength : 0.48;
          if (Math.abs(target - curr) > 0.002) {
            mesh.userData.strength = curr + (target - curr) * rate;
            needsAppearanceUpdate = true;
            stillAnimating = true;
          } else if (curr !== target) {
            mesh.userData.strength = target;
            needsAppearanceUpdate = true;
          }

          const targetDir = mesh.userData.targetDirectionality !== undefined ? mesh.userData.targetDirectionality : 0;
          const currDir = mesh.userData.directionality !== undefined ? mesh.userData.directionality : 0;
          if (Math.abs(targetDir - currDir) > 0.004) {
            mesh.userData.directionality = currDir + (targetDir - currDir) * rate;
            needsAppearanceUpdate = true;
            stillAnimating = true;
          } else if (currDir !== targetDir) {
            mesh.userData.directionality = targetDir;
            needsAppearanceUpdate = true;
          }

          if ((mesh.userData.morphPulse || 0) > 0.01) {
            mesh.userData.morphPulse = Math.max(0, mesh.userData.morphPulse - dtSec * 1.45);
            needsAppearanceUpdate = true;
            stillAnimating = true;
          } else if (mesh.userData.morphPulse) {
            mesh.userData.morphPulse = 0;
            needsAppearanceUpdate = true;
          }

          if ((mesh.userData.feedbackFlash || 0) > 0.01) {
            mesh.userData.feedbackFlash = Math.max(0, mesh.userData.feedbackFlash - dtSec * 1.35);
            needsAppearanceUpdate = true;
            stillAnimating = true;
          } else if (mesh.userData.feedbackFlash) {
            mesh.userData.feedbackFlash = 0;
            needsAppearanceUpdate = true;
          }
        }

        this._hasActiveStrengthAnim = stillAnimating;
        return needsAppearanceUpdate;
      }
  _stepWarmthAndProgress(now, dtSec, isBooting) {
      let needsAppearanceUpdate = false;
      const paceScale = (this.autoTrainer && this.autoTrainer.isRunning)
        ? Math.max(0.04, this.autoTrainer.getSpeedMultiplier())
        : 1.0;
      const simDt = dtSec / paceScale;

      const activeWalkers = this.gridWalker && Array.isArray(this.gridWalker.walkers) ? this.gridWalker.walkers : [];
      const isWalking = activeWalkers.length > 0;
      const hasPendingAutoFeedback = Boolean(
        this.autoTrainer &&
        this.autoTrainer.isRunning &&
        Array.isArray(this.autoTrainer.pendingFeedback) &&
        this.autoTrainer.pendingFeedback.length > 0
      );

      if (isWalking) {
        const pinnedHeads = new Set();
        for (const w of activeWalkers) {
          if (w.currentNeuron) pinnedHeads.add(w.currentNeuron);
          if (w.nextNeuron) pinnedHeads.add(w.nextNeuron);
        }
        if (this.neuronGrid) {
          const warmList = Array.from(this.neuronGrid.warmNeurons);
          warmList.forEach((m) => {
            if (!pinnedHeads.has(m) && (m.userData.warmth || 0) > 5.5) {
              this.setNeuronWarmth(m, Math.max(5.5, m.userData.warmth - simDt * 3.5));
              needsAppearanceUpdate = true;
            }
          });
        }
        if (this.hudProgressFill) {
          this.hudProgressFill.style.width = '100%';
          this.hudProgressFill.style.background = '#55ddff';
        }
      } else if (this.neuronGrid && this.neuronGrid.warmNeurons.size > 0 && !isBooting) {
        const feedbackAt = this.gridWalker ? this.gridWalker.feedbackAppliedAt : 0;
        const fadeSec = Math.max(1.5, this.pathFadeSeconds || 4.5) * paceScale;

        if (feedbackAt > 0) {
          if (hasPendingAutoFeedback) {
            if (this.hudProgressFill) {
              this.hudProgressFill.style.width = '100%';
              this.hudProgressFill.style.background = '#18d4ff';
            }
          } else {
            const sinceFeedback = (now - feedbackAt) / 1000;
            const wrapHold = 1.10 * paceScale;
            const wrapFade = 1.65 * paceScale;
            const ratio = Math.max(0, Math.min(1, 1.0 - sinceFeedback / Math.max(0.05, wrapHold + wrapFade)));
            if (this.hudProgressFill) {
              this.hudProgressFill.style.width = `${(ratio * 100).toFixed(1)}%`;
              this.hudProgressFill.style.background = '#18d4ff';
            }
            if (sinceFeedback > wrapHold) {
              this.neuronGrid.cool(this.gridParams.transparency, (15.0 / Math.max(0.05, wrapFade)) * dtSec);
              needsAppearanceUpdate = true;
            }
          }
        } else {
          const holdSec = Math.min(1.0 * paceScale, fadeSec * 0.22);
          const decayWindow = Math.max(0.05, fadeSec - holdSec);
          const elapsedSinceEnd = this.gridWalker && this.gridWalker.lastWalkEndTime
            ? (now - this.gridWalker.lastWalkEndTime) / 1000
            : holdSec + 1;

          const remainingRatio = Math.max(0, Math.min(1, 1.0 - elapsedSinceEnd / Math.max(0.05, fadeSec)));
          if (this.hudProgressFill) {
            this.hudProgressFill.style.width = `${(remainingRatio * 100).toFixed(1)}%`;
            this.hudProgressFill.style.background =
              this.gridWalker && this.gridWalker.lastWalkOutcome === 'bulb' ? '#2ecc71' : '#ff9900';
          }

          if (elapsedSinceEnd > holdSec && !hasPendingAutoFeedback) {
            this.neuronGrid.cool(this.gridParams.transparency, (15.0 / decayWindow) * dtSec);
            needsAppearanceUpdate = true;
          }
        }

        if (this.neuronGrid.warmNeurons.size === 0 && this.bulbInstances) {
          this.bulbInstances.forEach((b) => {
            if (b.autoLit) { b.isOn = false; b.autoLit = false; }
          });
        }
      } else {
        if (this.hudProgressFill) this.hudProgressFill.style.width = '0%';
        if (this.bulbInstances && !isBooting) {
          this.bulbInstances.forEach((b) => {
            if (b.autoLit) { b.isOn = false; b.autoLit = false; }
          });
        }
      }
      return needsAppearanceUpdate;
    }

  _stepDevicesVisuals(now, dtSec) {
      const deviceLerp = 1 - Math.exp(-22 * dtSec);
      const paceScale = (this.autoTrainer && this.autoTrainer.isRunning)
        ? Math.max(0.05, this.autoTrainer.getSpeedMultiplier())
        : 1.0;

      if (this.buttonInstances) {
        for (const btn of this.buttonInstances) {
          let targetY = 0.058;
          if (btn.pressActive) {
            targetY = 0.032;
            btn.pressFrames = (btn.pressFrames || 0) + 1;
            if (btn.pressFrames >= 2 && now - btn.pressStartTime > Math.max(40, 260 * paceScale)) {
              btn.pressActive = false;
            }
          }
          if (btn.plungerMesh) {
            btn.plungerMesh.position.y += (targetY - btn.plungerMesh.position.y) * deviceLerp;
            if (btn.plungerMesh.material && btn.plungerMesh.material.emissive) {
              btn.plungerMesh.material.emissive.copy(this._tmpBlack);
              btn.plungerMesh.material.emissiveIntensity = 0.0;
            }
          }
        }
      }

      if (!this._currentMachineRenderMode && this.bulbInstances) {
        for (const bulb of this.bulbInstances) {
          if (bulb.isOn && bulb.autoLit && bulb.litAt && now - bulb.litAt > Math.max(90, 1800 * paceScale)) {
            bulb.isOn = false;
            bulb.autoLit = false;
          }

          const isPuck = bulb.subType === 'puck';
          const isTargetBeacon = !bulb.isOn && this.activeTargetBulb === bulb;
          const beaconPulse = isTargetBeacon ? (0.5 + 0.5 * Math.sin(now * 0.008)) : 0.0;

          const targetGlowOpacity = bulb.isOn
            ? (this.bloomEnabled ? 0.50 : 0.72)
            : (isTargetBeacon ? (0.06 + beaconPulse * 0.14) : 0.0);
          const targetInnerOpacity = bulb.isOn
            ? (this.bloomEnabled ? 0.55 : 0.75)
            : (isTargetBeacon ? (0.04 + beaconPulse * 0.10) : 0.0);

          if (bulb.coreMesh && bulb.coreMesh.material) {
            const targetCoreIntensity = bulb.isOn
              ? (this.bloomEnabled ? 9.5 : 6.5)
              : (isTargetBeacon ? (0.30 + beaconPulse * 1.35) : 0.04);
            if (bulb.coreMesh.material.emissiveIntensity !== undefined) {
              bulb.coreMesh.material.emissiveIntensity +=
                (targetCoreIntensity - bulb.coreMesh.material.emissiveIntensity) * deviceLerp;
            }
            const targetCoreColor = bulb.isOn
              ? this._tmpColor.copy(bulb.color).lerp(this._tmpWhite, 0.62)
              : isTargetBeacon
                ? this._tmpColor.copy(bulb.color).lerp(this._tmpWhite, 0.25)
                : this._tmpColor.copy(bulb.color).multiplyScalar(0.06);
            if (bulb.coreMesh.material.emissive && bulb.coreMesh.material.emissive.lerp) {
              bulb.coreMesh.material.emissive.lerp(targetCoreColor, deviceLerp);
            }
          }

          if (bulb.innerGlowMesh && bulb.innerGlowMesh.material) {
            bulb.innerGlowMesh.material.opacity += (targetInnerOpacity - bulb.innerGlowMesh.material.opacity) * deviceLerp;
          }

          if (bulb.glassMesh && bulb.glassMesh.material) {
            const targetGlassEmissive = bulb.isOn
              ? (isPuck ? (this.bloomEnabled ? 2.1 : 2.5) : (this.bloomEnabled ? 1.45 : 1.85))
              : (isTargetBeacon ? (0.14 + beaconPulse * 0.34) : 0.0);
            if (bulb.glassMesh.material.emissiveIntensity !== undefined) {
              bulb.glassMesh.material.emissiveIntensity +=
                (targetGlassEmissive - bulb.glassMesh.material.emissiveIntensity) * deviceLerp;
            }
            const targetColor = bulb.isOn
              ? this._tmpColor.copy(bulb.color).lerp(this._tmpWhite, 0.25)
              : isTargetBeacon
                ? this._tmpColor.copy(bulb.color)
                : this._tmpBlack;
            if (bulb.glassMesh.material.emissive && bulb.glassMesh.material.emissive.lerp) {
              bulb.glassMesh.material.emissive.lerp(targetColor, deviceLerp);
            }
            const restGlassOpacity = isPuck ? 0.44 : 0.18;
            const targetGlassOpacity = bulb.isOn
              ? (isPuck ? 0.86 : 0.62)
              : (isTargetBeacon ? (restGlassOpacity + 0.12) : restGlassOpacity);
            bulb.glassMesh.material.opacity += (targetGlassOpacity - bulb.glassMesh.material.opacity) * deviceLerp;
          }

          if (bulb.glowMesh && bulb.glowMesh.material) {
            bulb.glowMesh.material.opacity += (targetGlowOpacity - bulb.glowMesh.material.opacity) * deviceLerp;
          }
        }
      }

      if (this.devices) {
        this.devices.updateLights(dtSec);
      }
    }
  _stepHighlightSequence(now) {
      if (!this.activeSequence) return;
      const THREE = this.app.THREE;
      const seq = this.activeSequence;
      const elapsed = (now - seq.startTime) / 1000;
      const yellowColor = new THREE.Color(0xffff00);
      const orangeColor = new THREE.Color(0xff6600);

      if (elapsed <= 1.0) {
        const t = elapsed / 1.0;
        seq.centerSphere.scale.setScalar(THREE.MathUtils.lerp(1.0, 2.2, t));
        seq.centerSphere.material.color.lerpColors(seq.centerBaseColor, yellowColor, t);
        seq.centerSphere.material.opacity = THREE.MathUtils.lerp(seq.baseOpacity, 1.0, t);
        seq.centerSphere.material.transparent = seq.centerSphere.material.opacity < 1.0;
        if (seq.centerSphere.material.emissive) {
          seq.centerSphere.material.emissive.copy(yellowColor);
          seq.centerSphere.material.emissiveIntensity = THREE.MathUtils.lerp(0.0, 2.5, t);
        }
      } else if (elapsed <= 2.5) {
        const tCenter = Math.min((elapsed - 1.0) / 0.5, 1.0);
        seq.centerSphere.scale.setScalar(THREE.MathUtils.lerp(2.2, 1.0, tCenter));
        seq.centerSphere.material.color.lerpColors(yellowColor, seq.centerBaseColor, tCenter);
        seq.centerSphere.material.opacity = THREE.MathUtils.lerp(1.0, seq.baseOpacity, tCenter);
        seq.centerSphere.material.transparent = seq.centerSphere.material.opacity < 1.0;
        if (seq.centerSphere.material.emissive) {
          seq.centerSphere.material.emissiveIntensity = THREE.MathUtils.lerp(2.5, 0.0, tCenter);
        }
        const tAdj = Math.min((elapsed - 1.0) / 0.4, 1.0);
        seq.adjSpheres.forEach((m, idx) => {
          m.material.color.lerpColors(seq.neighborBaseColors[idx], orangeColor, tAdj);
          m.material.opacity = THREE.MathUtils.lerp(seq.baseOpacity, 1.0, tAdj);
          m.material.transparent = m.material.opacity < 1.0;
          if (m.material.emissive) {
            m.material.emissive.copy(orangeColor);
            m.material.emissiveIntensity = THREE.MathUtils.lerp(0.0, 2.0, tAdj);
          }
        });
      } else if (elapsed <= 4.0) {
        const tFade = (elapsed - 2.5) / 1.5;
        seq.adjSpheres.forEach((m, idx) => {
          m.material.color.lerpColors(orangeColor, seq.neighborBaseColors[idx], tFade);
          m.material.opacity = THREE.MathUtils.lerp(1.0, seq.baseOpacity, tFade);
          m.material.transparent = m.material.opacity < 1.0;
          if (m.material.emissive) {
            m.material.emissiveIntensity = THREE.MathUtils.lerp(2.0, 0.0, tFade);
          }
        });
      } else {
        this.cleanupHighlightSequence();
      }
    }

  async _ensureFluidReservoirs() {
      if (this.destroyed || !this.app) return null;
      if (this.fluidReservoirs) return this.fluidReservoirs;

      if (typeof globalThis.FluidReservoirs === 'undefined') {
        if (!this._fluidReservoirsPromise) {
          const url = this._resolveCrossAppUrl('PleasureAndPain/src/FluidReservoirs.js');
          this._fluidReservoirsPromise = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve(globalThis.FluidReservoirs || null);
            s.onerror = () => reject(new Error('Could not load ' + url));
            document.head.appendChild(s);
          }).catch((err) => {
            console.warn('[PleasureAndPain] FluidReservoirs load note:', err.message);
            return null;
          });
        }
        await this._fluidReservoirsPromise;
      }

      if (this.destroyed || !this.app || typeof globalThis.FluidReservoirs === 'undefined') {
        return null;
      }

      if (!this.fluidReservoirs) {
        this.fluidReservoirs = new globalThis.FluidReservoirs(this.app, this);
        const dims = this._lastFrameDims || this._getFrameDims();
        if (dims) {
          this.fluidReservoirs.rebuildForBounds(dims);
        }
      }
      return this.fluidReservoirs;
    }

  async toggleGearsExhibit(forceState = null, opts = {}) {
      if (!this.workshopEnabled) {
        await this.toggleWorkshopEnvironment(true);
      }
      if (!this.gearsExhibit) {
        if (typeof globalThis.GearsExhibit === 'undefined') {
          const url = this._resolveCrossAppUrl('PleasureAndPain/src/GearsExhibit.js');
          await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('Failed to load ' + url));
            document.head.appendChild(s);
          });
        }
        this.gearsExhibit = new globalThis.GearsExhibit(this.app, this);
      }

      const want = forceState === null ? !this.gearsExhibit.isMounted : Boolean(forceState);
      if (want) {
        if (!opts.silent) this._showEventToast('⚙ Mounting Gears onto Exhibit Plinth...', 'info');
        try {
          const ok = await this.gearsExhibit.mount();
          if (ok) {
            if (!opts.skipCameraMove) this.gearsExhibit.focusOnTable();
            if (!opts.silent) this._showEventToast('⚙ Gears Mounted on Plinth (Click to Configure)', 'pleasure');
            return true;
          }
        } catch (err) {
          if (!opts.silent) this._showEventToast('⚙ Gears Mount Plinth Ready (awaiting Gears module)', 'info');
          return false;
        }
        return false;
      }
      this.gearsExhibit.unmount();
      if (!opts.silent) this._showEventToast('⚙ Gears Exhibit Unmounted', 'info');
      return false;
    }
  animateCameraTo(posArr, targetArr, durationMs = 680) {
      if (!this.app?.camera || !this.app?.controls || !this.app?.THREE) return;
      const THREE = this.app.THREE;
      this.setOscillation(false);
      this._camAnim = {
        elapsed: 0,
        duration: Math.max(0.15, durationMs / 1000),
        startPos: this.app.camera.position.clone(),
        startTarget: this.app.controls.target.clone(),
        endPos: new THREE.Vector3(...posArr),
        endTarget: new THREE.Vector3(...targetArr)
      };
    }

  _showPivotMarker(worldPt) {
      if (!this.app?.scene || !this.app?.THREE) return;
      const THREE = this.app.THREE;
      if (!this._pivotMarker) {
        const grp = new THREE.Group();
        const ringGeo = new THREE.RingGeometry(0.035, 0.052, 24);
        const mat = new THREE.MeshBasicMaterial({
          color: 0x00f2fe,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
          depthTest: false
        });
        const r1 = new THREE.Mesh(ringGeo, mat);
        const r2 = new THREE.Mesh(ringGeo, mat);
        r2.rotation.x = Math.PI / 2;
        const r3 = new THREE.Mesh(ringGeo, mat);
        r3.rotation.y = Math.PI / 2;
        grp.add(r1, r2, r3);
        grp.renderOrder = 999;
        grp.raycast = () => {};
        this._pivotMarker = grp;
        this.app.scene.add(grp);
      }
      this._pivotMarker.position.copy(worldPt);
      this._pivotMarker.scale.setScalar(1.0);
      this._pivotMarker.visible = true;
      this._pivotMarkerTimer = 1.25;
    }

  async _ensureTeslaFX() {
      if (this.destroyed || !this.workshopEnabled || !this.workshopScene) return null;
      if (typeof globalThis.TeslaCoilFX === 'undefined') {
        if (!this._teslaPromise) {
          const url = this._resolveCrossAppUrl('Workshop/TeslaCoilFX.js');
          this._teslaPromise = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve(globalThis.TeslaCoilFX || null);
            s.onerror = () => reject(new Error('Could not load ' + url));
            document.head.appendChild(s);
          }).catch((err) => {
            console.warn('[PleasureAndPain] TeslaCoilFX load note:', err.message);
            return null;
          });
        }
        await this._teslaPromise;
      }
      return this.workshopScene;
    }

  async triggerTeslaBurst(durationSec = 4.8) {
      if (!this.workshopEnabled) await this.toggleWorkshopEnvironment(true);
      await this._ensureTeslaFX();
      if (this.workshopScene && typeof this.workshopScene.triggerTeslaBurst === 'function') {
        this.workshopScene.triggerTeslaBurst(durationSec);
        this._showEventToast('⚡ TESLA COIL OVERDRIVE!', 'info');
      }
    }

  async setTeslaContinuous(enabled) {
      if (enabled && !this.workshopEnabled) await this.toggleWorkshopEnvironment(true);
      await this._ensureTeslaFX();
      if (this.workshopScene && typeof this.workshopScene.setTeslaContinuous === 'function') {
        this.workshopScene.setTeslaContinuous(Boolean(enabled));
        this._showEventToast(enabled ? '⚡ Continuous Tesla Coil ON' : '⚡ Tesla Coil OFF', 'info');
      }
    }

  _isAncestryVisible(obj) {
      let cur = obj;
      while (cur) {
        if (cur.visible === false) return false;
        cur = cur.parent;
      }
      return true;
    }

  _highlightPickedMesh(obj) {
      if (!obj || !obj.isMesh || !obj.material || !this.app?.THREE) return;
      if (obj.material.isShaderMaterial) return;

      if (obj.userData._hlRestoreTimer) {
        clearTimeout(obj.userData._hlRestoreTimer);
        obj.userData._hlRestoreTimer = null;
      } else {
        obj.userData._hlOrigMat = obj.material;
      }

      const orig = obj.userData._hlOrigMat;
      const tint = (m) => {
        if (!m || typeof m.clone !== 'function') return m;
        const c = m.clone();
        if (c.color) c.color.setHex(0x00f2fe);
        if (c.emissive) {
          c.emissive.setHex(0x00b4d8);
          c.emissiveIntensity = Math.max(0.9, c.emissiveIntensity || 0);
        }
        c.needsUpdate = true;
        return c;
      };

      const tempMat = Array.isArray(orig) ? orig.map(tint) : tint(orig);
      obj.material = tempMat;

      obj.userData._hlRestoreTimer = setTimeout(() => {
        if (obj.userData._hlOrigMat) {
          obj.material = obj.userData._hlOrigMat;
          delete obj.userData._hlOrigMat;
        }
        if (Array.isArray(tempMat)) tempMat.forEach((m) => m?.dispose?.());
        else tempMat?.dispose?.();
        obj.userData._hlRestoreTimer = null;
      }, 650);
    }

  armSetDepthMode(forceState = null, oneShot = true) {
      const next = forceState === null ? !this.clickPivotMode : Boolean(forceState);
      this.clickPivotMode = next;
      this._pivotOneShot = next ? Boolean(oneShot) : false;

      const dom = this.app?.renderer?.domElement;
      if (dom) dom.style.cursor = next ? 'crosshair' : '';

      if (this.hudDepthBtn) {
        this.hudDepthBtn.style.background = next ? '#00f2fe' : '#1f2937';
        this.hudDepthBtn.style.color = next ? '#050811' : '#7dd3fc';
        this.hudDepthBtn.textContent = next ? '🎯 Pick Depth...' : '🎯 Set Depth';
      }
      const chk = typeof document !== 'undefined' ? document.getElementById('ppClickPivotToggle') : null;
      if (chk) chk.checked = next;

      if (next) {
        this._showEventToast('🎯 Click any 3D object to set rotation depth (Esc to cancel)', 'info');
      }
      return next;
    }

  setDepthMode(enabled) {
      this.clickPivotMode = Boolean(enabled);
      if (this.app?.renderer?.domElement) {
        this.app.renderer.domElement.style.cursor = this.clickPivotMode ? 'crosshair' : '';
      }
      if (!this.clickPivotMode) {
        this._clearDepthHover();
      }
      if (this.hudDepthBtn) {
        this.hudDepthBtn.style.background = this.clickPivotMode ? '#0284c7' : '#1f2937';
        this.hudDepthBtn.style.color = this.clickPivotMode ? '#ffffff' : '#7dd3fc';
        this.hudDepthBtn.textContent = this.clickPivotMode ? '🎯 Click Object...' : '🎯 Set Depth';
      }
      const chk = typeof document !== 'undefined' ? document.getElementById('ppClickPivotToggle') : null;
      if (chk) chk.checked = this.clickPivotMode;
      if (this.clickPivotMode) {
        this.updateStatusHUD('🎯 Set Depth armed: click any object to highlight & lock orbit depth (Esc to cancel).');
      }
    }

  _clearDepthHover() {
      this._depthHoveredMesh = null;
      if (this._depthReticle) this._depthReticle.visible = false;
      if (this._depthBoxHelper) this._depthBoxHelper.visible = false;
    }

  _updateDepthHover(clientX, clientY) {
      if (!this.clickPivotMode || !this.app?.renderer || !this.app?.camera || !this.app?.scene) return;
      const THREE = this.app.THREE;
      const rect = this.app.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, this.app.camera);

      const targets = [];
      if (this.meshes) targets.push(...this.meshes);
      if (this.devices?.interactiveMeshes) targets.push(...this.devices.interactiveMeshes);
      if (this.gearsExhibit?.mountGroup) targets.push(this.gearsExhibit.mountGroup);
      if (this.workshopScene?.root) targets.push(this.workshopScene.root);

      const hits = raycaster.intersectObjects(targets.filter((o) => o && o.visible), true);
      const hit = hits.find((h) => h.object && h.object.isMesh && !h.object.userData?.isGlass);
      if (!hit) {
        this._clearDepthHover();
        return;
      }

      if (!this._depthReticle) {
        const geo = new THREE.RingGeometry(0.04, 0.065, 24);
        const mat = new THREE.MeshBasicMaterial({
          color: 0x00f2fe,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
          depthTest: false
        });
        this._depthReticle = new THREE.Mesh(geo, mat);
        this._depthReticle.renderOrder = 998;
        this._depthReticle.raycast = () => {};
        this.app.scene.add(this._depthReticle);
      }

      this._depthReticle.position.copy(hit.point);
      if (hit.face && hit.face.normal) {
        const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
        this._depthReticle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        this._depthReticle.position.addScaledVector(n, 0.008);
      }
      this._depthReticle.visible = true;

      if (!hit.object.isInstancedMesh) {
        if (!this._depthBoxHelper) {
          this._depthBoxHelper = new THREE.BoxHelper(hit.object, 0x00f2fe);
          this._depthBoxHelper.raycast = () => {};
          this.app.scene.add(this._depthBoxHelper);
        } else {
          this._depthBoxHelper.setFromObject(hit.object);
        }
        this._depthBoxHelper.visible = true;
      } else if (this._depthBoxHelper) {
        this._depthBoxHelper.visible = false;
      }
      this._depthHoveredMesh = hit.object;
    }

  _handleWorkshopPropClick(action) {
      if (action === 'droneCam') {
        const next = !this.droneCamEnabled;
        this.setDroneCamEnabled(next);
        this._playPropSound(next ? 'motorOn' : 'motorOff');
        this._showEventToast(next ? '📺 Drone Cam Feed: ON' : '📺 Drone Cam: STANDBY', next ? 'pleasure' : 'info');
      } else if (action === 'luxoLamp') {
        const next = !(this.workshopScene?._deskLampOn !== false);
        this.workshopScene?.setDeskLampOn?.(next);
        this._playPropSound('switch');
        const chk = typeof document !== 'undefined' ? document.getElementById('ppLuxoLampToggle') : null;
        if (chk) chk.checked = next;
        this._showEventToast(next ? '🔴 Luxo Desk Lamp: ON' : '⚫ Luxo Desk Lamp: OFF', 'info');
      } else if (action === 'teslaCoil') {
        this.triggerTeslaBurst(5.0);
      } else if (action === 'arcade') {
        this._playPropSound('arcade');
        this._showEventToast('🕹 NEURO-SYNTH Arcade Activated!', 'pleasure');
      } else if (action === 'floorBot') {
        this._playPropSound('bot');
        this._showEventToast('🤖 Bleep-Bloop! Floor Bot says hi', 'info');
      } else if (action === 'hologram') {
        if (this.workshopScene?._holoMesh) {
          this.workshopScene._holoMesh.rotation.y += 0.85;
          this.workshopScene._holoMesh.rotation.x += 0.35;
        }
        this._playPropSound('holo');
        this._showEventToast('💠 Holoprojector Calibrated', 'info');
      }
    }

  _playPropSound(kind) {
      try {
        const ctx = this.devices?._getAudioContext?.();
        if (!ctx) return;
        const now = ctx.currentTime;
        const playTone = (freq, dur, type = 'sine', offset = 0, vol = 0.06) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now + offset);
          g.gain.setValueAtTime(vol, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + dur);
        };
        if (kind === 'arcade') {
          [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.09, 'square', i * 0.06, 0.04));
        } else if (kind === 'bot') {
          playTone(680, 0.07, 'sine', 0, 0.06);
          playTone(1020, 0.09, 'triangle', 0.07, 0.06);
        } else if (kind === 'holo') {
          playTone(440, 0.16, 'sine', 0, 0.05);
          playTone(880, 0.18, 'sine', 0.04, 0.04);
        } else if (kind === 'motorOn') {
          playTone(220, 0.12, 'triangle', 0, 0.06);
          playTone(330, 0.14, 'triangle', 0.06, 0.05);
        } else if (kind === 'motorOff') {
          playTone(260, 0.10, 'triangle', 0, 0.05);
          playTone(150, 0.12, 'triangle', 0.05, 0.04);
        } else {
          playTone(540, 0.05, 'triangle', 0, 0.05);
        }
      } catch (e) {}
    }

  async _ensureShowreel() {
      if (this.destroyed) return null;
      if (this.showreel) return this.showreel;
      if (typeof globalThis.WorkshopShowreel === 'undefined') {
        const url = this._resolveCrossAppUrl('PleasureAndPain/src/WorkshopShowreel.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Failed to load ' + url));
          document.head.appendChild(s);
        });
      }
      if (!this.destroyed && typeof globalThis.WorkshopShowreel !== 'undefined' && !this.showreel) {
        this.showreel = new globalThis.WorkshopShowreel(this);
      }
      return this.showreel;
    }

  getTrainingConfig() {
      return {
        ...this.trainingConfig,
        weightPow: this.weightPow,
        forwardBonus: this.forwardBonus,
        backtrackPenalty: this.backtrackPenalty,
        bulbAttractionRange: this.bulbAttractionRange,
        bulbAttractionStrength: this.bulbAttractionStrength
      };
    }

  setTrainingConfig(partial = {}) {
      if (!partial || typeof partial !== 'object') return this.getTrainingConfig();
      this.trainingConfig = { ...this.trainingConfig, ...partial };
      if (partial.weightPow !== undefined) this.weightPow = Number(partial.weightPow);
      if (partial.forwardBonus !== undefined) this.forwardBonus = Number(partial.forwardBonus);
      if (partial.backtrackPenalty !== undefined) this.backtrackPenalty = Number(partial.backtrackPenalty);
      if (partial.bulbAttractionRange !== undefined) this.bulbAttractionRange = Number(partial.bulbAttractionRange);
      if (partial.bulbAttractionStrength !== undefined) this.bulbAttractionStrength = Number(partial.bulbAttractionStrength);
      if (partial.randomChoiceRatio !== undefined) this.randomChoiceRatio = Number(partial.randomChoiceRatio);
      return this.getTrainingConfig();
    }

  setShowPathways(enabled) {
      this._userToggledPathways = true;
      this.showPathways = Boolean(enabled);
      if (this.trainingLab) {
        this.trainingLab.setPathwaysVisible(this.showPathways);
      }
    }

  async _ensureTrainingLab() {
      if (this.destroyed || !this.app) return null;
      if (this._userToggledPathways !== true) {
        this.showPathways = false;
      }
      this._ensureEvolutionEngine?.();
      this._ensureHologramReadout?.();
      if (this.trainingLab) {
        this.trainingLab.setPathwaysVisible(this.showPathways);
        return this.trainingLab;
      }
      if (typeof globalThis.TrainingLab === 'undefined') {
        const url = this._resolveCrossAppUrl('PleasureAndPain/src/TrainingLab.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load ' + url));
          document.head.appendChild(s);
        });
      }
      if (!this.destroyed && typeof globalThis.TrainingLab !== 'undefined' && !this.trainingLab) {
        this.trainingLab = new globalThis.TrainingLab(this.app, this);
        this.trainingLab.setPathwaysVisible(this.showPathways);
      }
      return this.trainingLab;
    }
  async openTrainingLab() {
      return await this.openEvolutionShowcase();
    }
  setBloomMode(enabled) {
      const target = Boolean(enabled);
      if (target === this.bloomEnabled) return this.bloomEnabled;
      this._toggleBloom();
      if (this.hudBloomBtn) {
        this.hudBloomBtn.textContent = this.bloomEnabled ? '✨ Bloom ON' : '✨ Bloom';
        this.hudBloomBtn.style.background = this.bloomEnabled ? '#5b21b6' : '#1f2937';
        this.hudBloomBtn.style.color = this.bloomEnabled ? '#f3e8ff' : '#d8b4fe';
      }
      if (typeof this.onBloomStateChange === 'function') this.onBloomStateChange();
      return this.bloomEnabled;
    }

  setBloomStrength(val) {
      this.bloomStrength = Math.max(0, Math.min(2.5, Number(val)));
      if (this.app && this.app.bloomPass) {
        this.app.bloomPass.strength = this.bloomStrength;
      }
    }

  async _ensureAnalogConsole() {
      if (this.destroyed || !this.app) return null;
      if (this.analogConsole) return this.analogConsole;
      if (typeof globalThis.AnalogConsole3D === 'undefined') {
        const url = this._resolveCrossAppUrl('PleasureAndPain/src/AnalogConsole3D.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load ' + url));
          document.head.appendChild(s);
        }).catch(() => {});
      }
      if (!this.destroyed && typeof globalThis.AnalogConsole3D !== 'undefined' && !this.analogConsole) {
        this.analogConsole = new globalThis.AnalogConsole3D(this.app, this);
      }
      return this.analogConsole;
    }

  setTurntable(enabled) {
      this.turntableEnabled = Boolean(enabled);
      if (!this.turntableEnabled && this.machineRoot) {
        this.machineRoot.rotation.y = 0;
      }
      this._showEventToast(this.turntableEnabled ? '💿 Turntable Spin: ON' : '💿 Turntable Spin: OFF', 'info');
      return this.turntableEnabled;
    }

  async toggleLiveEvolution() {
      await this._ensureEvolutionEngine();
      const ui = await this.openEvolutionShowcase();
      const at = this.autoTrainer;
      if (!at) return false;
      const next = at.getPlayMode() !== 'evolve';
      at.setPlayMode(next ? 'evolve' : 'manual');
      ui?.sync?.();
      return next;
    }

  resetNetworkWeights(silent = false) {
        this._hasActiveStrengthAnim = false;
        this.directionalityRandomized = false;
        this.meshes.forEach((m) => {
          m.userData.strength = 0.5;
          m.userData.targetStrength = 0.5;
          m.userData.directionality = 0;
          m.userData.targetDirectionality = 0;
          m.userData.targetDirVec = null;
          m.userData.punishDirVec = null;
          m.userData.lastFiredDir = null;
          m.userData.rewardCount = 0;
          m.userData.punishCount = 0;
          m.userData.traversalCount = 0;
          m.userData.rewardScore = 0;
          m.userData.consolidation = 0;
          m.userData.flowDir = null;
          m.userData.flowStrength = 0;
          m.userData.feedbackFlash = 0;
          m.quaternion.identity();
          this.setNeuronWarmth(m, 0);
        });
        this.gridWalker?._updateTrail([], 0);
        this.bulbInstances.forEach((b) => { b.isOn = false; b.autoLit = false; });
        this._applyStrengthAndOpacity();
        if (!silent) {
          this.autoTrainer?.resetStats();
          this.updateStatusHUD('All neural weights, directionality & metaplasticity counters reset.');
        }
      }
  async copyAITelemetryReport() {
      await this._ensureTrainingLab();
      await this._ensureEvolutionEngine();
      const bridge = await this._ensureLLMBridge();
      if (bridge) {
        return await bridge.copyPromptBundle('general', this.dictatedNotes || '');
      }
      const payload = {
        queuedVoiceNotes: this.aiQueue || [],
        draftNote: this.dictatedNotes || undefined,
        midiDevice: this.midiDeviceName || undefined,
        rememberedProps: this.propStudio ? this.propStudio.getRecipesSummary() : [],
        liveSession: this.autoTrainer ? this.autoTrainer.getTelemetryReport({ includeDenseGrid: true }) : null,
        evolutionTournament: this.trainingLab?.lastTournamentReport || null
      };
      const fence = '\x60\x60\x60';
      const jsonBlock = fence + 'json\n' + JSON.stringify(payload) + '\n' + fence;
      try {
        await navigator.clipboard.writeText(jsonBlock);
        this._showEventToast(`📋 Copied AI Bundle (${this.aiQueue.length} notes + Evolution Report)!`, 'pleasure');
      } catch (e) {
        console.log('[PleasureAndPain AI Telemetry]', jsonBlock);
        this._showEventToast('📋 Logged AI Bundle to console (clipboard unavailable).', 'info');
      }
      return jsonBlock;
    }
  setWorkshopBridge(bridge) {
      this._workshopBridge = bridge || null;
      const attached = this.isWorkshopAttached();
      const mount = this._workshopBridge?.getAnalogConsoleMount?.() || this.workshopScene?.getAnalogConsoleMount?.() || null;
      this.analogConsole?.updatePlacement(attached, mount);
    }

  isWorkshopAttached() {
      return Boolean(this.workshopEnabled || this._workshopBridge);
    }

  async openAnalogPanel() {
      if (this.destroyed) return null;
      if (!this.analogDialog) {
        if (typeof globalThis.AnalogConsoleDialog === 'undefined') {
          const url = this._resolveCrossAppUrl('PleasureAndPain/src/AnalogConsoleDialog.js');
          await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('Could not load ' + url));
            document.head.appendChild(s);
          }).catch(() => {});
        }
        if (!this.destroyed && typeof globalThis.AnalogConsoleDialog !== 'undefined') {
          this.analogDialog = new globalThis.AnalogConsoleDialog(this);
        }
      }
      this.analogDialog?.open();
      return this.analogDialog;
    }

  applyHyperLearningMode() {
      this.setTrainingConfig({
        name: 'Hyper_Manual_Responsive',
        rewardRate: 0.66,
        punishRate: 0.085,
        lateralPullRate: 0.36,
        consolidationRate: 0.36,
        consolidationShield: 6.5,
        axonPolarityWeight: 4.4,
        exitFloor: 0.36,
        forwardBonus: 2.9,
        weightPow: 3.3
      });
      this._showEventToast('⚡ Hyper-Learning Mode Active (Instant Manual + Auto Plasticity)', 'pleasure');
    }

  queueVoiceNote(text) {
      const clean = String(text || '').trim();
      if (!clean) return;
      this.aiQueue.push({
        at: new Date().toISOString(),
        trial: this.autoTrainer ? this.autoTrainer.totalTrials : 0,
        episode: this.autoTrainer ? this.autoTrainer.episodeCount : 0,
        hitRate: this.autoTrainer && this.autoTrainer.totalTrials > 0
          ? Number((this.autoTrainer.totalHits / this.autoTrainer.totalTrials).toFixed(3))
          : 0,
        text: clean
      });
      this.analogDialog?.sync();
      this._showEventToast(`📥 Queued note for AI Clipboard (${this.aiQueue.length} queued)`, 'info');
    }

  removeQueuedNote(idx) {
      if (idx >= 0 && idx < this.aiQueue.length) {
        this.aiQueue.splice(idx, 1);
        this.analogDialog?.sync();
      }
    }

  getVoiceLevel() {
      if (!this._voiceActive) {
        this._voiceLevel = Math.max(0, this._voiceLevel * 0.82);
        return this._voiceLevel;
      }
      if (this._micAnalyser && this._micDataArray) {
        this._micAnalyser.getByteTimeDomainData(this._micDataArray);
        let sum = 0;
        for (let i = 0; i < this._micDataArray.length; i++) {
          const v = (this._micDataArray[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / this._micDataArray.length);
        this._voiceLevel = Math.min(1.0, rms * 4.2);
        return this._voiceLevel;
      }
      return 0.25 + 0.15 * Math.sin(performance.now() * 0.015);
    }

  async toggleVoiceInput() {
      if (this._voiceActive) {
        this._voiceActive = false;
        try { this._voiceRec?.stop(); } catch (e) {}
        if (this._micStream) {
          this._micStream.getTracks().forEach((t) => t.stop());
          this._micStream = null;
        }
        if (this._micAudioCtx && this._micAudioCtx.state !== 'closed') {
          try { this._micAudioCtx.close(); } catch (e) {}
        }
        this._micAnalyser = null;
        this._micDataArray = null;
        this.analogDialog?.sync();
        this._showEventToast('🎙 Mic Off', 'info');
        return false;
      }

      if (!this.analogDialog) await this.openAnalogPanel();
      this._voiceActive = true;
      this.analogDialog?.sync();

      // Start Web Audio AnalyserNode for real VU meter needle deflection
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (!this._voiceActive) {
            stream.getTracks().forEach((t) => t.stop());
            return false;
          }
          this._micStream = stream;
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            this._micAudioCtx = new AudioCtx();
            const src = this._micAudioCtx.createMediaStreamSource(stream);
            this._micAnalyser = this._micAudioCtx.createAnalyser();
            this._micAnalyser.fftSize = 256;
            this._micDataArray = new Uint8Array(this._micAnalyser.fftSize);
            src.connect(this._micAnalyser);
          }
        }
      } catch (e) {}

      // Start SpeechRecognition to transcribe directly into the AI Clipboard Queue
      const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
      if (SR) {
        const rec = new SR();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';
        rec.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const t = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              this.queueVoiceNote(t);
            } else {
              interim += t;
            }
          }
          this.dictatedNotes = interim.trim();
          this.analogDialog?.sync();
        };
        rec.onerror = () => { this._voiceActive = false; this.analogDialog?.sync(); };
        rec.onend = () => { if (this._voiceActive) { try { rec.start(); } catch (e) { this._voiceActive = false; } } this.analogDialog?.sync(); };
        this._voiceRec = rec;
        try { rec.start(); } catch (e) {}
        this._showEventToast('🎙 ON AIR — Spoken notes automatically queue for AI Clipboard!', 'pain');
      } else {
        this._showEventToast('🎙 Mic VU active — type notes into Analog Panel to queue for AI.', 'info');
      }
      return true;
    }

  recordUserInteraction(entry) {
      if (!entry) return;
      const item = {
        t: new Date().toISOString(),
        autoTrialContext: this.autoTrainer ? this.autoTrainer.totalTrials : 0,
        ...entry
      };
      this.userInteractionLog.push(item);
      if (this.userInteractionLog.length > 150) {
        this.userInteractionLog.shift();
      }
      if (entry.type === 'manual_signal_result') {
        this.manualStats.buttonPresses++;
        if (entry.outcome === 'bulb') {
          if (entry.matchedColor) this.manualStats.matchedColorHits++;
          else this.manualStats.wrongBulbs++;
          this.manualStats.hits++;
        } else {
          this.manualStats.timeouts++;
        }
      } else if (entry.type === 'manual_reward') {
        this.manualStats.rewards++;
      } else if (entry.type === 'manual_punish') {
        this.manualStats.punishes++;
      }
      this.analogDialog?.sync();
    }

  _loadMidiMappings() {
      try {
        const raw = localStorage.getItem('pp_midi_mappings_v1');
        return raw ? JSON.parse(raw) : {};
      } catch (e) {
        return {};
      }
    }

  setMidiLearn(targetAction) {
      this.midiLearnTarget = targetAction || null;
      if (this.midiLearnTarget) {
        this._showEventToast(`🎹 Touch a pad, knob, fader, or jog wheel to bind "${this.midiLearnTarget}"`, 'info');
      }
      this.analogDialog?.sync();
    }

  async initMidi() {
      if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function') {
        this._showEventToast('🎹 Web MIDI not supported in this browser.', 'info');
        return false;
      }
      try {
        const access = await navigator.requestMIDIAccess();
        this.midiAccess = access;
        const bindInputs = () => {
          const names = [];
          for (const input of access.inputs.values()) {
            names.push(input.name || 'MIDI Device');
            input.onmidimessage = (msg) => this._onMidiMessage(msg);
          }
          this.midiDeviceName = names.length > 0 ? names.join(', ') : null;
          this.analogDialog?.sync();
        };
        access.onstatechange = bindInputs;
        bindInputs();
        this._showEventToast(
          this.midiDeviceName ? `🎹 Connected MIDI: ${this.midiDeviceName}` : '🎹 MIDI Ready (plug in DJ/MIDI controller)',
          this.midiDeviceName ? 'pleasure' : 'info'
        );
        return true;
      } catch (e) {
        this._showEventToast('🎹 MIDI access denied.', 'pain');
        return false;
      }
    }

  _onMidiMessage(msg) {
      const data = msg?.data;
      if (!data || data.length < 2) return;
      const status = data[0] & 0xf0;
      const d1 = data[1];
      const d2 = data.length > 2 ? data[2] : 0;
      this.midiPulseAt = performance.now();

      const isNoteOn = status === 0x90 && d2 > 0;
      const isCC = status === 0xb0;
      if (!isNoteOn && !isCC) return;

      const codeKey = isNoteOn ? `note:${d1}` : `cc:${d1}`;
      this.midiLastEvent = `${codeKey} (${d2})`;

      if (this.pluginBus && this.pluginBus.handleMidiMessage(msg)) {
        this.analogDialog?.sync();
        return;
      }

      if (this.midiLearnTarget) {
        this.midiMappings[codeKey] = this.midiLearnTarget;
        try { localStorage.setItem('pp_midi_mappings_v1', JSON.stringify(this.midiMappings)); } catch (e) {}
        this._showEventToast(`🎹 Bound ${codeKey} → ${this.midiLearnTarget}`, 'pleasure');
        this.midiLearnTarget = null;
        this.analogDialog?.sync();
        return;
      }

      const mapped = this.midiMappings[codeKey];
      if (mapped === 'reward' && isNoteOn) { this.rewardPunish(true, { origin: 'user_midi' }); return; }
      if (mapped === 'punish' && isNoteOn) { this.rewardPunish(false, { origin: 'user_midi' }); return; }
      if (mapped === 'fire' && isNoteOn) { this.triggerHighlightSequence(); return; }
      if (mapped === 'autoTrain' && isNoteOn) { this.toggleAutoTrain(); return; }
      if (mapped === 'turntable' && isNoteOn) { this.setTurntable(!this.turntableEnabled); return; }
      if (mapped === 'jogSpin' && isCC && this.machineRoot) {
        const delta = d2 > 64 ? -(128 - d2) * 0.04 : (d2 === 0 ? 0 : d2 * 0.04);
        this.machineRoot.rotation.y += delta;
        return;
      }
      if (mapped === 'speedFader' && isCC) {
        this.speed = Math.round(20 + (1 - d2 / 127) * 180);
        return;
      }

      if (isNoteOn) {
        const mod = d1 % 8;
        if (mod === 0) this.rewardPunish(true, { origin: 'user_midi' });
        else if (mod === 1) this.rewardPunish(false, { origin: 'user_midi' });
        else if (mod === 2) this.triggerHighlightSequence();
        else if (mod === 3) this.toggleAutoTrain();
        else if (this.buttonInstances.length > 0) {
          const btn = this.buttonInstances[d1 % this.buttonInstances.length];
          this.startWalkerFromButton(btn, { origin: 'user_midi' });
        }
      } else if (isCC) {
        if (d1 === 16 || d1 === 17 || d1 === 33 || d1 === 34) {
          const delta = d2 > 64 ? -(128 - d2) * 0.035 : d2 * 0.035;
          if (this.machineRoot) this.machineRoot.rotation.y += delta;
        }
      }
      this.analogDialog?.sync();
    }
  async _ensurePropStudio() {
      if (this.destroyed || !this.app) return null;
      if (this.propStudio) return this.propStudio;
      if (typeof globalThis.PropStudio === 'undefined') {
        const url = this._resolveCrossAppUrl('PleasureAndPain/src/PropStudio.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load ' + url));
          document.head.appendChild(s);
        }).catch(() => {});
      }
      if (!this.destroyed && typeof globalThis.PropStudio !== 'undefined' && !this.propStudio) {
        this.propStudio = new globalThis.PropStudio(this.app, this);
      }
      return this.propStudio;
    }

  async openPropStudio() {
      const studio = await this._ensurePropStudio();
      if (studio) studio.openDialog();
      return studio;
    }

  exportMachineObject() {
      return this.machineRoot || null;
    }

  exportConsoleObject() {
      return this.analogConsole?.group || null;
    }

  async mountConsoleInto(app = this.app, parentGroup = null, options = {}) {
      if (!app) return null;
      this._consoleParentGroup = parentGroup || app.scene;
      await this._ensureAnalogConsole();
      if (!this.analogConsole) return null;
      this.analogConsole.updatePlacement(true, options.mountSpec || null);
      this.propStudio?.registerBuiltInAdapters?.();
      return this.analogConsole.group;
    }

  async setConsoleEnabled(enabled, mountSpec = null) {
      const want = Boolean(enabled);
      if (want) {
        await this.mountConsoleInto(this.app, this._consoleParentGroup || this.app?.scene, { mountSpec });
        if (this.analogConsole) this.analogConsole.updatePlacement(true, mountSpec);
        return true;
      }
      if (this.analogConsole) {
        this.analogConsole.updatePlacement(false);
      }
      return false;
    }

  async _ensureLLMBridge() {
      if (this.destroyed) return null;
      if (this.llmBridge) return this.llmBridge;
      if (typeof globalThis.LLMBridge === 'undefined') {
        const url = this._resolveCrossAppUrl('PleasureAndPain/src/LLMBridge.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load ' + url));
          document.head.appendChild(s);
        }).catch(() => {});
      }
      if (!this.destroyed && typeof globalThis.LLMBridge !== 'undefined' && !this.llmBridge) {
        this.llmBridge = new globalThis.LLMBridge(this);
      }
      return this.llmBridge;
    }

  async openLLMBridge() {
      const bridge = await this._ensureLLMBridge();
      if (bridge) bridge.openDialog();
      return bridge;
    }

  _syncHudLightSlider() {
      const lvl = this.workshopLightLevel ?? 0.45;
      if (this.hudLightSlider) this.hudLightSlider.value = String(lvl);
      if (this.hudLightVal) this.hudLightVal.textContent = `${Math.round(lvl * 100)}%`;
      if (this._uiLightSlider) this._uiLightSlider.value = String(lvl);
      if (this._uiLightVal) this._uiLightVal.textContent = `${Math.round(lvl * 100)}%`;
      if (this.hudLightRow) {
        this.hudLightRow.style.display = this.workshopEnabled ? 'inline-flex' : 'none';
      }
    }

  async _ensurePluginBus() {
      if (this.destroyed || !this.app) return null;
      if (this.pluginBus) return this.pluginBus;
      if (typeof globalThis.WorkshopPluginBus === 'undefined') {
        const url = this._resolveCrossAppUrl('PleasureAndPain/src/WorkshopPluginBus.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load ' + url));
          document.head.appendChild(s);
        }).catch(() => {});
      }
      if (!this.destroyed && typeof globalThis.WorkshopPluginBus !== 'undefined' && !this.pluginBus) {
        this.pluginBus = new globalThis.WorkshopPluginBus(this.app, this);
      }
      return this.pluginBus;
    }

  async openPluginBus() {
      const bus = await this._ensurePluginBus();
      if (bus) bus.openDialog();
      return bus;
    }

  openControlsUI() {
      if (!this.ui) {
        this.ui = new NetworkControlsUI(this);
      }
      if (this.controlsDialog && this.controlsDialog.element && document.body.contains(this.controlsDialog.element)) {
        this.controlsDialog.bringToFront();
        return this.controlsDialog;
      }
      this.controlsDialog = this.ui.build();
      return this.controlsDialog;
    }

  async _ensureEvolutionEngine() {
      if (this.destroyed || !this.autoTrainer) return null;
      if (this.autoTrainer.evolutionEngine) return this.autoTrainer.evolutionEngine;

      if (typeof globalThis.EvolutionEngine === 'undefined') {
        const url = this._resolveCrossAppUrl('PleasureAndPain/src/EvolutionEngine.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load ' + url));
          document.head.appendChild(s);
        }).catch(() => {});
      }

      if (!this.destroyed && typeof globalThis.EvolutionEngine !== 'undefined' && !this.autoTrainer.evolutionEngine) {
        this.autoTrainer.evolutionEngine = new globalThis.EvolutionEngine(this);
      }
      return this.autoTrainer.evolutionEngine || null;
    }

  async openEvolutionShowcase() {
      const engine = await this._ensureEvolutionEngine();
      if (!engine || this.destroyed) return null;

      if (typeof globalThis.EvolutionShowcaseUI === 'undefined') {
        const url = this._resolveCrossAppUrl('PleasureAndPain/src/EvolutionShowcaseUI.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load ' + url));
          document.head.appendChild(s);
        }).catch(() => {});
      }

      if (!this.destroyed && typeof globalThis.EvolutionShowcaseUI !== 'undefined') {
        if (!this.evolutionUI) {
          this.evolutionUI = new globalThis.EvolutionShowcaseUI(this, engine);
        }
        this.evolutionUI.open();
      }
      return this.evolutionUI || null;
    }

  async _ensureHologramReadout() {
      if (this.destroyed || !this.app) return null;
      if (this.hologramReadout) return this.hologramReadout;

      if (typeof globalThis.HologramReadout3D === 'undefined') {
        const url = this._resolveCrossAppUrl('PleasureAndPain/src/HologramReadout3D.js');
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load ' + url));
          document.head.appendChild(s);
        }).catch(() => {});
      }

      if (!this.destroyed && typeof globalThis.HologramReadout3D !== 'undefined' && !this.hologramReadout) {
        this.hologramReadout = new globalThis.HologramReadout3D(this.app, this);
        const dims = this._lastFrameDims || this._getFrameDims();
        if (dims) this.hologramReadout.rebuildForBounds(dims);
      }
      return this.hologramReadout || null;
    }

  async _ensureNeuronShapeGeometry() {
        if (this.destroyed) return null;
        if (typeof globalThis.NeuronShapeGeometry !== 'undefined') return globalThis.NeuronShapeGeometry;
        if (!this._neuronShapePromise) {
          const url = this._resolveCrossAppUrl('DirectionalNeuronGeometry/NeuronShapeGeometry.js');
          this._neuronShapePromise = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve(globalThis.NeuronShapeGeometry || null);
            s.onerror = () => reject(new Error('Could not load ' + url));
            document.head.appendChild(s);
          }).catch((err) => {
            console.warn('[PleasureAndPain] NeuronShapeGeometry load note:', err.message);
            return null;
          });
        }
        return await this._neuronShapePromise;
      }

  _toggleRandomDirectionality(feedbackElement) {
        const THREE = this.app.THREE;
        this.directionalityRandomized = !this.directionalityRandomized;
        this._hasActiveStrengthAnim = true;

        if (this.directionalityRandomized) {
          this.meshes.forEach((m) => {
            const d = 0.25 + Math.random() * 0.75;
            const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
            if (v.lengthSq() < 1e-4) v.set(0, 0, 1);
            v.normalize();
            m.userData.targetDirectionality = d;
            m.userData.flowDir = v;
            m.userData.targetDirVec = v.clone().multiplyScalar(d);
          });
          if (feedbackElement) feedbackElement.textContent = 'Random neuron directionality ON.';
        } else {
          this.meshes.forEach((m) => {
            m.userData.targetDirectionality = 0;
            m.userData.targetDirVec = null;
            m.userData.punishDirVec = null;
            m.userData.flowDir = null;
            m.userData.flowStrength = 0;
          });
          if (feedbackElement) feedbackElement.textContent = 'Returned neurons to non-directional spheres.';
        }
        this._applyStrengthAndOpacity();
      }

  _updateNetworkFrameForDims(dims) {
        const p = this._frameParts;
        if (!p || !dims) return;
        const { minX, maxX, minY, maxY, minZ, maxZ, dx, dy, dz, cx, cy, cz } = dims;
        const outOff = 0.0072;

        for (const item of p.topRailsX) {
          item.mesh.position.set(cx, maxY, item.zSign < 0 ? minZ : maxZ);
          item.mesh.scale.x = dx;
        }
        for (const item of p.vertRailsY) {
          item.mesh.position.set(item.sx < 0 ? minX : maxX, cy, item.sz < 0 ? minZ : maxZ);
          item.mesh.scale.y = dy;
        }
        for (const item of p.topRailsZ) {
          item.mesh.position.set(item.xSign < 0 ? minX : maxX, maxY, cz);
          item.mesh.scale.z = dz;
        }
        for (const item of p.corners) {
          item.mesh.position.set(item.sx < 0 ? minX : maxX, maxY, item.sz < 0 ? minZ : maxZ);
        }
        for (const item of p.pips) {
          item.mesh.position.set(item.sx < 0 ? minX : maxX, maxY, item.sz < 0 ? minZ : maxZ);
        }
        for (const item of p.feet) {
          item.mesh.position.set(item.sx < 0 ? minX : maxX, minY + 0.013, item.sz < 0 ? minZ : maxZ);
        }
        for (const item of p.crossRailsX) {
          item.mesh.position.set(cx, maxY, cz + dz * item.zFrac);
          item.mesh.scale.x = dx;
        }
        if (p.spineZ) {
          p.spineZ.position.set(cx, maxY, cz);
          p.spineZ.scale.z = dz;
        }
        for (const item of p.pods) {
          const px = cx + dx * item.xFrac;
          const pz = cz + dz * item.zFrac;
          item.body.position.set(px, maxY + 0.002, pz);
          item.lens.position.set(px, maxY - 0.012, pz);
        }
        for (const item of p.topLedsX) {
          item.mesh.position.set(cx, maxY + 0.004, item.sz < 0 ? minZ - outOff : maxZ + outOff);
          item.mesh.scale.x = dx * 0.96;
        }
        for (const item of p.topLedsZ) {
          item.mesh.position.set(item.sx < 0 ? minX - outOff : maxX + outOff, maxY + 0.004, cz);
          item.mesh.scale.z = dz * 0.96;
        }
        for (const item of p.crossLedsX) {
          item.mesh.position.set(cx, maxY - 0.006, cz + dz * item.zFrac);
          item.mesh.scale.x = dx * 0.96;
        }
        for (const item of p.vertLedsY) {
          item.mesh.position.set(item.sx < 0 ? minX - outOff : maxX + outOff, cy, item.sz < 0 ? minZ - outOff : maxZ + outOff);
          item.mesh.scale.y = dy * 0.97;
        }
        if (p.standaloneBase) {
          p.standaloneBase.position.set(cx, minY - 0.018, cz);
          p.standaloneBase.scale.set(dx + 0.07, 1.0, dz + 0.07);
        }
      }

  async _ensureCornerGizmo() {
        if (this.destroyed || !this.app || !this.machineRoot) return null;
        if (this.cornerGizmo) return this.cornerGizmo;

        let savedMode = 'planeFlip';
        try {
          savedMode = localStorage.getItem('pp_corner_drag_mode_v1') || 'planeFlip';
        } catch (e) {}
        this.cornerDragMode = savedMode === 'axisGesture' ? 'axisGesture' : 'planeFlip';

        if (typeof globalThis.CornerBoxGizmo3D === 'undefined') {
          const url = this._resolveCrossAppUrl('PleasureAndPain/src/CornerBoxGizmo3D.js');
          await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('Could not load ' + url));
            document.head.appendChild(s);
          }).catch(() => {});
        }

        if (!this.destroyed && typeof globalThis.CornerBoxGizmo3D !== 'undefined' && !this.cornerGizmo) {
          this.cornerGizmo = new globalThis.CornerBoxGizmo3D(this.app, {
            parentGroup: this.machineRoot,
            mode: this.cornerDragMode,
            getBounds: () => this._getFrameDims(),
            onPreviewBounds: (dims) => this._previewBoxResize(dims),
            onCommitBounds: (dims) => this._commitBoxResize(dims),
            getReadoutLabel: (dims) => {
              const g = this._getGridParamsForDims(dims);
              return `${g.nx}×${g.ny}×${g.nz}`;
            }
          });
        }
        return this.cornerGizmo;
      }
  _getGridParamsForDims(dims) {
        if (!dims) return { ...this.gridParams };
        const r = this.gridParams?.radius || 0.046;
        const pad = r * 1.15;
        const D = 0.16;
        const sx = D;
        const sy = D * Math.sqrt(3) / 2;
        const sz = D * Math.sqrt(2 / 3);
        const dxNet = Math.max(0.05, dims.dx - 2 * pad);
        const dyNet = Math.max(0.05, dims.dy - 2 * pad);
        const dzNet = Math.max(0.05, dims.dz - 2 * pad);
        return {
          nx: Math.max(2, Math.min(16, Math.round(dxNet / sx + 0.5))),
          ny: Math.max(2, Math.min(22, Math.round(dyNet / sy + 0.67))),
          nz: Math.max(2, Math.min(22, Math.round(dzNet / sz + 1.0)))
        };
      }

  _previewBoxResize(dims) {
        if (!dims) return;
        this._updateNetworkFrameForDims(dims);
        if (this.devices?.repositionForDims) {
          this.devices.repositionForDims(dims);
        }
        this._buildDeviceConduits(dims);
        if (this.fluidReservoirs?.repositionForBounds) {
          this.fluidReservoirs.repositionForBounds(dims);
        }
        if (this.steampunkPedestal?.rebuildForBounds) {
          this.steampunkPedestal.rebuildForBounds(dims);
        }
        const g = this._getGridParamsForDims(dims);
        this.updateStatusHUD(`📐 Resizing Cage → ${g.nx}×${g.ny}×${g.nz} (Grid updates on release)`);
      }
  _commitBoxResize(dims) {
        if (!dims) return;
        const g = this._getGridParamsForDims(dims);
        const oldNx = this.gridParams.nx;
        const oldNy = this.gridParams.ny;
        const oldNz = this.gridParams.nz;

        const deviceSnapshots = this.devices?.captureDeviceSnapshots ? this.devices.captureDeviceSnapshots() : null;
        const resampledGrid = {
          nx: oldNx,
          ny: oldNy,
          nz: oldNz,
          nodes: this.meshes.map((m) => ({
            s: m.userData.strength ?? 0.5,
            ts: m.userData.targetStrength ?? m.userData.strength ?? 0.5,
            c: m.userData.consolidation || 0,
            rs: m.userData.rewardScore || 0,
            d: m.userData.directionality || 0,
            td: m.userData.targetDirectionality || 0,
            fs: m.userData.flowStrength || 0,
            fd: m.userData.flowDir ? m.userData.flowDir.clone() : null,
            tdv: m.userData.targetDirVec ? m.userData.targetDirVec.clone() : null
          }))
        };

        const prevBottomWorldY = !this.workshopEnabled && this.machineRoot
          ? (this.machineRoot.position.y + (this._lastFrameDims?.minY || 0) * this.machineRoot.scale.x)
          : null;

        this.gridParams.nx = g.nx;
        this.gridParams.ny = g.ny;
        this.gridParams.nz = g.nz;

        this._buildHexagonalGrid(false, { deviceSnapshots, resampledGrid });

        if (prevBottomWorldY !== null && this.machineRoot && this._lastFrameDims) {
          this.machineRoot.position.y = prevBottomWorldY - this._lastFrameDims.minY * this.machineRoot.scale.x;
          this.machineRoot.updateMatrixWorld(true);
        }

        if (this.ui?.controlsDialog && document.body.contains(this.ui.controlsDialog.element)) {
          this.ui.close();
          this.controlsDialog = this.ui.build();
        }

        this._showEventToast(`📐 Resized Lattice to ${g.nx}×${g.ny}×${g.nz} (${this.meshes.length} neurons) — Flipped plane!`, 'pleasure');
        this.updateStatusHUD(`📐 Grid rebuilt: ${g.nx}×${g.ny}×${g.nz} (${this.meshes.length} neurons). Drag again to adjust the next axis!`);
      }

  setCornerDragMode(mode) {
        const clean = mode === 'axisGesture' ? 'axisGesture' : 'planeFlip';
        this.cornerDragMode = clean;
        try { localStorage.setItem('pp_corner_drag_mode_v1', clean); } catch (e) {}
        this.cornerGizmo?.setMode(clean);
        if (this.hudCornerModeBtn) {
          this.hudCornerModeBtn.textContent = clean === 'axisGesture' ? '📐 Drag: Axis' : '📐 Drag: Plane';
          this.hudCornerModeBtn.style.background = clean === 'axisGesture' ? '#312e81' : '#1e3a5f';
        }
        this._showEventToast(
          clean === 'axisGesture'
            ? '📐 Corner Mode 2: Smart 3-Axis Gesture'
            : '📐 Corner Mode 1: Plane-Flipper Disc',
          'info'
        );
        return clean;
      }

  toggleCornerDragMode() {
        const next = (this.cornerDragMode === 'axisGesture') ? 'planeFlip' : 'axisGesture';
        return this.setCornerDragMode(next);
      }

  async _ensureSteampunkPedestal() {
        if (this.destroyed || !this.app || !this.machineRoot) return null;
        if (this.steampunkPedestal) return this.steampunkPedestal;

        if (typeof globalThis.SteampunkPedestal3D === 'undefined') {
          const url = this._resolveCrossAppUrl('PleasureAndPain/src/SteampunkPedestal3D.js');
          await new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error('Could not load ' + url));
            document.head.appendChild(s);
          }).catch(() => {});
        }

        if (!this.destroyed && typeof globalThis.SteampunkPedestal3D !== 'undefined' && !this.steampunkPedestal) {
          this.steampunkPedestal = new globalThis.SteampunkPedestal3D(this.app, this);
          const dims = this._lastFrameDims || this._getFrameDims();
          if (dims) this.steampunkPedestal.rebuildForBounds(dims);
        }
        return this.steampunkPedestal;
      }
}

globalThis.PleasureAndPain = PleasureAndPain;
if (typeof module !== "undefined" && module.exports) module.exports = PleasureAndPain;