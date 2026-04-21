import { useRef, useEffect, useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Sphere, Html } from "@react-three/drei";
import * as THREE from "three";

const ELEMENT_COLORS = {
  H: "#e8e8e8", C: "#4a4a4a", N: "#4060e8",
  O: "#e84040", F: "#40cc40", S: "#e8c840", Cl: "#20c040",
};

// Module-level scratch objects — no per-frame allocations
const _plane     = new THREE.Plane();
const _worldPos  = new THREE.Vector3();
const _intersect = new THREE.Vector3();
const _ndc       = new THREE.Vector2();
const _camDir    = new THREE.Vector3();

/**
 * AtomMesh
 *
 * Renders a single atom sphere and handles pointer-drag in 3-D.
 * Drag projects onto a plane perpendicular to the camera so the atom
 * follows the cursor naturally regardless of viewing angle.
 *
 * Props:
 *   atom        — atom data object from the backend
 *   meshRef     — shared ref so Bond can read the world position
 *   onDragStart — () => void   called when drag begins
 *   onDragEnd   — (id, [x,y,z]) => void   called on pointer-up
 */
export default function AtomMesh({ atom, meshRef, onDragStart, onDragEnd, onHover }) {
  const internalRef = useRef();
  const ref = meshRef ?? internalRef;

  const { camera, raycaster, gl } = useThree();
  const dragging = useRef(false);

  // Keep callbacks in refs so the canvas listeners never go stale
  const onDragStartRef = useRef(onDragStart);
  const onDragEndRef   = useRef(onDragEnd);
  onDragStartRef.current = onDragStart;
  onDragEndRef.current   = onDragEnd;

  const radius = atom.atomic_radius ? atom.atomic_radius / 100 : 0.6;
  const color  = ELEMENT_COLORS[atom.element] ?? "#cccccc";

  // useLayoutEffect runs before the browser paints — no one-frame flash at origin.
  // Skipped while dragging so the mesh isn't snapped back mid-gesture.
  useLayoutEffect(() => {
    if (!dragging.current && ref.current) {
      ref.current.position.set(...atom.position);
    }
  }, [atom.position]);

  // Register pointer-move / pointer-up on the canvas once per mount.
  // These must be on the canvas (not the mesh) so dragging outside the
  // sphere doesn't drop the gesture.
  useEffect(() => {
    const canvas = gl.domElement;

    function onMove(e) {
      if (!dragging.current || !ref.current) return;
      const rect = canvas.getBoundingClientRect();
      _ndc.set(
        ((e.clientX - rect.left) / rect.width)  *  2 - 1,
        ((e.clientY - rect.top)  / rect.height) * -2 + 1,
      );
      raycaster.setFromCamera(_ndc, camera);
      if (raycaster.ray.intersectPlane(_plane, _intersect)) {
        ref.current.position.copy(_intersect);
      }
    }

    function onUp() {
      if (!dragging.current || !ref.current) return;
      dragging.current = false;
      canvas.style.cursor = "";
      const { x, y, z } = ref.current.position;
      onDragEndRef.current?.(atom.id, [x, y, z]);
    }

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup",   onUp);
    return () => {
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup",   onUp);
    };
  }, [gl, camera, raycaster, atom.id]);

  function handlePointerDown(e) {
    e.stopPropagation();
    dragging.current = true;

    // Build a drag plane: normal = camera view direction, passing through atom centre
    camera.getWorldDirection(_camDir);
    ref.current.getWorldPosition(_worldPos);
    _plane.setFromNormalAndCoplanarPoint(_camDir, _worldPos);

    gl.domElement.style.cursor = "grabbing";
    onDragStartRef.current?.();
  }

  return (
    <group ref={ref}>
      <Sphere
        args={[radius, 64, 64]}
        onPointerDown={handlePointerDown}
        onPointerOver={(e) => {
          if (dragging.current) return;
          e.stopPropagation();
          gl.domElement.style.cursor = "grab";
          onHover?.({ type: "atom", data: atom, x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          if (!dragging.current) onHover?.({ type: "atom", data: atom, x: e.clientX, y: e.clientY });
        }}
        onPointerOut={() => {
          if (!dragging.current) { gl.domElement.style.cursor = ""; onHover?.(null); }
        }}
      >
        <meshStandardMaterial
          color={color}
          roughness={0.35}
          metalness={0.15}
          envMapIntensity={0.8}
        />
      </Sphere>

      <Html center zIndexRange={[0, 0]} style={{ pointerEvents: "none" }}>
        <div style={{
          fontSize: 28, fontWeight: 800,
          color: "#fff",
          textShadow: "0 0 3px rgba(0,0,0,0.9), 0 0 6px rgba(0,0,0,0.6)",
          userSelect: "none", whiteSpace: "nowrap",
          fontFamily: "system-ui, sans-serif",
          letterSpacing: "0.03em",
        }}>
          {atom.id}
        </div>
      </Html>
    </group>
  );
}
