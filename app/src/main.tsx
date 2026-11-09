import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/pixelify-sans/700.css";
import "@fontsource/vt323/400.css";
import "./ui/retro.css";
import App from "./App";
import { loadLang } from "./i18n";
import { registerServiceWorker } from "./ui/install";
import { installSoundUnlock } from "./ui/sound";
import { VersionBanner } from "./ui/version";

registerServiceWorker();
installSoundUnlock();

// Seçili dilin çevirileri ayrı bir dosyada; ilk çizimden önce yüklenir (Türkçede hiçbir şey indirilmez)
void loadLang().finally(() =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
      <VersionBanner />
    </StrictMode>,
  ),
);
