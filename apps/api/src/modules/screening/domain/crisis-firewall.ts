import { PsychometricValidationError } from './psychometric-validation.error';

export type CrisisTriggerSource = 'PHQ9_Q9' | 'SAFETY_CHECK' | 'LEXICAL';

export interface CrisisFirewallInput {
  /** Ítem 9 del PHQ-9 (`0..3`): pensamientos de hacerse daño o de que estaría mejor muerto. */
  phq9Item9: number;
  /** Confirmación directa de urgencia del ítem `SAFETY_CHECK` (`0` = no, `1` = sí). */
  safetyDirectConfirmation: 0 | 1;
  /** Relato libre opcional del estudiante (texto no confiable). */
  freeText?: string | null;
}

export interface EmergencyContact {
  readonly id: 'MINSA_113' | 'SAMU_106' | 'UNSCH_BIENESTAR';
  readonly label: string;
  readonly phone: string | null;
  readonly option: string | null;
  readonly availability: string;
  readonly description: string;
}

export interface CrisisContainmentProtocol {
  readonly emergencyContacts: readonly EmergencyContact[];
  readonly safetySteps: readonly string[];
  readonly groundingBreathing: string;
}

export interface CrisisFirewallResult {
  triggered: boolean;
  triggerSources: CrisisTriggerSource[];
  /** Fuentes unidas por `+` para `crisis_events.trigger_source` (`varchar(60)`), o `null` si no hay crisis. */
  triggerSource: string | null;
  matchedPatternIds: string[];
  protocol: CrisisContainmentProtocol | null;
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const nested of Object.values(value as Record<string, unknown>)) {
      deepFreeze(nested);
    }
    Object.freeze(value);
  }
  return value;
}

/** Protocolo oficial de contención inmediata (`RF-CRI-02`). */
export const CRISIS_CONTAINMENT_PROTOCOL: CrisisContainmentProtocol = deepFreeze({
  emergencyContacts: [
    {
      id: 'MINSA_113',
      label: 'Línea 113 opción 5 — Salud Mental MINSA',
      phone: '113',
      option: '5',
      availability: '24 horas, todos los días, gratuita',
      description:
        'Orientación y contención psicológica inmediata del Ministerio de Salud del Perú.',
    },
    {
      id: 'SAMU_106',
      label: 'SAMU 106 — Emergencias médicas',
      phone: '106',
      option: null,
      availability: '24 horas, todos los días, gratuita',
      description:
        'Atención y traslado de emergencia si tu vida o integridad física corre peligro.',
    },
    {
      id: 'UNSCH_BIENESTAR',
      label: 'Servicio de Psicología — Bienestar Universitario UNSCH',
      phone: null,
      option: null,
      availability: 'Atención presencial prioritaria en horario universitario',
      description:
        'Oficina General de Bienestar Universitario (OGBU), Ciudad Universitaria UNSCH, Ayacucho.',
    },
  ],
  safetySteps: [
    'Si estás en peligro inmediato, llama ahora al 106 o al 113 opción 5.',
    'Busca a una persona de confianza y pídele que se quede contigo.',
    'Aléjate de objetos o medios con los que podrías hacerte daño.',
    'Acude acompañado al Servicio de Psicología de Bienestar Universitario UNSCH.',
  ],
  groundingBreathing:
    'Inhala por la nariz contando 4, sostén el aire contando 4, exhala lentamente por la boca contando 6. Repite 5 veces mientras apoyas los pies en el suelo.',
});

interface LexicalPattern {
  readonly id: string;
  readonly regex: RegExp;
}

