class CornerBoxGizmo3D {

  constructor(app, options = {}) {
      this.app = app;
      this.THREE = app.THREE;
      this.parentGroup = options.parentGroup || app.scene;
      this.getBounds = typeof options.getBounds === 'function' ? options.getBounds : () => null;
      this.onPreviewBounds = typeof options.onPreviewBounds === 'function' ? options.onPreviewBounds : null;
      this.onCommitBounds = typeof options.onCommitBounds === 'function' ? options.onCommitBounds : null;
      this.getReadoutLabel = typeof options.getReadoutLabel === 'function' ? options.getReadoutLabel : null;
      this.minSpan = options.minSpan || { x: 0.24, y: 0.24, z: 0.24 };
      this.maxSpan = options.maxSpan || { x: 2.80, y: 3.40, z: 3.40 };

      this.mode = options.mode === 'axisGesture' ? 'axisGesture' : 'planeFlip';

      this.root = new this.THREE.Group();
      this.root.name = 'CornerBoxGizmo3D';
      this.handles = [];
      this.hoveredHandle = null;
      this.pinnedHandle = null;
      this._drag = null;
      this._lastInteractAt = 0;
      this._lastMouseClient = null;
      this._badgeEl = null;
      this._disposables = [];

      this._planeLabels = {
        x: { label: 'YZ', colorCss: '#ff4d63' },
        y: { label: 'XZ', colorCss: '#22e584' },
        z: { label: 'XY', colorCss: '#38bdf8' },
      };
      this._axisLabels = {
        x: { label: 'X-Axis', colorCss: '#ff4d63', colorHex: 0xff334b },
        y: { label: 'Y-Axis', colorCss: '#22e584', colorHex: 0x1ee87a },
        z: { label: 'Z-Axis', colorCss: '#38bdf8', colorHex: 0x2684ff },
      };

      this._buildHandles();
      this._initManipulator();
      this._buildFloatingBadge();
      this.parentGroup.add(this.root);
      this.refreshBounds();
      this._installPointerListeners();
    }

  setMode(mode) {
      this.mode = mode === 'axisGesture' ? 'axisGesture' : 'planeFlip';
      this.dismissPlane();
      this.manipulator?.setMode(this.mode);
      return this.mode;
    }
  _buildHandles() {
    const THREE = this.THREE;
    const hitGeo = new THREE.SphereGeometry(0.088, 12, 10);
    const visGeo = new THREE.OctahedronGeometry(0.028, 1);
    const haloGeo = new THREE.RingGeometry(0.036, 0.048, 24);
    this._disposables.push(hitGeo, visGeo, haloGeo);

    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this._disposables.push(hitMat);

    const corners = [
      { id: 'upper_bl', sx: -1, sy: 1, sz: -1 },
      { id: 'upper_br', sx: 1, sy: 1, sz: -1 },
      { id: 'upper_fl', sx: -1, sy: 1, sz: 1 },
      { id: 'upper_fr', sx: 1, sy: 1, sz: 1 }
    ];

    for (const c of corners) {
      const grp = new THREE.Group();
      grp.name = `CornerHandle_${c.id}`;

      const visMat = new THREE.MeshStandardMaterial({
        color: 0xd4a442,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.82
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthTest: false,
        toneMapped: false
      });
      this._disposables.push(visMat, haloMat);

      const visMesh = new THREE.Mesh(visGeo, visMat);
      visMesh.renderOrder = 10;
      visMesh.raycast = () => {};

      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.renderOrder = 11;
      haloMesh.raycast = () => {};

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData.cornerHandleId = c.id;

      grp.add(visMesh, haloMesh, hitMesh);
      this.root.add(grp);

      this.handles.push({
        ...c,
        group: grp,
        visMesh,
        visMat,
        haloMesh,
        haloMat,
        hitMesh
      });
    }
  }

