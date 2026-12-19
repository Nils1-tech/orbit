# Orbit Desktop

A thin native shell (Electron) around the hosted Orbit workspace. No models run
locally — Orbit is cloud-only by design. The desktop app gives Orbit its own
window, app icon, tray, and a global hotkey (**Ctrl/Cmd + Shift + O** to show/hide).

It loads the live site (`https://orbit-eight-virid.vercel.app`), so **login and
everything else work exactly as in the browser**.

## Run it locally (dev)

```bash
cd desktop
npm install
npm start
```

Point it at a different site (e.g. local dev) with an env var:

```bash
ORBIT_APP_URL=http://localhost:3000 npm start
```

## Build installers

### The easy way — GitHub Actions (recommended)

Real Windows `.exe`, macOS `.dmg`, and Linux `AppImage` can only be built on
their own OS. The repo has a workflow that does this on GitHub's runners:

1. Push this repo to GitHub.
2. Go to the **Actions** tab → **Build desktop apps** → **Run workflow**
   (or push a tag like `desktop-v0.1.0`).
3. When it finishes, download the installers from the run's **Artifacts**.

### Locally (only your own OS)

```bash
cd desktop
npm install
npm run dist          # builds for the OS you're on
# or target explicitly:
npm run dist:win      # Windows .exe   (run on Windows)
npm run dist:mac      # macOS .dmg     (run on macOS)
npm run dist:linux    # Linux AppImage
```

Output lands in `desktop/release/`.

## Note on signing

These builds are **unsigned** for now, so on first launch:

- **Windows** may show a SmartScreen warning → *More info → Run anyway*.
- **macOS** may say the app is from an unidentified developer → right-click → *Open*.

To remove these warnings later, add a code-signing certificate
(Apple Developer ID for macOS, an EV/OV cert for Windows) and wire it into the
GitHub Actions workflow — nothing else needs to change.
