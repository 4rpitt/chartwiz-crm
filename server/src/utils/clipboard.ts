/**
 * Puts text on the Windows clipboard.
 *
 * For the sign-in code: reading a code off a console window and typing it into a
 * password box — where nothing echoes back — is the step the owner has to get right
 * while already locked out, and a console window is awkward to select text in. Having
 * it copied for him turns that into Ctrl+V.
 *
 * Best-effort by design: the code is always printed on screen as well, so a failure to
 * copy costs nothing and must never stop a code being issued.
 */
import { spawn } from "node:child_process";

/** True when the text reached the clipboard. False on any other platform, or any failure. */
export function copyToClipboard(text: string): Promise<boolean> {
  // clip.exe ships with Windows; nothing equivalent is assumed anywhere else, and this
  // only ever runs on the office PC.
  if (process.platform !== "win32") return Promise.resolve(false);

  return new Promise((resolve) => {
    try {
      const clip = spawn("clip", [], { windowsHide: true });
      let settled = false;
      const done = (ok: boolean) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };

      clip.on("error", () => done(false));
      clip.on("close", (code) => done(code === 0));
      clip.stdin.on("error", () => done(false));
      // No trailing newline: a stray one gets pasted into the password box too.
      clip.stdin.end(text);
    } catch {
      resolve(false);
    }
  });
}
