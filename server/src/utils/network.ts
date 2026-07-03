import os from "node:os";

/** First non-internal IPv4 address (the LAN IP staff use to reach this PC). */
export function lanIp(): string | null {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] ?? []) {
      if (iface.family === "IPv4" && !iface.internal) return iface.address;
    }
  }
  return null;
}

/** Shareable URL other computers on the same network use, e.g. http://192.168.1.5:4000 */
export function getLanUrl(port: number): string | null {
  const ip = lanIp();
  return ip ? `http://${ip}:${port}` : null;
}
