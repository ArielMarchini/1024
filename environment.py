"""
environment.py — Simulation environment dataclass.
Holds thermodynamic and physical parameters that describe the medium
in which the molecule exists.
"""

from dataclasses import dataclass, field
from typing import Literal

SOLVENT_DATA: dict[str, dict] = {
    "vacuum":   {"dielectric": 1.0,  "viscosity": 0.0,   "label": "Vacuum"},
    "water":    {"dielectric": 78.5, "viscosity": 0.89,  "label": "Water (H₂O)"},
    "ethanol":  {"dielectric": 24.3, "viscosity": 1.07,  "label": "Ethanol"},
    "methanol": {"dielectric": 32.6, "viscosity": 0.55,  "label": "Methanol"},
    "acetone":  {"dielectric": 20.7, "viscosity": 0.31,  "label": "Acetone"},
    "hexane":   {"dielectric": 1.9,  "viscosity": 0.30,  "label": "Hexane"},
    "dmso":     {"dielectric": 47.2, "viscosity": 1.99,  "label": "DMSO"},
    "chloroform":{"dielectric": 4.8, "viscosity": 0.54,  "label": "Chloroform"},
}

SolventName = Literal["vacuum", "water", "ethanol", "methanol",
                      "acetone", "hexane", "dmso", "chloroform"]


@dataclass
class Environment:
    # ── Thermodynamic ─────────────────────────────────────────────────────────
    temperature: float = 298.15   # K  (25 °C)
    pressure:    float = 1.0      # atm

    # ── Chemical ──────────────────────────────────────────────────────────────
    ph:             float      = 7.0      # 0–14
    solvent:        SolventName = "water"
    ionic_strength: float      = 0.0     # mol/L

    # ── Physical fields ───────────────────────────────────────────────────────
    electric_field: float = 0.0   # V/nm  (applied external E-field)
    magnetic_field: float = 0.0   # T

    # ── Validation ────────────────────────────────────────────────────────────
    def __post_init__(self):
        if not (0.0 < self.temperature <= 10_000):
            raise ValueError("temperature must be 0–10 000 K")
        if not (0.0 <= self.pressure <= 1_000):
            raise ValueError("pressure must be 0–1 000 atm")
        if not (0.0 <= self.ph <= 14.0):
            raise ValueError("pH must be 0–14")
        if self.solvent not in SOLVENT_DATA:
            raise ValueError(f"unknown solvent '{self.solvent}'")
        if self.ionic_strength < 0:
            raise ValueError("ionic_strength must be ≥ 0")

    # ── Derived properties ────────────────────────────────────────────────────
    @property
    def temperature_celsius(self) -> float:
        return round(self.temperature - 273.15, 2)

    @property
    def dielectric_constant(self) -> float:
        return SOLVENT_DATA[self.solvent]["dielectric"]

    @property
    def viscosity(self) -> float:
        """Dynamic viscosity in mPa·s (cP)."""
        return SOLVENT_DATA[self.solvent]["viscosity"]

    @property
    def kt_kj_mol(self) -> float:
        """Thermal energy k_B·T in kJ/mol."""
        return round(8.314e-3 * self.temperature, 4)

    @property
    def kt_ev(self) -> float:
        """Thermal energy k_B·T in eV."""
        return round(8.617e-5 * self.temperature, 6)

    @property
    def h_concentration(self) -> float:
        """[H⁺] in mol/L."""
        return round(10 ** (-self.ph), 6)

    @property
    def debye_length(self) -> float | None:
        """Debye screening length in nm (only meaningful in solution)."""
        if self.ionic_strength <= 0 or self.solvent == "vacuum":
            return None
        eps = self.dielectric_constant * 8.854e-12   # F/m
        kT  = 1.381e-23 * self.temperature           # J
        e2  = (1.602e-19) ** 2
        I_si = self.ionic_strength * 1000            # mol/m³
        N_A  = 6.022e23
        ld = (eps * kT / (2 * e2 * N_A * I_si)) ** 0.5
        return round(ld * 1e9, 4)                    # convert m → nm

    def to_dict(self) -> dict:
        return {
            "temperature":        self.temperature,
            "temperature_celsius": self.temperature_celsius,
            "pressure":           self.pressure,
            "ph":                 self.ph,
            "solvent":            self.solvent,
            "solvent_label":      SOLVENT_DATA[self.solvent]["label"],
            "ionic_strength":     self.ionic_strength,
            "electric_field":     self.electric_field,
            "magnetic_field":     self.magnetic_field,
            "dielectric_constant": self.dielectric_constant,
            "viscosity":          self.viscosity,
            "kt_kj_mol":          self.kt_kj_mol,
            "kt_ev":              self.kt_ev,
            "h_concentration":    self.h_concentration,
            "debye_length":       self.debye_length,
            "available_solvents": {k: v["label"] for k, v in SOLVENT_DATA.items()},
        }
