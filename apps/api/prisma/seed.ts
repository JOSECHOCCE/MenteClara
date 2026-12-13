import { createHash } from 'node:crypto';
import { hash as hashArgon2 } from '@node-rs/argon2';
import { PrismaClient, UserRole } from '@prisma/client';

interface FacultySeed {
  code: string;
  name: string;
  schools: ReadonlyArray<{ code: string; name: string }>;
}

export const UNSCH_CATALOG: ReadonlyArray<FacultySeed> = [
  {
    code: 'FIMGC',
    name: 'Facultad de Ingeniería de Minas, Geología y Civil',
    schools: [
      { code: 'IS', name: 'Ingeniería de Sistemas' },
      { code: 'IC', name: 'Ingeniería Civil' },
      { code: 'IM', name: 'Ingeniería de Minas' },
      { code: 'CFM', name: 'Ciencias Físico-Matemáticas' },
    ],
  },
  {
    code: 'FCEAC',
    name: 'Facultad de Ciencias Económicas, Administrativas y Contables',
    schools: [
      { code: 'AE', name: 'Administración de Empresas' },
      { code: 'CA', name: 'Contabilidad y Auditoría' },
      { code: 'EC', name: 'Economía' },
    ],
  },
  {
    code: 'FCS',
    name: 'Facultad de Ciencias de la Salud',
    schools: [
      { code: 'MH', name: 'Medicina Humana' },
      { code: 'EN', name: 'Enfermería' },
      { code: 'OB', name: 'Obstetricia' },
      { code: 'FB', name: 'Farmacia y Bioquímica' },
    ],
  },
  {
    code: 'FCB',
    name: 'Facultad de Ciencias Biológicas',
    schools: [{ code: 'BI', name: 'Biología' }],
  },
  {
    code: 'FCA',
    name: 'Facultad de Ciencias Agrarias',
    schools: [
      { code: 'AG', name: 'Agronomía' },
      { code: 'IF', name: 'Ingeniería Forestal' },
      { code: 'MV', name: 'Medicina Veterinaria' },
      { code: 'IA', name: 'Ingeniería Agrícola' },
    ],
  },
  {
    code: 'FIQM',
    name: 'Facultad de Ingeniería Química y Metalurgia',
    schools: [
      { code: 'IQ', name: 'Ingeniería Química' },
      { code: 'IIA', name: 'Ingeniería en Industrias Alimentarias' },
      { code: 'IAG', name: 'Ingeniería Agroindustrial' },
    ],
  },
  {
    code: 'FCE',
    name: 'Facultad de Ciencias de la Educación',
    schools: [
      { code: 'EI', name: 'Educación Inicial' },
      { code: 'EP', name: 'Educación Primaria' },
      { code: 'ES', name: 'Educación Secundaria' },
      { code: 'EF', name: 'Educación Física' },
    ],
  },
  {
    code: 'FDCP',
    name: 'Facultad de Derecho y Ciencias Políticas',
    schools: [{ code: 'DE', name: 'Derecho' }],
  },
  {
    code: 'FCSOC',
    name: 'Facultad de Ciencias Sociales',
    schools: [
      { code: 'AS', name: 'Antropología Social' },
      { code: 'AH', name: 'Arqueología e Historia' },
      { code: 'CC', name: 'Ciencias de la Comunicación' },
      { code: 'TS', name: 'Trabajo Social' },
    ],
  },
];

