/**
 * Corpus sintético de evaluación reproducible para modelos de embeddings (CM-RAG-001 / ADR-020).
 * Contiene fragmentos de psicoeducación aprobados y consultas semánticas representativas.
 * Prohibido incluir datos clínicos, diagnósticos o información identificable de estudiantes.
 */

export interface SyntheticCorpusEntry {
  id: string;
  category: "ANXIETY" | "STRESS" | "SLEEP" | "FIRST_VISIT" | "CAMPUS_RESOURCES";
  title: string;
  text: string;
  expectedRelatedQueries: string[];
  unrelatedQueries: string[];
}

export const SYNTHETIC_EMBEDDING_CORPUS: readonly SyntheticCorpusEntry[] = [
  {
    id: "CORPUS-01",
    category: "ANXIETY",
    title: "Técnica de respiración diafragmática 4-7-8",
    text: "La respiración diafragmática permite reducir la activación autonómica. Inhala en 4 segundos, retén el aire durante 7 segundos y exhala suavemente por la boca durante 8 segundos. Repite de 3 a 4 ciclos cuando experimentes tensión física o preocupación anticipatoria.",
    expectedRelatedQueries: [
      "cómo calmar la respiración rápida",
      "técnicas para la ansiedad antes de un examen",
      "ejercicios de relajación diafragmática",
    ],
    unrelatedQueries: [
      "horario de la biblioteca central",
      "requisitos para tramitar bachillerato",
    ],
  },
  {
    id: "CORPUS-02",
    category: "STRESS",
    title: "Gestión de carga académica y técnica Pomodoro",
    text: "Dividir las sesiones de estudio en bloques de 25 minutos de concentración seguidos de 5 minutos de pausa activa previene el agotamiento cognitivo. Planifica un descanso de 20 minutos cada 4 ciclos y evita multitarea digital.",
    expectedRelatedQueries: [
      "estoy sobrecargado con los trabajos finales",
      "cómo organizar mi tiempo para estudiar mejor",
      "estrategias contra el estrés de fin de semestre",
    ],
    unrelatedQueries: [
      "menú del comedor universitario",
      "costo de duplicado de carné universitario",
    ],
  },
  {
    id: "CORPUS-03",
    category: "SLEEP",
    title: "Higiene del sueño para estudiantes universitarios",
    text: "Mantener un horario constante para acostarse y levantarse regula los ritmos circadianos. Evita pantallas brillantes 45 minutos antes de dormir, restringe el consumo de cafeína después de las 4 p.m. y reserva la cama exclusivamente para el descanso.",
    expectedRelatedQueries: [
      "no puedo dormir por pensar en los cursos",
      "consejos para conciliar el sueño en época de parciales",
      "insomnio y hábitos nocturnos saludables",
    ],
    unrelatedQueries: [
      "talleres deportivos extracurriculares",
      "procedimiento para convalidar cursos",
    ],
  },
  {
    id: "CORPUS-04",
    category: "FIRST_VISIT",
    title: "Qué esperar en tu primera visita a la Unidad de Bienestar",
    text: "La primera sesión es una entrevista de orientación de 40 a 50 minutos. El profesional escuchará tus inquietudes en un espacio privado y confidencial. No serás juzgado ni obligado a hablar de temas que no desees; juntos definirán opciones de acompañamiento o talleres.",
    expectedRelatedQueries: [
      "me da miedo ir al psicólogo de la universidad",
      "qué preguntan en la primera cita de psicología",
      "cómo es la atención en bienestar estudiantil",
    ],
    unrelatedQueries: [
      "dónde queda la oficina de caja central",
      "pago de matrícula extemporánea",
    ],
  },
  {
    id: "CORPUS-05",
    category: "CAMPUS_RESOURCES",
    title: "Red de orientación y acompañamiento estudiantil UNSCH",
    text: "La Dirección de Bienestar Universitario ofrece servicios gratuitos de orientación psicológica, médica y social para todos los estudiantes matriculados. El acceso no requiere derivación previa y las citas pueden coordinarse presencialmente en el pabellón de bienestar.",
    expectedRelatedQueries: [
      "dónde puedo pedir ayuda emocional en la universidad",
      "servicios gratuitos de psicología universitaria",
      "atención psicológica para alumnos matriculados",
    ],
    unrelatedQueries: [
      "alquiler de canchas de fútbol",
      "cronograma de exámenes de admisión",
    ],
  },
] as const;

