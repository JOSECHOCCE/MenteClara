# Política Operacional: Copias de Seguridad, Restauración y Retención de Datos

| Campo | Valor |
|---|---|
| **Código** | POL-OPS-002-BCK |
| **Versión** | 1.0.0 |
| **Fecha** | 2026-11-04 |
| **Autor** | Jose Yaranga |
| **Estado** | Aprobada |
| **Tarea Asociada** | CM-OPS-002 (Bloque F10) |
| **Requisitos Trazables** | RNF-DISP-05, RNF-DISP-06, RNF-PRI-05, Spec S2, Ley N° 29733, Ley N° 30947 |

---

## 1. Propósito y Alcance

Este documento establece los estándares y procedimientos operacionales para la generación periódica, cifrado en reposo, verificación de integridad, ensayo de restauración y rotación automática de copias de seguridad de la base de datos de CampusMente v2.

### Alcance Operacional:
1. **Entorno de Demostración y Fase 1**: Aplica sobre conjuntos de datos sintéticos, garantizando que el sistema cuente con procedimientos ensayados y reproducibles antes de cualquier pase a producción o interacción con usuarios reales.
2. **Soberanía y Protección de Datos**: Conforme a la Ley N° 29733 (Protección de Datos Personales en Perú) y el Secreto Profesional (Ley N° 30947), ninguna copia de seguridad debe exponer credenciales en texto plano ni transmitirse a almacenamientos públicos no cifrados.

---

## 2. Mecanismo de Respaldo Automatizado (RNF-DISP-05)

El motor de respaldo reside en el script ejecutable [`scripts/db-backup-restore.mjs`](../../scripts/db-backup-restore.mjs) y satisface los siguientes estándares técnicos:

### 2.1 Cifrado Simétrico Autenticado (AES-256-GCM)
* **Algoritmo**: AES-256-GCM (NIST SP 800-38D).
* **Vector de Inicialización (Nonce)**: 12 bytes aleatorios criptográficamente seguros generados por cada archivo de respaldo.
* **Etiqueta de Autenticación (Tag)**: 16 bytes (128 bits) que garantizan detección inmediata ante cualquier intento de manipulación o corrupción de bytes (tamper-evident).
* **Gestión de Claves**: La clave simétrica de 256 bits se suministra mediante la variable de entorno protegida `BACKUP_ENCRYPTION_KEY`.

### 2.2 Metadatos Estructurados y Sanitización
Cada archivo de respaldo incluye metadatos de trazabilidad:
* `version`: Versión del formato de respaldo (`1.0.0`).
* `timestamp`: Marca de tiempo en formato estricto ISO 8601 UTC.
* `environment`: Identificador del ambiente (`local`, `test`, `demo`).
* `database`: Cadena de conexión sanitizada donde cualquier contraseña de usuario queda redactada como `[REDACTED]`.
* `recordCounts`: Conteo de registros por cada tabla respaldada.
* `contentSha256`: Hash criptográfico SHA-256 del contenido deserializado para validación matemática de integridad.

---

## 3. Procedimiento de Restauración Verificada (RNF-DISP-06 / Spec S2)

La restauración de una copia de seguridad no se limita a la inyección de datos, sino que implementa una compuerta estricta de validación previa:

### 3.1 Pre-Verificación de Integridad
1. **Validación Criptográfica**: Si el archivo está cifrado, se descifra en memoria y se comprueba la etiqueta de autenticación de 16 bytes. Si el archivo fue alterado o la clave es incorrecta, la operación se aborta de inmediato arrojando `RESTORE_ABORTED: DECRYPTION_FAILED`.
2. **Comprobación de Checksum**: Se calcula el SHA-256 del contenido plano y se compara contra el hash de metadatos.

### 3.2 Integridad Referencial y Orden Topológico de Claves Foráneas (FK)
Para prevenir errores de violación de claves foráneas (`foreign key constraint violation`), la restauración se ejecuta en orden topológico estricto:
```text
1. systemSettings (Configuraciones no clínicas)
2. users (Identidades y roles base)
3. consents (Consentimientos informados vinculados a usuarios)
4. contentResources (Cabeceras de recursos psicoeducativos)
5. contentVersions (Versiones de recursos vinculadas a resources)
6. contentChunks (Fragmentos y embeddings RAG vinculados a versiones)
7. assessments (Evaluaciones psicológicas vinculadas a usuarios)
8. assessmentAnswers (Respuestas individuales vinculadas a evaluaciones)
9. qrPasses (Pases QR y vinculaciones vinculados a evaluaciones)
10. auditLogs (Trazas inmutables de auditoría)
11. incidents (Alertas técnicas de observabilidad)
```

### 3.3 Comprobación de Muestras Sintéticas (Sample Check)
Tras la restauración, el motor verifica automáticamente:
* Existencia de usuarios base con roles conformes (`STUDENT`, `PSYCHOLOGIST`, `CLINICAL_REVIEWER`, `ADMIN`).
* Presencia de consentimientos informados vigentes.
* Ausencia absoluta de registros huérfanos (claves foráneas rotas).

---

## 4. Política de Retención y Rotación por Antigüedad (RNF-PRI-05/CA-03)

### 4.1 Ventana de Retención: 7 Días (`7d`)
* Todo archivo de respaldo tiene una vida útil máxima de **7 días calendario** (604,800 segundos).
* Las copias que superen este período son consideradas obsoletas y deben purgarse para minimizar la superficie de almacenamiento de datos y cumplir con el principio de limitación del plazo de conservación (Ley N° 29733 Art. 5).

### 4.2 Proceso de Purga Automatizada (`prune`)
* El comando `node scripts/db-backup-restore.mjs prune` escanea el directorio de copias de seguridad (`./backups/`).
* Comprueba la marca de tiempo ISO en el nombre de archivo (`backup-YYYY-MM-DDTHH-mm-ss...`) o la fecha de modificación del archivo (`mtimeMs`).
* Si `(tiempo_actual - tiempo_archivo) > 7 días`, el archivo se elimina del disco y se registra en la bitácora de rotación.
* Las copias menores o iguales a 7 días se preservan intactas.

### 4.3 Exclusión de Control de Versiones
El directorio `./backups/` y las extensiones `*.dump`, `*.backup` y `*.enc` están expresamente excluidos de Git en el archivo [`.gitignore`](../../.gitignore), impidiendo que cualquier archivo de base de datos sea versionado por error.

---

## 5. Matriz de Comandos Operacionales

| Operación | Comando | Resultado Verificable |
|---|---|---|
| **Generar Respaldo** | `node scripts/db-backup-restore.mjs backup` | Genera archivo JSON/ENC con hash SHA-256 en `./backups/`. |
| **Verificar Integridad** | `node scripts/db-backup-restore.mjs verify` | Valida autenticación GCM, SHA-256 y relaciones FK sin alterar la base de datos. |
| **Restauración de Prueba** | `node scripts/db-backup-restore.mjs restore` | Aplica en orden topológico y valida muestras sintéticas (Sample Check: PASS). |
| **Rotación de Retención** | `node scripts/db-backup-restore.mjs prune` | Elimina copias > 7 días y libera espacio en disco. |
| **Pruebas Automatizadas** | `pnpm --filter @campusmente/api test test/backup-restore.api.spec.ts` | 100% de aserciones de resiliencia y seguridad aprobadas. |

