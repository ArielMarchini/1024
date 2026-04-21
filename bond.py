"""
bond.py — A chemically-aware model of a covalent bond between two Atom instances.

Mirrors the design of atom.py: a dataclass with validation in __post_init__,
computed physical properties, and a clean __repr__.
"""

from __future__ import annotations
import math
from dataclasses import dataclass, field
from typing import Optional, TYPE_CHECKING

if TYPE_CHECKING:
    from atom import Atom


# ── Reference tables ─────────────────────────────────────────────────────────
# Keys are (symbol_a, symbol_b, order) with symbols in alphabetical order.

BOND_ENERGIES: dict[tuple[str, str, int], float] = {
    # Carbon
    ("C", "C", 1): 347.0,   ("C", "C", 2): 614.0,  ("C", "C", 3): 839.0,  ("C", "C", 4): 962.0,
    ("C", "H", 1): 413.0,
    ("C", "N", 1): 305.0,   ("C", "N", 2): 615.0,  ("C", "N", 3): 891.0,
    ("C", "O", 1): 358.0,   ("C", "O", 2): 745.0,
    ("C", "F", 1): 485.0,
    ("C", "S", 1): 272.0,   ("C", "S", 2): 536.0,
    ("C", "Cl", 1): 339.0,
    # Nitrogen
    ("N", "H", 1): 391.0,
    ("N", "N", 1): 163.0,   ("N", "N", 2): 418.0,  ("N", "N", 3): 945.0,
    ("N", "O", 1): 201.0,   ("N", "O", 2): 607.0,
    # Oxygen
    ("H", "O", 1): 467.0,
    ("O", "O", 1): 146.0,   ("O", "O", 2): 498.0,
    # Sulfur / Halogens
    ("H", "S", 1): 363.0,
    ("H", "Cl", 1): 432.0,
    ("Cl", "Cl", 1): 243.0,
}

BOND_LENGTHS: dict[tuple[str, str, int], float] = {
    # Ångströms
    ("C", "C", 1): 1.54,  ("C", "C", 2): 1.34,  ("C", "C", 3): 1.20,  ("C", "C", 4): 1.10,
    ("C", "H", 1): 1.09,
    ("C", "N", 1): 1.47,  ("C", "N", 2): 1.29,  ("C", "N", 3): 1.16,
    ("C", "O", 1): 1.43,  ("C", "O", 2): 1.23,
    ("C", "F", 1): 1.35,
    ("C", "S", 1): 1.82,  ("C", "S", 2): 1.60,
    ("C", "Cl", 1): 1.77,
    ("N", "H", 1): 1.01,
    ("N", "N", 1): 1.45,  ("N", "N", 2): 1.25,  ("N", "N", 3): 1.10,
    ("N", "O", 1): 1.40,  ("N", "O", 2): 1.21,
    ("H", "O", 1): 0.96,
    ("O", "O", 1): 1.48,  ("O", "O", 2): 1.21,
    ("H", "S", 1): 1.34,
    ("H", "Cl", 1): 1.27,
}

# Maximum bond order each element can participate in for a *single* bond
MAX_BOND_ORDER: dict[str, int] = {
    "H": 1, "F": 1, "Cl": 1, "Br": 1, "I": 1,
    "O": 2, "S": 2,
    "N": 3,
    "C": 4,
    "P": 3,
}

BOND_TYPE_LABELS = {
    1: "single (σ)",
    2: "double (σ + π)",
    3: "triple (σ + 2π)",
    4: "quadruple (σ + 2π + δ)",
}


# ── Bond dataclass ─────────────────────────────────────────────────────────────

