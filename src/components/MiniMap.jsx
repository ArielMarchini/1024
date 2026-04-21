import { useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const _sph = new THREE.Spherical();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

// wrapper=132  sphere=110  center=66  radius=55  arrow=20 (half=10)
// straight: center sits exactly on circle edge
// diagonal: 45° → offset = 55*cos45 ≈ 39 → corner pos = 66-39-10 = 17
const ARROW_CFG = {
  up:        { symbol: "▲", style: { top: 1,   left: "50%", transform: "translateX(-50%)" } },
  down:      { symbol: "▼", style: { bottom: 1, left: "50%", transform: "translateX(-50%)" } },
  left:      { symbol: "◀", style: { left: 1,  top:  "50%", transform: "translateY(-50%)" } },
  right:     { symbol: "▶", style: { right: 1, top:  "50%", transform: "translateY(-50%)" } },
  upleft:    { symbol: "◤", style: { top: 17,    left: 17  } },
  upright:   { symbol: "◥", style: { top: 17,    right: 17 } },
  downleft:  { symbol: "◣", style: { bottom: 17, left: 17  } },
  downright: { symbol: "◢", style: { bottom: 17, right: 17 } },
};

const ARROW_STEP = 0.08;

// ── Camera marker ─────────────────────────────────────────────────────────────
function Marker({ cameraStateRef }) {
  const ref = useRef();
  useFrame(() => {
    if (!ref.current || !cameraStateRef.current) return;
    const { theta, phi } = cameraStateRef.current;
    _sph.set(1.05, phi, theta);
    ref.current.position.setFromSpherical(_sph);
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.13, 16, 16]} />
      <meshBasicMaterial color="#f97316" />
    </mesh>
  );
}

// ── Lat/lon rings ─────────────────────────────────────────────────────────────
function GridRings() {
  const rings = [];
  [30, 60, 90, 120, 150].forEach((deg, i) => {
    const phi = (deg * Math.PI) / 180;
    const r = Math.sin(phi), y = Math.cos(phi);
    const pts = [];
    for (let j = 0; j <= 64; j++) {
      const t = (j / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(r * Math.cos(t), y, r * Math.sin(t)));
    }
    rings.push(<line key={`lat-${i}`}>
      <bufferGeometry setFromPoints={pts} />
      <lineBasicMaterial color="#aaaaaa" transparent opacity={0.4} />
    </line>);
  });
  [0, 60, 120].forEach((deg, i) => {
    const pts = [];
    for (let j = 0; j <= 64; j++) {
      const phi = (j / 64) * Math.PI;
      pts.push(new THREE.Vector3(
        Math.sin(phi) * Math.cos((deg * Math.PI) / 180),
        Math.cos(phi),
        Math.sin(phi) * Math.sin((deg * Math.PI) / 180),
      ));
    }
    rings.push(<line key={`lon-${i}`}>
      <bufferGeometry setFromPoints={pts} />
      <lineBasicMaterial color="#aaaaaa" transparent opacity={0.4} />
    </line>);
  });
  return <>{rings}</>;
}

// ── Inner scene ───────────────────────────────────────────────────────────────
function MiniScene({ cameraStateRef, onNavigate, dragging }) {
  const { camera, gl } = useThree();
  const sphereRef = useRef();

  camera.position.set(0, 0.6, 2.5);
  camera.lookAt(0, 0, 0);

  function navigate(e) {
    if (!sphereRef.current) return;
    const rect = gl.domElement.getBoundingClientRect();
    _ndc.set(
      ((e.clientX - rect.left) / rect.width)  *  2 - 1,
      -((e.clientY - rect.top) / rect.height) *  2 + 1,
    );
    _raycaster.setFromCamera(_ndc, camera);
    const hits = _raycaster.intersectObject(sphereRef.current);
    if (!hits.length) return;
    const pt = hits[0].point.clone().normalize();
    _sph.setFromCartesianCoords(pt.x, pt.y, pt.z);
    onNavigate(_sph.theta, _sph.phi);
  }

  return (
    <>
      <ambientLight intensity={1.2} />
      <mesh ref={sphereRef}
        onPointerDown={e => { e.stopPropagation(); dragging.current = true; navigate(e); }}
        onPointerMove={e => { if (dragging.current) navigate(e); }}
        onPointerUp={() => { dragging.current = false; }}
      >
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial color="#d0d8e8" transparent opacity={0.18} side={THREE.DoubleSide} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.001, 16, 16]} />
        <meshBasicMaterial color="#9aaabb" wireframe transparent opacity={0.3} />
      </mesh>
      <GridRings />
      <mesh>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshBasicMaterial color="#6366f1" />
      </mesh>
      <Marker cameraStateRef={cameraStateRef} />
    </>
  );
}

