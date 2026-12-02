import { describe, it, expect } from "vitest";
import nextConfig from "../next.config.mjs";

describe("Next.js Security Headers Configuration (CM-SEC-007 / RNF-SEC-12)", () => {
  it("debe configurar cabeceras de seguridad web para todas las rutas (/:path*)", async () => {
    expect(nextConfig.headers).toBeDefined();
    const headerRules = await nextConfig.headers();

    expect(headerRules.length).toBeGreaterThanOrEqual(1);
    const globalRule = headerRules.find(
      (r: { source: string }) => r.source === "/:path*",
    );
    expect(globalRule).toBeDefined();
    if (!globalRule) throw new Error("Regla global no encontrada");

    const headersMap = Object.fromEntries(
      globalRule.headers.map((h: { key: string; value: string }) => [
        h.key,
        h.value,
      ]),
    );

    // Anti-framing (Clickjacking)
    expect(headersMap["X-Frame-Options"]).toBe("DENY");
    expect(headersMap["Content-Security-Policy"]).toContain(
      "frame-ancestors 'none'",
    );

    // MIME sniffing y Referrer
    expect(headersMap["X-Content-Type-Options"]).toBe("nosniff");
    expect(headersMap["Referrer-Policy"]).toBe(
      "strict-origin-when-cross-origin",
    );

    // Desactivar cabecera X-Powered-By
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
