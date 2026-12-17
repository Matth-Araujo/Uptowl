import { describe, expect, it } from 'vitest';
import { getCatalogItem, ITEMS_CATALOG } from '@/data/items';
import {
  getVenueConfig,
  SHOP_CLOTHING_CATALOG,
  VENUE_CONFIGS,
} from '@/data/shops';
import { createInitialClock } from '@/simulation/clock';
import { createInitialNeeds } from '@/simulation/needs';
import {
  addInventoryItem,
  executeVenueActivity,
  getInventoryQuantity,
  purchaseCatalogItem,
  purchaseClothingOffer,
  removeInventoryItem,
} from '@/simulation/venues';
import { useGameStore } from '@/store/useGameStore';

describe('venues, shops, jobs & inventory simulation (Phase 3B)', () => {
  it('adds, queries and removes inventory items cleanly', () => {
    let inv = addInventoryItem([], 'item_artisan_espresso', 2);
    inv = addInventoryItem(inv, 'item_artisan_espresso', 1);
    expect(getInventoryQuantity(inv, 'item_artisan_espresso')).toBe(3);

    const afterRemove = removeInventoryItem(inv, 'item_artisan_espresso', 3);
    expect(afterRemove).toEqual([]);

    const insufficient = removeInventoryItem(inv, 'item_artisan_espresso', 10);
    expect(insufficient).toBeNull();
  });

  it('executes jobs (credits salary, advances clock, spends energy) and blocks exhausted players', () => {
    const cafe = getVenueConfig('cafe_solaria');
    const job = cafe?.activities.find((a) => a.kind === 'job');
    expect(job).toBeDefined();

    const clock = { ...createInitialClock(), minuteOfDay: 10 * 60 };
    const ok = executeVenueActivity(
      { money: 500, needs: { energy: 80, hunger: 80, social: 80, fun: 80, mood: 80 }, clock },
      job!,
    );
    expect(ok.success).toBe(true);
    expect(ok.money).toBe(500 + Math.abs(job!.price));
    expect(ok.clock.minuteOfDay).toBe(10 * 60 + job!.durationMinutes);
    expect(ok.needs.energy).toBeLessThan(80);

    const tired = executeVenueActivity(
      { money: 500, needs: { energy: 5, hunger: 80, social: 80, fun: 80, mood: 80 }, clock },
      job!,
    );
    expect(tired.success).toBe(false);
    expect(tired.money).toBe(500);
  });

  it('purchases catalog items and respects budget limits', () => {
    const wine = getCatalogItem('item_reserve_wine');
    expect(wine).toBeDefined();

    const ok = purchaseCatalogItem(500, [], wine!, 2);
    expect(ok.success).toBe(true);
    expect(ok.money).toBe(500 - wine!.price * 2);
    expect(getInventoryQuantity(ok.inventory, wine!.id)).toBe(2);

    const broke = purchaseCatalogItem(10, [], wine!, 1);
    expect(broke.success).toBe(false);
    expect(broke.inventory).toHaveLength(0);
  });

  it('charges once for clothing offers and re-equips owned items for free', () => {
    const jacket = SHOP_CLOTHING_CATALOG.find((c) => c.styleId === 'top_jacket')!;
    const first = purchaseClothingOffer(1000, ['top_casual_tee'], jacket);
    expect(first.success).toBe(true);
    expect(first.alreadyOwned).toBe(false);
    expect(first.money).toBe(1000 - jacket.price);
    expect(first.ownedClothingIds).toContain('top_jacket');

    const second = purchaseClothingOffer(first.money, first.ownedClothingIds, jacket);
    expect(second.success).toBe(true);
    expect(second.alreadyOwned).toBe(true);
    expect(second.money).toBe(first.money);
  });

  it('ensures every venue shop item ID references a valid catalog item', () => {
    expect(ITEMS_CATALOG.length).toBeGreaterThanOrEqual(10);
    for (const venue of Object.values(VENUE_CONFIGS)) {
      if (!venue) continue;
      for (const itemId of venue.itemShopIds) {
        expect(getCatalogItem(itemId)).toBeDefined();
      }
    }
  });

  it('integrates buying, consuming items and equipping clothes in useGameStore', () => {
    const store = useGameStore.getState();
    store.resetNewGame();
    store.modifyNeeds({ energy: -50 });
    const energyBefore = useGameStore.getState().needs.energy;

    expect(useGameStore.getState().buyCatalogItem('item_artisan_espresso', 1)).toBe(true);
    expect(useGameStore.getState().consumeInventoryItem('item_artisan_espresso')).toBe(true);
    expect(useGameStore.getState().needs.energy).toBeGreaterThan(energyBefore);

    const blazer = SHOP_CLOTHING_CATALOG.find((c) => c.styleId === 'top_blazer')!;
    expect(useGameStore.getState().buyAndEquipClothing(blazer)).toBe(true);
    expect(useGameStore.getState().appearance.outfit.topId).toBe('top_blazer');
    expect(useGameStore.getState().ownedClothingIds).toContain('top_blazer');
    expect(createInitialNeeds().energy).toBeGreaterThan(0);
  });
});
