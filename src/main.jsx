import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AtomScene from "./components/AtomScene";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AtomScene />
  </StrictMode>
);
