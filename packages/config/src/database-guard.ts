/**
 * Error lanzado cuando se intenta ejecutar una operación destructiva de prueba
 * o integración contra una base de datos que no está explícitamente destinada a pruebas.
 */
export class DatabaseSafetyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseSafetyError";
    Object.setPrototypeOf(this, DatabaseSafetyError.prototype);
  }
}

/**
 * Determina si una URL de base de datos corresponde de manera segura a un entorno de pruebas.
 * Requisitos:
 * 1. Debe ser una cadena válida no vacía.
 * 2. Debe contener un identificador de protocolo postgresql:// o postgres://.
 * 3. El nombre de la base de datos (ruta) debe contener explícitamente 'test' o terminar en '_test'.
 * 4. No debe apuntar a bases de datos de desarrollo estándar ('campusmente_db') ni de producción ('prod', 'production').
 */
export function isTestDatabaseUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
      return false;
    }

    const dbName = parsed.pathname.replace(/^\//, "").toLowerCase();
    if (!dbName) {
      return false;
    }

    // Regla restrictiva: si contiene 'prod' o 'production', rechazar inmediatamente
    if (dbName.includes("prod") || dbName.includes("production")) {
      return false;
    }

    // Si coincide con la base de desarrollo principal, rechazar
    if (dbName === "campusmente_db") {
      return false;
    }

    // Debe contener 'test' o terminar en '_test'
    return dbName.includes("test") || dbName.endsWith("_test");
  } catch {
    return false;
  }
}

/**
 * Valida de forma estricta que la URL de base de datos corresponda al entorno de pruebas.
 * Si no cumple con las reglas de seguridad, lanza un `DatabaseSafetyError` bloqueando la ejecución.
 */
export function assertTestDatabase(url?: string | null): void {
  if (!isTestDatabaseUrl(url)) {
    throw new DatabaseSafetyError(
      `[DatabaseSafetyError] Operación bloqueada: La URL '${url || "<no definida>"}' no corresponde a una base de datos de pruebas. Para proteger los datos de desarrollo y producción contra sobreescritura o eliminación accidental, la base de datos de pruebas debe contener 'test' o terminar en '_test'.`,
    );
  }
}

/**
 * Determina si una URL apunta a un entorno o base de datos de producción.
 * Analiza hostname y nombre de base de datos buscando palabras clave de producción.
 */
export function isProductionDatabaseUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();

    if (
      host.includes("prod") ||
      host.includes("production") ||
      host.includes("cloud-sql")
    ) {
      return true;
    }

    const dbName = pathname.replace(/^\//, "");
    if (
      dbName.startsWith("prod_") ||
      dbName.endsWith("_prod") ||
      dbName.includes("production") ||
      dbName === "prod"
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Determina si una URL apunta de manera segura a una base de datos de demostración o pruebas.
 * Criterio: protocolo postgres, no ser producción, y el nombre de la BD contiene 'demo' o 'test'.
 */
export function isDemoOrTestDatabaseUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }

  if (isProductionDatabaseUrl(url)) {
    return false;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
      return false;
    }

    const dbName = parsed.pathname.replace(/^\//, "").toLowerCase();
    if (!dbName) {
      return false;
    }

    return (
      dbName.includes("demo") ||
      dbName.endsWith("_demo") ||
      dbName.includes("test") ||
      dbName.endsWith("_test")
    );
  } catch {
    return false;
  }
}

/**
 * Determina si una URL permite la ejecución segura de seeds sintéticos.
 * Válido para bases demo, test y, opcionalmente, la base de desarrollo local (campusmente_db).
 * Jamás permitido en entornos de producción.
 */
export function isSeedableDatabaseUrl(
  url?: string | null,
  allowLocalDev = true,
): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }

  if (isProductionDatabaseUrl(url)) {
    return false;
  }

  if (isDemoOrTestDatabaseUrl(url)) {
    return true;
  }

  if (allowLocalDev) {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.toLowerCase();
      const isLocalHost =
        host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
      const dbName = parsed.pathname.replace(/^\//, "").toLowerCase();

      return (
        isLocalHost && (dbName === "campusmente_db" || dbName.includes("dev"))
      );
    } catch {
      return false;
    }
  }

  return false;
}

export interface DatabaseGuardOptions {
  nodeEnv?: string;
  allowLocalDev?: boolean;
}

/**
 * Guardia que verifica que la base de datos sea apta para ejecutar seeds sintéticos.
 * Rechaza de forma absoluta cualquier entorno o base de datos de producción.
 */
export function assertSeedableDatabase(
  url?: string | null,
  options: DatabaseGuardOptions = {},
): void {
  const nodeEnv = (options.nodeEnv || process.env.NODE_ENV || "").toLowerCase();
  if (nodeEnv === "production" || nodeEnv === "prod") {
    throw new DatabaseSafetyError(
      "[DatabaseSafetyError] Operación bloqueada: No se permite ejecutar seeds sintéticos en entorno de producción (NODE_ENV=production).",
    );
  }

  if (isProductionDatabaseUrl(url)) {
    throw new DatabaseSafetyError(
      `[DatabaseSafetyError] Operación bloqueada: La URL '${url || "<no definida>"}' apunta a un entorno de producción. Los seeds solo pueden ejecutarse en bases demo, test o desarrollo local.`,
    );
  }

  const allowLocalDev = options.allowLocalDev ?? true;
  if (!isSeedableDatabaseUrl(url, allowLocalDev)) {
    throw new DatabaseSafetyError(
      `[DatabaseSafetyError] Operación bloqueada: La URL '${url || "<no definida>"}' no es apta para ejecutar seeds. Se requiere una base demo, test o de desarrollo local.`,
    );
  }
}

/**
 * Guardia estricta para la operación destructiva de Reset (CM-FND-012).
 * Criterio del backlog: "reset rechaza DB no demo (o test)".
 * Rechaza producción de forma tajante y rechaza bases de datos que no sean explícitamente demo o test.
 */
export function assertResettableDatabase(
  url?: string | null,
  options: DatabaseGuardOptions = {},
): void {
  const nodeEnv = (options.nodeEnv || process.env.NODE_ENV || "").toLowerCase();
  if (nodeEnv === "production" || nodeEnv === "prod") {
    throw new DatabaseSafetyError(
      "[DatabaseSafetyError] Reset bloqueado: No se permite ejecutar reset en entorno de producción (NODE_ENV=production).",
    );
  }

  if (isProductionDatabaseUrl(url)) {
    throw new DatabaseSafetyError(
      `[DatabaseSafetyError] Reset bloqueado: La URL '${url || "<no definida>"}' apunta a un entorno de producción. Operación destructiva abortada inmediatamente.`,
    );
  }

  if (!isDemoOrTestDatabaseUrl(url)) {
    throw new DatabaseSafetyError(
      `[DatabaseSafetyError] Reset bloqueado: La operación destructiva de reset solo está permitida en bases de datos explícitamente marcadas como 'demo' o 'test'. La URL '${url || "<no definida>"}' no cumple con esta restricción.`,
    );
  }
}
