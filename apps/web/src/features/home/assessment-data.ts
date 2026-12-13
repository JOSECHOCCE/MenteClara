import {
  CreateScreeningRequestSchema,
  CreateScreeningResponseSchema,
} from '@campusmente/contracts';
import type { createHttpClient } from '../../lib/api/http-client';

const fortnight = 'Durante las últimas dos semanas, ¿con qué frecuencia te pasó lo siguiente?';
const frequency = ['Nunca', 'Rara vez', 'A veces', 'Con frecuencia', 'Siempre'];
const days = ['Varios días', 'Más de la mitad de los días', 'Casi todos los días'];

export const sections = [
  {
    title: 'Ánimo',
    code: 'PHQ-9',
    icon: 'animo',
    color: '#fbe7d6',
    description: 'Cómo te has sentido en las últimas dos semanas.',
    prompt: fortnight,
    options: ['Nunca', ...days],
    questions: [
      '¿Perdiste el interés o el disfrute al hacer tus actividades?',
      '¿Sentiste tristeza, desánimo o desesperanza?',
      '¿Te costó conciliar o mantener el sueño, o dormiste demasiado?',
      '¿Te faltó energía o sentiste cansancio?',
      '¿Perdiste el apetito o comiste en exceso?',
      '¿Sentiste que habías fracasado o que te habías fallado a ti o a tu familia?',
      '¿Te costó concentrarte en actividades como leer o ver televisión?',
      '¿Te moviste o hablaste con tal lentitud que alguien podría notarlo, o sentiste tanta inquietud que te moviste mucho más de lo habitual?',
      '¿Pensaste que sería mejor estar muerto o pensaste en hacerte daño?',
    ],
  },
  {
    title: 'Ansiedad',
    code: 'GAD-7',
    icon: 'ansiedad',
    color: '#ebe7f9',
    description: 'Con qué frecuencia has sentido nervios o preocupación.',
    prompt: fortnight,
    options: ['Ningún día', ...days],
    questions: [
      '¿Sentiste nerviosismo, ansiedad o tensión?',
      '¿Te costó detener o controlar tus preocupaciones?',
      '¿Te preocupaste demasiado por distintas cosas?',
      '¿Te resultó difícil relajarte?',
      '¿Sentiste tanta inquietud que te costó quedarte en un sitio?',
      '¿Te irritaste con facilidad?',
      '¿Sentiste miedo de que ocurriera algo muy malo?',
    ],
  },
  {
    title: 'Sueño',
    code: '',
    icon: 'sueno',
    color: '#dfedf9',
    description: 'Cómo has dormido y qué tan reparador ha sido tu descanso.',
    prompt: 'Durante los últimos siete días, ¿con qué frecuencia te pasó lo siguiente?',
    options: frequency,
    questions: [
      '¿Te costó quedarte dormido?',
      '¿Te despertaste durante la noche y te costó volver a dormir?',
      '¿Sentiste que tu sueño fue de mala calidad?',
      '¿Te levantaste sin sentir que habías descansado?',
    ],
  },
  {
    title: 'Cansancio académico',
    code: '',
    icon: 'cansancio',
    color: '#f8eecf',
    description: 'Cómo te afectan las exigencias de tus estudios.',
    prompt: fortnight,
    options: frequency,
    questions: [
      '¿Sentiste que las tareas o los exámenes te sobrepasaban?',
      '¿Te faltó energía para concentrarte en tus estudios?',
      '¿Sentiste desgaste emocional por tus estudios?',
      '¿Terminaste la jornada de estudio con agotamiento?',
      '¿Te costó recuperar la motivación para estudiar?',
    ],
  },
  {
    title: 'Seguridad',
    code: '',
    icon: 'seguridad',
    color: '#dfefe8',
    description: 'Tu seguridad y posibles pensamientos de hacerte daño.',
    prompt: 'Piensa en cómo te sientes en este momento.',
    options: ['No', 'Sí'],
    questions: ['¿En este momento estás pensando en hacerte daño o en quitarte la vida?'],
  },
];

export const totalQuestions = sections.reduce((sum, section) => sum + section.questions.length, 0);

export async function submitAssessment(
  http: ReturnType<typeof createHttpClient>,
  answers: number[][],
) {
  const [phq9, gad7, sleepBrief, burnoutUnsch, safety] = answers;
  const payload = CreateScreeningRequestSchema.parse({
    phq9,
    gad7,
    sleepBrief,
    burnoutUnsch,
    safetyDirectConfirmation: safety?.[0],
  });
  return CreateScreeningResponseSchema.parse(await http.post('/api/v1/screenings', payload));
}
