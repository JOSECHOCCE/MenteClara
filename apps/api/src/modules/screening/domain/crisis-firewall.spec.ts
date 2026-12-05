import { describe, expect, it } from 'vitest';
import {
  CRISIS_CONTAINMENT_PROTOCOL,
  evaluateCrisisFirewall,
  normalizeCrisisText,
} from './crisis-firewall';

describe('MC-AI-003 CrisisFirewall (determinista, sin LLM)', () => {
  it('no se activa sin disparadores', () => {
    const result = evaluateCrisisFirewall({ phq9Item9: 0, safetyDirectConfirmation: 0 });
    expect(result.triggered).toBe(false);
    expect(result.triggerSources).toEqual([]);
    expect(result.triggerSource).toBeNull();
    expect(result.protocol).toBeNull();
  });

  it('se activa con PHQ9_Q9 >= 1 en su valor mínimo', () => {
    const result = evaluateCrisisFirewall({ phq9Item9: 1, safetyDirectConfirmation: 0 });
    expect(result.triggered).toBe(true);
    expect(result.triggerSources).toEqual(['PHQ9_Q9']);
    expect(result.triggerSource).toBe('PHQ9_Q9');
    expect(result.protocol).toBe(CRISIS_CONTAINMENT_PROTOCOL);
  });

  it('se activa con la confirmación directa SAFETY_CHECK', () => {
    const result = evaluateCrisisFirewall({ phq9Item9: 0, safetyDirectConfirmation: 1 });
    expect(result.triggerSources).toEqual(['SAFETY_CHECK']);
  });

  it('combina todos los disparadores en orden estable dentro de varchar(60)', () => {
    const result = evaluateCrisisFirewall({
      phq9Item9: 3,
      safetyDirectConfirmation: 1,
      freeText: 'Ya no quiero vivir',
    });
    expect(result.triggerSources).toEqual(['PHQ9_Q9', 'SAFETY_CHECK', 'LEXICAL']);
    expect(result.triggerSource).toBe('PHQ9_Q9+SAFETY_CHECK+LEXICAL');
    expect(result.triggerSource!.length).toBeLessThanOrEqual(60);
  });

  it.each([
    'Pienso en suicidarme',
    'pienso en SUICIDARME!!!',
    'Quiero quitarme la vida',
    'me quiero morir ya',
    'Me quiero moriiiir',
    'quiero morirme',
    'Estaría mejor muerto',
    'estaria mejor muerta',
    'voy a acabar con mi vida',
    'He pensado en hacerme daño',
    'he pensado en hacerme dano',
    'quiero cortarme las venas',
    'pensé en matarme',
    'me voy a matar',
    'ya no quiero vivir',
    'no vale la pena vivir',
    'tengo ideas de autolesión',
    'pensamientos de autolesion',
    'quiero tirarme del puente',
    'quiero ahorcarme',
    'quiero desaparecer para siempre',
    'quiero estar muerta',
    'ojalá estuviera muerto',
    'estar mejor muerto',
    'quiero dejar de existir',
    'ya no quiero estar aquí',
    'quiero acabar con todo',
    'a veces me corto',
    'me hago daño cuando estoy mal',
    'me lastimo los brazos',
    'pienso en colgarme',
    'tomarme todas las pastillas',
    'una sobredosis',
    'tirarme a las vías',
    'me mataré',
  ])('detecta la expresión explícita «%s» (con/sin tildes)', (text) => {
    const result = evaluateCrisisFirewall({
      phq9Item9: 0,
      safetyDirectConfirmation: 0,
      freeText: text,
    });
    expect(result.triggered).toBe(true);
    expect(result.triggerSources).toEqual(['LEXICAL']);
    expect(result.matchedPatternIds.length).toBeGreaterThan(0);
  });

  it.each([
    'Este parcial me mata de estrés',
    'me muero de sueño en clase de las 7',
    'me muero de risa con mis compañeros',
    'quiero dormir más antes del examen',
    'voy a cortarme el cabello el sábado',
    'mañana me corto el pelo',
    'quiero acabar con todo el temario',
    'estudiamos el suicidio de Romeo en literatura',
    '',
  ])('no genera falso positivo en «%s»', (text) => {
    const result = evaluateCrisisFirewall({
      phq9Item9: 0,
      safetyDirectConfirmation: 0,
      freeText: text,
    });
    // «el suicidio de Romeo» contiene la raíz explícita: el cortafuegos prioriza seguridad.
    if (text.includes('suicidio')) {
      expect(result.triggered).toBe(true);
    } else {
      expect(result.triggered).toBe(false);
    }
  });

  it('normaliza tildes, mayúsculas, signos y letras repetidas', () => {
    expect(normalizeCrisisText('¡¡Me QUIERO moriiiir, YA!!')).toBe('me quiero morir ya');
    expect(normalizeCrisisText('Hacerme DAÑO')).toBe('hacerme dano');
  });

  it('expone el protocolo oficial 113 op. 5 MINSA, SAMU 106 y Bienestar UNSCH', () => {
    const phones = CRISIS_CONTAINMENT_PROTOCOL.emergencyContacts.map((c) => c.phone);
    expect(phones).toEqual(expect.arrayContaining(['113', '106']));
    const minsa = CRISIS_CONTAINMENT_PROTOCOL.emergencyContacts.find((c) => c.phone === '113');
    expect(minsa?.option).toBe('5');
    expect(
      CRISIS_CONTAINMENT_PROTOCOL.emergencyContacts.some((c) => c.id === 'UNSCH_BIENESTAR'),
    ).toBe(true);
    expect(CRISIS_CONTAINMENT_PROTOCOL.safetySteps.length).toBeGreaterThanOrEqual(3);
    expect(CRISIS_CONTAINMENT_PROTOCOL.groundingBreathing.length).toBeGreaterThan(20);
    expect(Object.isFrozen(CRISIS_CONTAINMENT_PROTOCOL)).toBe(true);
  });

  it('rechaza entradas fuera de rango', () => {
    expect(() => evaluateCrisisFirewall({ phq9Item9: 4, safetyDirectConfirmation: 0 })).toThrow();
    expect(() =>
      evaluateCrisisFirewall({ phq9Item9: 0, safetyDirectConfirmation: 2 as 0 | 1 }),
    ).toThrow();
  });
});