const GUIDE_STEPS_SEED = [
  {
    stepNumber: 1,
    slug: 'ubica-bienestar-ogbu-unsch',
    title: 'Ubica Bienestar Universitario en Ciudad Universitaria',
    summary:
      'Dirígete al módulo de Atención Psicológica de la Oficina General de Bienestar Universitario (OGBU) en Pampa del Arco.',
    instructionsMd:
      'Acércate a la sede de **Bienestar Universitario (OGBU)** dentro de Ciudad Universitaria Pampa del Arco, Ayacucho. El ingreso peatonal más cercano es por la puerta principal de la Av. Independencia.',
    locationHint: 'Pabellón OGBU — Servicio de Psicopedagogía, Ciudad Universitaria Pampa del Arco',
    requiredDocuments: ['Ninguno en este paso de orientación previa'],
  },
  {
    stepNumber: 2,
    slug: 'prepara-documentos-estudiante',
    title: 'Prepara tus documentos básicos de identificación',
    summary: 'Lleva tu DNI físico y tu carné universitario o constancia de matrícula vigente.',
    instructionsMd:
      'Para validar tu pertenencia al semestre académico actual en recepción, ten a la mano tu **DNI** y **Carné Universitario UNSCH** (o captura oficial de tu ficha de matrícula del semestre en curso).',
    locationHint: 'Mesa de recepción — Bienestar Universitario',
    requiredDocuments: ['DNI vigente', 'Carné Universitario UNSCH o Ficha de matrícula'],
  },
  {
    stepNumber: 3,
    slug: 'acercate-horario-atencion',
    title: 'Acércate en el horario de atención presencial',
    summary:
      'Solicita orientación presencial directamente en ventanilla dentro del turno mañana o tarde; no necesitas cita web.',
    instructionsMd:
      'La atención de primer contacto es **presencial por orden de llegada** en turnos de mañana (`08:00–13:00`) y tarde (`14:30–16:30`). Si necesitas atención urgente, indícalo de inmediato en recepción.',
    locationHint: 'Ventanilla de Triaje y Psicología OGBU',
    requiredDocuments: ['Presencia del estudiante en horario vigente'],
  },
  {
    stepNumber: 4,
    slug: 'muestra-tu-pase-discreto-menteclara',
    title: 'Presenta tu Pase Discreto MenteClara (opcional)',
    summary:
      'Muestra el QR o código de 6 caracteres para que el psicólogo lea tu contexto en 10 segundos.',
    instructionsMd:
      'Si realizaste tu tamizaje en MenteClara, presenta el **código QR** o dicta el **código de 6 caracteres** en consulta. Es totalmente voluntario, confidencial y evita repetir desde cero cómo te has sentido las últimas semanas.',
    locationHint: 'Consultorio de Psicología UNSCH',
    requiredDocuments: ['Pase Discreto activo en tu celular (QR o código de 6 caracteres)'],
  },
] as const;

