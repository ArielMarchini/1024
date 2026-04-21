"""
server.py — FastAPI backend that exposes the Atom and Bond classes via a REST API.
"""

from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from atom import Atom
from bond import Bond
from environment import Environment

app = FastAPI(title="Atom Visualizer API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── In-memory state ───────────────────────────────────────────────────────────

_atoms: dict[str, Atom] = {}
_bonds: dict[tuple[str, str], Bond] = {}   # key: (from_id, to_id)
_env:   Environment = Environment()


# ── Serialization ─────────────────────────────────────────────────────────────

def _serialize_atom(atom_id: str, atom: Atom) -> dict:
    return {
        "id":                  atom_id,
        "element":             atom.symbol,
        "name":                atom.name,
        "atomic_number":       atom.atomic_number,
        "mass_number":         atom.mass_number,
        "neutrons":            atom.neutrons,
        "electrons":           atom.electrons,
        "charge":              atom.calculate_charge(),
        "atomic_mass":         atom.atomic_mass,
        "atomic_radius":       atom.atomic_radius,
        "electronegativity":   atom.electronegativity,
        "oxidation_state":     atom.oxidation_state,
        "valence_electrons":   atom.valence_electrons,
        "electron_config":     atom.electron_config,
        "position":            [atom.x, atom.y, atom.z],
    }


def _serialize_bond(from_id: str, to_id: str, bond: Bond) -> dict:
    return {
        "from":                  from_id,
        "to":                    to_id,
        "order":                 bond.order,
        "bond_type":             bond.bond_type,
        "current_length":        bond.current_length(),
        "ideal_length":          bond.ideal_length,
        "length_deviation":      bond.length_deviation(),
        "bond_energy":           bond.bond_energy,
        "electronegativity_diff": bond.electronegativity_diff,
        "is_polar":              bond.is_polar,
        "is_stretched":          bond.is_stretched(),
        "is_compressed":         bond.is_compressed(),
    }


# ── Pydantic schemas ──────────────────────────────────────────────────────────

class AtomCreate(BaseModel):
    atomic_number:     int
    symbol:            str
    name:              str
    mass_number:       int
    electrons:         Optional[int]   = None
    atomic_mass:       float           = 0.0
    atomic_radius:     Optional[float] = None
    electronegativity: Optional[float] = None
    oxidation_state:   int             = 0
    valence_electrons: int             = 0
    electron_config:   str             = ""
    x: float = 0.0
    y: float = 0.0
    z: float = 0.0


class AtomUpdate(BaseModel):
    x:                Optional[float] = None
    y:                Optional[float] = None
    z:                Optional[float] = None
    oxidation_state:  Optional[int]   = None
    electrons:        Optional[int]   = None


class EnvironmentUpdate(BaseModel):
    temperature:    Optional[float] = None
    pressure:       Optional[float] = None
    ph:             Optional[float] = None
    solvent:        Optional[str]   = None
    ionic_strength: Optional[float] = None
    electric_field: Optional[float] = None
    magnetic_field: Optional[float] = None


class BondCreate(BaseModel):
    from_id: str
    to_id:   str
    order:   int = 1


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/api/environment")
def get_environment():
    return _env.to_dict()


@app.patch("/api/environment")
def update_environment(req: EnvironmentUpdate):
    global _env
    fields = {
        "temperature":    req.temperature,
        "pressure":       req.pressure,
        "ph":             req.ph,
        "solvent":        req.solvent,
        "ionic_strength": req.ionic_strength,
        "electric_field": req.electric_field,
        "magnetic_field": req.magnetic_field,
    }
    current = _env.to_dict()
    merged  = {
        k: (fields[k] if fields.get(k) is not None else current[k])
        for k in ["temperature", "pressure", "ph", "solvent",
                  "ionic_strength", "electric_field", "magnetic_field"]
    }
    try:
        _env = Environment(**merged)
    except ValueError as e:
        raise HTTPException(422, str(e))
    return _env.to_dict()


@app.get("/api/molecule")
def get_molecule():
    return {
        "atoms": [_serialize_atom(aid, a) for aid, a in _atoms.items()],
        "bonds": [_serialize_bond(fid, tid, b) for (fid, tid), b in _bonds.items()],
    }


@app.post("/api/atom", status_code=201)
def create_atom(req: AtomCreate):
    base  = req.symbol
    index = sum(1 for aid in _atoms if aid.startswith(base)) + 1
    atom_id = f"{base}{index}"

    atom = Atom(
        atomic_number     = req.atomic_number,
        symbol            = req.symbol,
        name              = req.name,
        mass_number       = req.mass_number,
        electrons         = req.electrons if req.electrons is not None else req.atomic_number,
        atomic_mass       = req.atomic_mass,
        atomic_radius     = req.atomic_radius,
        electronegativity = req.electronegativity,
        oxidation_state   = req.oxidation_state,
        valence_electrons = req.valence_electrons,
        electron_config   = req.electron_config,
        x=req.x, y=req.y, z=req.z,
    )

    _atoms[atom_id] = atom
    return _serialize_atom(atom_id, atom)


@app.get("/api/atom/{atom_id}")
def get_atom(atom_id: str):
    if atom_id not in _atoms:
        raise HTTPException(404, "Atom not found")
    return _serialize_atom(atom_id, _atoms[atom_id])


@app.patch("/api/atom/{atom_id}")
def update_atom(atom_id: str, req: AtomUpdate):
    if atom_id not in _atoms:
        raise HTTPException(404, "Atom not found")
    atom = _atoms[atom_id]
    if req.x               is not None: object.__setattr__(atom, "x", req.x)
    if req.y               is not None: object.__setattr__(atom, "y", req.y)
    if req.z               is not None: object.__setattr__(atom, "z", req.z)
    if req.oxidation_state is not None: atom.oxidation_state = req.oxidation_state
    if req.electrons       is not None: atom.electrons = req.electrons
    return _serialize_atom(atom_id, atom)


@app.delete("/api/atom/{atom_id}")
def delete_atom(atom_id: str):
    if atom_id not in _atoms:
        raise HTTPException(404, "Atom not found")
    del _atoms[atom_id]
    # Remove all bonds involving this atom
    for key in [k for k in _bonds if atom_id in k]:
        del _bonds[key]
    return {"deleted": atom_id}


@app.post("/api/bond", status_code=201)
def create_bond(req: BondCreate):
    if req.from_id not in _atoms or req.to_id not in _atoms:
        raise HTTPException(404, "One or both atoms not found")

    try:
        bond = Bond(
            atom_a=_atoms[req.from_id],
            atom_b=_atoms[req.to_id],
            order=req.order,
        )
    except ValueError as e:
        raise HTTPException(422, str(e))

    # Replace existing bond between the same pair (supports order upgrades)
    _bonds.pop((req.from_id, req.to_id), None)
    _bonds.pop((req.to_id, req.from_id), None)
    _bonds[(req.from_id, req.to_id)] = bond
    return _serialize_bond(req.from_id, req.to_id, bond)


@app.delete("/api/bond/{from_id}/{to_id}")
def delete_bond(from_id: str, to_id: str):
    _bonds.pop((from_id, to_id), None)
    _bonds.pop((to_id, from_id), None)
    return {"ok": True}


@app.post("/api/reset")
def reset():
    _atoms.clear()
    _bonds.clear()
    return {"ok": True}


@app.post("/api/preset/methane")
def load_methane():
    reset()
    presets = [
        AtomCreate(atomic_number=6,  symbol="C", name="Carbon",   mass_number=12,
                   atomic_mass=12.011, atomic_radius=77.0, electronegativity=2.55,
                   valence_electrons=4, electron_config="1s2 2s2 2p2",
                   x=0.0, y=0.0, z=0.0),
        AtomCreate(atomic_number=1,  symbol="H", name="Hydrogen", mass_number=1,
                   atomic_mass=1.008, atomic_radius=53.0, electronegativity=2.20,
                   valence_electrons=1, electron_config="1s1",
                   x=1.09, y=0.0, z=-0.77),
        AtomCreate(atomic_number=1,  symbol="H", name="Hydrogen", mass_number=1,
                   atomic_mass=1.008, atomic_radius=53.0, electronegativity=2.20,
                   valence_electrons=1, electron_config="1s1",
                   x=-1.09, y=0.0, z=-0.77),
        AtomCreate(atomic_number=1,  symbol="H", name="Hydrogen", mass_number=1,
                   atomic_mass=1.008, atomic_radius=53.0, electronegativity=2.20,
                   valence_electrons=1, electron_config="1s1",
                   x=0.0, y=1.09, z=0.77),
        AtomCreate(atomic_number=1,  symbol="H", name="Hydrogen", mass_number=1,
                   atomic_mass=1.008, atomic_radius=53.0, electronegativity=2.20,
                   valence_electrons=1, electron_config="1s1",
                   x=0.0, y=-1.09, z=0.77),
    ]
    created = [create_atom(p) for p in presets]
    ids = [a["id"] for a in created]
    for h_id in ids[1:]:
        create_bond(BondCreate(from_id=ids[0], to_id=h_id, order=1))
    return get_molecule()
