# Manual de Operación: Roles Profesional, Clínico y Administrativo — CampusMente v2

| Campo | Valor |
|---|---|
| **Código** | MAN-OPS-008-PRO |
| **Versión** | 2.0.0 |
| **Fecha** | 2026-11-04 |
| **Autor** | Jose Yaranga |
| **Estado** | Aprobada |
| **Tarea Asociada** | CM-OPS-008 (Bloque F10) |
| **Requisitos Trazables** | HU-QA-10, DOC-18, RNF-SEC-01, RNF-SEC-02, RF-ADMIN-01..08, Spec S7 |

---

## 1. Matriz de Roles y Principio de Aislamiento Clínico

CampusMente v2 implementa un estricto control de acceso basado en roles (RBAC) validado tanto en las rutas del cliente como en los guardas del backend (`RolesGuard`, `JwtAuthGuard`).

### Invariante Crítico de Aislamiento Clínico (RNF-SEC-01 / DOC-18 §2):
> **Por diseño arquitectónico absoluto:** El rol de **Administrador (`ADMIN`)** tiene **denegado todo acceso** a las respuestas psicométricas individuales, fichas de evaluación, notas clínicas y expedientes de salud mental de los estudiantes. Los administradores solo gestionan cuentas, configuraciones técnicas, auditoría inmutable de eventos del sistema y métricas agregadas desidentificadas.

| Módulo / Capacidad | Estudiante (`STUDENT`) | Psicólogo (`PSYCHOLOGIST`) | Revisor Clínico (`CLINICAL_REVIEWER`) | Administrador (`ADMIN`) |
|---|---|---|---|---|
| Realizar Autoevaluación | ✅ Propia | ❌ | ❌ | ❌ |
| Generar / Revocar Pase QR | ✅ Propio | ❌ | ❌ | ❌ |
| Validar y Consultar Pase QR | ❌ | ✅ Autorizado | ❌ | ❌ (Bloqueado por RBAC) |
| Revisar Recursos y Guías RAG | ✅ Lectura | ✅ Lectura | ✅ Aprobación / Edición | ❌ |
| Gestión de Cuentas y Roles | ❌ | ❌ | ❌ | ✅ (Sin ver datos de salud) |
| Trazabilidad y Logs Técnicos | ❌ | ❌ | ❌ | ✅ (Sin ver PII clínica) |
| Incidentes y Mantenimiento | ❌ | ❌ | ❌ | ✅ |

---

## 2. Manual para el Rol de Psicólogo Autorizado (`PSYCHOLOGIST`)

### 2.1 Rutas de Acceso
- **Panel Principal:** `/dashboard/psychologist`
- **Bandeja de Atención y Consulta QR:** `/pacientes` (o lectura directa de pases QR)

### 2.2 Procedimiento de Consulta de Pase QR en Consultorio
1. **Llegada del Estudiante**: El estudiante presenta su teléfono móvil con la imagen del código QR generado en su portal.
2. **Escaneo o Ingreso de Token**:
   - El profesional escanea el código con el lector de cámara web o ingresa el código alfanumérico opaco en la consola del consultorio.
3. **Validación en Backend**:
   - El backend verifica que el pase esté `ACTIVE`, no haya expirado (`expiresAt > now()`), no haya sido revocado y pertenezca a la clave criptográfica activa del keyring (`k-active`).
4. **Visualización Estructurada y Respeto a la Privacidad**:
   - El psicólogo visualiza el pseudónimo del estudiante, el instrumento completado (ej. PHQ-9), la puntuación orientativa obtenida y los indicadores que el propio estudiante seleccionó voluntariamente para compartir.
   - La pantalla recuerda al profesional que el resultado es un insumo preliminar para enriquecer la entrevista clínica y no un diagnóstico prefabricado.
5. **Cierre de Atención**:
   - Una vez finalizada la sesión de orientación, el pase queda marcado como consultado o expira de forma automática.

---

## 3. Manual para el Rol de Revisor Clínico (`CLINICAL_REVIEWER`)

### 3.1 Responsabilidades Principales
- Supervisión del material psicoeducativo utilizado por el motor de búsqueda semántica (RAG).
- Aprobación de recursos sobre manejo de ansiedad académica, higiene del sueño y técnicas de relajación diafragmática.
- Validación periódica de que las orientaciones generadas mantengan el tono no prescriptivo y empático adecuado para el contexto cultural y universitario de la UNSCH.

---

## 4. Manual para el Rol de Administrador (`ADMIN`)

### 4.1 Rutas de Acceso
- **Consola Administrativa:** `/dashboard/admin`
- **Gestión de Usuarios:** `/admin/usuarios`
- **Métricas Técnicas:** `/admin/metricas`
- **Bitácora de Incidentes:** `/admin/incidentes`

### 4.2 Tareas Operativas Permitidas
1. **Gestión de Usuarios y Roles**:
   - Habilitar, deshabilitar o asignar roles (`STUDENT`, `PSYCHOLOGIST`, `CLINICAL_REVIEWER`, `ADMIN`).
   - La creación o cambio de roles queda registrada de forma inmutable en la tabla `audit_events`.
2. **Supervisión de Mantenimiento**:
   - Activar el modo de mantenimiento programado (`MaintenanceGuard`), garantizando que los usuarios vean el aviso formal sin confundir la indisponibilidad técnica con un alta clínica (RNF-DISP-07).
3. **Bitácora de Incidentes Técnicos (DOC-12 §14 / CM-OPS-007)**:
   - Registro y seguimiento de incidentes de seguridad, fallas de API externa o degradación del servicio.
   - La consola administrativa prohíbe de forma automática almacenar o visualizar datos de salud mental (`assertIncidentClean`).

