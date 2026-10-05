import { test, expect } from "@playwright/test";

test.describe("Smoke Tests de Navegación E2E (CM-FND-008)", () => {
  test("debe cargar la pantalla principal con encabezados accesibles y sin errores de consola", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (
        msg.type() === "error" &&
        !msg.text().includes("favicon") &&
        !msg.text().includes("404")
      ) {
        consoleErrors.push(msg.text());
      }
    });

    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => {
      pageErrors.push(err);
    });

    // 1. Visitar la pantalla de inicio
    const response = await page.goto("/");
    expect(response).not.toBeNull();
    expect(response?.status()).toBe(200);

    // 2. Verificar título del documento y metadatos accesibles
    await expect(page).toHaveTitle(
      /CampusMente — Detección temprana y orientación psicológica UNSCH/i,
    );

    // 3. Verificar Header institucional
    const header = page.locator("#main-header");
    await expect(header).toBeVisible();
    await expect(header).toContainText("CampusMente");
    await expect(header).toContainText(
      "Universidad Nacional de San Cristóbal de Huamanga",
    );

    // 4. Verificar Hero Section y propósito orientativo
    const heroTitle = page.locator("#hero-title");
    await expect(heroTitle).toBeVisible();
    await expect(heroTitle).toContainText(
      "Un espacio seguro para entender cómo te sientes",
    );

    // 5. Verificar alerta de límites clínicos (ética y seguridad)
    const ethicsAlert = page.locator(
      'section[aria-label="Límites del sistema"]',
    );
    await expect(ethicsAlert).toBeVisible();
    await expect(ethicsAlert).toContainText(
      "CampusMente complementa, no reemplaza la atención presencial",
    );

    // 6. Verificar botones de llamada a la acción accesibles
    const startEvalBtn = page.locator("#hero-start-eval-btn");
    await expect(startEvalBtn).toBeVisible();
    await expect(startEvalBtn).toBeEnabled();

    const simBtn = page.locator("#hero-sim-btn");
    await expect(simBtn).toBeVisible();
    await expect(simBtn).toBeEnabled();

    // 7. Verificar Footer institucional
    const footer = page.locator("#main-footer");
    await expect(footer).toBeVisible();
    await expect(footer).toContainText("Datos sintéticos de demostración");

    // 8. Confirmar ausencia de excepciones o errores JavaScript en consola
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("debe manejar rutas no encontradas (404) de forma limpia sin romper la aplicación", async ({
    page,
  }) => {
    const response = await page.goto("/ruta-inexistente-404");
    expect(response).not.toBeNull();
    expect(response?.status()).toBe(404);
  });

  test("debe fallar la navegación si se intenta conectar a un puerto o servidor que no responde (Prueba Negativa)", async ({
    page,
  }) => {
    // Puerto no asignado donde ningún servidor está escuchando
    const deadUrl = "http://127.0.0.1:59999/";

    await expect(page.goto(deadUrl, { timeout: 3000 })).rejects.toThrow();
  });
});
