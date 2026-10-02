import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/coverage/**",
      "herramientas/**",
      "fuentes/**",
    ],
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
      },
    },
    plugins: {
      "@typescript-eslint": tsPlugin,
    },
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "no-console": ["warn", { allow: ["log", "warn", "error", "info"] }],
    },
  },
  {
    files: ["packages/contracts/src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@prisma/client",
              message:
                "El dominio (@campusmente/contracts) tiene prohibido importar persistencia de Prisma.",
            },
            {
              name: "prisma",
              message:
                "El dominio (@campusmente/contracts) tiene prohibido importar dependencias de Prisma.",
            },
            {
              name: "@nestjs/common",
              message:
                "El dominio (@campusmente/contracts) tiene prohibido importar dependencias de NestJS.",
            },
            {
              name: "@nestjs/core",
              message:
                "El dominio (@campusmente/contracts) tiene prohibido importar dependencias de NestJS.",
            },
          ],
        },
      ],
    },
  },
];
