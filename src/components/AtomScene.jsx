import { useRef, useState, useCallback } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";
import { useThree, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import AtomMesh from "./AtomMesh";
import Bond from "./Bond";
import ControlPanel from "./ControlPanel";
import Tooltip from "./Tooltip";
import MiniMap from "./MiniMap";
import EnvironmentPanel from "./EnvironmentPanel";
import { useMolecule } from "../hooks/useMolecule";
import { api } from "../api/client";

// Default camera position [0, 2, 8] → distance ≈ 8.246
const DEFAULT_CAMERA_DIST = Math.sqrt(0 + 4 + 64);

const _sphSync = new THREE.Spherical();

// Nice round Å values for the scale bar label
const NICE_ANG = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
const TARGET_PX = 80;
const HALF_FOV_TAN = Math.tan((50 / 2) * (Math.PI / 180));

function ScaleBar({ barRef, labelRef }) {
  const { camera } = useThree();
  useFrame(() => {
    if (!barRef.current || !labelRef.current) return;
    const dist = camera.position.length();
    const worldPerPx = (2 * dist * HALF_FOV_TAN) / window.innerHeight;
    const rawAng = TARGET_PX * worldPerPx;
    let nice = NICE_ANG[0];
    for (const n of NICE_ANG) { if (n <= rawAng) nice = n; else break; }
    barRef.current.style.width = `${Math.round(nice / worldPerPx)}px`;
    labelRef.current.textContent = nice >= 1 ? `${nice} Å` : `${nice} Å`;
  });
  return null;
}


function CameraSync({ cameraStateRef }) {
  const { camera } = useThree();
  useFrame(() => {
    _sphSync.setFromCartesianCoords(camera.position.x, camera.position.y, camera.position.z);
    cameraStateRef.current = { theta: _sphSync.theta, phi: _sphSync.phi, radius: _sphSync.radius };
  });
  return null;
}

function ZoomTracker({ domRef }) {
  const { camera } = useThree();
  useFrame(() => {
    if (!domRef.current) return;
    const dist = camera.position.length();
    const pct  = Math.round((DEFAULT_CAMERA_DIST / dist) * 100);
    domRef.current.textContent = `${pct}%`;
  });
  return null;
}

function MoleculeGraph({ atoms, bonds, onDragStart, onDragEnd, onHover }) {
  const atomRefs = useRef({});

  const currentIds = new Set(atoms.map(a => a.id));
  atoms.forEach(a => {
    if (!atomRefs.current[a.id]) atomRefs.current[a.id] = { current: null };
  });
  Object.keys(atomRefs.current).forEach(id => {
    if (!currentIds.has(id)) delete atomRefs.current[id];
  });

  return (
    <group>
      {atoms.map(atom => (
        <AtomMesh
          key={atom.id}
          atom={atom}
          meshRef={atomRefs.current[atom.id]}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onHover={onHover}
        />
      ))}
      {bonds.map((bond, i) => {
        const fromRef = atomRefs.current[bond.from];
        const toRef   = atomRefs.current[bond.to];
        if (!fromRef || !toRef) return null;
        const bondData = {
          ...bond,
          from_id: bond.from, to_id: bond.to,
          from_element: atoms.find(a => a.id === bond.from)?.element,
          to_element:   atoms.find(a => a.id === bond.to)?.element,
        };
        return <Bond key={`${bond.from}-${bond.to}-${i}`} fromRef={fromRef} toRef={toRef} order={bond.order ?? 1} bondData={bondData} onHover={onHover} />;
      })}
    </group>
  );
}

export default function AtomScene() {
  const {
    atoms, bonds, loading, error,
    addAtom, removeAtom, addBond, removeBond, loadPreset, reset,
    pausePolling, resumePolling,
  } = useMolecule();

  const orbitRef       = useRef();
  const zoomRef        = useRef();
  const scaleBarRef    = useRef();
  const scaleLabelRef  = useRef();
  const cameraStateRef = useRef({ theta: 0, phi: Math.PI / 2, radius: DEFAULT_CAMERA_DIST });
  const [isDragging, setIsDragging] = useState(false);
  const [tooltip,    setTooltip]    = useState(null);

  const handleHover = useCallback((item) => {
    if (isDragging) return;
    setTooltip(item);
  }, [isDragging]);

  function handleDragStart() {
    pausePolling();
    setTooltip(null);
    setIsDragging(true);
    if (orbitRef.current) orbitRef.current.enabled = false;
  }

  function handleZoom(factor) {
    if (!orbitRef.current) return;
    const cam = orbitRef.current.object;
    const next = Math.max(3, Math.min(500, cam.position.length() * factor));
    cam.position.setLength(next);
    orbitRef.current.update();
  }

  function handleNavigate(theta, phi) {
    if (!orbitRef.current) return;
    const cam = orbitRef.current.object;
    const radius = _sphSync.setFromCartesianCoords(cam.position.x, cam.position.y, cam.position.z).radius;
    _sphSync.set(radius, phi, theta);
    cam.position.setFromSpherical(_sphSync);
    cam.lookAt(0, 0, 0);
    orbitRef.current.update();
  }

  async function handleDragEnd(atomId, position) {
    if (orbitRef.current) orbitRef.current.enabled = true;
    setIsDragging(false);
    await api.updateAtom(atomId, { x: position[0], y: position[1], z: position[2] });
    resumePolling();                         // resumes + triggers immediate refresh
  }

  return (
    <>
      <Canvas
        camera={{ position: [0, 2, 8], fov: 50 }}
        style={{ background: "#f0f0f0", width: "100vw", height: "100vh" }}
      >
        <ambientLight intensity={0.4} />
        <pointLight position={[10, 10, 10]}  intensity={1.8} color="#ffffff" />
        <pointLight position={[-8, -6, -4]}  intensity={0.6} color="#4080ff" />
        <Environment preset="night" />

        {!loading && !error && (
          <MoleculeGraph
            atoms={atoms}
            bonds={bonds}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onHover={handleHover}
          />
        )}

        <ZoomTracker domRef={zoomRef} />
        <CameraSync cameraStateRef={cameraStateRef} />
        <ScaleBar barRef={scaleBarRef} labelRef={scaleLabelRef} />

        <OrbitControls
          ref={orbitRef}
          enablePan={false}
          minDistance={3}
          maxDistance={500}
        />
      </Canvas>

      <Tooltip item={tooltip} />

      {/* Bottom-left cluster: minimap + zoom panel, centred together */}
      <div style={{
        position: "fixed", bottom: 16, left: 16,
        display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
      }}>
        <MiniMap cameraStateRef={cameraStateRef} onNavigate={handleNavigate} />

        {/* Zoom panel */}
        <div style={{
          width: 132,
          background: "rgba(255,255,255,0.88)", backdropFilter: "blur(6px)",
          borderRadius: 8, padding: "5px 10px",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
          boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
          fontFamily: "system-ui, sans-serif", fontSize: 12, color: "#444",
          userSelect: "none",
          boxSizing: "border-box",
        }}>
          <button onClick={() => handleZoom(1.25)} style={{
            border: "none", background: "none", cursor: "pointer",
            fontSize: 15, color: "#556", lineHeight: 1, padding: "0 2px",
          }} title="Zoom out">−</button>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#888" strokeWidth="2.5" style={{ pointerEvents: "none" }}>
            <circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="22" y2="22"/>
            <line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>
          </svg>
          <span ref={zoomRef} style={{ fontWeight: 700, minWidth: 36, textAlign: "center" }}>100%</span>
          <button onClick={() => handleZoom(0.8)} style={{
            border: "none", background: "none", cursor: "pointer",
            fontSize: 15, color: "#556", lineHeight: 1, padding: "0 2px",
          }} title="Zoom in">+</button>
        </div>

        {/* Scale bar */}
        <div style={{
          width: 132, display: "flex", flexDirection: "column", alignItems: "center",
          gap: 3, pointerEvents: "none", userSelect: "none",
        }}>
          <div style={{ position: "relative", height: 10, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
            <div
              ref={scaleBarRef}
              style={{
                height: 3,
                background: "#445",
                borderLeft:  "2px solid #445",
                borderRight: "2px solid #445",
                borderTop:   "2px solid #445",
                borderRadius: "1px 1px 0 0",
                minWidth: 10, maxWidth: 132,
                transition: "width 0.15s",
              }}
            />
          </div>
          <span ref={scaleLabelRef} style={{
            fontFamily: "system-ui, sans-serif", fontSize: 10,
            color: "#556", fontWeight: 600, letterSpacing: "0.02em",
          }}>
            1 Å
          </span>
        </div>
      </div>

      <EnvironmentPanel />

      <ControlPanel
        atoms={atoms}
        bonds={bonds}
        onAddAtom={addAtom}
        onRemoveAtom={removeAtom}
        onAddBond={addBond}
        onRemoveBond={removeBond}
        onLoadPreset={loadPreset}
        onReset={reset}
      />

      {loading && (
        <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", fontSize: 14, color: "#666" }}>
          Connecting to server…
        </div>
      )}
      {error && (
        <div style={{ position: "fixed", bottom: 16, left: "50%", transform: "translateX(-50%)", background: "#fee2e2", color: "#dc2626", padding: "8px 16px", borderRadius: 8, fontSize: 13 }}>
          ⚠ {error}
        </div>
      )}
    </>
  );
}
