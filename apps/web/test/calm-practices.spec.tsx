import { describe, expect, it } from 'vitest';
import {
  breathingReducer,
  breathingResult,
  groundingResult,
} from '../src/features/home/calm-practices';

describe('Calm practices', () => {
  it('counts only full breathing cycles and pauses without advancing time', () => {
    let state = { elapsedSeconds: 0, running: true };
    for (let second = 0; second < 15; second += 1) state = breathingReducer(state, 'tick');
    expect(breathingResult(state.elapsedSeconds)).toEqual({ completed: false });
    state = breathingReducer(state, 'tick');
    expect(breathingResult(state.elapsedSeconds)).toEqual({
      completed: false,
      breathingMeta: { pattern: 'BOX_4444', cyclesCompleted: 1 },
    });
    state = breathingReducer(state, 'toggle');
    expect(breathingReducer(state, 'tick')).toEqual(state);
    state = breathingReducer(state, 'toggle');
    for (let second = 16; second < 64; second += 1) state = breathingReducer(state, 'tick');
    expect(state.running).toBe(false);
    expect(breathingResult(state.elapsedSeconds)).toEqual({
      completed: true,
      breathingMeta: { pattern: 'BOX_4444', cyclesCompleted: 4 },
    });
    expect(breathingReducer(state, 'repeat').running).toBe(true);
  });

  it('excludes skipped sensory steps and omits zero metadata rejected by the contract', () => {
    expect(groundingResult([true, false, true, true, true])).toEqual({
      completed: false,
      groundingMeta: { completedStepsCount: 4 },
    });
    expect(groundingResult([false, false, false, false, false])).toEqual({ completed: false });
    expect(groundingResult([true, true, true, true, true])).toEqual({
      completed: true,
      groundingMeta: { completedStepsCount: 5 },
    });
  });
});
