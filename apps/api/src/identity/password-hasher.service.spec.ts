import { describe, it, expect, beforeEach } from "vitest";
import { PasswordHasherService } from "./password-hasher.service.js";
import { BadRequestException } from "@nestjs/common";

describe("PasswordHasherService (CM-IDN-002 / RNF-SEC-02)", () => {
  let service: PasswordHasherService;

  beforeEach(() => {
    service = new PasswordHasherService();
  });

  it("debe hashear contraseñas usando scrypt con sal aleatoria", async () => {
    const password = "PasswordValida2026!";
    const hash = await service.hash(password);

    expect(hash).toMatch(
      /^\$scrypt\$N=16384,r=8,p=1\$[a-f0-9]{32}\$[a-f0-9]{128}$/,
    );
    expect(service.isHashed(hash)).toBe(true);
    expect(service.isHashed("textoPlano")).toBe(false);
  });

  it("debe verificar contraseñas correctas y rechazar incorrectas", async () => {
    const password = "PasswordSecreta2026!";
    const hash = await service.hash(password);

    expect(await service.verify(password, hash)).toBe(true);
    expect(await service.verify("OtraPasswordErronea", hash)).toBe(false);
  });

  it("debe lanzar BadRequestException si la contraseña no cumple la política", async () => {
    await expect(service.hash("corta")).rejects.toThrowError(
      BadRequestException,
    );
    await expect(service.hash("")).rejects.toThrowError(BadRequestException);
  });
});
