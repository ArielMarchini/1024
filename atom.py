"""
atom.py — A robust, extensible model of a chemical atom for use in
computational chemistry and molecular simulation pipelines.
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import Optional, Union


@dataclass
class Atom:
    """
    Models a single chemical atom with its fundamental physical, electronic,
    and spatial properties.

    Attributes:
        atomic_number (int): Proton count (Z). Defines the element.
        symbol (str): Chemical symbol (e.g. 'C', 'Fe').
        name (str): Full element name (e.g. 'Carbon').
        mass_number (int): Total nucleon count (A = Z + N).
        neutrons (int): Number of neutrons. Derived as A - Z if not provided.
        electrons (int): Number of electrons. Defaults to atomic_number
            (neutral atom).
        atomic_mass (float): Atomic mass in atomic mass units (amu).
        atomic_radius (Optional[float]): Covalent/van der Waals radius in pm.
        electronegativity (Optional[float]): Pauling electronegativity.
        oxidation_state (int): Formal oxidation state.
        valence_electrons (int): Number of valence electrons.
        electron_config (str): Electron configuration string
            (e.g. '1s2 2s2 2p2').
        x (float): x-coordinate in Ångströms (molecular simulation).
        y (float): y-coordinate in Ångströms.
        z (float): z-coordinate in Ångströms.
    """

    # --- Core identity ---
    atomic_number: int
    symbol: str
    name: str
    mass_number: int

    # --- Subatomic particles ---
    neutrons: int = field(init=False)
    electrons: int = field(default=-1)          # sentinel; resolved in __post_init__

    # --- Physical properties ---
    atomic_mass: float = 0.0
    atomic_radius: Optional[float] = None       # pm
    electronegativity: Optional[float] = None   # Pauling scale

    # --- Electronic structure ---
    oxidation_state: int = 0
    valence_electrons: int = 0
    electron_config: str = ""

    # --- 3-D position (Å) ---
    x: float = 0.0
    y: float = 0.0
    z: float = 0.0

    def __post_init__(self) -> None:
        """
        Validate inputs and derive computed fields after dataclass init.

        Raises:
            ValueError: If atomic_number or mass_number are non-positive,
                or if the number of neutrons would be negative.
        """
        if self.atomic_number < 1:
            raise ValueError(
                f"atomic_number must be ≥ 1, got {self.atomic_number}."
            )
        if self.mass_number < self.atomic_number:
            raise ValueError(
                f"mass_number ({self.mass_number}) cannot be less than "
                f"atomic_number ({self.atomic_number})."
            )

        # Derive neutrons from A and Z
        object.__setattr__(self, "neutrons", self.mass_number - self.atomic_number)

        # Neutral atom default: electrons == protons
        if self.electrons == -1:
            self.electrons = self.atomic_number

        if self.electrons < 0:
            raise ValueError(
                f"electrons cannot be negative, got {self.electrons}."
            )

    # ------------------------------------------------------------------
    # Properties
    # ------------------------------------------------------------------

    @property
    def protons(self) -> int:
        """Alias for atomic_number — proton count always equals Z."""
        return self.atomic_number

    @property
    def coordinates(self) -> tuple[float, float, float]:
        """Return the (x, y, z) position tuple in Ångströms."""
        return (self.x, self.y, self.z)

    # ------------------------------------------------------------------
    # Public methods
    # ------------------------------------------------------------------

    def is_isotope(self, other: Atom) -> bool:
        """
        Determine whether *other* is an isotope of this atom.

        Two atoms are isotopes when they share the same atomic number (same
        element) but have different mass numbers (different neutron counts).

        Args:
            other: The atom to compare against.

        Returns:
            True if both atoms are the same element with different A; False
            otherwise (including the case where they are identical nuclides).

        Example:
            >>> c12 = Atom(6, 'C', 'Carbon', 12, atomic_mass=12.000)
            >>> c14 = Atom(6, 'C', 'Carbon', 14, atomic_mass=14.003)
            >>> c12.is_isotope(c14)
            True
        """
        return (
            self.atomic_number == other.atomic_number
            and self.mass_number != other.mass_number
        )

    def calculate_charge(self) -> int:
        """
        Compute the net electric charge of the atom.

        Charge = protons − electrons.  A neutral atom returns 0; a cation
        returns a positive integer; an anion returns a negative integer.

        Returns:
            Integer net charge (in elementary charge units).

        Example:
            >>> na_ion = Atom(11, 'Na', 'Sodium', 23, electrons=10)
            >>> na_ion.calculate_charge()
            1
        """
        return self.protons - self.electrons

    def quantum_numbers_outermost(self) -> dict[str, Union[int, float, str]]:
        """
        Return approximate quantum numbers for the outermost (valence) electron.

        The method parses the rightmost orbital token in *electron_config*
        (e.g. '2p2') and derives:
            n  — principal quantum number
            l  — azimuthal quantum number  (s=0, p=1, d=2, f=3)
            ml — magnetic quantum number   (approximated as 0)
            ms — spin quantum number       (+½ for first electron in subshell,
                                            −½ for the paired electron)

        Returns:
            Dictionary with keys 'n', 'l', 'ml', 'ms', and 'orbital'
            (human-readable subshell label).

        Raises:
            ValueError: If electron_config is empty or unparseable.

        Notes:
            ml and ms are approximations — a full Aufbau / Hund's-rule
            analysis would require a dedicated solver.
        """
        if not self.electron_config:
            raise ValueError("electron_config is not set for this atom.")

        _L_MAP = {"s": 0, "p": 1, "d": 2, "f": 3}

        tokens = self.electron_config.split()
        # Strip noble-gas core shorthand like '[He]', '[Ar]', …
        tokens = [t for t in tokens if not t.startswith("[")]
        if not tokens:
            raise ValueError(
                "electron_config contains only a noble-gas shorthand with no "
                "explicit subshell tokens."
            )

        last = tokens[-1]           # e.g. '2p2'
        try:
            n = int(last[0])
            subshell = last[1]      # s / p / d / f
            count = int(last[2:]) if len(last) > 2 else 1
        except (IndexError, ValueError) as exc:
            raise ValueError(
                f"Cannot parse outermost orbital token '{last}'."
            ) from exc

        l_val = _L_MAP.get(subshell)
        if l_val is None:
            raise ValueError(f"Unknown subshell '{subshell}' in '{last}'.")

        # Hund's rule approximation: first half fills with ms=+½
        max_single = 2 * l_val + 1         # max electrons before pairing
        ms: float = +0.5 if count <= max_single else -0.5

        return {
            "n": n,
            "l": l_val,
            "ml": 0,            # approximate; full treatment needs ml ladder
            "ms": ms,
            "orbital": f"{n}{subshell}",
        }

    # ------------------------------------------------------------------
    # Dunder methods
    # ------------------------------------------------------------------

    def __repr__(self) -> str:
        charge = self.calculate_charge()
        charge_str = (
            "neutral" if charge == 0
            else f"{abs(charge)}{'−' if charge < 0 else '+'}"
        )
        return (
            f"Atom({self.name}-{self.mass_number} | "
            f"Z={self.atomic_number}, N={self.neutrons}, "
            f"e⁻={self.electrons} [{charge_str}] | "
            f"mass={self.atomic_mass} amu | "
            f"config='{self.electron_config}' | "
            f"pos=({self.x:.2f}, {self.y:.2f}, {self.z:.2f}) Å)"
        )

    def __eq__(self, other: object) -> bool:
        """Two atoms are the *same nuclide* if Z and A match."""
        if not isinstance(other, Atom):
            return NotImplemented
        return self.atomic_number == other.atomic_number and self.mass_number == other.mass_number


# ---------------------------------------------------------------------------
# Example — Carbon-14
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    carbon_14 = Atom(
        atomic_number=6,
        symbol="C",
        name="Carbon",
        mass_number=14,               # 6 protons + 8 neutrons
        atomic_mass=14.003241989,     # amu  (NUBASE2020)
        atomic_radius=77.0,           # pm   (covalent radius)
        electronegativity=2.55,       # Pauling
        oxidation_state=-4,
        valence_electrons=4,
        electron_config="1s2 2s2 2p2",
        x=0.0,
        y=0.0,
        z=0.0,
    )

    print(carbon_14)
    print(f"  Protons       : {carbon_14.protons}")
    print(f"  Neutrons      : {carbon_14.neutrons}")
    print(f"  Electrons     : {carbon_14.electrons}")
    print(f"  Net charge    : {carbon_14.calculate_charge()}")
    print(f"  Coordinates   : {carbon_14.coordinates} Å")

    carbon_12 = Atom(
        atomic_number=6, symbol="C", name="Carbon", mass_number=12,
        atomic_mass=12.000, electron_config="1s2 2s2 2p2",
    )

    print(f"\n  C-12 is isotope of C-14? {carbon_12.is_isotope(carbon_14)}")
    print(f"  C-14 is isotope of C-14? {carbon_14.is_isotope(carbon_14)}")

    qn = carbon_14.quantum_numbers_outermost()
    print(f"\n  Outermost electron quantum numbers:")
    for k, v in qn.items():
        print(f"    {k} = {v}")
