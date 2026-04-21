import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Cylinder } from "@react-three/drei";
import * as THREE from "three";

// ── Cylinder offset layout per bond order ────────────────────────────────────
// Each entry is [a, b] meaning: position = midpoint + a·perp1 + b·perp2
// perp1/perp2 are vectors perpendicular to the bond axis.
const S = 0.18;
const OFFSETS = {
  1: [[0, 0]],
  2: [[-S * 0.6, 0], [S * 0.6, 0]],
  3: [[0, 0], [-S, 0], [S, 0]],
  4: [[-S * 0.6, -S * 0.6], [S * 0.6, -S * 0.6], [-S * 0.6, S * 0.6], [S * 0.6, S * 0.6]],
};

// ── Module-level scratch vectors — no per-frame allocations ──────────────────
const _start  = new THREE.Vector3();
const _end    = new THREE.Vector3();
const _mid    = new THREE.Vector3();
const _dir    = new THREE.Vector3();
const _yAxis  = new THREE.Vector3(0, 1, 0);
const _xAxis  = new THREE.Vector3(1, 0, 0);
const _perp1  = new THREE.Vector3();
const _perp2  = new THREE.Vector3();
const _quat   = new THREE.Quaternion();
const _offset = new THREE.Vector3();

/**
 * Bond
 *
 * Renders 1–4 cylinders between two atom refs, correctly offset so that
 * double/triple/quadruple bonds look like their chemical notation.
 *
 * The perpendicular offset plane is derived from the bond direction each
 * frame, so bonds update correctly as atoms are dragged.
 *
 * @param {React.Ref} fromRef
 * @param {React.Ref} toRef
 * @param {1|2|3|4}   order    Bond order (default 1)
 * @param {string}    color
 */
export default function Bond({ fromRef, toRef, order = 1, color = "#888888", bondData, onHover }) {
  const clampedOrder = Math.min(Math.max(Math.round(order), 1), 4);
  const offsets      = OFFSETS[clampedOrder];

  // One ref per cylinder — stored in a plain array inside a useRef so they
  // persist across renders without triggering re-renders themselves.
  const cylRefs = useRef(offsets.map(() => ({ current: null })));
  // Grow the array if order ever increases (e.g. bond upgraded)
  while (cylRefs.current.length < offsets.length) {
    cylRefs.current.push({ current: null });
  }

  // Cylinder radius shrinks slightly for multi-bonds so they stay visually clean
  const radius = clampedOrder === 1 ? 0.12 : 0.085;

  useFrame(() => {
    if (!fromRef?.current || !toRef?.current) return;

    // 1. World positions
    fromRef.current.getWorldPosition(_start);
    toRef.current.getWorldPosition(_end);

    // 2. Bond direction, length, midpoint
    _dir.subVectors(_end, _start);
    const length = _dir.length();
    if (length < 1e-6) return;
    _dir.normalize();
    _mid.addVectors(_start, _end).multiplyScalar(0.5);

    // 3. Quaternion — align default Y-axis of cylinder to bond direction
    if (_dir.dot(_yAxis) < -0.9999) {
      _quat.set(1, 0, 0, 0); // degenerate case: bond points straight down
    } else {
      _quat.setFromUnitVectors(_yAxis, _dir);
    }

    // 4. Two perpendicular axes for multi-bond offsets
    //    Use whichever reference vector is least parallel to bondDir
    const refVec = Math.abs(_dir.dot(_yAxis)) < 0.9 ? _yAxis : _xAxis;
    _perp1.crossVectors(_dir, refVec).normalize();
    _perp2.crossVectors(_dir, _perp1).normalize();

    // 5. Update each cylinder
    offsets.forEach(([a, b], i) => {
      const cyl = cylRefs.current[i]?.current;
      if (!cyl) return;

      // Position = bond midpoint shifted by the offset in the perp plane
      _offset.set(0, 0, 0)
        .addScaledVector(_perp1, a)
        .addScaledVector(_perp2, b);
      cyl.position.copy(_mid).add(_offset);

      cyl.quaternion.copy(_quat);
      cyl.scale.set(1, length, 1);
    });
  });

  return (
    <>
      {offsets.map((_, i) => (
        <Cylinder
          key={i}
          ref={cylRefs.current[i]}
          args={[radius, radius, 1, 24]}
          onPointerOver={(e) => { e.stopPropagation(); onHover?.({ type: "bond", data: bondData, x: e.clientX, y: e.clientY }); }}
          onPointerMove={(e) => { onHover?.({ type: "bond", data: bondData, x: e.clientX, y: e.clientY }); }}
          onPointerOut={() => onHover?.(null)}
        >
          <meshStandardMaterial color={color} roughness={0.45} metalness={0.1} />
        </Cylinder>
      ))}
    </>
  );
}
