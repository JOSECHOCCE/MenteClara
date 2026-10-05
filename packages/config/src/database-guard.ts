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
