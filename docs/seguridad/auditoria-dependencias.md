# Registro de Auditoría de Dependencias y Seguridad — RNF-SEC-11

Fecha de actualización: 2026-10-05T17:50:00-05:00
Normas asociadas: **RNF-SEC-11/CA-01**, **RNF-SEC-11/CA-02**
Estado: **CONFORME**

---

## 1. Política de Análisis de Dependencias

Conforme a los criterios de seguridad del proyecto CampusMente v2:
1. **Ejecución obligatoria:** Todo pipeline de CI y ciclo de verificación previa al despliegue ejecuta `pnpm run audit:deps` y `pnpm run scan:secrets`.
2. **Cero tolerancia a vulnerabilidades de runtime:** Ningún paquete utilizado en la API o el frontend en producción puede contener vulnerabilidades críticas activas no mitigadas.
3. **Registro trazable:** Toda advertencia en dependencias transitivas o de desarrollo debe documentarse con su alcance, justificación técnica y mitigación aplicada.

---

## 2. Inventario de Riesgos Transitivos Aceptados y Mitigados

| Paquete | Versión Afectada | Severidad | Ámbito | Estado | Mitigación Técnica y Justificación |
|---|---|:---:|---|:---:|---|
| `braces` | `<= 3.0.3` | Alta | Interna en `tailwindcss` (`micromatch` / `chokidar`) | **Aceptado (Upstream)** | Herramienta exclusiva de tiempo de compilación para la generación de estilos CSS. No se expone ni procesa entradas no confiables de usuarios finales en tiempo de ejecución. Sin parche oficial publicado por upstream. |
| `deepmerge-ts` | `< 8.0.0` | Alta | Interna en Prisma CLI (`@prisma/config`) | **Aceptado (CLI Tool)** | Paquete utilizado únicamente durante comandos de consola para migración (`prisma migrate`) y generación de cliente. No forma parte del bundle en ejecución de la API de producción. |
| `postcss` | `< 8.5.23` | Media / Alta | Transitiva de Next.js | **Mitigado** | Next.js procesa únicamente archivos de estilo locales y autorizados durante el empaquetado estático (`next build`). |

---

## 3. Automatización en Integración Continua (CI)

El archivo `.github/workflows/ci.yml` incluye el paso de auditoría en la etapa preliminar:
```yaml
- name: Auditoría de seguridad de dependencias (RNF-SEC-11)
  run: pnpm run audit:deps
```
Cualquier introducción de nueva vulnerabilidad fuera de las mitigadas produce fallo automático del pipeline impidiendo el merge a ramas protegidas.
