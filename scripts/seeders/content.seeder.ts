import type { PrismaClient } from "@prisma/client";
import {
  SeedModuleId,
  SYNTHETIC_SEED_TAG,
  ContentCategory,
  ContentResourceType,
  ContentVersionStatus,
  type SeedModuleResult,
} from "@campusmente/contracts";
import type { ModuleSeeder } from "./seed-types.js";

/**
 * UUID v4 determinístico para el evento de auditoría de inicialización sintética de Contenido (CM-CNT-008).
 */
export const F2_CONTENT_AUDIT_ID = "00000000-0000-4000-8000-000000000003";

export interface SyntheticContentDefinition {
  slug: string;
  category: ContentCategory;
  resourceType: ContentResourceType;
  title: string;
  summary: string;
  bodyMarkdown: string;
  sourceReference: string;
  status: ContentVersionStatus;
  versionNumber: number;
}

/**
 * Catálogo sintético verificado de recursos psicoeducativos para CampusMente UNSCH (CM-CNT-008 / DOC-09 §10).
 * Toda información clínica y pedagógica cuenta con fuentes formales MINSA, OMS u OPS,
 * redactada con lenguaje empático, no patologizante y orientada a la vida universitaria.
 */
export const SYNTHETIC_CONTENT_CATALOG: SyntheticContentDefinition[] = [
  {
    slug: "ansiedad-examenes-universitarios",
    category: ContentCategory.ANXIETY,
    resourceType: ContentResourceType.ARTICLE,
    title: `Manejo de la ansiedad y el estrés académico ante exámenes (${SYNTHETIC_SEED_TAG})`,
    summary:
      "Estrategias prácticas de respiración y reestructuración de pensamientos automáticos ante evaluaciones universitarias.",
    bodyMarkdown: `## Manejo de la Ansiedad ante Evaluaciones Académicas

La ansiedad ante los exámenes es una reacción natural del organismo cuando percibimos una evaluación como una situación amenazante o de alto impacto.

### 1. ¿Cómo se manifiesta?
- **Cognitivo:** Pensamientos de autocrítica ("no podré aprobar", "se me olvidará todo"), rumiación mental.
- **Fisiológico:** Tensión muscular, palpitaciones, respiración superficial, sequedad en la boca.
- **Conductual:** Procrastinación previa, postergación del estudio, bloqueo mental ("quedarse en blanco").

### 2. Estrategias de Afrontamiento Inmediatas
1. **Respiración Diafragmática Lenta:** Inhala en 4 tiempos inflando el abdomen, mantén 2 segundos y exhala en 6 tiempos por la boca. Realiza 4 ciclos antes de recibir el examen.
2. **Reestructuración de Pensamientos:** Cuestiona afirmaciones absolutistas. Reemplaza *"si desapruebo mi futuro se arruinará"* por *"esta evaluación es importante, pero no define mi valor ni mi capacidad profesional"*.
3. **Pausas de Estudio Estructuradas:** Aplica bloques de estudio de 45 minutos seguidos de 10 minutos de desconexión sin pantallas.

### 3. Cuándo Buscar Apoyo
Si la ansiedad te paraliza persistentemente durante los periodos lectivos o interfiere con tu descanso, acércate al servicio de psicología universitaria para un acompañamiento personalizado.`,
    sourceReference:
      "Guía Técnica de Salud Mental en Emergencias y Poblaciones Educativas - MINSA Perú (2023) / Protocolo UNSCH Bienestar Universitario",
    status: ContentVersionStatus.PUBLISHED,
    versionNumber: 1,
  },
  {
    slug: "ejercicio-respiracion-diafragmatica",
    category: ContentCategory.STRESS,
    resourceType: ContentResourceType.EXERCISE,
    title: `Ejercicio guiado de respiración diafragmática 4-7-8 (${SYNTHETIC_SEED_TAG})`,
    summary:
      "Paso a paso para activar la respuesta de relajación del sistema parasimpático en momentos de sobrecarga o tensión aguda.",
    bodyMarkdown: `## Ejercicio Guiado: Respiración Diafragmática 4-7-8

Este ejercicio somático busca reducir el ritmo cardíaco y activar el nervio vago para inducir calma en menos de 5 minutos.

### Instrucciones Previas
- Siéntate cómodamente con la espalda recta y los pies apoyados en el suelo.
- Coloca una mano sobre tu pecho y la otra sobre tu abdomen.
- La mano del abdomen debe ser la que más se mueva.

### Pasos del Ejercicio
1. **Vacía tus pulmones:** Exhala todo el aire residual por la boca haciendo un suave sonido de alivio.
2. **Inhala por la nariz (4 segundos):** Siente cómo tu abdomen se expande suavemente.
3. **Retén el aire con calma (7 segundos):** Mantén la postura sin generar tensión en hombros o mandíbula.
4. **Exhala lentamente por la boca (8 segundos):** Libera el aire suave y constantemente entre los labios entreabiertos.
5. **Repetición:** Completa 4 ciclos seguidos. Observa las sensaciones de tu cuerpo sin juzgarlas.`,
    sourceReference:
      "Manual de Intervención Psicológica en Crisis y Manejo del Estrés Agudo - OPS/OMS (2022)",
    status: ContentVersionStatus.PUBLISHED,
    versionNumber: 1,
  },
  {
    slug: "higiene-del-sueno-rendimiento",
    category: ContentCategory.SLEEP,
    resourceType: ContentResourceType.FAQ,
    title: `Higiene del sueño y recuperación cognitiva para estudiantes (${SYNTHETIC_SEED_TAG})`,
    summary:
      "Respuestas a dudas habituales sobre cafeína, pantallas antes de dormir y ciclos circadianos en época de evaluaciones.",
    bodyMarkdown: `## Preguntas Frecuentes sobre el Sueño en la Universidad

### ¿Por qué trasnochar para estudiar suele ser contraproducente?
Durante las fases de sueño profundo y sueño REM, el cerebro consolida la memoria de largo plazo y limpia subproductos metabólicos. Privarse de sueño reduce la memoria de trabajo hasta en un 40% al día siguiente.

### ¿Hasta qué hora es prudente consumir café o bebidas energizantes?
La vida media de la cafeína oscila entre 5 y 7 horas. Se recomienda suspender su consumo al menos 6 horas antes de acostarse para no fragmentar las fases profundas del descanso.

### ¿Qué hago si tengo insomnio antes de una entrega importante?
- No te quedes en la cama dando vueltas más de 20 minutos.
- Levántate, ve a un lugar con luz tenue y realiza una actividad relajante (lectura en papel, respiración).
- Regresa a la cama únicamente cuando sientas somnolencia.`,
    sourceReference:
      "Guía de Práctica Clínica para Trastornos del Sueño en Adultos - Instituto Nacional de Salud Mental 'HD-HN' (MINSA 2021)",
    status: ContentVersionStatus.PUBLISHED,
    versionNumber: 1,
  },
  {
    slug: "reconociendo-animo-decaido",
    category: ContentCategory.DEPRESSION_INFO,
    resourceType: ContentResourceType.ARTICLE,
    title: `Diferencias entre tristeza transitoria y ánimo decaído persistente (${SYNTHETIC_SEED_TAG})`,
    summary:
      "Pautas psicoeducativas no patologizantes para evaluar el nivel de energía, desmotivación y cuándo solicitar orientación profesional.",
    bodyMarkdown: `## Reconociendo el Ánimo Decaído en la Etapa Universitaria

Sentir tristeza, frustración o cansancio ante contratiempos académicos es parte de la experiencia humana habitual. Sin embargo, cuando estos estados se prolongan en el tiempo, merecen nuestra atención reflexiva y afectuosa.

### Señales de Tristeza Cotidiana
- Reacción comprensible ante una pérdida, ruptura o examen adverso.
- El malestar fluctúa y permite disfrutar de momentos de conexión con amigos o actividades recreativas.
- Mantiene la capacidad de proyectarse en metas a mediano plazo.

### Señales de Ánimo Decaído Persistente
- Pérdida de interés o placer generalizado (anhedonia) durante más de dos semanas consecutivas.
- Fatiga constante que no remite tras el descanso.
- Sentimientos intensos de culpa, inutilidad o desesperanza.
- Retraimiento social marcado y abandono del autocuidado.

### Cómo te acompaña CampusMente
Puedes realizar un cuestionario breve (PHQ-9) para entender mejor tu estado actual y recibir orientación personalizada y confidencial.`,
    sourceReference:
      "Guía de Práctica Clínica para el Diagnóstico y Tratamiento de la Depresión - MINSA (R.M. N° 407-2020/MINSA)",
    status: ContentVersionStatus.PUBLISHED,
    versionNumber: 1,
  },
  {
    slug: "primera-visita-bienestar-unsch",
    category: ContentCategory.FIRST_VISIT,
    resourceType: ContentResourceType.ARTICLE,
    title: `Qué esperar en tu primera orientación en Bienestar Universitario UNSCH (${SYNTHETIC_SEED_TAG})`,
    summary:
      "Información clara sobre confidencialidad, consentimiento informado, tiempos de atención y espacios de escucha en el campus.",
    bodyMarkdown: `## Tu Primera Visita al Área de Psicología de la UNSCH

Dar el paso de buscar apoyo emocional puede generar incertidumbre o temores. Aquí te explicamos cómo es el proceso de orientación en nuestra universidad.

### 1. Confidencialidad Absoluta
Todo lo conversado con el profesional de salud mental está protegido por el secreto profesional y la Ley de Salud Mental N° 30947. Tus notas, docentes o compañeros no tienen acceso a tus registros.

### 2. Estructura de la Primera Sesión
- **Recepción cálida y sin juzgar:** El profesional te escuchará con empatía sobre el motivo que te motivó a acudir.
- **Consentimiento Informado:** Se te explicarán los alcances, derechos y acuerdos mutuos de la atención.
- **Clarificación de objetivos:** Juntos definirán qué áreas prioritarias trabajar (estrés, relaciones, adaptación, etc.).

### 3. Ubicación y Contacto
El consultorio de Psicología se encuentra ubicado en el Pabellón de Bienestar Universitario, Campus Central UNSCH. También puedes coordinar turnos a través de este portal.`,
    sourceReference:
      "Reglamento de Bienestar Universitario y Salud Estudiantil - UNSCH (2024)",
    status: ContentVersionStatus.PUBLISHED,
    versionNumber: 1,
  },
  {
    slug: "lineas-ayuda-urgente-huamanga",
    category: ContentCategory.CRISIS,
    resourceType: ContentResourceType.CRISIS_GUIDANCE,
    title: `Canales de apoyo prioritario y contacto de urgencia en Ayacucho (${SYNTHETIC_SEED_TAG})`,
    summary:
      "Directorio verificado de la Línea 113 opción 5 (MINSA), Centros de Salud Mental Comunitarios en Huamanga y Bienestar UNSCH.",
    bodyMarkdown: `## Canales de Apoyo y Atención de Urgencia

Si tú o algún compañero atraviesa una situación de sufrimiento emocional agudo, ideación de daño o crisis desbordante, estos canales están disponibles las 24 horas.

### 1. Línea 113 Salud Mental (MINSA)
- **Teléfono:** 113 (opción 5)
- **Horario:** 24 horas al día, los 365 días del año.
- **Costo:** Gratuito desde cualquier operador (móvil o fijo a nivel nacional).
- **Atención:** Profesionales en psicología del Ministerio de Salud.

### 2. Centros de Salud Mental Comunitarios (CSMC Huamanga)
- **CSMC Huamanga:** Jr. Bellido N° 450, Huamanga. Atención ambulatoria especializada y multidisciplinaria.
- **CSMC San Juan Bautista:** Av. Los Libertadores, Ayacucho.

### 3. Bienestar Universitario UNSCH
- **Horario de oficina:** Lunes a Viernes de 8:00 a 16:00 horas.
- **Correo institucional:** bienestar.salud@unsch.edu.pe`,
    sourceReference:
      "Directorio Nacional de Centros de Salud Mental Comunitarios y Línea 113 - MINSA Perú (2024)",
    status: ContentVersionStatus.PUBLISHED,
    versionNumber: 1,
  },
  {
    slug: "borrador-estrategias-procrastinacion-demo",
    category: ContentCategory.SYSTEM_HELP,
    resourceType: ContentResourceType.ARTICLE,
    title: `Borrador editorial: Técnicas para vencer la procrastinación académica (${SYNTHETIC_SEED_TAG})`,
    summary:
      "Recurso demostrativo en fase de borrador no publicado para verificar el aislamiento estricto frente a estudiantes.",
    bodyMarkdown: `## Técnicas para Vencer la Procrastinación (Borrador Interno)

Este documento se encuentra en proceso de redacción y evaluación clínica interna por el equipo de psicología.
No debe ser indexado en el catálogo público ni visualizado por estudiantes (RF-CONT-03/CA-01).`,
    sourceReference: "Documento de Trabajo Interno - Psicología UNSCH",
    status: ContentVersionStatus.DRAFT,
    versionNumber: 1,
  },
];

