import { expect, it, vi } from 'vitest';
import { createPassDesk, hasAlert } from '../src/app/psicologo/pass-desk';

it('sends only one credential, validates the reply and closes the selected pass', async () => {
  const id = '52a7da64-fabe-4c75-a2bb-77e9cf7f9fc1';
  const post = vi.fn().mockResolvedValue({});
  const desk = createPassDesk({ post });
  await expect(desk.open({ shortCode: 'ab12cd' })).rejects.toThrow();
  expect(post).toHaveBeenCalledWith('/api/v1/psychologist/passes/resolve', { shortCode: 'AB12CD' });
  const qrToken = 'a'.repeat(40);
  await expect(desk.open({ qrToken })).rejects.toThrow();
  expect(post).toHaveBeenLastCalledWith('/api/v1/psychologist/passes/resolve', { qrToken });
  await expect(desk.open({ qrToken, shortCode: 'abc123' })).rejects.toThrow();
  expect(post).toHaveBeenCalledTimes(2);
  post.mockResolvedValue({
    passId: id,
    status: 'ATTENDED',
    attendedAt: new Date().toISOString(),
    attendedByPsychologistId: id,
  });
  await expect(desk.finish(id)).resolves.toMatchObject({ passId: id });
  expect(post).toHaveBeenLastCalledWith('/api/v1/psychologist/passes/' + id + '/attend');
});

it('keeps the safety alert visible for either crisis flag', () => {
  expect(hasAlert({ crisisDetected: false, overallRiskLevel: 'CRISIS' })).toBe(true);
  expect(hasAlert({ crisisDetected: true, overallRiskLevel: 'HIGH' })).toBe(true);
  expect(hasAlert({ crisisDetected: false, overallRiskLevel: 'MILD' })).toBe(false);
});
