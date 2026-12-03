import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

const CLOUD_AND_INFRA_PATTERNS = [
  '@aws-sdk/*',
  'ioredis',
  'bullmq',
  '@prisma/client',
  'openai',
  'groq-sdk',
  '@google/genai',
  '**/infrastructure/**',
];

export function createBaseEslintConfig() {
  return [
    {
      ignores: [
        '**/node_modules/**',
        '**/dist/**',
        '**/.next/**',
        '**/.open-next/**',
        '**/.wrangler/**',
        '**/coverage/**',
        '**/next-env.d.ts',
      ],
    },
    {
      files: ['**/*.ts', '**/*.tsx'],
      languageOptions: {
        parser: tsParser,
        parserOptions: {
          ecmaVersion: 2022,
          sourceType: 'module',
        },
      },
      plugins: {
        '@typescript-eslint': tsPlugin,
      },
      rules: {
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
        ],
        'no-console': ['warn', { allow: ['warn', 'error'] }],
      },
    },
    {
      // Frontera 1: @campusmente/contracts debe permanecer 100% isomórfico puro
      files: ['packages/contracts/src/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['node:*', 'crypto', 'fs', 'path', 'os', 'child_process'],
                message:
                  'packages/contracts debe ser isomórfico puro (sin módulos nativos de Node.js).',
              },
              {
                group: ['@aws-sdk/*', 'ioredis', 'bullmq', '@prisma/client'],
                message: 'packages/contracts no puede importar adaptadores de infraestructura.',
              },
            ],
          },
        ],
      },
    },
    {
      // Frontera 2: Núcleo Hexagonal (core/ y application/) 100% Cloud-Agnostic (RNF-PORT-01)
      files: ['apps/api/src/core/**/*.ts', 'apps/api/src/modules/*/application/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: CLOUD_AND_INFRA_PATTERNS,
                message:
                  'El núcleo hexagonal (core/application) debe depender únicamente de Puertos (*Port), nunca de adaptadores ni SDKs concretos.',
              },
            ],
          },
        ],
      },
    },
    {
      // Frontera 3: La capa domain/ tampoco puede acoplarse al framework NestJS ni a SDKs
      files: ['apps/api/src/modules/*/domain/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: [...CLOUD_AND_INFRA_PATTERNS, '@nestjs/*'],
                message:
                  'La capa domain/ debe ser TypeScript puro independiente del framework HTTP y de adaptadores cloud/BD.',
              },
            ],
          },
        ],
      },
    },
  ];
}
