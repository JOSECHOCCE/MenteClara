import { verify as verifyArgon2 } from '@node-rs/argon2';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runSeed } from '../../prisma/seed';

const DEFAULT_DOCKER_DB_URL =
  'postgresql://menteclara:menteclara_dev_password@127.0.0.1:5433/menteclara_db?schema=public';

function resolveIsolatedTestDatabaseUrl(): string {
  const candidate = process.env['TEST_DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
  const parsed = new URL(candidate);
  if (parsed.port === '5432' && process.env['ALLOW_NATIVE_5432_TESTS'] !== 'true') {
    throw new Error(
      'Seguridad: test:db bloquea el puerto 5432 para no alterar PostgreSQL nativo; usa el contenedor Docker en 5433.',
    );
  }
  return candidate;
}

const EXPECTED_TABLES = [
  'ai_preclinical_reports',
  'audit_logs',
  'backup_records',
  'calm_tool_sessions',
  'consents',
  'context_passes',
  'crisis_events',
  'daily_checkins',
  'faculties',
  'knowledge_chunks',
  'knowledge_documents',
  'schools',
  'screening_answers',
  'screening_dimension_scores',
  'screenings',
  'service_status',
  'sessions',
  'users',
  'wellness_guide_steps',
] as const;

const EXPECTED_INDEXES = [
  'idx_audit_logs_created_action',
  'idx_context_passes_status_expires',
  'idx_daily_checkins_user_date',
  'idx_knowledge_chunks_embedding_hnsw',
  'idx_screenings_school_completed_risk',
  'idx_screenings_user_completed',
] as const;

const EXPECTED_FACULTY_CODES = [
  'FCA',
  'FCB',
  'FCE',
  'FCEAC',
  'FCS',
  'FCSOC',
  'FDCP',
  'FIMGC',
  'FIQM',
] as const;

describe('MC-004 Prisma v2 Schema, SQL Migration, HNSW pgvector & UNSCH Seed (PostgreSQL real)', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    const databaseUrl = resolveIsolatedTestDatabaseUrl();
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('contains exactly the 19 normalized domain tables plus required relational and HNSW indexes', async () => {
    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
      ORDER BY tablename ASC;
    `;
    expect(tables.map((t) => t.tablename)).toEqual([...EXPECTED_TABLES]);

    const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname = ANY(${[...EXPECTED_INDEXES]}::text[])
      ORDER BY indexname ASC;
    `;
    expect(indexes.map((i) => i.indexname)).toEqual([...EXPECTED_INDEXES]);
  });

  it('seeds UNSCH catalog (9 faculties, 28 schools), visual guide, service status, RAG docs and 3 roles idempotently with Argon2id', async () => {
    await runSeed(prisma);
    await runSeed(prisma);

    const faculties = await prisma.faculty.findMany({ orderBy: { code: 'asc' } });
    expect(faculties.map((f) => f.code)).toEqual([...EXPECTED_FACULTY_CODES]);

    const schoolsCount = await prisma.school.count();
    expect(schoolsCount).toBe(28);

    const serviceStatus = await prisma.serviceStatus.findUnique({ where: { id: 1 } });
    expect(serviceStatus).not.toBeNull();
    expect(serviceStatus?.locationName).toContain('UNSCH');

    const guideStepsCount = await prisma.wellnessGuideStep.count({ where: { isPublished: true } });
    expect(guideStepsCount).toBeGreaterThanOrEqual(4);

    const docsCount = await prisma.knowledgeDocument.count();
    expect(docsCount).toBeGreaterThanOrEqual(5);

    const demoUsers = await prisma.user.findMany({
      where: {
        email: {
          in: [
            'estudiante.unsch@menteclara.local',
            'psicologo.unsch@menteclara.local',
            'admin.unsch@menteclara.local',
          ],
        },
      },
      orderBy: { role: 'asc' },
    });
    expect(demoUsers).toHaveLength(3);

    const student = demoUsers.find((u) => u.role === 'STUDENT');
    const psychologist = demoUsers.find((u) => u.role === 'PSYCHOLOGIST');
    const admin = demoUsers.find((u) => u.role === 'ADMIN');

    expect(student?.schoolId).toBeTruthy();
    expect(student?.academicCycle).toBeGreaterThanOrEqual(1);
    expect(psychologist?.schoolId).toBeNull();
    expect(admin?.schoolId).toBeNull();

    const expectedDemoPassword = process.env['SEED_DEMO_PASSWORD'] ?? 'MenteClara#UNSCH2026';
    for (const user of demoUsers) {
      expect(user.passwordHash.startsWith('$argon2id$')).toBe(true);
      await expect(verifyArgon2(user.passwordHash, expectedDemoPassword)).resolves.toBe(true);
    }
  });

  it('stores and queries 768-dim pgvector embeddings by cosine distance using HNSW index', async () => {
    const slug = `test-rag-vector-${Date.now()}`;
    const vecA = `[${[1, ...Array(767).fill(0)].join(',')}]`;
    const vecB = `[${[0, 1, ...Array(766).fill(0)].join(',')}]`;
    const queryVec = `[${[0.98, 0.02, ...Array(766).fill(0)].join(',')}]`;

    const doc = await prisma.knowledgeDocument.create({
      data: {
        slug,
        title: 'Prueba Vectorial Temporal',
        dimensionTag: 'SLEEP',
        sourceReference: 'UNSCH Test',
        contentMd: 'Contenido de prueba para pgvector 768 dims.',
        checksumSha256: 'a'.repeat(64),
        indexStatus: 'INDEXED',
      },
    });

    try {
      await prisma.$executeRaw`
        INSERT INTO knowledge_chunks (id, document_id, chunk_index, content, token_count, embedding, metadata)
        VALUES
          (gen_random_uuid(), ${doc.id}::uuid, 0, 'Chunk sueño cercano', 12, ${vecA}::vector(768), '{"tag":"SLEEP"}'::jsonb),
          (gen_random_uuid(), ${doc.id}::uuid, 1, 'Chunk lejano', 10, ${vecB}::vector(768), '{"tag":"OTHER"}'::jsonb);
      `;

      const nearest = await prisma.$queryRaw<Array<{ content: string; distance: number }>>`
        SELECT content, (embedding <=> ${queryVec}::vector(768))::float8 AS distance
        FROM knowledge_chunks
        WHERE document_id = ${doc.id}::uuid
        ORDER BY embedding <=> ${queryVec}::vector(768) ASC
        LIMIT 1;
      `;

      expect(nearest).toHaveLength(1);
      expect(nearest[0]?.content).toBe('Chunk sueño cercano');
      expect(nearest[0]?.distance).toBeLessThan(0.05);
    } finally {
      await prisma.knowledgeDocument.delete({ where: { id: doc.id } });
    }
  });

  it('enforces PostgreSQL CHECK constraints for clinical scales and singleton service status', async () => {
    const student = await prisma.user.findUniqueOrThrow({
      where: { email: 'estudiante.unsch@menteclara.local' },
    });

    await expect(
      prisma.dailyCheckin.create({
        data: {
          userId: student.id,
          checkinDate: new Date('2026-12-03'),
          moodScore: 9,
          sleepScore: 3,
          academicLoadScore: 3,
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.$executeRaw`INSERT INTO service_status (id, is_open_today, attention_hours, location_name, location_reference, emergency_phone_unsch) VALUES (2, true, '08:00-13:00', 'X', 'Y', '113');`,
    ).rejects.toThrow();
  });
});
