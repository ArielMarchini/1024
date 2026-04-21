import { useState } from "react";
import { useEnvironment } from "../hooks/useEnvironment";

// ── Helpers ───────────────────────────────────────────────────────────────────
function phColor(ph) {
  if (ph < 3)  return "#e84040";
  if (ph < 6)  return "#f59e0b";
  if (ph < 8)  return "#22c55e";
  if (ph < 11) return "#3b82f6";
  return "#8b5cf6";
}

function phLabel(ph) {
  if (ph < 2)  return "Strong acid";
  if (ph < 6)  return "Acidic";
  if (ph < 8)  return "Neutral";
  if (ph < 12) return "Basic";
  return "Strong base";
}

// ── Sub-components ────────────────────────────────────────────────────────────
function SectionTitle({ children }) {
  return (
    <div style={{ fontSize: 10, fontWeight: 700, color: "#778", textTransform: "uppercase",
      letterSpacing: "0.08em", margin: "12px 0 6px" }}>
      {children}
    </div>
  );
}

function Row({ label, value, accent, unit }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
      marginBottom: 4 }}>
      <span style={{ fontSize: 11, color: "#888" }}>{label}</span>
      <span style={{ fontSize: 11, fontWeight: 600, color: accent ?? "#222" }}>
        {value}{unit ? <span style={{ fontWeight: 400, color: "#aaa", marginLeft: 2 }}>{unit}</span> : null}
      </span>
    </div>
  );
}

function Divider() {
  return <div style={{ height: 1, background: "#eee", margin: "8px 0" }} />;
}

function Slider({ label, value, min, max, step, unit, onChange, format }) {
  const [draft, setDraft] = useState(null); // null = not editing

  function commitDraft(raw) {
    const num = parseFloat(raw);
    if (!isNaN(num)) onChange(Math.min(max, Math.max(min, num)));
    setDraft(null);
  }

  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
        <span style={{ fontSize: 11, color: "#555" }}>{label}</span>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <input
            type="text"
            value={draft ?? (format ? format(value) : String(value))}
            onChange={e => setDraft(e.target.value)}
            onBlur={e => commitDraft(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") commitDraft(e.target.value); if (e.key === "Escape") setDraft(null); }}
            style={{
              width: 72, textAlign: "right",
              fontSize: 11, fontWeight: 700, color: "#222",
              border: draft !== null ? "1px solid #6366f1" : "1px solid transparent",
              borderRadius: 4, padding: "1px 4px",
              background: draft !== null ? "#f5f5ff" : "transparent",
              outline: "none", cursor: "text",
            }}
          />
          {unit && <span style={{ fontSize: 10, color: "#aaa", minWidth: 28 }}>{unit}</span>}
        </div>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => { setDraft(null); onChange(parseFloat(e.target.value)); }}
        style={{ width: "100%", accentColor: "#6366f1", cursor: "pointer" }}
      />
    </div>
  );
}

function SolventSelector({ value, options, onChange }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 11, color: "#555", marginBottom: 4 }}>Solvent</div>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          width: "100%", padding: "4px 8px", borderRadius: 6, border: "1px solid #ddd",
          fontSize: 12, background: "#fff", color: "#333", cursor: "pointer",
          outline: "none",
        }}
      >
        {Object.entries(options).map(([key, label]) => (
          <option key={key} value={key}>{label}</option>
        ))}
      </select>
    </div>
  );
}