@dataclass
class Bond:
    """
    Models a covalent bond between two Atom instances.

    Attributes:
        atom_a (Atom): First atom.
        atom_b (Atom): Second atom.
        order (int): Bond order — 1 (single) through 4 (quadruple).

    Derived (computed in __post_init__):
        bond_type (str): Human-readable bond-type string.
        ideal_length (float | None): Tabulated equilibrium bond length in Å.
        bond_energy (float | None): Approximate dissociation energy in kJ/mol.
        electronegativity_diff (float | None): |ΔEN| between the two atoms.
        is_polar (bool): True when |ΔEN| > 0.5 (Pauling criterion).
        length_at_creation (float): Euclidean distance between atoms at the
            moment the bond was instantiated (Å).  Use current_length() for
            the live value after atoms have moved.
    """

    atom_a: "Atom"
    atom_b: "Atom"
    order: int = 1

    # ── Derived fields (init=False) ───────────────────────────────────────────
    bond_type:            str            = field(init=False)
    ideal_length:         Optional[float] = field(init=False)
    bond_energy:          Optional[float] = field(init=False)
    electronegativity_diff: Optional[float] = field(init=False)
    is_polar:             bool           = field(init=False)
    length_at_creation:   float          = field(init=False)

    def __post_init__(self) -> None:
        """Validate and compute all derived attributes."""
        if not 1 <= self.order <= 4:
            raise ValueError(
                f"Bond order must be between 1 and 4, got {self.order}."
            )

        self._validate_chemistry()

        self.bond_type              = BOND_TYPE_LABELS[self.order]
        self.ideal_length           = self._lookup_ideal_length()
        self.bond_energy            = self._lookup_bond_energy()
        self.electronegativity_diff = self._calc_en_diff()
        self.is_polar               = (self.electronegativity_diff or 0.0) > 0.5
        self.length_at_creation     = self.current_length()

    # ── Validation ────────────────────────────────────────────────────────────

    def _validate_chemistry(self) -> None:
        """Raise ValueError if the bond order exceeds what either element supports."""
        for atom in (self.atom_a, self.atom_b):
            max_order = MAX_BOND_ORDER.get(atom.symbol)
            if max_order is not None and self.order > max_order:
                raise ValueError(
                    f"{atom.symbol} ({atom.name}) cannot participate in a bond "
                    f"of order {self.order} — maximum is {max_order}."
                )

    # ── Helpers ───────────────────────────────────────────────────────────────

    def _canonical_key(self) -> tuple[str, str, int]:
        """Return a lookup key with element symbols sorted alphabetically."""
        a, b = sorted([self.atom_a.symbol, self.atom_b.symbol])
        return (a, b, self.order)

    def _lookup_ideal_length(self) -> Optional[float]:
        return BOND_LENGTHS.get(self._canonical_key())

    def _lookup_bond_energy(self) -> Optional[float]:
        return BOND_ENERGIES.get(self._canonical_key())

    def _calc_en_diff(self) -> Optional[float]:
        ea = self.atom_a.electronegativity
        eb = self.atom_b.electronegativity
        if ea is not None and eb is not None:
            return round(abs(ea - eb), 3)
        return None

    # ── Public methods ────────────────────────────────────────────────────────

    def current_length(self) -> float:
        """
        Compute the live Euclidean distance between the two atoms in Å.
        Call this after atoms have been moved to get the current bond length.
        """
        dx = self.atom_b.x - self.atom_a.x
        dy = self.atom_b.y - self.atom_a.y
        dz = self.atom_b.z - self.atom_a.z
        return round(math.sqrt(dx * dx + dy * dy + dz * dz), 4)

    def length_deviation(self) -> Optional[float]:
        """
        Return how much the current bond length deviates from its ideal value
        (positive = stretched, negative = compressed).  Returns None if no
        ideal length is tabulated for this bond type.
        """
        if self.ideal_length is None:
            return None
        return round(self.current_length() - self.ideal_length, 4)

    def is_stretched(self, tolerance: float = 0.1) -> bool:
        """True if the bond is longer than its ideal length by more than *tolerance* Å."""
        dev = self.length_deviation()
        return dev is not None and dev > tolerance

    def is_compressed(self, tolerance: float = 0.1) -> bool:
        """True if the bond is shorter than its ideal length by more than *tolerance* Å."""
        dev = self.length_deviation()
        return dev is not None and dev < -tolerance

    def __repr__(self) -> str:
        polarity   = "polar" if self.is_polar else "non-polar"
        energy_str = f"{self.bond_energy} kJ/mol" if self.bond_energy else "—"
        ideal_str  = f"{self.ideal_length} Å" if self.ideal_length else "—"
        return (
            f"Bond({self.atom_a.symbol}–{self.atom_b.symbol} | "
            f"order={self.order} [{self.bond_type}] | "
            f"length={self.current_length():.3f} Å (ideal: {ideal_str}) | "
            f"energy≈{energy_str} | {polarity})"
        )
