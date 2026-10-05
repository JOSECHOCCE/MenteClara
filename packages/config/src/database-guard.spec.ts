import { describe, it, expect } from "vitest";
import {
  isTestDatabaseUrl,
  assertTestDatabase,
  isProductionDatabaseUrl,
  isDemoOrTestDatabaseUrl,
  isSeedableDatabaseUrl,
  assertSeedableDatabase,
  assertResettableDatabase,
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

  describe("isProductionDatabaseUrl", () => {
    it("debe retornar true para URLs con nombres de base o host asociados a producción", () => {
      expect(
        isProductionDatabaseUrl(
          "postgresql://user:pass@db.prod.campusmente.pe/campusmente_db",
        ),
      ).toBe(true);
      expect(
        isProductionDatabaseUrl(
          "postgresql://user:pass@localhost:5432/prod_campusmente",
        ),
      ).toBe(true);
      expect(
        isProductionDatabaseUrl(
          "postgresql://user:pass@cloud-sql-proxy:5432/campusmente_db",
        ),
      ).toBe(true);
    });

    it("debe retornar false para URLs de desarrollo local, demo y prueba", () => {
      expect(
        isProductionDatabaseUrl(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_db",
        ),
      ).toBe(false);
      expect(
        isProductionDatabaseUrl(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_demo",
        ),
      ).toBe(false);
      expect(
        isProductionDatabaseUrl(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_test",
        ),
      ).toBe(false);
    });
  });

  describe("isDemoOrTestDatabaseUrl", () => {
    it("debe retornar true para bases con sufijo o nombre demo o test", () => {
      expect(
        isDemoOrTestDatabaseUrl(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_demo",
        ),
      ).toBe(true);
      expect(
        isDemoOrTestDatabaseUrl(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_test",
        ),
      ).toBe(true);
      expect(
        isDemoOrTestDatabaseUrl(
          "postgres://user:pass@127.0.0.1:5432/my_demo_db",
        ),
      ).toBe(true);
    });

    it("debe retornar false para base de desarrollo estándar y producción", () => {
      expect(
        isDemoOrTestDatabaseUrl(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_db",
        ),
      ).toBe(false);
      expect(
        isDemoOrTestDatabaseUrl(
          "postgresql://user:pass@db.prod.internal:5432/demo_production",
        ),
      ).toBe(false);
    });
  });

  describe("isSeedableDatabaseUrl", () => {
    it("debe permitir bases demo, test y desarrollo local", () => {
      expect(
        isSeedableDatabaseUrl(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_demo",
        ),
      ).toBe(true);
      expect(
        isSeedableDatabaseUrl(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_test",
        ),
      ).toBe(true);
      expect(
        isSeedableDatabaseUrl(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_db",
          true,
        ),
      ).toBe(true);
    });

    it("debe rechazar producción de forma absoluta", () => {
      expect(
        isSeedableDatabaseUrl(
          "postgresql://user:pass@prod-db.campusmente.pe/campusmente_db",
        ),
      ).toBe(false);
    });
  });

  describe("assertSeedableDatabase", () => {
    it("no debe lanzar error para base demo, test o desarrollo local válido", () => {
      expect(() => {
        assertSeedableDatabase(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_demo",
          { nodeEnv: "development" },
        );
      }).not.toThrow();

      expect(() => {
        assertSeedableDatabase(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_test",
          { nodeEnv: "test" },
        );
      }).not.toThrow();
    });

    it("debe lanzar DatabaseSafetyError si NODE_ENV es production", () => {
      expect(() => {
        assertSeedableDatabase(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_demo",
          { nodeEnv: "production" },
        );
      }).toThrowError(DatabaseSafetyError);
    });

    it("debe lanzar DatabaseSafetyError si la URL apunta a producción", () => {
      expect(() => {
        assertSeedableDatabase(
          "postgresql://user:pass@db.prod.campusmente.pe/campusmente_db",
          { nodeEnv: "development" },
        );
      }).toThrowError(DatabaseSafetyError);
    });
  });

  describe("assertResettableDatabase", () => {
    it("permite reset en bases explícitamente demo o test", () => {
      expect(() => {
        assertResettableDatabase(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_demo",
          { nodeEnv: "development" },
        );
      }).not.toThrow();

      expect(() => {
        assertResettableDatabase(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_test",
          { nodeEnv: "test" },
        );
      }).not.toThrow();
    });

    it("rechaza reset en base no-demo (campusmente_db) cumpliendo RNF-PRI-08 y CM-FND-012", () => {
      expect(() => {
        assertResettableDatabase(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_db",
          { nodeEnv: "development" },
        );
      }).toThrowError(DatabaseSafetyError);
    });

    it("rechaza reset de forma tajante en entorno o URL de producción", () => {
      expect(() => {
        assertResettableDatabase(
          "postgresql://campusmente_dev:pass@localhost:5433/campusmente_demo",
          { nodeEnv: "production" },
        );
      }).toThrowError(DatabaseSafetyError);

      expect(() => {
        assertResettableDatabase(
          "postgresql://user:pass@db.production.pe/campusmente_demo",
          { nodeEnv: "development" },
        );
      }).toThrowError(DatabaseSafetyError);
    });
  });
});
