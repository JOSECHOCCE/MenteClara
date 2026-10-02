# Evidencia de entorno inicial — CM-FND-001

Fecha y hora: 2026-10-02T12:21:00-05:00
Tarea: `CM-FND-001` — Reconocer repositorio y registrar entorno Gentle Shell
Estado: **VERIFICADO**

---

## 1. Estado del repositorio y rutas

- **Directorio de trabajo:** `c:\Users\yaran\Documents\antigravity\CampusMentev2`
- **Árbol inicial encontrado:**
  - `README.md` (paquete documental v1.3)
  - `docs/` (especificación completa, auditoría 21, contratos 22, backlog 23, cobertura 24, planes de F0 a F11, tareas en `docs/backlog/tasks/`)
  - `fuentes/` (`fuentes/merged-original.md`, SHA-256 `fda7cfcb824c6a8c88610e4cbafe4a0e1ee12c09a74a95edbe157cab97a7bb38`)
  - `herramientas/` (`verificar_paquete.py`, `resultado-validacion.json`)
- **Estado de Git observado:**
  - En `CampusMentev2` **NO** existía directorio `.git` inicial (`Test-Path .git` devolvió `False`).
  - Al ejecutar `git rev-parse --show-toplevel`, Git ascendía a `C:/Users/yaran` (repositorio raíz no intencionado con miles de archivos personales sin versionar).
  - **Acción requerida y planificada:** Inicializar repositorio local Git independiente en `c:\Users\yaran\Documents\antigravity\CampusMentev2` con rama principal `main` y `.gitignore` estricto que evite rastreo de carpetas ajenas o secretos.
- **Configuración de instrucciones y AGENTS.md:**
  - No existía `AGENTS.md` previo en la raíz del proyecto.
  - Se respetan y preservan íntegramente las instrucciones nativas del harness y la configuración de `gentle-ai` y `engram` sin sobrescribir ningún archivo de configuración del sistema.

---

## 2. Herramientas instaladas y versiones observadas

| Herramienta | Versión observada | Ruta o comando | Estado / Observación |
|---|---|---|---|
| **Sistema Operativo** | Windows 11 (NT) | PowerShell 7 / Windows Terminal | Compatible |
| **Node.js** | `v24.13.0` | `node -v` | Cumple requisito (mínimo recomendado ≥22.19.0) |
| **npm** | `11.6.2` | `npm -v` | Disponible |
| **pnpm** | `12.8.1` | `pnpm -v` | Instalado en el perfil de usuario vía npm; verificado y listo para workspaces |
| **Python** | `3.13.15` | `python --version` | Funcional; validación con `PYTHONUTF8=1` |
| **Git** | `2.53.0.windows.2` | `git --version` | Operativo |
| **Docker CLI** | `29.5.3, build d1c06ef` | `docker -v` | Instalado |
| **Docker Compose** | `v5.1.4` | `docker compose version` | Instalado |
| **Docker Daemon** | Detenido (`Stopped`) | `Get-Service com.docker.service` | Docker Desktop instalado en `C:\Program Files\Docker\Docker\Docker Desktop.exe`, servicio detenido; se iniciará al requerirse en CM-FND-004 |
| **gentle-ai** | `3.7.0` | `C:\Users\yaran\go\bin\gentle-ai.exe` | **Discrepancia documentada:** La documentación (`docs/25-guia-gentle-shell.md`) hace referencia a Gentle v4.0.0, pero el binario instalado en el entorno es `3.7.0`. `gentle-ai doctor` reporta 10 passed, 0 failed, salud OK. Se respetan los comandos nativos de la versión 3.7.0 |
| **engram** | `2.2.1` | `C:\Users\yaran\AppData\Local\engram\bin\engram.exe` | Operativo; CLI y MCP handshake funcionales |

---

## 3. Comprobación de integridad documental

Se ejecutó la herramienta nativa de verificación del paquete:
```powershell
$env:PYTHONUTF8=1; python herramientas/verificar_paquete.py
```
**Resultado comprobado:**
- Estado: `VALIDO_DOCUMENTALMENTE`
- Documentos originales: 20
- Documentos activos: 18
- Tareas en backlog: 131
- Requisitos: 241
- Criterios de aceptación: 507
- Hallazgos de auditoría: 38
- Casos de uso: 33
- Casos de prueba: 216
- Enlaces locales validados: 2844
- Errores detectados: 0

---

## 4. Diagnóstico y preparación para CM-FND-002

1. **Herramientas disponibles directamente:** Node.js 24, pnpm 12, npm 11, Python 3.13, Git, Gentle-AI 3.7.0, Engram 2.2.1.
2. **Herramientas que requieren activación/arranque:**
   - Docker Desktop / servicio com.docker.service para PostgreSQL y pgvector (CM-FND-004).
3. **Próximo paso:** Inicializar Git en el directorio local, crear plan ODD activo `odd/tasks/f0-foundations.md`, registrar avance de CM-FND-001 y proceder con CM-FND-002.
