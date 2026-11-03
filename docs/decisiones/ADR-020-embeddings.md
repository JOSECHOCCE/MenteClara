# ADR-020 — Modelo y Configuración de Embeddings para RAG

| Campo | Valor |
|---|---|
| **Estado** | Aceptado |
| **Fecha** | 2026-11-03 |
| **Decisor** | Jose Yaranga |
| **Relacionado con** | CM-RAG-001, DOC-11 §14, DOC-08, ADR-009, AUD-33 |

---

## 1. Contexto

CampusMente implementa un copiloto psicoeducativo respaldado por el patrón RAG (Retrieval-Augmented Generation) sobre PostgreSQL con la extensión `pgvector`. Para indexar y recuperar semánticamente fragmentos de artículos y recursos institucionales aprobados, se requiere elegir un modelo de embeddings, fijar su dimensión vectorial y establecer políticas estrictas de privacidad y reproducibilidad.

---

## 2. Decisión

Se adopta **Google `text-embedding-004`** como el modelo primario de producción de embeddings para CampusMente, con una dimensión fija de **768** componentes.

Para entornos de integración continua (CI/CD), desarrollo local y pruebas automatizadas sin consumo de API externa ni credenciales, se establece el adaptador determinista **`synthetic-hash-768`**, explícitamente etiquetado como `isMock: true`.

### Parámetros Arquitectónicos Fijos:
1. **Modelo de Producción**: `text-embedding-004` (proveedor: Google Gemini / Vertex AI).
2. **Dimensión Vectorial**: **768** fija. Compatible con columnas `vector(768)` en PostgreSQL `pgvector`.
3. **Modelo de Pruebas / CI**: `synthetic-hash-768` (algoritmo pseudo-aleatorio determinista con hash SHA-256 distribuido y normalización L2 unitaria).
4. **Límite de Entrada**: 2048 tokens por fragmento.
5. **Corpus de Calibración**: `tests/fixtures/embedding-corpus.fixture.ts`.

---

## 3. Alternativas Evaluadas y Comparativa Reproducible

| Criterio | Google `text-embedding-004` | OpenAI `text-embedding-3-small` | Modelos Locales (`bge-m3` / `e5-small`) | Adaptador Sintético (`synthetic-hash-768`) |
|---|---|---|---|---|
| **Dimensión** | **768** | 1536 | 1024 / 384 | **768** (compatible) |
| **Calidad en Español** | Alta (optimizado multilingüe) | Alta | Alta | Sintética determinista |
| **Costo por 1M tokens** | Nivel gratuito / \$0.025 | \$0.02 | Cero (requiere cómputo local) | Cero (local en memoria) |
| **Consumo RAM Runtime** | Mínimo (llamada HTTP backend) | Mínimo | Alto (1.5 - 2.5 GB RAM por modelo ONNX/PyTorch) | Mínimo (< 10 MB) |
| **Complejidad Infra** | Nula (usa `GEMINI_API_KEY` existente) | Requiere cuenta y billing OpenAI adicional | Requiere contenedor o runtime Python/ONNX | Nula (código puro TypeScript) |
| **Alineación Ecosistema** | Nativa con Gemini 1.5/2.0 del proyecto | Externa innecesaria | Autosuficiente pero pesado para demo | Ideal para CI/CD y tests offline |
| **Resultado** | **ACEPTADA (Producción)** | **RECHAZADA** | **RECHAZADA (Fase 1)** | **ACEPTADA (Testing/CI)** |

---

## 4. Guardrails de Privacidad y Ética (MANDATORIO)

Conforme a la Ley N° 29733 (Protección de Datos Personales en Perú), la Ley N° 30947 (Salud Mental) y los lineamientos de arquitectura DOC-11:

1. **Prohibición de Cargas Clínicas**:
   - Queda terminantemente prohibido vectorizar o enviar a proveedores de embeddings:
     * Cuestionarios clínicos (PHQ-9, GAD-7) o sus puntajes/respuestas.
     * Notas clínicas de consulta o resúmenes de orientación profesional.
     * Fichas de preparación privada o pases QR.
     * Datos de contacto, DNI o identificadores de estudiantes (`studentId`, `userId`).
2. **Validación Automática en Runtime**:
   - La función `assertEmbeddingsPayloadAllowed` intercepta toda carga antes de invocar al proveedor. Si detecta marcadores clínicos o metadatos de estudiantes, arroja `EmbeddingPayloadProhibitedError`.
3. **Solo Contenido Institucional Aprobado**:
   - Solo los recursos con estado `ContentVersion.status = PUBLISHED` y revisión aprobada registrada son elegibles para fragmentación e indexación en `pgvector`.

---

## 5. Consecuencias y Validación

* **Positivas**:
  * Unificación de credenciales: aprovecha la misma infraestructura de `GEMINI_API_KEY`.
  * Eficiencia en base de datos: 768 dimensiones consume la mitad de almacenamiento e índices vectoriales en PostgreSQL frente a modelos de 1536 dimensiones.
  * Autonomía en pruebas: `synthetic-hash-768` permite ejecutar la suite completa de pruebas en cualquier entorno sin API keys y sin fallos intermitentes de red.
* **Trazabilidad**:
  * Implementado en `@campusmente/contracts` (`src/embeddings.ts`, `src/embeddings.spec.ts`).
  * Variables validadas en `@campusmente/config` (`src/env.ts`, `src/env.spec.ts`).
  * Fixture de corpus sintético en `tests/fixtures/embedding-corpus.fixture.ts`.

