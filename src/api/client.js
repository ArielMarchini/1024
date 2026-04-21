const BASE = "http://localhost:8000/api";

async function request(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getMolecule:  ()              => request("GET",    "/molecule"),
  createAtom:   (data)          => request("POST",   "/atom",               data),
  updateAtom:   (id, data)      => request("PATCH",  `/atom/${id}`,         data),
  deleteAtom:   (id)            => request("DELETE", `/atom/${id}`),
  createBond:   (from_id, to_id, order = 1) => request("POST", "/bond", { from_id, to_id, order }),
  deleteBond:   (from_id, to_id)=> request("DELETE", `/bond/${from_id}/${to_id}`),
  reset:             ()       => request("POST",  "/reset"),
  loadPreset:        (name)   => request("POST",  `/preset/${name}`),
  getEnvironment:    ()       => request("GET",   "/environment"),
  updateEnvironment: (data)   => request("PATCH", "/environment", data),
};
