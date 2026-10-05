import { describe, it, expect } from "vitest";
import {
  isTestDatabaseUrl,
  assertTestDatabase,
  DatabaseSafetyError,
} from "./database-guard.js";

describe("Database Safety Guard (CM-FND-007)", () => {
  describe("isTestDatabaseUrl", () => {
    it("debe retornar true para URLs válidas que apuntan a bases de datos de prueba", () => {
      const validTestUrls = [
        "postgresql://campusmente_dev:password@localhost:5433/campusmente_test?schema=public",
        "postgres://user:pass@127.0.0.1:5432/my_test_db",
        "postgresql://ci_runner:secret@db-host:5432/test_campusmente",
      ];

      for (const url of validTestUrls) {
        expect(isTestDatabaseUrl(url)).toBe(true);
      }
    });

    it("debe retornar false para URLs que apuntan a la base de desarrollo principal", () => {
      expect(
        isTestDatabaseUrl(
          "postgresql://campusmente_dev:password@localhost:5433/campusmente_db?schema=public",
        ),
      ).toBe(false);
    });

    it("debe retornar false para URLs que apuntan a entornos de producción", () => {
      const prodUrls = [
        "postgresql://prod_user:secret@db.prod.campusmente.pe/production_db",
        "postgres://admin:pass@cloud-sql/prod_campusmente",
      ];

      for (const url of prodUrls) {
        expect(isTestDatabaseUrl(url)).toBe(false);
      }
    });

    it("debe retornar false para entradas nulas, vacías o con protocolo no soportado", () => {
      expect(isTestDatabaseUrl(null)).toBe(false);
      expect(isTestDatabaseUrl(undefined)).toBe(false);
      expect(isTestDatabaseUrl("")).toBe(false);
      expect(isTestDatabaseUrl("http://localhost:5433/test")).toBe(false);
      expect(isTestDatabaseUrl("cadena-no-url")).toBe(false);
    });
  });

  describe("assertTestDatabase", () => {
    it("no debe lanzar error cuando la URL es una base de datos de prueba válida", () => {
      expect(() => {
        assertTestDatabase(
          "postgresql://campusmente_dev:password@localhost:5433/campusmente_test",
        );
      }).not.toThrow();
    });

    it("debe lanzar DatabaseSafetyError al intentar usar la base de desarrollo (campusmente_db)", () => {
      expect(() => {
        assertTestDatabase(
          "postgresql://campusmente_dev:password@localhost:5433/campusmente_db",
        );
      }).toThrowError(DatabaseSafetyError);
    });

    it("debe lanzar DatabaseSafetyError ante URL vacía o indefinida", () => {
      expect(() => {
        assertTestDatabase(undefined);
      }).toThrowError(DatabaseSafetyError);
    });
  });
});
