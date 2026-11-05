# Runbooks Operacionales: Respuesta a Incidentes, Rollback y Recuperación ante Desastres

| Campo | Valor |
|---|---|
| **Código** | RUNBOOK-OPS-007-INC |
| **Versión** | 1.0.0 |
| **Fecha** | 2026-11-04 |
| **Autor** | Jose Yaranga |
| **Estado** | Aprobada |
| **Tarea Asociada** | CM-OPS-007 (Bloque F10) |
| **Requisitos Trazables** | RNF-DISP-06, DOC-12 §14, DOC-16 §12, CM-OPS-002, CM-OPS-005, CM-ADM-010, Spec S6 |

---

## 1. Propósito e Invariantes Operacionales

Este manual formaliza los runbooks y procedimientos de respuesta rápida ante incidentes técnicos y de seguridad en CampusMente v2, así como el protocolo de rollback de versiones y restauración de base de datos verificada.

### Invariantes Operacionales Fundamentales (Spec S6):
1. **No Asumir Rollback Automático de Migraciones**: Las migraciones en el ORM (Prisma) son unidireccionales (`prisma migrate deploy`). No existe un mecanismo de "rollback hacia abajo" automático en producción o demo. Un rollback de código que espera un esquema de base de datos anterior exige:
   - **Opción A (Recomendada)**: Despliegue hacia adelante compatible (*expand and contract / backward-compatible migrations*).
   - **Opción B (Recuperación ante desastres)**: Restauración deliberada y verificada desde la última copia de seguridad cifrada (`scripts/db-backup-restore.mjs`) con RTO < 30 minutos y RPO < 24 horas.
2. **Prioridad de Contención sobre Disponibilidad**: Ante cualquier incidente de seguridad (fuga de secreto, vulnerabilidad QR o manipulación de datos), la contención inmediata tiene prioridad estricta sobre la disponibilidad del LLM o de endpoints auxiliares.
3. **Cero Datos de Salud y Cero Secretos en Incidentes (Spec S10 / DOC-12 §14 / Ley N° 30947)**: Los registros de incidentes técnicos en `Incident` o en la consola jamás deben incluir contraseñas, hashes, tokens de sesión, claves de API, respuestas de instrumentos psicométricos ni diagnósticos clínicos.
4. **Prioridad Humana Absoluta y Cero IA en Crisis**: Ante la detección de riesgo de autolesión o crisis (ítem 9 del PHQ-9 > 0), el sistema bloquea cualquier interacción generativa con Gemini y deriva de forma inmediata a los canales humanos de emergencia institucionales y nacionales.
5. **Comandos Destructivos Restringidos a Entorno Demo**: Cualquier simulación de borrado o restauración destructiva está condicionada a entornos no productivos (`NODE_ENV !== "production"` o flag explícito `--force-demo`).

---

## 2. Clasificación de Severidad de Incidentes

| Severidad | Criterios y Ejemplos | Tiempo Objetivo de Respuesta (RTO) | Acciones Inmediatas |
|---|---|---|---|
| **CRÍTICA** | Secreto de producción expuesto, compromiso de clave primaria de cifrado QR, fallo del protocolo de crisis, corrupción masiva de datos. | Inmediato (< 15 min) | Detener endpoint/servicio afectado; activar `MaintenanceGuard`; aislar contenedor. |
| **ALTA** | Degradación total de Gemini, clave QR retirada con pases no migrados, fallo de guardarraíles de entrada. | < 2 horas | Conmutar a `GeminiFallbackService`; rotar claves secundarias; purga preventiva. |
| **MEDIA** | Timeouts intermitentes de API externa, errores de sincronización de métricas no sensibles, lentitud en consultas administrativas. | < 24 horas | Revisión de logs minimizados; escalado vertical local; mitigación sin corte. |
| **BAJA** | Desajuste cosmético de UI, textos de ayuda desactualizados, advertencias de deprecación en CI. | Próximo sprint | Registro en backlog priorizado. |

---

## 3. Runbooks Operativos por Escenario

### 3.1 Runbook A: Secreto Expuesto o Rotación de Emergencia (Secrets Playbook)

**Disparador**: Detección de token en logs, alerta de Git/CI (`scan-secrets.mjs`) o reporte de compromiso de credencial.

