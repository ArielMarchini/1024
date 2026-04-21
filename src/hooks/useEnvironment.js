import { useState, useEffect, useCallback } from "react";
import { api } from "../api/client";

export function useEnvironment() {
  const [env, setEnv] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.getEnvironment().then(setEnv).catch(e => setError(e.message));
  }, []);

  const update = useCallback(async (patch) => {
    try {
      const updated = await api.updateEnvironment(patch);
      setEnv(updated);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  return { env, error, update };
}
