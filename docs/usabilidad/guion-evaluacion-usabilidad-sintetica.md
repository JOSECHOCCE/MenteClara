# Guion de Evaluación de Usabilidad y Pruebas con Usuarios Sintéticos (CM-ADM-011)

## 1. Objetivo y Alcance
Este documento define el protocolo y guion estructurado de pruebas de usabilidad para el sistema **CampusMente** según lo exigido por el requisito **RNF-USE-10** (*"Antes de la presentación final, el sistema debería probarse con usuarios ficticios o compañeros bajo guion de prueba, registrando tareas completadas, errores, tiempo y percepción de claridad"*), dando cumplimiento a la regla **Spec S11**.

> [!IMPORTANT]
> **Frontera de Privacidad y Salvaguarda No Clínica (Spec S11 / Ley N° 30947):**
> La evaluación de usabilidad mide exclusivamente la experiencia de interacción, claridad de interfaz, tiempo por tarea y tasas de error técnico. **Bajo ninguna circunstancia se convierte en un instrumento clínico o psicométrico ni solicita estados de salud mental, síntomas o diagnósticos personales.**

---

## 2. Escala y Métricas de Usabilidad

Cada sesión registra cuatro dimensiones objetivas y subjetivas:
1. **Completitud de la Tarea (Task Completion):** Éxito (`true`/`false`) en alcanzar el objetivo sin asistencia no prevista.
2. **Tiempo por Tarea (Time on Task):** Duración en segundos desde el inicio hasta la finalización.
3. **Número de Errores (Errors Count):** Clics erróneos, retrocesos involuntarios o validaciones de formulario disparadas.
4. **Percepción de Claridad (Clarity Rating):** Escala Likert estandarizada de 1 a 5:
   - 1: Muy confusa / Incomprensible.
   - 2: Poco clara.
   - 3: Aceptable.
   - 4: Clara y fácil de entender.
   - 5: Excelente / Intuitiva.

---

## 3. Tareas Evaluadas en el Guion

| Código de Tarea | Nombre | Descripción Operativa | Umbral Máx. Tiempo |
|---|---|---|:---:|
| `EXPLORE_RESOURCE` | Autoexploración psicoeducativa | Buscar un recurso en la biblioteca filtrando por tema y acceder a su lectura. | 90 segundos |
| `PREVENTIVE_SCREENING` | Tamizaje preventivo de bienestar | Completar el cuestionario de tamizaje inicial observando descargo de la Ley N° 30947. | 180 segundos |
| `SIMULATOR_SCENARIO` | Simulador de interacción | Recorrer un escenario guiado, seleccionar alternativas y revisar retroalimentación reflexiva. | 240 segundos |
| `PREPARATION_VISIT_QR` | Preparación de visita y pase QR | Configurar ficha de visita no clínica y generar pase QR de atención (vigencia 7 días). | 120 segundos |
| `ADMIN_METRICS_DASHBOARD` | Consulta de métricas agregadas | Acceder como administrador al panel agregado con salvaguarda k-anónima (grupos < 10 protegidos). | 90 segundos |

---

## 4. Perfiles de Prueba Simulados / Compañeros de Prueba

Para garantizar la cobertura técnica de RNF-USE-10 antes de la puesta en producción:
- **Perfil 1 (`SYNTHETIC_PEER`):** Usuario sintético que ejecuta flujos automatizados de extremo a extremo simulando navegación promedio.
- **Perfil 2 (`TEST_USER`):** Evaluador técnico interno que simula casos con distracciones o reintentos de navegación.
- **Perfil 3 (`ADMIN`):** Administrador técnico evaluando la visualización no clínica y la descarga de reportes.
- **Participantes Humanos de Campo:** Regulados bajo la compuerta de decisión **PARTICIPANTES**. Si no se dispone de cohorte en vivo en el entorno de desarrollo, el reporte permanece estrictamente como **PENDIENTE**, sin inventar participantes reales.