```mermaid
flowchart TD
    DET["1. Detección de Secreto Comprometido"] --> REV["2. Revocación Inmediata en Proveedor"]
    REV --> ROT["3. Rotación de Variable de Entorno"]
    ROT --> INV["4. Invalidación Masiva de Sesiones"]
    INV --> AUD["5. Registro de Incidente Técnico (Sin Secreto)"]
    AUD --> VAL["6. Verificación con scan-secrets.mjs"]
```

**Pasos Operativos:**
1. **Revocación Inmediata**: Revocar la clave comprometida en el proveedor (Google AI Studio, Google Cloud Console, SMTP o base de datos).
2. **Rotación de Configuración**: Actualizar la variable de entorno correspondiente (`GEMINI_API_KEY`, `SESSION_SECRET`, `GOOGLE_OIDC_CLIENT_SECRET`) asegurando que el nuevo valor **no sea un placeholder** (`isPlaceholderKey` lo rechazaría).
3. **Invalidación de Sesiones**: Si se sospecha compromiso de `SESSION_SECRET`, reiniciar los contenedores API para forzar la expiración de cookies activas de usuarios.
4. **Registro de Incidente**:
   - Categoría: `SECURITY`.
   - Severidad: `CRITICAL`.
   - Título: *"Rotación de emergencia de credenciales por detección de compromiso"*.
   - Descripción: Registrar contexto del hallazgo **sin incluir jamás el secreto expuesto**.
5. **Verificación**: Ejecutar `node scripts/scan-secrets.mjs` en el monorepo para confirmar que no queden remanentes en código ni bundles estáticos.

---

### 3.2 Runbook B: Claves QR Comprometidas o Desincronizadas (QR Playbook)

**Disparador**: Clave criptográfica sospechosa de exposición, desincronización entre réplicas o pase adulterado.

**Pasos Operativos:**
1. **Generación de Clave de Contingencia**:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. **Re-cifrado en Caliente hacia Clave Segura**:
   ```bash
   node scripts/rotate-qr-keys.mjs --from-key-id k-old --to-key-id k-new --old-key <old_key> --new-key <new_key>
   ```
   *Nota: El motor preserva invariantes el token opaco, el hash SHA-256 (`tokenHash`) y el TTL fijo (`expiresAt`).*
3. **Retiro de Clave Comprometida (*Old-Key Retirement*)**:
   - Retirar la clave antigua de la lista de claves activas en configuración (`QR_KEYRING_KEYS`).
   - Comprobar que cualquier intento de descifrado con la clave retirada arroje de forma inmediata y segura:
     `503 ServiceUnavailableException` (`QR_CRYPTO_KEY_UNAVAILABLE`).
4. **Registro de Incidente**: Categoría `SECURITY`, Severidad `HIGH`.

---

### 3.3 Runbook C: Caída o Degradación del Proveedor LLM (LLM Playbook)

**Disparador**: Timeouts reiterados (> 10s), cuota agotada (HTTP 429) o fallos de red hacia la API de Gemini.

**Pasos Operativos:**
1. **Conmutación Automática a Fallback**:
   - El sistema conmuta automáticamente al adaptador de contingencia `GeminiFallbackService`.
   - Si se requiere forzar el modo de contingencia en despliegues con problemas de red:
     Establecer `LLM_ENABLED=false` en el entorno del backend.
2. **Verificación de Invariantes Clínicos**:
   - Los cálculos psicométricos de PHQ-9 y GAD-7 se realizan **100% de manera local y determinista** en el backend sin intervención del LLM.
   - Las orientaciones psicoeducativas se extraen de la biblioteca de plantillas fijas aprobadas, indicando de forma explícita que no constituyen diagnóstico médico.
3. **Registro de Incidente**: Categoría `LLM`, Severidad `MEDIUM`. Descripción técnica enfocada en tiempos de respuesta y códigos de error, sin volcar entradas o salidas de estudiantes.

---

### 3.4 Runbook D: Activación del Protocolo de Crisis (Crisis Playbook)

**Disparador**: Estudiante marca puntuación > 0 en el ítem 9 del PHQ-9 (pensamientos de autolesión) o ingresa palabras clave críticas.

```mermaid
flowchart TD
    CRIS["Detección de Señal Crítica (PHQ-9 Ítem 9 > 0)"] --> BLOQ["Bloqueo Absoluto de IA Generativa"]
    BLOQ --> DERIV["Presentación Inmediata de Pantalla de Crisis"]
    DERIV --> MINSA["Línea 113 Salud Mental Minsa (24/7)"]
    DERIV --> UNSCH["Central de Bienestar UNSCH: 066-312230"]
    DERIV --> SAMU["SAMU Emergencias Médicas: 106"]
```

