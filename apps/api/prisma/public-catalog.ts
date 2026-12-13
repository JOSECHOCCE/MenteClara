import { PrismaClient } from '@prisma/client';
import { UNSCH_CATALOG } from './seed';

const steps = [
  [
    'residencia',
    'Llega a la residencia',
    'Dirígete a la Residencia Universitaria de la UNSCH en Ayacucho. Al llegar, pregunta por la sala de citas.',
    'La ilustración de la fachada es referencial.',
  ],
  [
    'cita',
    'Solicita tu cita',
    'En la sala de citas, indica qué servicio necesitas y dicta tus datos. El encargado los anotará y llevará tu historia clínica a Enfermería.',
    'La misma persona registra las citas de todos los servicios.',
  ],
  [
    'triaje',
    'Pasa por triaje',
    'Espera a que te llamen por orden de llegada. En Enfermería te tomarán la presión y la temperatura.',
    'Si es tu primera visita, también medirán tu talla y peso.',
  ],
  [
    'consulta',
    'Acude a tu consulta',
    'Después del triaje, dirígete a Psicología o al servicio que solicitaste. La atención es ese mismo día.',
    'Sigue las indicaciones del personal.',
  ],
] as const;

// Insert-only bootstrap. Never invoke the development seed or modify existing accounts.
const db = new PrismaClient();
async function loadCatalog() {
  await db.$transaction(
    async (tx) => {
      await tx.faculty.createMany({
        data: UNSCH_CATALOG.map(({ code, name }) => ({ code, name })),
        skipDuplicates: true,
      });
      const faculties = await tx.faculty.findMany({ select: { id: true, code: true } });
      const schools = UNSCH_CATALOG.flatMap((faculty) => {
        const parent = faculties.find((row) => row.code === faculty.code);
        if (!parent) throw Error('Missing faculty');
        return faculty.schools.map((school) => ({ ...school, facultyId: parent.id }));
      });
      await tx.school.createMany({ data: schools, skipDuplicates: true });
      await tx.wellnessGuideStep.createMany({
        data: steps.map(([slug, title, summary, instructionsMd], i) => ({
          slug,
          title,
          summary,
          instructionsMd,
          stepNumber: i + 1,
          requiredDocuments: [],
          isPublished: true,
        })),
        skipDuplicates: true,
      });
      await tx.serviceStatus.createMany({
        data: [
          {
            id: 1,
            isOpenToday: false,
            locationName: 'Residencia Universitaria de la UNSCH',
            locationReference: 'Ayacucho, Perú',
            attentionHours: '7:00 a. m. – 1:00 p. m. y 2:00 p. m. – 6:30 p. m.',
            emergencyPhoneUnsch: 'No informado',
          },
        ],
        skipDuplicates: true,
      });
      console.log({
        faculties: faculties.length,
        schools: await tx.school.count(),
        steps: await tx.wellnessGuideStep.count(),
        status: await tx.serviceStatus.count(),
      });
    },
    { timeout: 30000 },
  );
}
loadCatalog()
  .catch(() => {
    console.error('Public catalog transaction failed');
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
