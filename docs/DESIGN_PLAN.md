# Pleasure & Pain Machine — 3D Architecture & Interaction Roadmap

This document records the planned hardware, visual, and 3D interaction upgrades for the **Pleasure & Pain** neural machine so all design decisions live directly inside the repository.

---

## 1. AccuDraw Unification: Shared Direct-3D Manipulation & IK
**Status:** Extracted to `Library/AccuDrawManipulator.js` & wired into `CornerBoxGizmo3D` and `Human/RotationGizmo`

All interactive 3D manipulation mechanisms now live in **`Library/AccuDrawManipulator.js`** (registered as the `'manipulator'` slice in `Library/CadModules.js`) so `accuCad`, `PleasureAndPain`, `human`, and `Workshop` all share one implementation:

### Mechanism 1: Corner Plane-Flipper (`PlaneFlipper3D` — `mode: 'planeFlip'`)
- **Object-Relative Frame (`RelativeFrame3D`):** Ranks the 3 local planes (`X` Red YZ, `Y` Green XZ, `Z` Blue XY) relative to a `referenceObject` (e.g., `machineRoot`, `thorax`, `pelvis`, or workbench) by `|dot(axisNormalWorld, viewRayToPoint)|`.
- **Sticky Primary Plane on Click-Swap:** Clicking a corner/disc without dragging swaps to the secondary plane and promotes it to primary (`★`) for 28 seconds (refreshed on active drags; cleared on >50° camera orbit or edge-on view).
- **Circle-Wide Grab + Pop-to-Cursor (Grid-Snap Safe):** The entire visible circle (`1.32×R`) is an interactive hit target. When discrete grid snapping pulls the corner away from the cursor on release, clicking & dragging anywhere on the visible circle grabs the corner and pops it cleanly to the cursor on the active plane instead of falling through to camera orbit.

### Mechanism 2: Smart Axis Gesture (`AxisGesture3D` — `mode: 'axisGesture'`)
- **Screen-Vector Axis Inference:** Projects local `X, Y, Z` onto screen space, evaluates a timed `220ms` mouse-stroke window (with pause-to-reanchor `>135ms` and anti-jitter hysteresis), and computes exact 3D ray-to-line movement along the inferred axis.

### Mechanism 3: 3D Rotation Dial (`Dial3D` — `mode: 'dial'`) & Turntable
- **Direct Drag-to-Rotate Ring:** Circular degree dial (`15°` ticks + sweep arc + `Shift` `15°` snapping) usable on `SteampunkPedestal3D`, `Workshop` chairs, or hinged joints.

### Mechanism 4: Context-Sensitive Hints & Two-Bone IK (`AccuDrawContextHints` + `TwoBoneIKSolver3D`)
- **Free Generic Behavior + Tool Hints:** Any `Object3D` can attach `AccuDrawManipulator.attach(threeCtx, target, hints)` or provide `userData.accuDrawHints` (`allowedPlanes`, `snapStep`, `clampFn`, `kinematics: { type: 'twoBoneIK' }`).
- **2-Bone IK:** Dragging Human hands/feet (or Workshop's Luxo lamp shade) bends the two parent joints smoothly using Law-of-Cosines + anatomical pole hints + dual-branch `'ZXY'` Euler extraction.

---

## 2. Steampunk / Cyberpunk Rotating Base & Pedestal (`SteampunkPedestal3D`)
**Status:** Implemented (`PleasureAndPain/src/SteampunkPedestal3D.js`)

- **Design Language:** Smooth 64-segment `LatheGeometry` housings, turned brass collars, brushed gunmetal body, copper induction pipes, and 6 glowing vacuum tubes around the plinth.
- **Coupled Turntable Rotation:** Fixed floor plinth + rotating upper turntable carriage synced to `machineRoot.rotation.y` with 24 machined brass flywheel lugs and front auto-spin dome switch.

---

## 3. Lowered Bio-Plasma Reservoirs (`FluidReservoirs.js`) & Dual Conduits
**Status:** Implemented

- Left (Pleasure emerald green) and right (Pain pure blood-crimson) bubbling glass tanks mounted low on side outriggers of the rotating turntable carriage, with dual parallel conduit tubes on all external buttons and bulbs.