import type { CatalogItem } from '@/data/items';
import type { ShopClothingOffer, VenueActivity } from '@/data/shops';
import { advanceClock } from '@/simulation/clock';
import { creditMoney, debitMoney } from '@/simulation/economy';
import { applyNeedDelta } from '@/simulation/needs';
import type { GameClock, InventoryItem, PlayerNeeds } from '@/types/game';

export function getInventoryQuantity(inventory: readonly InventoryItem[], itemId: string): number {
  return inventory.find((entry) => entry.itemId === itemId)?.quantity ?? 0;
}

export function addInventoryItem(
  inventory: readonly InventoryItem[],
  itemId: string,
  quantity: number = 1,
): InventoryItem[] {
  if (quantity <= 0) return [...inventory];
  const exists = inventory.some((i) => i.itemId === itemId);
  if (!exists) {
    return [...inventory, { itemId, quantity }];
  }
  return inventory.map((entry) =>
    entry.itemId === itemId ? { ...entry, quantity: entry.quantity + quantity } : entry,
  );
}

export function removeInventoryItem(
  inventory: readonly InventoryItem[],
  itemId: string,
  quantity: number = 1,
): InventoryItem[] | null {
  if (quantity <= 0) return [...inventory];
  const current = getInventoryQuantity(inventory, itemId);
  if (current < quantity) return null;

  return inventory
    .map((entry) =>
      entry.itemId === itemId ? { ...entry, quantity: entry.quantity - quantity } : entry,
    )
    .filter((entry) => entry.quantity > 0);
}

export interface ActivityExecutionInput {
  money: number;
  needs: PlayerNeeds;
  clock: GameClock;
}

export interface ActivityExecutionResult {
  success: boolean;
  money: number;
  needs: PlayerNeeds;
  clock: GameClock;
  message: string;
}

export function executeVenueActivity(
  state: ActivityExecutionInput,
  activity: VenueActivity,
): ActivityExecutionResult {
  if (activity.minEnergy !== undefined && state.needs.energy < activity.minEnergy) {
    return {
      success: false,
      ...state,
      message: `Energia insuficiente (mínimo ${activity.minEnergy}%). Descanse ou tome um café!`,
    };
  }

  let nextMoney = state.money;
  if (activity.price > 0) {
    const debit = debitMoney(state.money, activity.price);
    if (!debit.success) {
      return {
        success: false,
        ...state,
        message: 'Dinheiro insuficiente para esta atividade.',
      };
    }
    nextMoney = debit.balance;
  } else if (activity.price < 0) {
    const credit = creditMoney(state.money, Math.abs(activity.price));
    nextMoney = credit.balance;
  }

  const nextNeeds = applyNeedDelta(state.needs, activity.effects);
  // Advance clock by exact activity duration (independent of timeScale)
  const nextClock = advanceClock({ ...state.clock, timeScale: 1, paused: false }, activity.durationMinutes);

  const moneyText =
    activity.price < 0
      ? ` (+R$ ${Math.abs(activity.price)})`
      : activity.price > 0
        ? ` (-R$ ${activity.price})`
        : '';

  return {
    success: true,
    money: nextMoney,
    needs: nextNeeds,
    clock: { ...nextClock, timeScale: state.clock.timeScale, paused: state.clock.paused },
    message: `${activity.label} concluído${moneyText}!`,
  };
}

export interface PurchaseItemResult {
  success: boolean;
  money: number;
  inventory: InventoryItem[];
  message: string;
}

export function purchaseCatalogItem(
  money: number,
  inventory: readonly InventoryItem[],
  item: CatalogItem,
  quantity: number = 1,
): PurchaseItemResult {
  const totalCost = item.price * quantity;
  const debit = debitMoney(money, totalCost);
  if (!debit.success) {
    return {
      success: false,
      money,
      inventory: [...inventory],
      message: 'Saldo insuficiente para comprar este item.',
    };
  }

  return {
    success: true,
    money: debit.balance,
    inventory: addInventoryItem(inventory, item.id, quantity),
    message: `${item.name} adicionado à mochila (-R$ ${totalCost}).`,
  };
}

export interface PurchaseClothingResult {
  success: boolean;
  alreadyOwned: boolean;
  money: number;
  ownedClothingIds: string[];
  message: string;
}

export function purchaseClothingOffer(
  money: number,
  ownedClothingIds: readonly string[],
  offer: ShopClothingOffer,
): PurchaseClothingResult {
  if (ownedClothingIds.includes(offer.styleId)) {
    return {
      success: true,
      alreadyOwned: true,
      money,
      ownedClothingIds: [...ownedClothingIds],
      message: `${offer.name} equipado do seu guarda-roupa!`,
    };
  }

  const debit = debitMoney(money, offer.price);
  if (!debit.success) {
    return {
      success: false,
      alreadyOwned: false,
      money,
      ownedClothingIds: [...ownedClothingIds],
      message: 'Saldo insuficiente para comprar esta peça.',
    };
  }

  return {
    success: true,
    alreadyOwned: false,
    money: debit.balance,
    ownedClothingIds: [...ownedClothingIds, offer.styleId],
    message: `${offer.name} comprado e equipado (-R$ ${offer.price})!`,
  };
}
