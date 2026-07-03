import os from "node:os";

const VIRTUAL = /vethernet|virtualbox|vmware|wsl|hyper-v|loopback|docker|tailscale|zerotier|vpn|npcap/i;

/**
 * Best-guess real LAN IPv4 that staff on the same Wi-Fi/router use to reach this PC.
 * Prefers physical adapters and common home/office ranges (192.168.*, 10.*), and
 * skips virtual adapters (WSL/VirtualBox/VPN) which are not reachable by others.
 */
export function lanIp(): string | null {
  const ifaces = os.networkInterfaces();
  const candidates: Array<{ name: string; address: string }> = [];
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] ?? []) {
      if (iface.family === "IPv4" && !iface.internal && !iface.address.startsWith("169.254.")) {
        candidates.push({ name, address: iface.address });
      }
    }
  }
  if (!candidates.length) return null;
  const score = (c: { name: string; address: string }) => {
    let s = 0;
    if (VIRTUAL.test(c.name)) s -= 100;
    if (c.address.startsWith("192.168.")) s += 30;
    else if (c.address.startsWith("10.")) s += 20;
    else if (/^172\.(1[6-9]|2\d|3[01])\./.test(c.address)) s += 10;
    return s;
  };
  candidates.sort((a, b) => score(b) - score(a));
  return candidates[0].address;
}

/** Shareable URL other computers on the same network use, e.g. http://192.168.1.5:4000 */
export function getLanUrl(port: number): string | null {
  const ip = lanIp();
  return ip ? `http://${ip}:${port}` : null;
}
