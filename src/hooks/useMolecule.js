import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "../api/client";

export function useMolecule() {
  const [atoms,   setAtoms]   = useState([]);
  const [bonds,   setBonds]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const pollingPaused = useRef(false);

  const refresh = useCallback(async () => {
    if (pollingPaused.current) return;
    try {
      const data = await api.getMolecule();
      setAtoms(data.atoms);
      setBonds(data.bonds);
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 1000);
    return () => clearInterval(id);
  }, [refresh]);

  // Called when drag starts — stops polling so atom positions aren't reset mid-drag
  const pausePolling  = useCallback(() => { pollingPaused.current = true;  }, []);
  const resumePolling = useCallback(async () => {
    pollingPaused.current = false;
    await refresh();
  }, [refresh]);

  const addAtom    = useCallback(async (d)      => { await api.createAtom(d);           await refresh(); }, [refresh]);
  const removeAtom = useCallback(async (id)     => { await api.deleteAtom(id);          await refresh(); }, [refresh]);
  const addBond    = useCallback(async (a, b, order = 1) => { await api.createBond(a, b, order); await refresh(); }, [refresh]);
  const removeBond = useCallback(async (a, b)   => { await api.deleteBond(a, b);        await refresh(); }, [refresh]);
  const loadPreset = useCallback(async (name)   => { await api.loadPreset(name);        await refresh(); }, [refresh]);
  const reset      = useCallback(async ()       => { await api.reset();                 await refresh(); }, [refresh]);

  return {
    atoms, bonds, loading, error,
    addAtom, removeAtom, addBond, removeBond, loadPreset, reset,
    pausePolling, resumePolling,
  };
}
