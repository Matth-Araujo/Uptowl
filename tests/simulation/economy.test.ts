import { describe, expect, it } from 'vitest';
import {
  calculateResaleValue,
  canAfford,
  creditMoney,
  debitMoney,
} from '@/simulation/economy';

describe('economy simulation', () => {
  it('validates affordability and debits safely', () => {
    expect(canAfford(500, 500)).toBe(true);
    expect(canAfford(499, 500)).toBe(false);
    expect(canAfford(500, -10)).toBe(false);

    const ok = debitMoney(1000, 275);
    expect(ok.success).toBe(true);
    expect(ok.balance).toBe(725);

    const fail = debitMoney(100, 250);
    expect(fail.success).toBe(false);
    expect(fail.balance).toBe(100);
    expect(fail.error).toBeDefined();
  });

  it('credits money and rejects negative amounts', () => {
    const ok = creditMoney(1000, 450);
    expect(ok.success).toBe(true);
    expect(ok.balance).toBe(1450);

    const bad = creditMoney(1000, -20);
    expect(bad.success).toBe(false);
    expect(bad.balance).toBe(1000);
  });

  it('calculates resale value with depreciation', () => {
    expect(calculateResaleValue(1000)).toBe(700);
    expect(calculateResaleValue(1000, 0.5)).toBe(500);
    expect(calculateResaleValue(-100)).toBe(0);
  });
});
