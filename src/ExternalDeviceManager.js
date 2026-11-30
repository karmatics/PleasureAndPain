class ExternalDeviceManager {

    constructor(app, mainApp) {
              this.app = app;
              this.mainApp = mainApp;
              this.bulbInstances = [];
              this.buttonInstances = [];
              this.interactiveMeshes = [];
              this.bulbStyle = 'puck';
              this.deviceScale = 0.72;
              this.audioCtx = null;
              this._bulbLightPool = [];
              this._buttonLight = null;
            }

    clearDevices() {
          if (this.bulbInstances) {
            for (const bulb of this.bulbInstances) {
              this._disposeGroup(bulb.group);
            }
          }
          this.bulbInstances = [];

          if (this.buttonInstances) {
            for (const btn of this.buttonInstances) {
              this._disposeGroup(btn.group);
            }
          }
          this.buttonInstances = [];
          this.interactiveMeshes = [];

          for (const light of this._bulbLightPool) {
            light.intensity = 0;
          }
          if (this._buttonLight) {
            this._buttonLight.intensity = 0;
          }
        }

    spawnDevices(count) {
        this.clearDevices();
        if (!this.mainApp.bbox) return;
        this._ensureLightPool();

        const THREE = this.app.THREE;
        const min = this.mainApp.bbox.min;
        const max = this.mainApp.bbox.max;
        const dx = Math.max(0.1, max.x - min.x);
        const dy = Math.max(0.1, max.y - min.y);
        const dz = Math.max(0.1, max.z - min.z);
        const cz = (min.z + max.z) * 0.5;
        const neuronRadius = this.mainApp.gridParams && this.mainApp.gridParams.radius ? this.mainApp.gridParams.radius : 0.046;
        const surfaceOffset = neuronRadius * 1.15;

        const faceSpecs = [
          { face: 'left', area: dy * dz },
          { face: 'right', area: dy * dz },
          { face: 'front', area: dx * dy },
          { face: 'back', area: dx * dy },
          { face: 'top', area: dx * dz },
        ];

        const shuffleArr = (arr) => {
          const copy = arr.slice();
          for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
          }
          return copy;
        };

        const buildFacePlan = (totalCount) => {
          const plan = [];
          const counts = { front: 0, right: 0, back: 0, left: 0, top: 0 };
          const sideOrder = shuffleArr(['front', 'right', 'back', 'left']);

          for (let i = 0; i < totalCount; i++) {
            let chosen;
            if (i < sideOrder.length) {
              chosen = sideOrder[i];
            } else {
              let totalW = 0;
              const weights = faceSpecs.map((spec) => {
                const w = spec.area / Math.pow(1 + counts[spec.face], 1.6);
                totalW += w;
                return { face: spec.face, w };
              });
              let roll = Math.random() * totalW;
              chosen = weights[weights.length - 1].face;
              for (const item of weights) {
                roll -= item.w;
                if (roll <= 0) {
                  chosen = item.face;
                  break;
                }
              }
            }
            counts[chosen]++;
            plan.push(chosen);
          }
          return shuffleArr(plan);
        };

        const pickPointOnFace = (face) => {
          const mx = Math.min(0.20, dx * 0.28);
          const my = Math.min(0.20, dy * 0.28);
          const mz = Math.min(0.20, dz * 0.28);

          let x = 0, y = 0, z = 0;
          switch (face) {
            case 'left':
              x = min.x - surfaceOffset;
              y = this._getRandomInRange(min.y, max.y, my);
              z = this._getRandomInRange(min.z, max.z, mz);
              break;
            case 'right':
              x = max.x + surfaceOffset;
              y = this._getRandomInRange(min.y, max.y, my);
              z = this._getRandomInRange(min.z, max.z, mz);
              break;
            case 'top':
              x = this._getRandomInRange(min.x, max.x, mx);
              y = max.y + surfaceOffset;
              z = this._getRandomInRange(min.z, max.z, mz);
              break;
            case 'front':
              x = this._getRandomInRange(min.x, max.x, mx);
              y = this._getRandomInRange(min.y, max.y, my);
              z = max.z + surfaceOffset;
              break;
            case 'back':
              x = this._getRandomInRange(min.x, max.x, mx);
              y = this._getRandomInRange(min.y, max.y, my);
              z = min.z - surfaceOffset;
              break;
          }
          return { x, y, z, orientation: face, vec: new THREE.Vector3(x, y, z) };
        };

        const numToSpawn = Math.max(0, count);
        if (numToSpawn === 0) return;

        const numButtons = numToSpawn === 1 ? 1 : Math.floor(numToSpawn / 2);
        const numBulbs = numToSpawn - numButtons;

        // Color-matched palette so every button shares its exact color with its target bulb(s)
        const namedPalette = shuffleArr([
          { hex: 0xff2233, name: 'Red' },
          { hex: 0x00e664, name: 'Green' },
          { hex: 0x1e66ff, name: 'Blue' },
          { hex: 0xffd000, name: 'Yellow' },
          { hex: 0x9933ff, name: 'Violet' },
          { hex: 0xff22cc, name: 'Magenta' },
          { hex: 0x00e5ff, name: 'Cyan' },
          { hex: 0xff7700, name: 'Orange' },
          { hex: 0x38f8b0, name: 'Mint' },
          { hex: 0xff6688, name: 'Coral' }
        ]);

        const buttonFaces = buildFacePlan(numButtons);
        const bulbFaces = buildFacePlan(numBulbs);

        const spawnQueue = [];
        for (let i = 0; i < Math.max(numButtons, numBulbs); i++) {
          const colorEntry = namedPalette[i % namedPalette.length];
          if (i < numButtons) {
            spawnQueue.push({ devType: 'button', face: buttonFaces[i], colorEntry, pairSlot: i });
          }
          if (i < numBulbs) {
            spawnQueue.push({ devType: 'bulb', face: bulbFaces[i], colorEntry, pairSlot: i });
          }
        }

        const placed = [];
        const subTypes = ['puck', 'coil', 'standard'];
        let bulbIdx = 0;

        for (const item of spawnQueue) {
          const { devType, face, colorEntry } = item;
          let bestCandidate = null;
          let bestScore = -Infinity;
          const numCandidates = 36;

          for (let c = 0; c < numCandidates; c++) {
            const cand = pickPointOnFace(face);
            let minDistAll = Infinity;
            let minDistOpposite = Infinity;
            let sameFacePenalty = 0;

            for (const prev of placed) {
              const d = cand.vec.distanceTo(prev.vec);
              if (d < minDistAll) minDistAll = d;
              if (prev.type !== devType && d < minDistOpposite) minDistOpposite = d;
              if (prev.orientation === cand.orientation && d < 0.55) {
                sameFacePenalty += (0.55 - d) * 1.5;
              }
            }

            let score = placed.length === 0 ? 1.0 : minDistAll;
            if (placed.length > 0) {
              if (minDistAll < 0.48) score -= (0.48 - minDistAll) * 5.0;
              if (minDistOpposite < 0.85) score -= (0.85 - minDistOpposite) * 2.5;
              score -= sameFacePenalty;
            }

            if ((cand.orientation === 'left' || cand.orientation === 'right') &&
                Math.abs(cand.z - cz) < 0.17 &&
                cand.y < min.y + 0.48) {
              score -= 6.0;
            }

            if (score > bestScore) {
              bestScore = score;
              bestCandidate = cand;
            }
          }

          placed.push({ type: devType, vec: bestCandidate.vec, orientation: bestCandidate.orientation });

          const colorHex = colorEntry.hex;
          const colorName = colorEntry.name;
          const scaleFactor = 1.0;
          const scale = this.deviceScale * scaleFactor;

          if (devType === 'bulb') {
            const chosenSubType =
              this.bulbStyle === 'mixed'
                ? subTypes[bulbIdx % subTypes.length]
                : this.bulbStyle;
            bulbIdx++;

            const bulb = Simple3dShapes.createBulb(this.app, {
              color: colorHex,
              orientation: bestCandidate.orientation,
              position: { x: bestCandidate.x, y: bestCandidate.y, z: bestCandidate.z },
              scale,
              subType: chosenSubType,
              usePointLight: false,
              onClick: (isOn) => {
                this.playSwitchSound(isOn);
              },
            });
            bulb.scaleFactor = scaleFactor;
            bulb.colorHex = colorHex;
            bulb.colorName = colorName;
            this._registerBulbInstance(bulb);
          } else {
            const btn = Simple3dShapes.createButton(this.app, {
              color: colorHex,
              orientation: bestCandidate.orientation,
              position: { x: bestCandidate.x, y: bestCandidate.y, z: bestCandidate.z },
              scale,
              usePointLight: false,
              onClick: () => {
                this.mainApp.startWalkerFromButton(btn);
              },
            });
            btn.scaleFactor = scaleFactor;
            btn.colorHex = colorHex;
            btn.colorName = colorName;
            btn.orientation = bestCandidate.orientation;
            this._registerButtonInstance(btn);
          }
        }
      }
    _getRandomInRange(minVal, maxVal, margin) {
      if (maxVal - minVal < margin * 2) {
        return (minVal + maxVal) / 2;
      }
      return minVal + margin + Math.random() * (maxVal - minVal - margin * 2);
    }

    _registerBulbInstance(bulb) {
              const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;
              if (container && bulb.group && bulb.group.parent !== container) {
                container.add(bulb.group);
              }
              bulb.isOn = false;
              bulb.autoLit = false;
              bulb.maxIntensity = 7.5;
              this.bulbInstances.push(bulb);

              bulb.group.traverse((child) => {
                if (child.isMesh && !child.userData.nonInteractive) {
                  this.interactiveMeshes.push(child);
                }
              });
            }
    _registerButtonInstance(btn) {
          const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;
          if (container && btn.group && btn.group.parent !== container) {
            container.add(btn.group);
          }
          btn.pressActive = false;
          btn.pressStartTime = 0;
          this.buttonInstances.push(btn);

          btn.group.traverse((child) => {
            if (child.isMesh) {
              this.interactiveMeshes.push(child);
            }
          });
        }
    toggleBulbInstance(bulb) {
          bulb.isOn = !bulb.isOn;
          bulb.autoLit = false;
          if (typeof bulb.onClick === 'function') {
            bulb.onClick(bulb.isOn);
          } else {
            this.playSwitchSound(bulb.isOn);
          }
        }

    pressButtonInstance(btn) {
          btn.pressActive = true;
          btn.pressStartTime = performance.now();
          btn.pressFrames = 0;
          this.playClickSound();
          if (typeof btn.onClick === 'function') {
            btn.onClick();
          }
        }

    playClickSound() {
          try {
            const ctx = this._getAudioContext();
            if (!ctx) return;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(160, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
            gain.gain.setValueAtTime(0.12, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.08);
          } catch (e) {}
        }

    playSwitchSound(state) {
          try {
            const ctx = this._getAudioContext();
            if (!ctx) return;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(state ? 750 : 380, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.06);
            gain.gain.setValueAtTime(0.06, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.06);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.06);
          } catch (e) {}
        }

  _disposeGroup(group) {
          if (!group) return;
          if (group.parent) group.parent.remove(group);
          else this.app.scene.remove(group);
          group.traverse((child) => {
            if (child.isMesh || child.isSprite) {
              if (child.geometry) child.geometry.dispose();
              if (child.material) {
                if (Array.isArray(child.material)) {
                  child.material.forEach((m) => m.dispose());
                } else {
                  child.material.dispose();
                }
              }
            }
          });
        }
  _rebuildInteractiveMeshes() {
          this.interactiveMeshes = [];
          for (const bulb of this.bulbInstances) {
            bulb.group.traverse((child) => {
              if (child.isMesh && !child.userData.nonInteractive) this.interactiveMeshes.push(child);
            });
          }
          for (const btn of this.buttonInstances) {
            btn.group.traverse((child) => {
              if (child.isMesh && !child.userData.nonInteractive) this.interactiveMeshes.push(child);
            });
          }
        }

  swapBulbStyle(newStyle) {
            this.bulbStyle = newStyle || 'puck';
            const subTypes = ['puck', 'coil', 'standard'];
            const oldBulbs = this.bulbInstances.slice();
            this.bulbInstances = [];
            const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;

            oldBulbs.forEach((oldBulb, idx) => {
              const chosenSubType =
                this.bulbStyle === 'mixed'
                  ? subTypes[idx % subTypes.length]
                  : this.bulbStyle;

              const pos = oldBulb.position || {
                x: oldBulb.group.position.x,
                y: oldBulb.group.position.y,
                z: oldBulb.group.position.z
              };
              const scaleFactor = oldBulb.scaleFactor || 1.0;
              const scale = this.deviceScale * scaleFactor;
              const colorHex = oldBulb.colorHex !== undefined ? oldBulb.colorHex : oldBulb.color.getHex();
              const wasOn = !!oldBulb.isOn;
              const wasAutoLit = !!oldBulb.autoLit;
              const anchor = oldBulb.anchorNeuron || null;

              this._disposeGroup(oldBulb.group);

              const newBulb = Simple3dShapes.createBulb(this.app, {
                color: colorHex,
                orientation: oldBulb.orientation || 'top',
                position: pos,
                scale,
                subType: chosenSubType,
                usePointLight: false,
                onClick: oldBulb.onClick
              });
              if (container && newBulb.group && newBulb.group.parent !== container) {
                container.add(newBulb.group);
              }
              newBulb.scaleFactor = scaleFactor;
              newBulb.colorHex = colorHex;
              newBulb.isOn = wasOn;
              newBulb.autoLit = wasAutoLit;
              newBulb.maxIntensity = 6.5;
              newBulb.anchorNeuron = anchor;
              this.bulbInstances.push(newBulb);
            });

            this._rebuildInteractiveMeshes();
          }
  setDeviceScale(newScale) {
        this.deviceScale = Math.max(0.25, Math.min(2.0, newScale));
        for (const bulb of this.bulbInstances) {
          const s = this.deviceScale * (bulb.scaleFactor || 1.0);
          bulb.group.scale.set(s, s, s);
        }
        for (const btn of this.buttonInstances) {
          const s = this.deviceScale * (btn.scaleFactor || 1.0);
          btn.group.scale.set(s, s, s);
        }
      }

  _ensureLightPool() {
          if (!this.app || !this.app.scene || !this.app.THREE) return;
          const THREE = this.app.THREE;
          if (this._bulbLightPool.length === 0) {
            for (let i = 0; i < 4; i++) {
              const light = new THREE.PointLight(0xffffff, 0.0, 5.5, 1.0);
              this.app.scene.add(light);
              this._bulbLightPool.push(light);
            }
          }
          if (!this._buttonLight) {
            this._buttonLight = new THREE.PointLight(0xffffff, 0.0, 3.2, 1.2);
            this.app.scene.add(this._buttonLight);
          }
        }

  updateLights(dtSec = 0.016) {
          if (!this.app || !this.app.THREE) return;
          this._ensureLightPool();
          const THREE = this.app.THREE;
          const lerpAlpha = 1 - Math.exp(-16 * dtSec);
          const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;

          const litBulbs = this.bulbInstances.filter((b) => b.isOn);
          for (let i = 0; i < this._bulbLightPool.length; i++) {
            const light = this._bulbLightPool[i];
            const bulb = litBulbs[i];
            if (bulb) {
              bulb.group.updateMatrixWorld();
              const worldPos = new THREE.Vector3(0, bulb.subType === 'puck' ? 0.11 : 0.31, 0);
              bulb.group.localToWorld(worldPos);
              light.position.copy(worldPos);
              light.color.copy(bulb.color);
              light.distance = 6.0 * mScale;
              const targetIntensity = (bulb.maxIntensity || 7.5) * Math.max(0.45, Math.min(1.0, mScale * 1.4));
              light.intensity += (targetIntensity - light.intensity) * lerpAlpha;
            } else {
              light.intensity += (0.0 - light.intensity) * lerpAlpha;
              if (light.intensity < 0.01) light.intensity = 0;
            }
          }

          if (this._buttonLight) {
            this._buttonLight.intensity = 0;
          }
        }
  destroy() {
        this.clearDevices();
        if (this.app && this.app.scene) {
          for (const light of this._bulbLightPool) {
            this.app.scene.remove(light);
          }
          if (this._buttonLight) {
            this.app.scene.remove(this._buttonLight);
          }
        }
        this._bulbLightPool = [];
        this._buttonLight = null;
        if (this.audioCtx && typeof this.audioCtx.close === 'function') {
          try {
            this.audioCtx.close();
          } catch (e) {}
        }
        this.audioCtx = null;
      }

  _getAudioContext() {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        if (!this.audioCtx || this.audioCtx.state === 'closed') {
          this.audioCtx = new AudioContext();
        }
        if (this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().catch(() => {});
        }
        return this.audioCtx;
      }
}

globalThis.ExternalDeviceManager = ExternalDeviceManager;
if (typeof module !== "undefined" && module.exports) module.exports = ExternalDeviceManager;