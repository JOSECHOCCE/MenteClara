import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ScreeningDetailResponse } from '@campusmente/contracts';
import { WellnessMap } from '../src/features/home/wellness-map';
import { createHttpClient } from '../src/lib/api/http-client';

const detail: ScreeningDetailResponse = {
  screeningId: 'e7100af9-1cb9-480b-b176-488327bf3f50',
  status: 'SCORED',
  overallRiskLevel: 'MILD',
  crisisDetected: false,
  completedAt: '2026-12-11T02:00:00.000Z',
  schoolIdSnapshot: 'e7100af9-1cb9-480b-b176-488327bf3f51',
  academicCycleSnapshot: 2,
  triggersSelected: [],
  crisis: null,
  aiReport: null,
  dimensions: (['ANXIETY', 'MOOD', 'SLEEP', 'ACADEMIC_BURNOUT', 'ACUTE_RISK'] as const).map(
    (dimension) => ({
      dimension,
      severity: 'MINIMAL',
      rawScore: 0,
      maxScore: 4,
      normalizedPct: 0,
      interpretationKey: 'test',
    }),
  ),
};
const report = {
  empathicReflection: 'Reflexión de prueba',
  dimensionConnections: ['Conexión de prueba'],
  recommendedTools: ['ACADEMIC_UNBLOCKER' as const],
  suggestUnschVisit: true,
  practicalNextStep: 'Paso de prueba',
  ragChunkIds: [],
  modelUsed: 'test',
  tierUsed: 'test',
  fallbackUsed: false,
  createdAt: detail.completedAt,
};
function render(changes: Partial<ScreeningDetailResponse>) {
  return renderToStaticMarkup(
    <WellnessMap
      initial={{ ...detail, ...changes }}
      http={createHttpClient()}
      onHistory={vi.fn()}
      onGuide={vi.fn()}
      onTool={vi.fn()}
    />,
  );
}

describe('Wellness map', () => {
  it('shows scores and the Lima date while the report is pending', () => {
    const html = render({});
    expect(html).toContain('10 de diciembre de 2026');
    expect(html).toContain('En proceso');
    expect(html).toContain('Sin alerta en esta evaluación');
    expect(html).not.toContain('Lectura con IA');
  });
  it('renders personalized guidance and the actual recommended tool', () => {
    const html = render({ status: 'AI_COMPLETED', aiReport: report });
    expect(html).toContain('Lectura con IA');
    expect(html).toContain(report.empathicReflection);
    expect(html).toContain(report.practicalNextStep);
    expect(html).toContain('Desbloqueo académico');
  });
  it('labels the fallback without claiming an AI analysis', () => {
    const html = render({ status: 'AI_FALLBACK', aiReport: { ...report, fallbackUsed: true } });
    expect(html).toContain('Guía general');
    expect(html).not.toContain('Lectura con IA');
  });
  it('prioritizes crisis support over any report or chart', () => {
    const html = render({
      status: 'CRISIS_LOCKED',
      crisisDetected: true,
      aiReport: report,
      crisis: {
        triggerSource: 'test',
        acknowledgedResourcesAt: null,
        protocol: {
          emergencyContacts: [],
          safetySteps: ['Paso urgente'],
          groundingBreathing: 'Pausa',
        },
      },
    });
    expect(html).toContain('Paso urgente');
    expect(html).not.toContain('Tu mapa de bienestar');
    expect(html).not.toContain(report.empathicReflection);
  });
});
