import { DimensionSchema, RoleSchema } from '@campusmente/contracts';
import { redirect } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';
import HomePage from '../src/app/page';

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

describe('@campusmente/web contracts integration', () => {
  it('consumes pure isomorphic contracts cleanly without Node built-ins', () => {
    expect(RoleSchema.options).toHaveLength(3);
    expect(DimensionSchema.options).toHaveLength(5);
  });

  it('opens the login page from the public root', () => {
    HomePage();
    expect(redirect).toHaveBeenCalledWith('/login');
  });
});