// ── Arrow button ──────────────────────────────────────────────────────────────
function ArrowBtn({ dir, onNavigate, cameraStateRef }) {
  const intervalRef = useRef(null);
  const { symbol, style } = ARROW_CFG[dir];

  function step() {
    const state = cameraStateRef.current;
    if (!state) return;
    let { theta, phi } = state;
    if (dir === "left"  || dir === "upleft"   || dir === "downleft")  theta -= ARROW_STEP;
    if (dir === "right" || dir === "upright"  || dir === "downright") theta += ARROW_STEP;
    if (dir === "up"    || dir === "upleft"   || dir === "upright")   phi = Math.max(0.08, phi - ARROW_STEP);
    if (dir === "down"  || dir === "downleft" || dir === "downright") phi = Math.min(Math.PI - 0.08, phi + ARROW_STEP);
    onNavigate(theta, phi);
  }

  function start(e) { e.stopPropagation(); step(); intervalRef.current = setInterval(step, 80); }
  function stop(e)  { e?.stopPropagation(); clearInterval(intervalRef.current); }

  return (
    <div
      onMouseDown={start} onMouseUp={stop} onMouseLeave={stop}
      onTouchStart={start} onTouchEnd={stop}
      style={{
        position: "absolute", ...style,
        width: 20, height: 20,
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "rgba(255,255,255,0.78)",
        backdropFilter: "blur(4px)",
        borderRadius: "50%",
        cursor: "pointer",
        fontSize: 8,
        color: "#445",
        boxShadow: "0 1px 4px rgba(0,0,0,0.18)",
        userSelect: "none",
        border: "1px solid rgba(140,160,200,0.4)",
        zIndex: 10,
      }}
    >
      {symbol}
    </div>
  );
}

// ── Public component ──────────────────────────────────────────────────────────
export default function MiniMap({ cameraStateRef, onNavigate }) {
  const dragging = useRef(false);

  return (
    <div style={{ position: "relative", width: 132, height: 132 }}>
      {Object.keys(ARROW_CFG).map(dir => (
        <ArrowBtn key={dir} dir={dir} onNavigate={onNavigate} cameraStateRef={cameraStateRef} />
      ))}

      {/* Sphere canvas — centred inside the wrapper */}
      <div style={{
        position: "absolute",
        top: "50%", left: "50%",
        transform: "translate(-50%, -50%)",
        width: 110, height: 110,
        borderRadius: "50%",
        overflow: "hidden",
        background: "rgba(240,244,255,0.82)",
        backdropFilter: "blur(6px)",
        boxShadow: "0 2px 12px rgba(0,0,0,0.15)",
        cursor: "crosshair",
        border: "1.5px solid rgba(150,170,210,0.4)",
      }}>
        <Canvas camera={{ fov: 45 }} style={{ width: "100%", height: "100%" }}>
          <MiniScene cameraStateRef={cameraStateRef} onNavigate={onNavigate} dragging={dragging} />
        </Canvas>
        <div style={{
          position: "absolute", bottom: 6, left: 0, right: 0,
          textAlign: "center", fontSize: 9, color: "#778", pointerEvents: "none",
          fontFamily: "system-ui, sans-serif", letterSpacing: "0.03em",
        }}>
          orbit view
        </div>
      </div>
    </div>
  );
}
