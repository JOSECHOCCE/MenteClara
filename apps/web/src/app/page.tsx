import { DimensionSchema, RoleSchema } from '@campusmente/contracts';

export default function HomePage() {
  const roles = RoleSchema.options;
  const dimensions = DimensionSchema.options;

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">MenteClara UNSCH v2</h1>
      <p className="mt-2 text-sm text-slate-600">
        Monorepo técnico inicializado (Bloque 0 · MC-002). El diseño completo PWA Mobile-First se
        construirá en el Bloque 5 mediante Figma MCP y 21st.
      </p>
      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-700">
        <p>Roles del sistema: {roles.join(', ')}</p>
        <p className="mt-1">Dimensiones psicométricas: {dimensions.join(', ')}</p>
      </div>
    </main>
  );
}