const KNOWLEDGE_DOCS_SEED = [
  {
    slug: 'guia-ansiedad-examenes-unsch',
    title: 'Regulación de Ansiedad ante Exámenes Parciales y Exposiciones',
    dimensionTag: 'ANXIETY',
    sourceReference: 'Protocolo Psicoeducativo OGBU-UNSCH — Ansiedad Académica',
    contentMd:
      'Ante evaluaciones universitarias acumuladas, la activación fisiológica busca preparar respuesta pero puede bloquear la memoria de trabajo. Aplicar respiración cuadrada 4-4-4-4 o 4-7-8 durante 2 minutos reduce la hiperactivación simpática. Luego, dividir el estudio en bloques de 20 minutos centrados en un solo tema concreto restaura la sensación de control sin saturación.',
  },
  {
    slug: 'guia-estado-animo-activacion',
    title: 'Activación Conductual Breve frente a Desánimo y Aislamiento',
    dimensionTag: 'MOOD',
    sourceReference: 'Guía OMS mhGAP adaptada a Contexto Universitario',
    contentMd:
      'Cuando el ánimo decae durante semanas exigentes o lejos de la familia en Ayacucho, esperar a tener motivación suele prolongar el aislamiento. Retomar una micro-actividad significativa de 15 minutos al día (caminar a luz natural, almorzar con un compañero o conversar brevemente con un docente o tutor) ayuda a reactivar refuerzos positivos cotidianos.',
  },
  {
    slug: 'guia-burnout-sobrecarga-academica',
    title: 'Prevención de Agotamiento y Parálisis por Carga Académica',
    dimensionTag: 'ACADEMIC_BURNOUT',
    sourceReference: 'Manual de Prevención de Estrés Universitario',
    contentMd:
      'El burnout académico aparece cuando la carga de laboratorios, prácticas y exámenes excede los períodos de recuperación. Enfrentar una tarea grande como "terminar el informe" dispara evitación. Descomponer el pendiente en 3 micro-pasos verificables de 15 a 25 minutos priorizando el de menor fricción rompe la parálisis inicial.',
  },
  {
    slug: 'guia-higiene-sueno-universitario',
    title: 'Higiene del Sueño en Semanas de Amanecidas de Estudio',
    dimensionTag: 'SLEEP',
    sourceReference: 'Guía Clínica Breve de Descanso Estudiantil',
    contentMd:
      'Estudiar de madrugada de forma repetida fragmenta el sueño REM necesario para consolidar memoria y eleva la irritabilidad diurna. Mantener una ventana constante de despertar, evitar cafeína después de las 16:00 horas y realizar desaceleración sensorial o respiración 4-7-8 antes de dormir mejora la latencia del sueño.',
  },
  {
    slug: 'guia-protocolo-contencion-unsch',
    title: 'Ruta de Contención Inmediata y Derivación Segura UNSCH / MINSA',
    dimensionTag: 'GENERAL',
    sourceReference: 'MINSA Perú Línea 113 Opción 5 & Bienestar Universitario UNSCH',
    contentMd:
      'Ningún estudiante debe atravesar una crisis emocional en soledad. En Perú está disponible gratuitamente las 24 horas la Línea 113 Opción 5 del Ministerio de Salud (MINSA) y el servicio SAMU 106 para emergencias médicas, además de la orientación presencial prioritaria del Servicio de Psicología en Bienestar Universitario UNSCH.',
  },
] as const;

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export async function runSeed(prisma: PrismaClient): Promise<void> {
  const demoPassword = process.env['SEED_DEMO_PASSWORD'] ?? 'MenteClara#UNSCH2026';
  const passwordHash = await hashArgon2(demoPassword, {
    algorithm: 2, // Argon2id (@node-rs/argon2 const enum numeric value)
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const schoolIdByCode = new Map<string, string>();

  for (const facultyData of UNSCH_CATALOG) {
    const faculty = await prisma.faculty.upsert({
      where: { code: facultyData.code },
      update: { name: facultyData.name, isActive: true },
      create: { code: facultyData.code, name: facultyData.name, isActive: true },
    });

    for (const schoolData of facultyData.schools) {
      const school = await prisma.school.upsert({
        where: { code: schoolData.code },
        update: { facultyId: faculty.id, name: schoolData.name, isActive: true },
        create: {
          facultyId: faculty.id,
          code: schoolData.code,
          name: schoolData.name,
          isActive: true,
        },
      });
      schoolIdByCode.set(school.code, school.id);
    }
  }

  const systemsSchoolId = schoolIdByCode.get('IS');
  if (!systemsSchoolId) {
    throw new Error(
      'Semilla inconsistente: no se encontró la escuela IS (Ingeniería de Sistemas).',
    );
  }

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin.unsch@menteclara.local' },
    update: {
      role: UserRole.ADMIN,
      displayAlias: 'Coordinación OGBU UNSCH',
      schoolId: null,
      academicCycle: null,
      passwordHash,
      status: 'ACTIVE',
    },
    create: {
      email: 'admin.unsch@menteclara.local',
      passwordHash,
      role: UserRole.ADMIN,
      displayAlias: 'Coordinación OGBU UNSCH',
      schoolId: null,
      academicCycle: null,
      status: 'ACTIVE',
    },
  });

  await prisma.user.upsert({
    where: { email: 'psicologo.unsch@menteclara.local' },
    update: {
      role: UserRole.PSYCHOLOGIST,
      displayAlias: 'Psicología Bienestar UNSCH',
      schoolId: null,
      academicCycle: null,
      passwordHash,
      status: 'ACTIVE',
    },
    create: {
      email: 'psicologo.unsch@menteclara.local',
      passwordHash,
      role: UserRole.PSYCHOLOGIST,
      displayAlias: 'Psicología Bienestar UNSCH',
      schoolId: null,
      academicCycle: null,
      status: 'ACTIVE',
    },
  });

  const demoStudent = await prisma.user.upsert({
    where: { email: 'estudiante.unsch@menteclara.local' },
    update: {
      role: UserRole.STUDENT,
      displayAlias: 'Estudiante Demo Sistemas',
      schoolId: systemsSchoolId,
      academicCycle: 7,
      passwordHash,
      status: 'ACTIVE',
    },
    create: {
      email: 'estudiante.unsch@menteclara.local',
      passwordHash,
      role: UserRole.STUDENT,
      displayAlias: 'Estudiante Demo Sistemas',
      schoolId: systemsSchoolId,
      academicCycle: 7,
      status: 'ACTIVE',
    },
  });

  const existingConsent = await prisma.consent.findFirst({
    where: { userId: demoStudent.id, version: '2.0.0', revokedAt: null },
  });
  if (!existingConsent) {
    await prisma.consent.create({
      data: {
        userId: demoStudent.id,
        version: '2.0.0',
        acceptedScreening: true,
        acceptedAiProcessing: true,
        acceptedAnonymizedStats: true,
        ipHash: sha256Hex('seed:127.0.0.1'),
      },
    });
  }

  await prisma.serviceStatus.upsert({
    where: { id: 1 },
    update: {
      isOpenToday: true,
      attentionHours: 'Lunes a Viernes: 08:00 – 13:00 y 14:30 – 16:30',
      locationName: 'Bienestar Universitario UNSCH — Servicio de Psicopedagogía',
      locationReference: 'Ciudad Universitaria Pampa del Arco, Ayacucho',
      announcementBanner:
        'Atención presencial sin cita previa. Si tienes un Pase Discreto MenteClara, preséntalo en recepción.',
      emergencyPhoneUnsch: '113 (Opción 5 MINSA 24/7) | SAMU 106',
      updatedById: adminUser.id,
    },
    create: {
      id: 1,
      isOpenToday: true,
      attentionHours: 'Lunes a Viernes: 08:00 – 13:00 y 14:30 – 16:30',
      locationName: 'Bienestar Universitario UNSCH — Servicio de Psicopedagogía',
      locationReference: 'Ciudad Universitaria Pampa del Arco, Ayacucho',
      announcementBanner:
        'Atención presencial sin cita previa. Si tienes un Pase Discreto MenteClara, preséntalo en recepción.',
      emergencyPhoneUnsch: '113 (Opción 5 MINSA 24/7) | SAMU 106',
      updatedById: adminUser.id,
    },
  });

  for (const step of GUIDE_STEPS_SEED) {
    await prisma.wellnessGuideStep.upsert({
      where: { stepNumber: step.stepNumber },
      update: {
        slug: step.slug,
        title: step.title,
        summary: step.summary,
        instructionsMd: step.instructionsMd,
        locationHint: step.locationHint,
        requiredDocuments: [...step.requiredDocuments],
        isPublished: true,
        updatedById: adminUser.id,
      },
      create: {
        stepNumber: step.stepNumber,
        slug: step.slug,
        title: step.title,
        summary: step.summary,
        instructionsMd: step.instructionsMd,
        locationHint: step.locationHint,
        requiredDocuments: [...step.requiredDocuments],
        isPublished: true,
        updatedById: adminUser.id,
      },
    });
  }

  for (const doc of KNOWLEDGE_DOCS_SEED) {
    const checksumSha256 = sha256Hex(doc.contentMd);
    await prisma.knowledgeDocument.upsert({
      where: { slug: doc.slug },
      update: {
        title: doc.title,
        dimensionTag: doc.dimensionTag,
        sourceReference: doc.sourceReference,
        contentMd: doc.contentMd,
        checksumSha256,
      },
      create: {
        slug: doc.slug,
        title: doc.title,
        dimensionTag: doc.dimensionTag,
        sourceReference: doc.sourceReference,
        contentMd: doc.contentMd,
        checksumSha256,
        indexStatus: 'PENDING',
      },
    });
  }
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    await runSeed(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

const isCliInvocation =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv.some((arg) => arg.endsWith('seed.ts') || arg.endsWith('seed.js'));

if (isCliInvocation) {
  main().catch((err: unknown) => {
    console.error('Error ejecutando seed UNSCH:', err);
    process.exit(1);
  });
}
