// Preload runs with context isolation ON and no Node in the renderer.
// Nothing is exposed yet — this is a safe bridge point for future native
// features (e.g. local notifications, global capture). Kept intentionally empty.
const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("orbitDesktop", {
  isDesktop: true,
  version: process.versions.electron,
});
