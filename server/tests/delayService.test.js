import { describe, it, expect } from 'vitest';
import {
  computeStageCompletionPct,
  computeOrderCompletionPct,
  evaluateOrderDelay,
} from '../src/services/delayService.js';

describe('delayService unit tests', () => {
  it('calculates stage completion percentage capped at 100%', () => {
    expect(computeStageCompletionPct({ targetQty: 800, goodQty: 600, acceptedReworkQty: 0 })).toBe(75);
    expect(computeStageCompletionPct({ targetQty: 500, goodQty: 520, acceptedReworkQty: 20 })).toBe(100);
  });

  it('calculates weighted order completion percentage', () => {
    const stages = [
      { targetQty: 1000, goodQty: 1000, acceptedReworkQty: 0 },
      { targetQty: 1000, goodQty: 500, acceptedReworkQty: 0 },
    ];
    expect(computeOrderCompletionPct(stages)).toBe(75);
  });

  it('flags an order past due date as delayed', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    const order = {
      status: 'in_progress',
      dueDate: new Date('2026-12-15T00:00:00Z'),
      manualStatusOverride: false,
    };
    const stages = [
      { stageName: 'Stitching', status: 'in_progress', plannedEnd: new Date('2026-12-14T00:00:00Z'), targetQty: 500, goodQty: 200 },
    ];
    const res = evaluateOrderDelay({ order, stages, logs: [], now });
    expect(res.calculatedStatus).toBe('delayed');
    expect(res.effectiveStatus).toBe('delayed');
    expect(res.delayDays).toBe(5);
    expect(res.riskReason).toContain('past due date');
  });

  it('flags a blocked stage as at_risk with reason', () => {
    const now = new Date('2026-12-10T00:00:00Z');
    const order = {
      status: 'in_progress',
      dueDate: new Date('2026-12-20T00:00:00Z'),
      manualStatusOverride: false,
    };
    const stages = [
      {
        stageName: 'Stitching',
        status: 'blocked',
        blockedReason: 'Machine breakdown',
        plannedEnd: new Date('2026-12-15T00:00:00Z'),
        targetQty: 500,
        goodQty: 100,
      },
    ];
    const res = evaluateOrderDelay({ order, stages, logs: [], now });
    expect(res.calculatedStatus).toBe('blocked');
    expect(res.effectiveStatus).toBe('at_risk');
    expect(res.riskReason).toContain('Machine breakdown');
  });
});
