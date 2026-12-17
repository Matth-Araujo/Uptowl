export interface TransactionResult {
  success: boolean;
  balance: number;
  error?: string;
}

export const DEFAULT_RESALE_RATE = 0.7;

export function canAfford(balance: number, cost: number): boolean {
  if (!Number.isFinite(balance) || !Number.isFinite(cost)) return false;
  if (cost < 0) return false;
  return balance >= cost;
}

export function debitMoney(balance: number, amount: number): TransactionResult {
  if (!Number.isFinite(amount) || amount < 0) {
    return { success: false, balance, error: 'Valor de débito inválido.' };
  }
  if (balance < amount) {
    return { success: false, balance, error: 'Saldo insuficiente.' };
  }
  return {
    success: true,
    balance: Math.round((balance - amount) * 100) / 100,
  };
}

export function creditMoney(balance: number, amount: number): TransactionResult {
  if (!Number.isFinite(amount) || amount < 0) {
    return { success: false, balance, error: 'Valor de crédito inválido.' };
  }
  return {
    success: true,
    balance: Math.round((balance + amount) * 100) / 100,
  };
}

export function calculateResaleValue(
  originalPrice: number,
  rate: number = DEFAULT_RESALE_RATE,
): number {
  if (!Number.isFinite(originalPrice) || originalPrice <= 0) return 0;
  const safeRate = Math.max(0, Math.min(1, rate));
  return Math.round(originalPrice * safeRate);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(amount);
}
