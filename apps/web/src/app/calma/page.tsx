import { CalmToolTypeSchema } from '@campusmente/contracts';
import { StudentHome } from '../../features/home/student-home';
import '../inicio/student-home.css';
import './calm.css';
import './calm-practices.css';
import './study-plan.css';

export default async function CalmPage({
  searchParams,
}: {
  searchParams: Promise<{ ejercicio?: string | string[] }>;
}) {
  const tool = CalmToolTypeSchema.safeParse((await searchParams).ejercicio);
  return <StudentHome key={tool.data ?? 'center'} view="calm" initialTool={tool.data} />;
}