/**
 * Seeder modular del catálogo de contenido psicoeducativo (CM-CNT-008).
 */
export const contentSeeder: ModuleSeeder = {
  moduleId: SeedModuleId.F6_CONTENT,
  description:
    "Catálogo psicoeducativo demo con respaldo bibliográfico y control de versiones (CM-CNT-008)",

  async seed(prisma: PrismaClient): Promise<SeedModuleResult> {
    let created = 0;
    let updated = 0;
    const skipped = 0;

    // 1. Resolver usuario profesional responsable (autor) y revisor sintético
    let authorUser = await prisma.user.findFirst({
      where: { email: "psychologist.a@unsch.edu.pe" },
    });

    if (!authorUser) {
      authorUser = await prisma.user.findFirst({
        where: {
          userRoles: {
            some: { role: { code: { in: ["PSYCHOLOGIST", "ADMIN"] } } },
          },
        },
      });
    }

    let reviewerUser = await prisma.user.findFirst({
      where: { email: "reviewer.clinical@unsch.edu.pe" },
    });

    if (!reviewerUser) {
      reviewerUser = authorUser;
    }

    if (!authorUser) {
      // Si no existe ningún usuario previo, crear un autor sintético temporal de soporte
      authorUser = await prisma.user.create({
        data: {
          email: "content.author.synthetic@unsch.edu.pe",
          fullName: `Autor Sintético Contenidos (${SYNTHETIC_SEED_TAG})`,
          passwordHash: "unusable_synthetic_hash",
          status: "ACTIVE",
        },
      });
      reviewerUser = authorUser;
      created++;
    }

    const now = new Date();

    // 2. Sembrar recursos y versiones del catálogo
    for (const item of SYNTHETIC_CONTENT_CATALOG) {
      const existingResource = await prisma.contentResource.findUnique({
        where: { slug: item.slug },
        include: { versions: true },
      });

      let resourceId = existingResource?.id;

      if (!existingResource) {
        const newResource = await prisma.contentResource.create({
          data: {
            slug: item.slug,
            category: item.category,
            resourceType: item.resourceType,
          },
        });
        resourceId = newResource.id;
        created++;
      } else {
        await prisma.contentResource.update({
          where: { id: existingResource.id },
          data: {
            category: item.category,
            resourceType: item.resourceType,
          },
        });
        updated++;
      }

      if (!resourceId) continue;

      const existingVersion = await prisma.contentVersion.findUnique({
        where: {
          contentResourceId_versionNumber: {
            contentResourceId: resourceId,
            versionNumber: item.versionNumber,
          },
        },
      });

      let versionId = existingVersion?.id;

      if (!existingVersion) {
        const newVersion = await prisma.contentVersion.create({
          data: {
            contentResourceId: resourceId,
            versionNumber: item.versionNumber,
            title: item.title,
            summary: item.summary,
            bodyMarkdown: item.bodyMarkdown,
            sourceReference: item.sourceReference,
            status: item.status,
            publishedAt:
              item.status === ContentVersionStatus.PUBLISHED ? now : null,
            validFrom:
              item.status === ContentVersionStatus.PUBLISHED ? now : null,
            createdByUserId: authorUser.id,
            approvedByUserId:
              item.status === ContentVersionStatus.PUBLISHED
                ? reviewerUser?.id
                : null,
          },
        });
        versionId = newVersion.id;
        created++;
      } else {
        await prisma.contentVersion.update({
          where: { id: existingVersion.id },
          data: {
            title: item.title,
            summary: item.summary,
            bodyMarkdown: item.bodyMarkdown,
            sourceReference: item.sourceReference,
            status: item.status,
          },
        });
        updated++;
      }

      // Si el recurso es publicado, vincular el puntero oficial activo
      if (item.status === ContentVersionStatus.PUBLISHED && versionId) {
        await prisma.contentResource.update({
          where: { id: resourceId },
          data: {
            currentVersionId: versionId,
          },
        });
      }
    }

    // 3. Registrar auditoría inmutable de inicialización sintética
    const existingAudit = await prisma.auditEvent.findUnique({
      where: { id: F2_CONTENT_AUDIT_ID },
    });

    if (!existingAudit) {
      await prisma.auditEvent.create({
        data: {
          id: F2_CONTENT_AUDIT_ID,
          action: "CONTENT_BOOTSTRAP_SEEDED",
          entityType: "ContentModule",
          entityId: F2_CONTENT_AUDIT_ID,
          actorId: authorUser.id,
          actorRole: "ADMIN",
          outcome: "SUCCESS",
          metadata: {
            marker: SYNTHETIC_SEED_TAG,
            catalogItemsCount: SYNTHETIC_CONTENT_CATALOG.length,
            timestamp: now.toISOString(),
          },
        },
      });
      created++;
    }

    return {
      moduleId: SeedModuleId.F6_CONTENT,
      created,
      updated,
      skipped,
    };
  },

  async reset(prisma: PrismaClient): Promise<{ cleared: number }> {
    let cleared = 0;

    // Eliminar recursos sintéticos según sus slugs
    const syntheticSlugs = SYNTHETIC_CONTENT_CATALOG.map((c) => c.slug);
    const resources = await prisma.contentResource.findMany({
      where: { slug: { in: syntheticSlugs } },
      select: { id: true },
    });

    if (resources.length > 0) {
      const resourceIds = resources.map((r) => r.id);

      // Eliminar versiones asociadas
      const delVersions = await prisma.contentVersion.deleteMany({
        where: { contentResourceId: { in: resourceIds } },
      });
      cleared += delVersions.count;

      // Eliminar los recursos
      const delResources = await prisma.contentResource.deleteMany({
        where: { id: { in: resourceIds } },
      });
      cleared += delResources.count;
    }

    // Eliminar auditoría asociada
    try {
      await prisma.auditEvent.delete({
        where: { id: F2_CONTENT_AUDIT_ID },
      });
      cleared++;
    } catch {
      // Ignorar si no existía el registro
    }

    return { cleared };
  },
};
