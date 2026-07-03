import { spawn } from "node:child_process";
import fs from "node:fs";

// On Windows, opening in "app mode" (--app) gives a clean, chrome-less window that
// looks and feels like a native desktop app. We detect Edge/Chrome; else fall back
// to the default browser.
const WIN_APP_BROWSERS = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];

/**
 * Opens the given URL — app-mode window on Windows, default browser elsewhere.
 * Uses a DETACHED, unref'd child so the browser survives even if this process
 * exits immediately afterwards (e.g. the "already running" relaunch path).
 */
export function openBrowser(url: string): void {
  const platform = process.platform;
  try {
    if (platform === "win32") {
      const browser = WIN_APP_BROWSERS.find((p) => fs.existsSync(p));
      if (browser) {
        spawn(browser, [`--app=${url}`, "--window-size=1440,900"], { detached: true, stdio: "ignore" }).unref();
      } else {
        // `start` needs a shell; empty "" is the window title arg.
        spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
      }
      return;
    }
    const cmd = platform === "darwin" ? "open" : "xdg-open";
    spawn(cmd, [url], { detached: true, stdio: "ignore" }).unref();
  } catch {
    /* best-effort */
  }
}
