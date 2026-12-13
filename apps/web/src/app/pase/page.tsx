import { StudentHome } from '../../features/home/student-home';
import '../inicio/student-home.css';
import './pass.css';

export default async function PassPage({
  searchParams,
}: {
  searchParams: Promise<{ evaluacion?: string | string[] }>;
}) {
  const id = (await searchParams).evaluacion;
  return <StudentHome view="pass" initialScreening={typeof id === 'string' ? id : ''} />;
}