**Pasos Operacionales Invariantes:**
1. **Bloqueo Inmediato de IA**: Se suspende de forma estricta cualquier flujo conversacional o de generación de texto libre por IA.
2. **Presentación de Canales Validados**:
   - **Línea 113 Salud Mental Minsa**: Opción 5 (Atención telefónica gratuita nacional 24/7).
   - **Dirección de Bienestar Universitario UNSCH**: Teléfono institucional `066-312230` / Oficina de Servicio Psicológico (Comedor Universitario).
   - **SAMU**: Teléfono `106` para emergencias médicas críticas.
3. **Persistencia Mínima**: Se registra exclusivamente el evento técnico de derivación para auditoría administrativa, **sin transcribir ni almacenar notas subjetivas ni juicios clínicos**.

---

## 4. Procedimiento de Rollback de Aplicación y Restauración de Base de Datos

### Flujo Operativo de Rollback

```mermaid
sequenceDiagram
    participant Operador as Operador / DevOps
    participant Proxy as Nginx / Mantenimiento
    participant API as Backend API
    participant DB as Base de Datos (PostgreSQL)

    Operador->>API: 1. Activar Modo Mantenimiento (MaintenanceGuard)
    API-->>Proxy: Retorna 503 con aviso formal claro
    Operador->>API: 2. Revertir contenedor a imagen Docker anterior
    Note over Operador,DB: 3. Evaluar compatibilidad de migraciones
    alt Esquema compatible hacia atrás
        Operador->>API: Mantener base de datos intacta
    else Migración destructiva o incompatible
        Operador->>DB: 4. Restauración desde backup cifrado (db-backup-restore.mjs)
        DB-->>Operador: Restauración validada en orden topológico FK (Sample Check OK)
    end
    Operador->>API: 5. Ejecutar smoke test (node scripts/smoke-test.mjs)
    Operador->>API: 6. Desactivar Modo Mantenimiento
    Operador->>API: 7. Registrar incidente en estado CLOSED
```

### Comandos Exactos de Ejecución

1. **Aislamiento en Mantenimiento**:
   En `docker-compose.yml` o mediante variable dinámica, activar `MAINTENANCE_MODE=true`. El sistema responde HTTP 503 mediante `MaintenanceGuard`, garantizando que la indisponibilidad técnica no se confunda con alta clínica (RNF-DISP-07).

2. **Reversión de Versión del Contenedor**:
   ```bash
   # Revertir imagen de la API a tag previa
   docker compose down api
   # Modificar etiqueta o tag de imagen anterior en .env o docker-compose.yml
   docker compose up -d api
   ```

3. **Restauración Verificada de Base de Datos (Si hubo incompatibilidad)**:
   ```bash
   # Ejecutar restauración desde la última copia de seguridad cifrada
   node scripts/db-backup-restore.mjs --action restore --file backups/backup-2026-11-04T12-00-00.enc.json
   ```
   *El motor verifica el orden de tablas: `systemSettings` -> `users` -> `consents` -> `contentResources` -> `contentVersions` -> `contentChunks` -> `assessments` -> `assessmentAnswers` -> `qrPasses` -> `auditLogs` -> `incidents`, validando integridad de claves foráneas y comprobación de muestras sintéticas.*

4. **Verificación de Retorno a Servicio (Smoke Test)**:
   ```bash
   node scripts/smoke-test.mjs
   ```

5. **Reapertura y Documentación**:
   Desactivar mantenimiento y registrar el incidente cerrado en la base administrativa con resumen de mitigación.

---

## 5. Herramienta de Ensayo Sintético Operacional (`incident-drill.mjs`)

Para comprobar la preparación del equipo y la vigencia técnica de estos runbooks sin alterar datos reales, se dispone de la CLI automatizada [`scripts/incident-drill.mjs`](../../scripts/incident-drill.mjs):

```bash
# Ejecutar todos los simulacros sintéticos de incidentes y rollback
node scripts/incident-drill.mjs

# Ejecutar un escenario específico
node scripts/incident-drill.mjs --scenario secrets
node scripts/incident-drill.mjs --scenario qr
node scripts/incident-drill.mjs --scenario llm
node scripts/incident-drill.mjs --scenario crisis
node scripts/incident-drill.mjs --scenario db-restore
```

