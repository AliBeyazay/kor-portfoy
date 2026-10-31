import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/pixelify-sans/700.css";
import "@fontsource/vt323/400.css";
import "./ui/retro.css";
import App from "./App";
import { registerServiceWorker } from "./ui/install";

registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