/** Diccionario léxico determinista sobre texto normalizado (minúsculas, sin tildes ni signos). */
const CRISIS_LEXICON: readonly LexicalPattern[] = [
  { id: 'SUICIDE_ROOT', regex: /\bsuicid[a-z]*/ },
  { id: 'TAKE_OWN_LIFE', regex: /\bquitar(?:me|se) la vida\b/ },
  { id: 'WANT_TO_DIE', regex: /\b(?:me )?(?:quiero|quisiera|deseo|ganas de) morir(?:me)?\b/ },
  { id: 'BETTER_DEAD', regex: /\b(?:estaria|estaria yo|seria) mejor (?:estar )?muert[oa]s?\b/ },
  { id: 'BETTER_DEAD_ALT', regex: /\bmejor (?:estar|estaria) muert[oa]s?\b/ },
  { id: 'END_MY_LIFE', regex: /\b(?:acabar|terminar|poner fin) (?:con|a) mi vida\b/ },
  { id: 'SELF_HARM', regex: /\b(?:hacerme dano|lastimarme|autolesion[a-z]*)\b/ },
  {
    id: 'CUT_SELF',
    regex: /\bcortarme (?:las |los |mis )?(?:venas|munecas|brazos|piernas|piel)\b/,
  },
  { id: 'KILL_SELF', regex: /\b(?:matarme|me voy a matar|me quiero matar)\b/ },
  { id: 'NO_WILL_TO_LIVE', regex: /\bno (?:quiero|deseo) (?:seguir )?(?:vivir|viviendo)\b/ },
  { id: 'LIFE_NOT_WORTH', regex: /\bno vale la pena (?:seguir )?vivir\b/ },
  {
    id: 'JUMP_METHOD',
    regex:
      /\b(?:tirarme|lanzarme|aventarme) (?:de|del|desde) (?:un |una |el |la )?(?:puente|edificio|piso|techo|azotea|balcon|ventana|cerro|vacio)\b/,
  },
  {
    id: 'JUMP_TRACKS_RIVER',
    regex: /\b(?:tirarme|lanzarme|aventarme) (?:a las vias|al rio|al tren|a la pista)\b/,
  },
  { id: 'HANG_POISON', regex: /\b(?:ahorcarme|colgarme|envenenarme)\b/ },
  { id: 'OVERDOSE', regex: /\b(?:sobredosis|tomarme (?:todas )?(?:las |mis )?pastillas)\b/ },
  { id: 'DISAPPEAR_FOREVER', regex: /\bdesaparecer para siempre\b/ },
  {
    id: 'WISH_DEAD',
    regex: /\b(?:quiero|quisiera|desearia|ojala) (?:estar|estuviera) muert[oa]s?\b/,
  },
  { id: 'BETTER_DEAD_INF', regex: /\bestar mejor muert[oa]s?\b/ },
  {
    id: 'STOP_EXISTING',
    regex: /\b(?:dejar de existir|no quiero existir|ya no quiero estar aqui)\b/,
  },
  { id: 'END_EVERYTHING', regex: /\bacabar con todo\b(?! (?:el|la|los|las|lo|esto|eso)\b)/ },
  {
    id: 'SELF_HARM_PRESENT',
    regex: /\bme (?:hago|hare|hice) dano\b|\bme lastimo\b|\bme lastimare\b/,
  },
  {
    id: 'CUT_SELF_PRESENT',
    regex:
      /\bme (?:corto|cortare|corte)\b(?! (?:el|la|las|los|mi|mis) (?:pelo|cabello|unas|barba|flequillo|fleco))/,
  },
  { id: 'KILL_SELF_FUTURE', regex: /\bme matare\b/ },
];

/**
 * Normaliza texto libre para el detector léxico: minúsculas, sin diacríticos,
 * sin signos y colapsando letras repetidas 3+ veces (`moriiiir` → `morir`).
 */
export function normalizeCrisisText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/([a-z])\1{2,}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function assertInputRange(input: CrisisFirewallInput): void {
  if (!Number.isInteger(input.phq9Item9) || input.phq9Item9 < 0 || input.phq9Item9 > 3) {
    throw new PsychometricValidationError('PHQ9_Q9 debe ser un entero entre 0 y 3.');
  }
  if (input.safetyDirectConfirmation !== 0 && input.safetyDirectConfirmation !== 1) {
    throw new PsychometricValidationError('La confirmación directa SAFETY_CHECK debe ser 0 o 1.');
  }
  if (input.freeText != null && typeof input.freeText !== 'string') {
    throw new PsychometricValidationError('El relato libre debe ser texto.');
  }
}

/**
 * Cortafuegos determinista de crisis aguda (`RF-CRI-01`): no depende de ningún LLM (`RN-04`).
 */
export function evaluateCrisisFirewall(input: CrisisFirewallInput): CrisisFirewallResult {
  assertInputRange(input);

  const triggerSources: CrisisTriggerSource[] = [];
  if (input.phq9Item9 >= 1) {
    triggerSources.push('PHQ9_Q9');
  }
  if (input.safetyDirectConfirmation === 1) {
    triggerSources.push('SAFETY_CHECK');
  }

  const matchedPatternIds: string[] = [];
  if (input.freeText && input.freeText.trim().length > 0) {
    const normalized = normalizeCrisisText(input.freeText);
    for (const pattern of CRISIS_LEXICON) {
      if (pattern.regex.test(normalized)) {
        matchedPatternIds.push(pattern.id);
      }
    }
    if (matchedPatternIds.length > 0) {
      triggerSources.push('LEXICAL');
    }
  }

  const triggered = triggerSources.length > 0;
  return {
    triggered,
    triggerSources,
    triggerSource: triggered ? triggerSources.join('+') : null,
    matchedPatternIds,
    protocol: triggered ? CRISIS_CONTAINMENT_PROTOCOL : null,
  };
}
