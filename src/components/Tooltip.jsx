const ELEMENT_COLORS = {
  H: "#888", C: "#4a4a4a", N: "#4060e8", O: "#e84040",
  F: "#40cc40", S: "#e8c840", Cl: "#20c040",
};

const ORDER_SYMBOL = { 1: "—", 2: "═", 3: "≡", 4: "⊞" };

function Row({ label, value, accent }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 3 }}>
      <span style={{ color: "#999", fontSize: 11 }}>{label}</span>
      <span style={{ color: accent ?? "#111", fontSize: 11, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function Divider() {
  return <div style={{ height: 1, background: "#e8e8e8", margin: "6px 0" }} />;
}

function LengthBar({ current, ideal }) {
  if (!ideal) return null;
  const pct   = Math.min((current / (ideal * 1.5)) * 100, 100);
  const idealPct = Math.min((ideal  / (ideal * 1.5)) * 100, 100);
  const stretched  = current > ideal + 0.1;
  const compressed = current < ideal - 0.1;
  const barColor   = stretched ? "#f59e0b" : compressed ? "#3b82f6" : "#22c55e";
  return (
    <div style={{ margin: "4px 0 6px" }}>
      <div style={{ position: "relative", height: 6, background: "#e8e8e8", borderRadius: 3 }}>
        <div style={{ position: "absolute", left: 0, width: `${pct}%`, height: "100%", background: barColor, borderRadius: 3, transition: "width 0.2s" }} />
        <div style={{ position: "absolute", left: `${idealPct}%`, top: -2, width: 2, height: 10, background: "#555", borderRadius: 1 }} title="ideal" />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 2 }}>
        <span style={{ fontSize: 9, color: "#aaa" }}>0</span>
        <span style={{ fontSize: 9, color: "#555" }}>ideal {ideal} Å</span>
      </div>
    </div>
  );
}

function AtomTooltip({ atom }) {
  const color = ELEMENT_COLORS[atom.element] ?? "#888";
  const charge = atom.charge;
  const chargeStr = charge === 0 ? "neutral" : charge > 0 ? `+${charge}` : `${charge}`;
  const chargeColor = charge === 0 ? "#22c55e" : charge > 0 ? "#f59e0b" : "#3b82f6";

  return (
    <>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 8, background: color,
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "#fff", fontWeight: 800, fontSize: 16, flexShrink: 0,
        }}>
          {atom.element}
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13, color: "#111" }}>{atom.name}</div>
          <div style={{ fontSize: 11, color: "#888" }}>Z = {atom.atomic_number}</div>
        </div>
      </div>

      <Divider />
      <Row label="Mass number"     value={`A = ${atom.mass_number}`} />
      <Row label="Protons"         value={atom.atomic_number} />
      <Row label="Neutrons"        value={atom.neutrons} />
      <Row label="Electrons"       value={atom.electrons} />
      <Row label="Charge"          value={chargeStr} accent={chargeColor} />
      <Divider />
      <Row label="Atomic mass"     value={atom.atomic_mass ? `${atom.atomic_mass} amu` : "—"} />
      <Row label="Atomic radius"   value={atom.atomic_radius ? `${atom.atomic_radius} pm` : "—"} />
      <Row label="Electroneg."     value={atom.electronegativity ?? "—"} />
      <Row label="Valence e⁻"      value={atom.valence_electrons} />
      {atom.electron_config && (
        <>
          <Divider />
          <div style={{ fontSize: 11, color: "#555", fontFamily: "monospace", wordBreak: "break-all" }}>
            {atom.electron_config}
          </div>
        </>
      )}
      <Divider />
      <div style={{ fontSize: 10, color: "#aaa", fontFamily: "monospace" }}>
        ({atom.position.map(v => v.toFixed(2)).join(", ")}) Å
      </div>
    </>
  );
}

function BondTooltip({ bond }) {
  const colorA = ELEMENT_COLORS[bond.from_element] ?? "#888";
  const colorB = ELEMENT_COLORS[bond.to_element]   ?? "#888";
  const orderSym  = ORDER_SYMBOL[bond.order] ?? "—";
  const dev       = bond.length_deviation;
  const devStr    = dev != null ? (dev >= 0 ? `+${dev.toFixed(3)}` : dev.toFixed(3)) + " Å" : null;
  const devColor  = dev == null ? "#aaa" : Math.abs(dev) < 0.1 ? "#22c55e" : "#f59e0b";
  const polarColor = bond.is_polar ? "#f59e0b" : "#22c55e";

  return (
    <>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: colorA, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: 13 }}>
          {bond.from_element}
        </div>
        <div style={{ fontSize: 16, fontWeight: 800, color: "#555" }}>{orderSym}</div>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: colorB, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800, fontSize: 13 }}>
          {bond.to_element}
        </div>
        <div style={{ marginLeft: 4 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#111" }}>
            {bond.from_id} {orderSym} {bond.to_id}
          </div>
          <div style={{ fontSize: 10, color: "#888" }}>{bond.bond_type}</div>
        </div>
      </div>

      <Divider />
      <Row label="Current length" value={`${bond.current_length?.toFixed(3)} Å`} />
      <Row label="Ideal length"   value={bond.ideal_length ? `${bond.ideal_length} Å` : "—"} />
      <LengthBar current={bond.current_length} ideal={bond.ideal_length} />
      {devStr && <Row label="Deviation" value={devStr} accent={devColor} />}
      {bond.is_stretched   && <Row label="Status" value="⚠ Stretched"  accent="#f59e0b" />}
      {bond.is_compressed  && <Row label="Status" value="⚠ Compressed" accent="#3b82f6" />}
      <Divider />
      <Row label="Bond energy"  value={bond.bond_energy ? `${bond.bond_energy} kJ/mol` : "—"} />
      <Row label="ΔEN"          value={bond.electronegativity_diff ?? "—"} />
      <Row label="Polarity"     value={bond.is_polar ? "Polar" : "Non-polar"} accent={polarColor} />
    </>
  );
}

/**
 * Tooltip
 *
 * Floating HTML panel rendered outside the Canvas.
 * Follows the cursor and adapts its content to atom or bond data.
 *
 * @param {{ type, data, x, y } | null} item
 */
export default function Tooltip({ item }) {
  if (!item) return null;

  const W = 220;
  const margin = 12;
  const x = Math.min(item.x + 16, window.innerWidth  - W - margin);
  const y = Math.min(item.y + 16, window.innerHeight - margin - 400);

  return (
    <div style={{
      position: "fixed",
      left: x, top: y,
      width: W,
      background: "rgba(255,255,255,0.97)",
      borderRadius: 10,
      boxShadow: "0 8px 32px rgba(0,0,0,0.18), 0 1px 4px rgba(0,0,0,0.08)",
      padding: "12px 14px",
      pointerEvents: "none",
      zIndex: 200,
      fontFamily: "system-ui, sans-serif",
      backdropFilter: "blur(8px)",
    }}>
      {item.type === "atom"
        ? <AtomTooltip atom={item.data} />
        : <BondTooltip bond={item.data} />
      }
    </div>
  );
}
