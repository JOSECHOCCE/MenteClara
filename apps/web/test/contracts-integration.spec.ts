import { DimensionSchema, RoleSchema } from '@campusmente/contracts';
import { describe, expect, it } from 'vitest';
import HomePage from '../src/app/page';

describe('@campusmente/web contracts integration', () => {
  it('consumes pure isomorphic contracts cleanly without Node built-ins', () => {
    expect(RoleSchema.options).toHaveLength(3);
    expect(DimensionSchema.options).toHaveLength(5);
    const element = HomePage();
    expect(element).toBeTruthy();
  });
});