  _buildPlaneDiscs() {
    const THREE = this.THREE;
    const grp = new THREE.Group();
    grp.name = 'CornerPlaneDisc';
    grp.visible = false;
    grp.renderOrder = 25;
    grp.raycast = () => {};

    const R = 0.24;
    const fillGeo = new THREE.CircleGeometry(R * 0.925, 64);
    const rimGeo = new THREE.RingGeometry(R * 0.925, R, 64);
    const innerRingGeo = new THREE.RingGeometry(R * 0.45, R * 0.47, 48);
    const originDotGeo = new THREE.CircleGeometry(0.018, 20);
    // Shaft centered at R so circle edge cuts cleanly through the middle of the shaft
    const shaftGeo = new THREE.BoxGeometry(0.092, 0.011, 0.008);
    const arrowGeo = new THREE.ConeGeometry(0.023, 0.052, 12);
    arrowGeo.rotateZ(-Math.PI * 0.5);
    this._disposables.push(fillGeo, rimGeo, innerRingGeo, originDotGeo, shaftGeo, arrowGeo);

    for (const axisKey of ['x', 'y', 'z']) {
      const spec = this._planeSpecs[axisKey];
      const layer = new THREE.Group();
      layer.visible = false;
      layer.raycast = () => {};

      const fillMat = new THREE.MeshBasicMaterial({
        color: spec.colorHex,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false,
        toneMapped: false
      });
      const rimMat = new THREE.MeshBasicMaterial({
        color: spec.colorHex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false,
        toneMapped: false
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: spec.colorHex,
        transparent: true,
        opacity: 0.30,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false,
        toneMapped: false
      });
      const uMat = new THREE.MeshBasicMaterial({
        color: spec.uColor,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        depthTest: false,
        toneMapped: false
      });
      const vMat = new THREE.MeshBasicMaterial({
        color: spec.vColor,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        depthTest: false,
        toneMapped: false
      });
      this._disposables.push(fillMat, rimMat, innerMat, uMat, vMat);

      const fillMesh = new THREE.Mesh(fillGeo, fillMat);
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      const innerMesh = new THREE.Mesh(innerRingGeo, innerMat);
      const originDot = new THREE.Mesh(originDotGeo, rimMat);
      fillMesh.renderOrder = 25;
      rimMesh.renderOrder = 26;
      innerMesh.renderOrder = 26;
      originDot.renderOrder = 27;
      [fillMesh, rimMesh, innerMesh, originDot].forEach((m) => { m.raycast = () => {}; });
      layer.add(fillMesh, rimMesh, innerMesh, originDot);

      const addAxisArrow = (dirSign, isU, mat) => {
        const shaftCenter = R; // Circle edge slices right across middle of shaft!
        const headCenter = R + 0.062;
        const shaft = new THREE.Mesh(shaftGeo, mat);
        const arrow = new THREE.Mesh(arrowGeo, mat);
        shaft.renderOrder = 27;
        arrow.renderOrder = 27;
        shaft.raycast = () => {};
        arrow.raycast = () => {};

        if (isU) {
          shaft.position.set(dirSign * shaftCenter, 0, 0);
          arrow.position.set(dirSign * headCenter, 0, 0);
          if (dirSign < 0) arrow.rotation.z = Math.PI;
        } else {
          shaft.rotation.z = Math.PI * 0.5;
          shaft.position.set(0, dirSign * shaftCenter, 0);
          arrow.rotation.z = dirSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          arrow.position.set(0, dirSign * headCenter, 0);
        }
        layer.add(shaft, arrow);
      };

      addAxisArrow(1, true, uMat);
      addAxisArrow(-1, true, uMat);
      addAxisArrow(1, false, vMat);
      addAxisArrow(-1, false, vMat);

      // Right-handed basis: uAxis -> local +X, vAxis -> local +Y, normal -> local +Z
      const rotMat = new THREE.Matrix4().makeBasis(spec.uAxis, spec.vAxis, spec.normal);
      layer.quaternion.setFromRotationMatrix(rotMat);

      grp.add(layer);
      this._discLayers[axisKey] = { layer, fillMat, rimMat, innerMat, uMat, vMat };
    }

    this._discGroup = grp;
    this.root.add(grp);
  }

