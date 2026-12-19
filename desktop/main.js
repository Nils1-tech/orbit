// Orbit desktop — a thin native shell around the hosted Orbit workspace.
// No models run locally (Orbit is cloud-only by design): this gives Orbit its
// own window, app icon, tray and a global hotkey, while the web app (and login)
// run exactly as they do in a browser.

const { app, BrowserWindow, Menu, Tray, shell, globalShortcut, nativeImage } = require("electron");
const path = require("path");

// Which page to load on launch. We open the WORKSPACE (/chat) directly, not the
// marketing homepage — the desktop app should feel like an app, not a website.
// Override the whole URL with ORBIT_APP_URL for staging / local dev.
const APP_URL = process.env.ORBIT_APP_URL || "https://orbit-eight-virid.vercel.app/chat";

// A normal Chrome UA — some sign-in providers (e.g. Google) block logins from
// user-agents they consider "embedded browsers". Electron's Chromium is fine,
// but presenting a standard UA avoids a false "disallowed_useragent" block.
const CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

let mainWindow = null;
let tray = null;

const ICON = path.join(__dirname, "assets", "icon.png");

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 420,
    minHeight: 600,
    title: "Orbit",
    backgroundColor: "#1b120d",
    icon: ICON,
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });

  mainWindow.loadURL(APP_URL, { userAgent: CHROME_UA });

  // Links that try to open a NEW window/tab go to the system browser instead;
  // normal in-page navigations (including the Google OAuth redirect) stay here.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  // Friendly offline screen if the site can't be reached.
  mainWindow.webContents.on("did-fail-load", (_e, code, desc, validatedURL, isMainFrame) => {
    if (!isMainFrame || code === -3 /* aborted */) return;
    const html =
      `<!doctype html><meta charset="utf-8"><title>Orbit</title>` +
      `<style>html,body{height:100%;margin:0;font-family:system-ui,sans-serif;` +
      `background:#1b120d;color:#e7dccf;display:grid;place-items:center;text-align:center}` +
      `a{color:#e2865c}</style>` +
      `<div><h2>Can’t reach Orbit</h2>` +
      `<p>Check your internet connection, then try again.</p>` +
      `<p><a href="#" onclick="location.reload()">Retry</a></p>` +
      `<p style="opacity:.5;font-size:12px">${desc || code}</p></div>`;
    mainWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function toggleWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isVisible() && mainWindow.isFocused()) mainWindow.hide();
  else {
    mainWindow.show();
    mainWindow.focus();
  }
}

function buildMenu() {
  const isMac = process.platform === "darwin";
  const template = [
    ...(isMac ? [{ role: "appMenu" }] : []),
    { role: "fileMenu" },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        { label: "Back", accelerator: "Alt+Left", click: () => mainWindow?.webContents.navigationHistory?.goBack?.() ?? mainWindow?.webContents.goBack?.() },
        { label: "Forward", accelerator: "Alt+Right", click: () => mainWindow?.webContents.navigationHistory?.goForward?.() ?? mainWindow?.webContents.goForward?.() },
        { role: "reload" },
        { role: "forceReload" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        { role: "toggleDevTools" },
      ],
    },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createTray() {
  try {
    let img = nativeImage.createFromPath(ICON);
    if (!img.isEmpty()) img = img.resize({ width: 18, height: 18 });
    tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img);
    tray.setToolTip("Orbit");
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: "Show / hide Orbit", click: toggleWindow },
        { type: "separator" },
        { label: "Quit", click: () => app.quit() },
      ]),
    );
    tray.on("click", toggleWindow);
  } catch {
    /* tray not available on this platform/session — ignore */
  }
}

// One running instance; a second launch focuses the existing window.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();
    buildMenu();
    createTray();
    try {
      globalShortcut.register("CommandOrControl+Shift+O", toggleWindow);
    } catch {
      /* shortcut unavailable — ignore */
    }

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    // On macOS keep the app alive in the tray/dock as is conventional.
    if (process.platform !== "darwin") app.quit();
  });

  app.on("will-quit", () => globalShortcut.unregisterAll());
}
