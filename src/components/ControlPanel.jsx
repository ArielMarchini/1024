import { useState } from "react";

const ELEMENT_PRESETS = {
  H:  { atomic_number: 1,  name: "Hydrogen", mass_number: 1,  atomic_mass: 1.008,   atomic_radius: 53,  electronegativity: 2.20, valence_electrons: 1, electron_config: "1s1" },
  C:  { atomic_number: 6,  name: "Carbon",   mass_number: 12, atomic_mass: 12.011,  atomic_radius: 77,  electronegativity: 2.55, valence_electrons: 4, electron_config: "1s2 2s2 2p2" },
  N:  { atomic_number: 7,  name: "Nitrogen", mass_number: 14, atomic_mass: 14.007,  atomic_radius: 75,  electronegativity: 3.04, valence_electrons: 5, electron_config: "1s2 2s2 2p3" },
  O:  { atomic_number: 8,  name: "Oxygen",   mass_number: 16, atomic_mass: 15.999,  atomic_radius: 73,  electronegativity: 3.44, valence_electrons: 6, electron_config: "1s2 2s2 2p4" },
  F:  { atomic_number: 9,  name: "Fluorine", mass_number: 19, atomic_mass: 18.998,  atomic_radius: 64,  electronegativity: 3.98, valence_electrons: 7, electron_config: "1s2 2s2 2p5" },
  S:  { atomic_number: 16, name: "Sulfur",   mass_number: 32, atomic_mass: 32.06,   atomic_radius: 103, electronegativity: 2.58, valence_electrons: 6, electron_config: "[Ne] 3s2 3p4" },
  Cl: { atomic_number: 17, name: "Chlorine", mass_number: 35, atomic_mass: 35.45,   atomic_radius: 99,  electronegativity: 3.16, valence_electrons: 7, electron_config: "[Ne] 3s2 3p5" },
};

const ELEMENT_COLORS = {
  H: "#888", C: "#4a4a4a", N: "#4060e8", O: "#e84040", F: "#40cc40", S: "#e8c840", Cl: "#20c040",
};

const panel = {
  position: "fixed", top: 16, right: 16, width: 260,
  background: "rgba(255,255,255,0.93)", borderRadius: 12,
  boxShadow: "0 4px 24px rgba(0,0,0,0.15)", padding: 16,
  fontFamily: "system-ui, sans-serif", fontSize: 13, zIndex: 100,
  maxHeight: "90vh", overflowY: "auto",
};
const section  = { marginBottom: 16 };
const label    = { fontWeight: 600, marginBottom: 6, display: "block", color: "#333" };
const row      = { display: "flex", gap: 6, marginBottom: 6 };
const input    = { flex: 1, padding: "4px 6px", border: "1px solid #ccc", borderRadius: 6, fontSize: 12 };
const btn      = (color = "#2563eb") => ({
  padding: "5px 10px", background: color, color: "#fff",
  border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600,
});
const atomTag  = (symbol) => ({
  display: "inline-block", padding: "2px 8px", borderRadius: 12,
  background: ELEMENT_COLORS[symbol] ?? "#999", color: "#fff",
  fontSize: 11, fontWeight: 700, marginRight: 4,
});
const listItem = { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 };

