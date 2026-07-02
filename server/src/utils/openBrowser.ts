import { exec } from "node:child_process";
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

/** Opens the given URL — app-mode window on Windows, default browser elsewhere. */
export function openBrowser(url: string): void {
  const platform = process.platform;

  if (platform === "win32") {
    const browser = WIN_APP_BROWSERS.find((p) => fs.existsSync(p));
    if (browser) {
      exec(`"${browser}" --app="${url}" --window-size=1440,900`, () => {});
      return;
    }
    exec(`start "" "${url}"`, () => {});
    return;
  }

  const cmd = platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {});
}