// ── Quick-edit chip ───────────────────────────────────────────────────────────
function QuickChip({ icon, label, value, min, max, decimals = 0, title, onCommit }) {
  const [draft, setDraft] = useState(null);
  const display = draft ?? (decimals ? value.toFixed(decimals) : String(value));

  function commit(raw) {
    const num = parseFloat(raw);
    if (!isNaN(num)) onCommit(Math.min(max, Math.max(min, num)));
    setDraft(null);
  }

  return (
    <div
      title={title}
      style={{
        display: "flex", alignItems: "center", gap: 3,
        background: "rgba(255,255,255,0.9)", backdropFilter: "blur(6px)",
        borderRadius: 20, padding: "0 10px", height: 30,
        boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <span style={{ fontSize: 13 }}>{icon}</span>
      <input
        type="text"
        value={display}
        onChange={e => setDraft(e.target.value)}
        onBlur={e => commit(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter") { e.target.blur(); } if (e.key === "Escape") setDraft(null); }}
        style={{
          width: decimals ? 52 : 40,
          border: "none", outline: "none",
          background: "transparent",
          fontSize: 12, fontWeight: 700, color: "#222",
          textAlign: "right", cursor: "text",
        }}
      />
      <span style={{ fontSize: 10, color: "#888", whiteSpace: "nowrap" }}>{label}</span>
    </div>
  );
}

// ── Main panel ────────────────────────────────────────────────────────────────
export default function EnvironmentPanel() {
  const { env, error, update } = useEnvironment();
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Toggle button + quick-edit chips */}
      <div style={{
        position: "fixed", top: 16, left: 16,
        display: "flex", alignItems: "center", gap: 6,
        zIndex: 300,
      }}>
        <button
          onClick={() => setOpen(o => !o)}
          title="Environment settings"
          style={{
            width: 38, height: 38, flexShrink: 0,
            border: "none", borderRadius: "50%",
            background: open ? "#6366f1" : "rgba(255,255,255,0.9)",
            backdropFilter: "blur(6px)",
            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18,
            transition: "background 0.2s",
          }}
        >
          🌡️
        </button>

        {env && <QuickChip
          icon="🌡"
          label="K"
          value={Math.round(env.temperature)}
          min={1} max={10000}
          title={`${Math.round(env.temperature - 273.15)} °C`}
          onCommit={v => update({ temperature: v })}
        />}
        {env && <QuickChip
          icon="⬛"
          label="atm"
          value={env.pressure}
          min={0.001} max={1000}
          decimals={3}
          title="Pressure"
          onCommit={v => update({ pressure: v })}
        />}
      </div>

      {/* Panel */}
      {open && env && (
        <div style={{
          position: "fixed", top: 62, left: 16,

          width: 240,
          background: "rgba(255,255,255,0.97)",
          backdropFilter: "blur(10px)",
          borderRadius: 12,
          boxShadow: "0 8px 32px rgba(0,0,0,0.16)",
          padding: "14px 16px",
          fontFamily: "system-ui, sans-serif",
          zIndex: 299,
          maxHeight: "calc(100vh - 90px)",
          overflowY: "auto",
        }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: "#222", marginBottom: 2 }}>
            Environment
          </div>
          <div style={{ fontSize: 10, color: "#aaa", marginBottom: 8 }}>
            Simulation parameters
          </div>

          {error && (
            <div style={{ background: "#fee2e2", color: "#dc2626", borderRadius: 6,
              padding: "6px 10px", fontSize: 11, marginBottom: 8 }}>
              {error}
            </div>
          )}

          {/* ── Thermodynamic ── */}
          <SectionTitle>Thermodynamic</SectionTitle>

          <Slider
            label="Temperature"
            value={Math.round(env.temperature)}
            min={1} max={1000} step={1}
            format={v => `${v} K  (${Math.round(v - 273.15)} °C)`}
            onChange={v => update({ temperature: v })}
          />

          <Slider
            label="Pressure"
            value={env.pressure}
            min={0.001} max={100} step={0.001}
            unit="atm"
            format={v => v < 1 ? v.toFixed(3) : v.toFixed(2)}
            onChange={v => update({ pressure: v })}
          />

          <Row label="Thermal energy kT" value={env.kt_kj_mol} unit="kJ/mol" accent="#6366f1" />
          <Row label="kT" value={env.kt_ev} unit="eV" accent="#6366f1" />

          {/* ── Chemical ── */}
          <Divider />
          <SectionTitle>Chemical</SectionTitle>

          <SolventSelector
            value={env.solvent}
            options={env.available_solvents}
            onChange={v => update({ solvent: v })}
          />

          <Row label="Dielectric constant" value={env.dielectric_constant} unit="ε" />
          <Row label="Viscosity" value={env.viscosity} unit="mPa·s" />

          <Slider
            label="pH"
            value={env.ph}
            min={0} max={14} step={0.1}
            format={v => v.toFixed(1)}
            onChange={v => update({ ph: v })}
          />

          {/* pH bar */}
          <div style={{ position: "relative", height: 8, borderRadius: 4, overflow: "hidden", marginBottom: 4,
            background: "linear-gradient(to right, #e84040, #f59e0b, #22c55e, #3b82f6, #8b5cf6)" }}>
            <div style={{
              position: "absolute", top: -2, width: 4, height: 12, background: "#222",
              borderRadius: 2, left: `calc(${(env.ph / 14) * 100}% - 2px)`,
              transition: "left 0.15s",
            }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontSize: 9, color: "#aaa" }}>0 acid</span>
            <span style={{ fontSize: 10, fontWeight: 600, color: phColor(env.ph) }}>{phLabel(env.ph)}</span>
            <span style={{ fontSize: 9, color: "#aaa" }}>14 base</span>
          </div>

          <Row label="[H⁺]" value={env.h_concentration.toExponential(2)} unit="mol/L" />

          <Slider
            label="Ionic strength"
            value={env.ionic_strength}
            min={0} max={5} step={0.01}
            unit="mol/L"
            format={v => v.toFixed(2)}
            onChange={v => update({ ionic_strength: v })}
          />

          {env.debye_length != null && (
            <Row label="Debye length" value={env.debye_length} unit="nm" accent="#3b82f6" />
          )}

          {/* ── Physical fields ── */}
          <Divider />
          <SectionTitle>Physical Fields</SectionTitle>

          <Slider
            label="Electric field"
            value={env.electric_field}
            min={0} max={10} step={0.01}
            unit="V/nm"
            format={v => v.toFixed(2)}
            onChange={v => update({ electric_field: v })}
          />

          <Slider
            label="Magnetic field"
            value={env.magnetic_field}
            min={0} max={20} step={0.1}
            unit="T"
            format={v => v.toFixed(1)}
            onChange={v => update({ magnetic_field: v })}
          />
        </div>
      )}
    </>
  );
}