export default function ControlPanel({ atoms, bonds, onAddAtom, onRemoveAtom, onAddBond, onRemoveBond, onLoadPreset, onReset }) {
  const [symbol, setSymbol] = useState("C");
  const [pos,    setPos]    = useState({ x: "0", y: "0", z: "0" });
  const [bondA,     setBondA]     = useState("");
  const [bondB,     setBondB]     = useState("");
  const [bondOrder, setBondOrder] = useState(1);
  const [err,       setErr]       = useState("");

  async function handleAddAtom() {
    const preset = ELEMENT_PRESETS[symbol];
    if (!preset) return;
    try {
      await onAddAtom({ ...preset, symbol, x: +pos.x, y: +pos.y, z: +pos.z });
      setErr("");
    } catch (e) { setErr(e.message); }
  }

  async function handleAddBond() {
    if (!bondA || !bondB || bondA === bondB) return;
    try {
      await onAddBond(bondA, bondB, bondOrder);
      setBondA(""); setBondB(""); setErr("");
    } catch (e) { setErr(e.message); }
  }

  return (
    <div style={panel}>
      <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12, color: "#111" }}>
        Atom Controls
      </div>

      {/* ── Presets ── */}
      <div style={section}>
        <span style={label}>Presets</span>
        <div style={row}>
          <button style={btn("#059669")} onClick={() => onLoadPreset("methane")}>CH₄ Methane</button>
          <button style={btn("#dc2626")} onClick={onReset}>Reset</button>
        </div>
      </div>

      {/* ── Add Atom ── */}
      <div style={section}>
        <span style={label}>Add Atom</span>
        <div style={row}>
          <select value={symbol} onChange={e => setSymbol(e.target.value)} style={input}>
            {Object.keys(ELEMENT_PRESETS).map(s => (
              <option key={s} value={s}>{s} — {ELEMENT_PRESETS[s].name}</option>
            ))}
          </select>
        </div>
        <div style={row}>
          {["x","y","z"].map(axis => (
            <input
              key={axis} style={input} type="number" step="0.1"
              placeholder={axis.toUpperCase()}
              value={pos[axis]}
              onChange={e => setPos(p => ({ ...p, [axis]: e.target.value }))}
            />
          ))}
        </div>
        <button style={{ ...btn(), width: "100%" }} onClick={handleAddAtom}>+ Add Atom</button>
      </div>

      {/* ── Add Bond ── */}
      <div style={section}>
        <span style={label}>Add Bond</span>
        <div style={row}>
          {[bondA, bondB].map((val, i) => (
            <select key={i} value={val} onChange={e => i === 0 ? setBondA(e.target.value) : setBondB(e.target.value)} style={input}>
              <option value="">Atom {i + 1}</option>
              {atoms.map(a => <option key={a.id} value={a.id}>{a.id} ({a.element})</option>)}
            </select>
          ))}
        </div>
        <div style={row}>
          {[1, 2, 3, 4].map(n => (
            <button
              key={n}
              onClick={() => setBondOrder(n)}
              style={{
                flex: 1, padding: "4px 0", border: "2px solid",
                borderColor: bondOrder === n ? "#7c3aed" : "#ccc",
                borderRadius: 6, cursor: "pointer", fontSize: 13, fontWeight: 700,
                background: bondOrder === n ? "#ede9fe" : "#fff",
                color: bondOrder === n ? "#7c3aed" : "#666",
              }}
            >
              {"—=≡⊞"[n - 1]}
            </button>
          ))}
        </div>
        <button style={{ ...btn("#7c3aed"), width: "100%" }} onClick={handleAddBond}>
          + Add {["Single","Double","Triple","Quadruple"][bondOrder - 1]} Bond
        </button>
      </div>

      {/* ── Atom List ── */}
      {atoms.length > 0 && (
        <div style={section}>
          <span style={label}>Atoms ({atoms.length})</span>
          {atoms.map(a => (
            <div key={a.id} style={listItem}>
              <span>
                <span style={atomTag(a.element)}>{a.element}</span>
                <span style={{ color: "#555" }}>{a.id}</span>
                <span style={{ color: "#999", marginLeft: 4 }}>
                  [{a.position.map(v => v.toFixed(1)).join(", ")}]
                </span>
              </span>
              <button
                style={{ ...btn("#ef4444"), padding: "2px 7px" }}
                onClick={() => onRemoveAtom(a.id)}
              >✕</button>
            </div>
          ))}
        </div>
      )}

      {/* ── Bond List ── */}
      {bonds.length > 0 && (
        <div style={section}>
          <span style={label}>Bonds ({bonds.length})</span>
          {bonds.map((b, i) => (
            <div key={i} style={listItem}>
              <span style={{ color: "#555" }}>
                {b.from} {"—=≡⊞"[(b.order ?? 1) - 1]} {b.to}
                <span style={{ color: "#aaa", fontSize: 10, marginLeft: 4 }}>
                  ({["single","double","triple","quadruple"][(b.order ?? 1) - 1]})
                </span>
              </span>
              <button
                style={{ ...btn("#ef4444"), padding: "2px 7px" }}
                onClick={() => onRemoveBond(b.from, b.to)}
              >✕</button>
            </div>
          ))}
        </div>
      )}

      {err && <div style={{ color: "#dc2626", fontSize: 11, marginTop: 4 }}>{err}</div>}
    </div>
  );
}
