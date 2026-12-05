export type KnowledgeDimensionTag = 'ANXIETY' | 'MOOD' | 'ACADEMIC_BURNOUT' | 'SLEEP' | 'GENERAL';

export interface CuratedKnowledgeDocument {
  readonly slug: string;
  readonly title: string;
  readonly dimensionTag: KnowledgeDimensionTag;
  readonly sourceReference: string;
  readonly contentMd: string;
}

/**
 * Corpus psicoeducativo curado para estudiantes de la UNSCH (Ayacucho, Perú).
 * Reutiliza los 5 slugs canónicos del seed para enriquecer `knowledge_documents` sin duplicar registros.
 */
export const UNSCH_PSYCHOEDUCATIONAL_CORPUS: readonly CuratedKnowledgeDocument[] = [
  {
    slug: 'guia-ansiedad-examenes-unsch',
    title: 'Regulación de Ansiedad ante Exámenes Parciales y Exposiciones',
    dimensionTag: 'ANXIETY',
    sourceReference: 'Protocolo Psicoeducativo OGBU-UNSCH — Ansiedad Académica',
    contentMd: [
      '## Comprender la ansiedad ante parciales y exposiciones',
      'Antes de exámenes parciales, prácticas calificadas o exposiciones en la UNSCH, la activación fisiológica busca preparar al cuerpo para responder, pero cuando escala en exceso bloquea la memoria de trabajo y dificulta estudiar con claridad. Aplicar respiración cuadrada 4-4-4-4 o respiración 4-7-8 durante dos minutos frena la hiperactivación simpática y estabiliza el ritmo cardiaco.',
      '## Plan práctico de estudio sin saturación',
      'Dividir el repaso antes de parciales en bloques de 20 minutos centrados en un solo tema concreto, con pausas breves de 5 minutos sin celular, restaura la sensación de control frente al estrés académico. Practicar preguntas tipo examen en voz alta reduce el miedo al bloqueo frente al docente.',
    ].join('\n\n'),
  },
  {
    slug: 'guia-estado-animo-activacion',
    title: 'Activación Conductual Breve frente a Desánimo y Aislamiento',
    dimensionTag: 'MOOD',
    sourceReference: 'Guía OMS mhGAP adaptada a Contexto Universitario',
    contentMd: [
      '## Romper el ciclo de desánimo y retraimiento universitario',
      'Cuando el estado de ánimo decae durante semanas exigentes o lejos de la familia en Ayacucho, esperar a sentir motivación plena suele prolongar el aislamiento y la fatiga emocional. La activación conductual propone actuar primero con pasos pequeños y alcanzables para reactivar refuerzos positivos cotidianos.',
      '## Micro-actividades diarias de 15 minutos',
      'Elegir una sola actividad breve cada día —como caminar quince minutos a la luz natural, almorzar con un compañero de facultad o conversar brevemente con un docente o tutor— ayuda a recuperar energía gradualmente y a sostener vínculos protectores durante el semestre.',
    ].join('\n\n'),
  },
  {
    slug: 'guia-burnout-sobrecarga-academica',
    title: 'Prevención de Agotamiento y Parálisis por Carga Académica',
    dimensionTag: 'ACADEMIC_BURNOUT',
    sourceReference: 'Manual de Prevención de Estrés Universitario OGBU-UNSCH',
    contentMd: [
      '## Detectar agotamiento y parálisis en semanas de parciales',
      'El burnout académico aparece cuando la carga acumulada de laboratorios, informes, trabajos grupales y exámenes parciales excede los tiempos reales de recuperación. Enfrentar un pendiente gigante como estudiar todo un curso en una sola noche dispara evitación, bloqueo mental y agotamiento físico.',
      '## Técnica de tres micro-pasos verificables',
      'Descomponer cada entrega o repaso en tres micro-pasos concretos de 15 a 25 minutos, empezando por el de menor fricción (como ordenar apuntes o resolver dos ejercicios base), rompe la parálisis inicial. Programar un bloque diario de descanso sin culpa protege el rendimiento sostenido del ciclo.',
    ].join('\n\n'),
  },
  {
    slug: 'guia-higiene-sueno-universitario',
    title: 'Higiene del Sueño en Semanas de Amanecidas e Insomnio',
    dimensionTag: 'SLEEP',
    sourceReference: 'Guía Clínica Breve de Descanso Estudiantil UNSCH',
    contentMd: [
      '## Impacto del insomnio por estudiar de madrugada antes de parciales',
      'Estudiar de madrugada de forma repetida o encadenar amanecidas antes de parciales fragmenta el sueño REM indispensable para consolidar la memoria de largo plazo, dispara el insomnio de conciliación y eleva la irritabilidad diurna. Dormir menos de seis horas reduce la atención mucho más de lo que aporta una hora extra de lectura nocturna.',
      '## Rutina de desaceleración nocturna y recuperación del descanso',
      'Mantener una hora estable de despertar, evitar cafeína o bebidas energizantes después de las 16:00 horas y apagar pantallas 30 minutos antes de acostarte mejora la latencia del sueño. Si la mente sigue acelerada en la cama, realizar respiración 4-7-8 y anotar los pendientes del día siguiente en papel reduce la rumiación nocturna.',
    ].join('\n\n'),
  },
  {
    slug: 'guia-protocolo-contencion-unsch',
    title: 'Ruta de Contención Inmediata y Derivación Segura UNSCH / MINSA',
    dimensionTag: 'GENERAL',
    sourceReference: 'MINSA Perú Línea 113 Opción 5 & Bienestar Universitario UNSCH',
    contentMd: [
      '## Acompañamiento inmediato ante crisis emocional',
      'Ningún estudiante debe atravesar una crisis emocional o desesperanza intensa en soledad. Cuando el malestar desborda las herramientas de autocuidado, pedir apoyo profesional oportuno es una acción protectora y confidencial. En Perú está disponible gratuitamente las 24 horas la Línea 113 Opción 5 del Ministerio de Salud (MINSA) y el servicio SAMU 106 para emergencias médicas.',
      '## Atención presencial prioritaria en la UNSCH',
      'La Oficina General de Bienestar Universitario (OGBU-UNSCH) ofrece orientación presencial prioritaria a través del Servicio de Psicología en la Ciudad Universitaria. Acercarte acompañado de un amigo de confianza o familiar y compartir cómo te sientes facilita una atención segura y rápida.',
    ].join('\n\n'),
  },
] as const;