  _buildTetherAndTriad() {
    const THREE = this.THREE;

    const tetherGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3()
    ]);
    this._tetherMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthTest: false,
      toneMapped: false
    });
    this._tetherLine = new THREE.Line(tetherGeo, this._tetherMat);
    this._tetherLine.visible = false;
    this._tetherLine.renderOrder = 28;
    this._tetherLine.raycast = () => {};
    this.root.add(this._tetherLine);
    this._disposables.push(tetherGeo, this._tetherMat);

    // Axis guideline for Mechanism 2
    const guideGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3()
    ]);
    this._axisGuideMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      depthTest: false,
      toneMapped: false
    });
    this._axisGuideLine = new THREE.Line(guideGeo, this._axisGuideMat);
    this._axisGuideLine.visible = false;
    this._axisGuideLine.renderOrder = 24;
    this._axisGuideLine.raycast = () => {};
    this.root.add(this._axisGuideLine);
    this._disposables.push(guideGeo, this._axisGuideMat);

    // 3-Axis Triad for Mechanism 2 (Axis Gesture)
    const triad = new THREE.Group();
    triad.name = 'CornerAxisTriad';
    triad.visible = false;
    triad.renderOrder = 25;
    triad.raycast = () => {};

    const armShaftGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.20, 8);
    armShaftGeo.translate(0, 0.10, 0);
    const armHeadGeo = new THREE.ConeGeometry(0.020, 0.048, 12);
    armHeadGeo.translate(0, 0.224, 0);
    this._disposables.push(armShaftGeo, armHeadGeo);

    for (const k of ['x', 'y', 'z']) {
      const sp = this._axisSpecs[k];
      const mat = new THREE.MeshBasicMaterial({
        color: sp.colorHex,
        transparent: true,
        opacity: 0.55,
        depthTest: false,
        toneMapped: false
      });
      this._disposables.push(mat);

      const arm = new THREE.Group();
      const sPos = new THREE.Mesh(armShaftGeo, mat);
      const hPos = new THREE.Mesh(armHeadGeo, mat);
      const sNeg = new THREE.Mesh(armShaftGeo, mat);
      const hNeg = new THREE.Mesh(armHeadGeo, mat);
      sNeg.rotation.z = Math.PI;
      hNeg.rotation.z = Math.PI;
      [sPos, hPos, sNeg, hNeg].forEach((m) => {
        m.renderOrder = 26;
        m.raycast = () => {};
      });
      arm.add(sPos, hPos, sNeg, hNeg);

      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), sp.dir);
      arm.quaternion.copy(q);
      triad.add(arm);
      this._triadArms[k] = { arm, mat };
    }

    this._triadGroup = triad;
    this.root.add(triad);
  }

  _buildFloatingBadge() {
    if (typeof document === 'undefined') return;
    const host = this.app?.renderer?.domElement?.parentElement;
    if (!host) return;
    const badge = document.createElement('div');
    badge.style.cssText = [
      'position:absolute',
      'z-index:240',
      'pointer-events:none',
      'display:none',
      'padding:3px 8px',
      'border-radius:999px',
      'background:rgba(10, 15, 25, 0.88)',
      'backdrop-filter:blur(6px)',
      'border:1px solid #38bdf8',
      'color:#f8fafc',
      'font-family:monospace',
      'font-size:10.5px',
      'font-weight:700',
      'white-space:nowrap',
      'box-shadow:0 4px 14px rgba(0,0,0,0.6)',
      'transform:translate(18px, 20px)'
    ].join(';');
    host.appendChild(badge);
    this._badgeEl = badge;
  }

  refreshBounds(dimsOverride = null) {
      const dims = dimsOverride || this.getBounds();
      if (!dims) return;
      for (const h of this.handles) {
        const x = h.sx < 0 ? dims.minX : dims.maxX;
        const y = h.sy < 0 ? dims.minY : dims.maxY;
        const z = h.sz < 0 ? dims.minZ : dims.maxZ;
        h.group.position.set(x, y, z);
      }

      if (this.manipulator && this.parentGroup) {
        this.parentGroup.updateMatrixWorld(true);
        this.manipulator.setVisualScale(this.parentGroup.scale.x || 1.0);
        const anchorHandle = this._drag?.handle || this.pinnedHandle || this.hoveredHandle;
        if (anchorHandle && !this.manipulator.isDragging()) {
          const wp = new this.THREE.Vector3();
          anchorHandle.group.getWorldPosition(wp);
          this.manipulator.setAnchorPosition(wp);
        }
      }
    }
  _updateTether(ptA, ptB, colorHex) {
    if (!this._tetherLine || !ptA || !ptB) return;
    if (ptA.distanceToSquared(ptB) < 1e-6) {
      this._tetherLine.visible = false;
      return;
    }
    const attr = this._tetherLine.geometry.getAttribute('position');
    attr.setXYZ(0, ptA.x, ptA.y, ptA.z);
    attr.setXYZ(1, ptB.x, ptB.y, ptB.z);
    attr.needsUpdate = true;
    this._tetherMat.color.setHex(colorHex || 0xffffff);
    this._tetherMat.opacity = 0.80 * this._fadeAlpha;
    this._tetherLine.visible = true;
  }

  _updateAxisGuide(originLocal, axisKey) {
    if (!this._axisGuideLine || !originLocal || !axisKey) {
      if (this._axisGuideLine) this._axisGuideLine.visible = false;
      return;
    }
    const sp = this._axisSpecs[axisKey];
    const attr = this._axisGuideLine.geometry.getAttribute('position');
    attr.setXYZ(0, originLocal.x - sp.dir.x * 1.4, originLocal.y - sp.dir.y * 1.4, originLocal.z - sp.dir.z * 1.4);
    attr.setXYZ(1, originLocal.x + sp.dir.x * 1.4, originLocal.y + sp.dir.y * 1.4, originLocal.z + sp.dir.z * 1.4);
    attr.needsUpdate = true;
    this._axisGuideMat.color.setHex(sp.colorHex);
    this._axisGuideLine.visible = true;
  }

  getRankedPlanesForCorner(cornerPosLocal) {
    const cam = this.app?.camera;
    if (!cam || !this.parentGroup) return ['z', 'y', 'x'];

    this.parentGroup.updateMatrixWorld(true);
    const cornerWorld = cornerPosLocal.clone().applyMatrix4(this.parentGroup.matrixWorld);
    const viewDir = cornerWorld.sub(cam.position).normalize();

    const scores = ['x', 'y', 'z'].map((axis) => {
      const nWorld = this._planeSpecs[axis].normal.clone().transformDirection(this.parentGroup.matrixWorld).normalize();
      return { axis, align: Math.abs(nWorld.dot(viewDir)) };
    });

    scores.sort((a, b) => b.align - a.align);
    return scores.map((s) => s.axis);
  }

  _pickInitialOrKeepPlane(handle, toggleIfAlreadyPinned = false) {
      const ranked = this.getEffectiveRankedPlanes(handle.group.position);
      const top2 = [ranked[0], ranked[1]];

      if (toggleIfAlreadyPinned && this.pinnedHandle === handle) {
        const curIdx = top2.indexOf(this.activePlane);
        this.activePlane = curIdx === 0 ? top2[1] : top2[0];
        // Clicking again to swap promotes the newly selected plane to primary for a while!
        this._setPreferredPlane(this.activePlane, handle.group.position);
      } else if (this.pinnedHandle !== handle || !top2.includes(this.activePlane)) {
        this.activePlane = top2[0];
        this._moveStage = 0;
        if (this._preferredPlane === this.activePlane) {
          this._preferredPlaneAt = performance.now();
        }
      }
      this.pinnedHandle = handle;
      this._discAnchorLocal = handle.group.position.clone();
      this._cancelFade();
      this._showDiscForPlane(handle, this.activePlane, this._discAnchorLocal);
      return this.activePlane;
    }

  _flipToOtherClosestPlane(handle) {
      const ranked = this.getEffectiveRankedPlanes(handle.group.position);
      const top2 = [ranked[0], ranked[1]];
      this.activePlane = this.activePlane === top2[0] ? top2[1] : top2[0];
      this.pinnedHandle = handle;
      this._discAnchorLocal = handle.group.position.clone();
      this._showDiscForPlane(handle, this.activePlane, this._discAnchorLocal);

      if (this._moveStage >= 2) {
        // Moved in both planes -> fade out quickly (sticky preferredPlane remains active until timeout/orbit)
        this._startFade(0.45, 0.85);
      } else {
        // First flip to secondary plane -> linger comfortably, fade if left idle
        this._startFade(2.4, 1.0);
      }
    }
  _startFade(holdSec, fadeSec) {
    this._fadeTimer = 0;
    this._fadeHoldSec = holdSec;
    this._fadeDurSec = fadeSec;
    this._fadeAlpha = 1.0;
    this._applyDiscAlpha(1.0);
  }

  _cancelFade() {
    this._fadeTimer = 0;
    this._fadeHoldSec = 0;
    this._fadeDurSec = 0;
    this._fadeAlpha = 1.0;
    this._applyDiscAlpha(1.0);
  }

  _applyDiscAlpha(alpha) {
    const isDragging = Boolean(this._drag);
    for (const k of ['x', 'y', 'z']) {
      const l = this._discLayers[k];
      if (!l) continue;
      l.fillMat.opacity = (isDragging ? 0.24 : 0.16) * alpha;
      l.rimMat.opacity = 0.92 * alpha;
      l.innerMat.opacity = 0.30 * alpha;
      l.uMat.opacity = 0.96 * alpha;
      l.vMat.opacity = 0.96 * alpha;
    }
  }

  _showDiscForPlane(handle, axisKey, anchorLocal = null) {
    if (!this._discGroup) return;
    this._discGroup.visible = true;
    this._discGroup.position.copy(anchorLocal || handle.group.position);

    for (const k of ['x', 'y', 'z']) {
      this._discLayers[k].layer.visible = (k === axisKey);
    }

    this._discVisual.visible = true;
    this._discVisual.scale = 0.72;
    this._discVisual.targetScale = this._drag ? 1.06 : 1.0;
    this._discGroup.scale.setScalar(this._discVisual.scale);
    this._applyDiscAlpha(this._fadeAlpha);
  }

  dismissPlane() {
      this.pinnedHandle = null;
      this.manipulator?.dismiss();
      if (!this.hoveredHandle) {
        this.manipulator?.setVisible(false);
      }
      if (this._badgeEl) this._badgeEl.style.display = 'none';
    }
  wasRecentlyInteracted() {
    return (performance.now() - this._lastInteractAt) < 160;
  }

  _getNDC(ev) {
    const dom = this.app?.renderer?.domElement;
    if (!dom) return null;
    const rect = dom.getBoundingClientRect();
    return new this.THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1
    );
  }

  _raycastHandles(ev) {
    const cam = this.app?.camera;
    const ndc = this._getNDC(ev);
    if (!cam || !ndc || !this.root.visible) return null;

    this.root.updateMatrixWorld(true);
    const rc = new this.THREE.Raycaster();
    rc.setFromCamera(ndc, cam);
    const hitTargets = this.handles.map((h) => h.hitMesh);
    const hits = rc.intersectObjects(hitTargets, false);
    if (hits.length === 0) return null;

    const id = hits[0].object.userData.cornerHandleId;
    return this.handles.find((h) => h.id === id) || null;
  }

  _intersectDragPlane(ev, dragPlane) {
    const cam = this.app?.camera;
    const ndc = this._getNDC(ev);
    if (!cam || !ndc) return null;
    const rc = new this.THREE.Raycaster();
    rc.setFromCamera(ndc, cam);
    const pt = new this.THREE.Vector3();
    return rc.ray.intersectPlane(dragPlane, pt) ? pt : null;
  }

  _computeClosestTOnAxis(ev, anchorLocal, axisKey) {
    const THREE = this.THREE;
    const cam = this.app?.camera;
    const ndc = this._getNDC(ev);
    if (!cam || !ndc || !this.parentGroup) return 0;

    this.parentGroup.updateMatrixWorld(true);
    const A0 = anchorLocal.clone().applyMatrix4(this.parentGroup.matrixWorld);
    const Ad = this._axisSpecs[axisKey].dir.clone().transformDirection(this.parentGroup.matrixWorld).normalize();

    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, cam);
    const R0 = rc.ray.origin;
    const Rd = rc.ray.direction;

    const w0 = R0.clone().sub(A0);
    const b = Rd.dot(Ad);
    const d = Rd.dot(w0);
    const e = Ad.dot(w0);
    const denom = 1.0 - b * b;
    if (denom < 1e-4) return 0;

    const worldT = (e - b * d) / denom;
    const worldScale = this.parentGroup.scale.x || 1.0;
    return worldT / worldScale;
  }

  _projectAxesToScreen(cornerLocal) {
    const THREE = this.THREE;
    const cam = this.app?.camera;
    const dom = this.app?.renderer?.domElement;
    if (!cam || !dom || !this.parentGroup) return null;

    const rect = dom.getBoundingClientRect();
    this.parentGroup.updateMatrixWorld(true);
    const cw = cornerLocal.clone().applyMatrix4(this.parentGroup.matrixWorld);
    const p0 = cw.clone().project(cam);
    const sx0 = (p0.x * 0.5 + 0.5) * rect.width;
    const sy0 = (-p0.y * 0.5 + 0.5) * rect.height;

    const eps = 0.25;
    const out = {};
    for (const k of ['x', 'y', 'z']) {
      const dirW = this._axisSpecs[k].dir.clone().transformDirection(this.parentGroup.matrixWorld).normalize();
      const pw = cw.clone().addScaledVector(dirW, eps).project(cam);
      const sx1 = (pw.x * 0.5 + 0.5) * rect.width;
      const sy1 = (-pw.y * 0.5 + 0.5) * rect.height;
      const dx = sx1 - sx0;
      const dy = sy1 - sy0;
      const lenPx = Math.hypot(dx, dy);
      out[k] = {
        ux: lenPx > 1e-4 ? dx / lenPx : 0,
        uy: lenPx > 1e-4 ? dy / lenPx : 0,
        ppm: lenPx / eps
      };
    }
    return out;
  }

  _applySymmetricBoundsFromCorner(sb, handle, targetLocal, lockedAxis = null) {
    let minX = sb.minX, maxX = sb.maxX;
    let minY = sb.minY, maxY = sb.maxY;
    let minZ = sb.minZ, maxZ = sb.maxZ;

    if (!lockedAxis || lockedAxis === 'x') {
      const halfX = Math.max(this.minSpan.x * 0.5, Math.min(this.maxSpan.x * 0.5, handle.sx * targetLocal.x));
      minX = -halfX;
      maxX = halfX;
    }
    if (!lockedAxis || lockedAxis === 'z') {
      const halfZ = Math.max(this.minSpan.z * 0.5, Math.min(this.maxSpan.z * 0.5, handle.sz * targetLocal.z));
      minZ = -halfZ;
      maxZ = halfZ;
    }
    if (!lockedAxis || lockedAxis === 'y') {
      maxY = Math.max(minY + this.minSpan.y, Math.min(minY + this.maxSpan.y, targetLocal.y));
    }

    return {
      minX, maxX, minY, maxY, minZ, maxZ,
      dx: maxX - minX,
      dy: maxY - minY,
      dz: maxZ - minZ,
      cx: (minX + maxX) * 0.5,
      cy: (minY + maxY) * 0.5,
      cz: (minZ + maxZ) * 0.5
    };
  }

  _installPointerListeners() {
      const dom = this.app?.renderer?.domElement;
      if (!dom) return;
      const THREE = this.THREE;
      const rc = new THREE.Raycaster();

      const raycastCircleDisc = (ev) => {
        const cam = this.app?.camera;
        const ndc = this._getNDC(ev);
        if (!cam || !ndc || !this.manipulator?.group?.visible || !this.pinnedHandle) return null;
        const targets = this.manipulator.getHitTargets();
        if (!targets.length) return null;
        rc.setFromCamera(ndc, cam);
        const hits = rc.intersectObjects(targets, false);
        return hits.length > 0 ? hits[0] : null;
      };

      const onPointerDown = (e) => {
        if (e.button !== 0 || !this.root.visible) return;
        this._lastMouseClient = { x: e.clientX, y: e.clientY };

        let handle = this._raycastHandles(e);
        let discHit = null;
        let fromDisc = false;

        if (!handle) {
          discHit = raycastCircleDisc(e);
          if (discHit && this.pinnedHandle) {
            handle = this.pinnedHandle;
            fromDisc = true;
          }
        }

        if (!handle) {
          if (this.pinnedHandle && !this._drag) {
            this._pendingClearCheck = { x: e.clientX, y: e.clientY };
          }
          return;
        }

        this._lastInteractAt = performance.now();
        const startBounds = { ...(this.getBounds() || {}) };
        if (this.app.controls) this.app.controls.enabled = false;
        dom.style.cursor = 'grabbing';

        this.pinnedHandle = handle;
        this.parentGroup.updateMatrixWorld(true);
        const handleWorld = new THREE.Vector3();
        handle.group.getWorldPosition(handleWorld);

        this._drag = {
          handle,
          startBounds,
          lastBounds: startBounds,
          moved: false,
        };

        if (this.manipulator) {
          this.manipulator.setVisualScale(this.parentGroup.scale.x || 1.0);
          this.manipulator.setAnchorPosition(handleWorld);
          this.manipulator.setVisible(true);
          this.manipulator.beginDrag(e, discHit?.point || handleWorld, {
            fromDisc,
            popToCursor: fromDisc,
          });
        }

        e.stopImmediatePropagation();
        e.preventDefault();
      };

      const onPointerMove = (e) => {
        this._lastMouseClient = { x: e.clientX, y: e.clientY };

        if (this._drag && this.manipulator) {
          this._lastInteractAt = performance.now();
          this.manipulator.updateDrag(e);
          e.stopImmediatePropagation();
          return;
        }

        const hoverHandle = this._raycastHandles(e);
        const hoverDisc = (!hoverHandle && this.pinnedHandle) ? raycastCircleDisc(e) : null;
        const effectiveHover = hoverHandle || (hoverDisc ? this.pinnedHandle : null);

        if (effectiveHover !== this.hoveredHandle) {
          this.hoveredHandle = effectiveHover;
          dom.style.cursor = effectiveHover ? 'grab' : '';
        }

        if (this.manipulator) {
          const showTarget = this.pinnedHandle || this.hoveredHandle;
          if (showTarget) {
            this.parentGroup.updateMatrixWorld(true);
            const wp = new THREE.Vector3();
            showTarget.group.getWorldPosition(wp);
            this.manipulator.setVisualScale(this.parentGroup.scale.x || 1.0);
            this.manipulator.setAnchorPosition(wp);
            this.manipulator.setVisible(true);
          } else {
            this.manipulator.setVisible(false);
          }
        }
      };

      const onPointerUp = (e) => {
        if (this._pendingClearCheck) {
          const p = this._pendingClearCheck;
          this._pendingClearCheck = null;
          if (!this._drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) {
            if (!this._raycastHandles(e) && !raycastCircleDisc(e)) this.dismissPlane();
          }
        }

        if (!this._drag) return;
        this._lastInteractAt = performance.now();
        const d = this._drag;
        this._drag = null;

        if (this.app.controls) this.app.controls.enabled = true;
        dom.style.cursor = this.hoveredHandle ? 'grab' : '';

        const res = this.manipulator?.endDrag();
        if (d.moved || res?.moved) {
          this.onCommitBounds?.(d.lastBounds);
          this.refreshBounds();
        }

        if (this.mode === 'axisGesture') {
          this.pinnedHandle = null;
          if (!this.hoveredHandle) this.manipulator?.setVisible(false);
        }

        e.stopImmediatePropagation();
      };

      const onKeyDown = (e) => {
        if (e.key === 'Escape' && (this.pinnedHandle || this._drag)) {
          this.dismissPlane();
        }
      };

      dom.addEventListener('pointerdown', onPointerDown, true);
      window.addEventListener('pointermove', onPointerMove, true);
      window.addEventListener('pointerup', onPointerUp, true);
      window.addEventListener('keydown', onKeyDown);

      this._cleanupListeners = () => {
        dom.removeEventListener('pointerdown', onPointerDown, true);
        window.removeEventListener('pointermove', onPointerMove, true);
        window.removeEventListener('pointerup', onPointerUp, true);
        window.removeEventListener('keydown', onKeyDown);
        dom.style.cursor = '';
      };
    }

  update(dtSec = 0.016) {
      const cam = this.app?.camera;
      const now = performance.now();
      const fadeAlpha = this.mode === 'planeFlip' && this.manipulator?.planeFlipper
        ? this.manipulator.planeFlipper._fadeAlpha
        : 1.0;
      const activeAxisKey = this.mode === 'axisGesture'
        ? (this.manipulator?.axisGesture?._drag?.lockedAxis || null)
        : (this.manipulator?.planeFlipper?.activePlane || 'z');
      const activeCol = this.mode === 'axisGesture'
        ? (activeAxisKey ? this._axisLabels[activeAxisKey].colorHex : 0x0ea5e9)
        : ({ x: 0xff334b, y: 0x1ee87a, z: 0x2684ff }[activeAxisKey] || 0x0ea5e9);

      for (const h of this.handles) {
        const isActive = h === this.pinnedHandle;
        const isHovered = h === this.hoveredHandle;
        const targetS = this._drag?.handle === h ? 1.55 : (isActive ? 1.35 : (isHovered ? 1.28 : 1.0));
        const curS = h.visMesh.scale.x;
        h.visMesh.scale.setScalar(curS + (targetS - curS) * Math.min(1, dtSec * 14));

        h.visMat.emissiveIntensity = isActive ? 1.45 : (isHovered ? 1.15 : 0.45);
        h.visMat.emissive.setHex(isActive ? activeCol : 0x0ea5e9);

        if (cam && h.haloMesh) {
          h.haloMesh.quaternion.copy(cam.quaternion);
          if (this.parentGroup) {
            const invParent = this._tmpQuat || (this._tmpQuat = new this.THREE.Quaternion());
            this.parentGroup.getWorldQuaternion(invParent).invert();
            h.haloMesh.quaternion.premultiply(invParent);
          }
          const targetOp = isHovered || isActive ? (0.65 + 0.25 * Math.sin(now * 0.008)) * fadeAlpha : 0.0;
          h.haloMat.opacity += (targetOp - h.haloMat.opacity) * Math.min(1, dtSec * 14);
          h.haloMat.color.setHex(isActive ? activeCol : 0x38bdf8);
        }
      }

      if (this.manipulator) {
        if (this.parentGroup) {
          this.manipulator.setVisualScale(this.parentGroup.scale.x || 1.0);
        }
        this.manipulator.update(dtSec);
      }

      this._updateBadge();
    }

  _updateBadge() {
      if (!this._badgeEl) return;
      const targetHandle = this._drag?.handle || this.pinnedHandle || this.hoveredHandle;
      if (!targetHandle || !this.app?.camera || !this.app?.renderer) {
        this._badgeEl.style.display = 'none';
        return;
      }

      const rect = this.app.renderer.domElement.getBoundingClientRect();
      let sx, sy;
      if (this._drag && this._lastMouseClient) {
        sx = this._lastMouseClient.x - rect.left;
        sy = this._lastMouseClient.y - rect.top;
      } else {
        this.parentGroup.updateMatrixWorld(true);
        const wp = targetHandle.group.position.clone().applyMatrix4(this.parentGroup.matrixWorld);
        const proj = wp.project(this.app.camera);
        if (proj.z > 1) {
          this._badgeEl.style.display = 'none';
          return;
        }
        sx = (proj.x * 0.5 + 0.5) * rect.width;
        sy = (-proj.y * 0.5 + 0.5) * rect.height;
      }

      const customInfo = this.getReadoutLabel ? this.getReadoutLabel(this._drag?.lastBounds || this.getBounds()) : '';

      let dotColor = '#38bdf8';
      let title = 'Axis';
      let alpha = 1.0;

      if (this.mode === 'axisGesture') {
        const locked = this.manipulator?.axisGesture?._drag?.lockedAxis;
        if (locked) {
          dotColor = this._axisLabels[locked].colorCss;
          title = this._axisLabels[locked].label;
        } else {
          title = '3-Axis';
        }
      } else if (this.manipulator) {
        const wp = targetHandle.group.position.clone().applyMatrix4(this.parentGroup.matrixWorld);
        const activeAxis = (this.pinnedHandle === targetHandle || this._drag?.handle === targetHandle)
          ? this.manipulator.planeFlipper.activePlane
          : this.manipulator.frame.getEffectiveRankedPlanes(this.app.camera, wp)[0];
        const sp = this._planeLabels[activeAxis] || this._planeLabels.z;
        dotColor = sp.colorCss;
        title = sp.label + (this.manipulator.frame.preferredPlane === activeAxis ? '★' : '');
        alpha = this.manipulator.planeFlipper._fadeAlpha;
      }

      this._badgeEl.style.display = 'block';
      this._badgeEl.style.left = `${Math.max(8, Math.min(rect.width - 140, Math.round(sx)))}px`;
      this._badgeEl.style.top = `${Math.max(8, Math.min(rect.height - 46, Math.round(sy)))}px`;
      this._badgeEl.style.borderColor = dotColor;
      this._badgeEl.style.opacity = String(Math.max(0.15, alpha));
      this._badgeEl.innerHTML =
        `<span style="color:${dotColor}">● ${title}</span>` +
        (customInfo ? ` <span style="color:#e2e8f0">• ${customInfo}</span>` : '');
    }

  dispose() {
      if (this._cleanupListeners) {
        this._cleanupListeners();
        this._cleanupListeners = null;
      }
      if (this.manipulator) {
        this.manipulator.dispose();
        this.manipulator = null;
      }
      if (this._badgeEl && this._badgeEl.parentElement) {
        this._badgeEl.parentElement.removeChild(this._badgeEl);
      }
      this._badgeEl = null;
      if (this.root && this.root.parent) {
        this.root.parent.remove(this.root);
      }
      for (const d of this._disposables) {
        try { d.dispose(); } catch (e) {}
      }
      this._disposables = [];
      this.handles = [];
    }
  _setPreferredPlane(planeKey, cornerPosLocal) {
      this._preferredPlane = planeKey;
      this._preferredPlaneAt = performance.now();
      const cam = this.app?.camera;
      if (cam && this.parentGroup && cornerPosLocal) {
        this.parentGroup.updateMatrixWorld(true);
        const cw = cornerPosLocal.clone().applyMatrix4(this.parentGroup.matrixWorld);
        const vd = cw.sub(cam.position);
        this._preferredCamDir = vd.lengthSq() > 1e-8 ? vd.normalize() : null;
      } else {
        this._preferredCamDir = null;
      }
    }

  _isPreferredPlaneValid(cornerPosLocal) {
      if (!this._preferredPlane) return false;
      if ((performance.now() - this._preferredPlaneAt) > this.preferredPlaneDurationMs) {
        this._preferredPlane = null;
        this._preferredCamDir = null;
        return false;
      }
      const cam = this.app?.camera;
      if (cam && this.parentGroup && cornerPosLocal) {
        this.parentGroup.updateMatrixWorld(true);
        const cw = cornerPosLocal.clone().applyMatrix4(this.parentGroup.matrixWorld);
        const vd = cw.sub(cam.position);
        if (vd.lengthSq() > 1e-8) {
          vd.normalize();
          if (this._preferredCamDir && vd.dot(this._preferredCamDir) < 0.62) {
            this._preferredPlane = null;
            this._preferredCamDir = null;
            return false;
          }
          const nWorld = this._planeSpecs[this._preferredPlane].normal
            .clone()
            .transformDirection(this.parentGroup.matrixWorld)
            .normalize();
          if (Math.abs(nWorld.dot(vd)) < 0.16) {
            this._preferredPlane = null;
            this._preferredCamDir = null;
            return false;
          }
        }
      }
      return true;
    }

  getEffectiveRankedPlanes(cornerPosLocal) {
      const ranked = this.getRankedPlanesForCorner(cornerPosLocal);
      if (this._isPreferredPlaneValid(cornerPosLocal)) {
        return [this._preferredPlane, ...ranked.filter((k) => k !== this._preferredPlane)];
      }
      return ranked;
    }

  _initManipulator() {
      const THREE = this.THREE;
      const ManipCls = globalThis.AccuDrawManipulator;
      if (!ManipCls || !this.app?.scene) return;

      this.manipulator = new ManipCls(THREE, {
        scene: this.app.scene,
        camera: this.app.camera,
        domElement: this.app.renderer?.domElement,
        referenceObject: this.parentGroup,
        mode: this.mode,
        discRadius: 0.24,
        triadLength: 0.22,
        snapStep: 0.04,
        popToCursorOnDisc: true,
        onDragMove: (info) => {
          if (!this._drag || !this.parentGroup || !info?.worldPos) return;
          this.parentGroup.updateMatrixWorld(true);
          const targetLocal = this.parentGroup.worldToLocal(info.worldPos.clone());
          const d = this._drag;
          let nextDims;
          if (this.mode === 'axisGesture' && info.axisKey) {
            nextDims = this._applySymmetricBoundsFromCorner(d.startBounds, d.handle, targetLocal, info.axisKey);
          } else {
            const skipAxis = info.planeKey || this.manipulator?.planeFlipper?.activePlane;
            nextDims = this._applyBoundsExceptAxis(d.startBounds, d.handle, targetLocal, skipAxis);
          }
          d.lastBounds = nextDims;
          d.moved = true;
          this.refreshBounds(nextDims);
          this.onPreviewBounds?.(nextDims);
        },
        onIdleDismiss: () => {
          this.pinnedHandle = null;
          if (!this.hoveredHandle) {
            this.manipulator?.setVisible(false);
          }
        },
      });
      this.manipulator.setVisible(false);
    }

  _applyBoundsExceptAxis(sb, handle, targetLocal, lockedNormalAxis) {
      let minX = sb.minX, maxX = sb.maxX;
      let minY = sb.minY, maxY = sb.maxY;
      let minZ = sb.minZ, maxZ = sb.maxZ;

      if (lockedNormalAxis !== 'x') {
        const halfX = Math.max(this.minSpan.x * 0.5, Math.min(this.maxSpan.x * 0.5, handle.sx * targetLocal.x));
        minX = -halfX;
        maxX = halfX;
      }
      if (lockedNormalAxis !== 'z') {
        const halfZ = Math.max(this.minSpan.z * 0.5, Math.min(this.maxSpan.z * 0.5, handle.sz * targetLocal.z));
        minZ = -halfZ;
        maxZ = halfZ;
      }
      if (lockedNormalAxis !== 'y') {
        maxY = Math.max(minY + this.minSpan.y, Math.min(minY + this.maxSpan.y, targetLocal.y));
      }

      return {
        minX, maxX, minY, maxY, minZ, maxZ,
        dx: maxX - minX,
        dy: maxY - minY,
        dz: maxZ - minZ,
        cx: (minX + maxX) * 0.5,
        cy: (minY + maxY) * 0.5,
        cz: (minZ + maxZ) * 0.5,
      };
    }
}

globalThis.CornerBoxGizmo3D = CornerBoxGizmo3D;
if (typeof module !== 'undefined' && module.exports) module.exports = CornerBoxGizmo3D;