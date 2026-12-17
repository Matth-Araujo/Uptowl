import { create } from 'zustand';
import {
  getFurnitureItem,
  type FurnitureMaterialVariant,
} from '@/data/furniture';
import { getCatalogItem } from '@/data/items';
import type { LocationId } from '@/data/locations';
import { getNPCById } from '@/data/npcs';
import type { ShopClothingOffer, VenueActivity } from '@/data/shops';
import {
  createStarterOwnedVehicle,
  getVehicleModel,
  VEHICLE_SPOILERS,
  VEHICLE_WHEELS,
} from '@/data/vehicles';
import { audioManager } from '@/engine/AudioManager';
import { CURRENT_SAVE_VERSION, createDefaultSave } from '@/persistence/saveSchema';
import { cloneAppearance } from '@/simulation/appearance';
import { validateFurniturePlacement } from '@/simulation/buildingGrid';
import { advanceClock } from '@/simulation/clock';
import { calculateResaleValue, creditMoney, debitMoney } from '@/simulation/economy';
import type { GraphicsQuality } from '@/simulation/graphicsSettings';
import { applyNeedDelta, tickNeeds } from '@/simulation/needs';
import {
  applyAffinityDelta,
  canAskToDateOfficially,
  createInitialRelationship,
  evaluateDateInvitation,
  evaluateGiftForNPC,
  evaluatePenthouseInvite,
  isStageAtLeast,
  MAX_GIFTS_PER_DAY,
  type DateOutcome,
  type GiftEvaluation,
  type PenthouseInviteOutcome,
} from '@/simulation/relationship';
import {
  createOwnedVehicleFromModel,
  getNextUpgradeCost,
  sanitizeLicensePlate,
} from '@/simulation/vehicleTuning';
import {
  executeVenueActivity,
  purchaseCatalogItem,
  purchaseClothingOffer,
  removeInventoryItem,
} from '@/simulation/venues';
import { getNextWeatherCycle, WEATHER_LABELS } from '@/simulation/weather';
import type { NPCDialogueChoice } from '@/types/npc';
import type {
  CharacterAppearance,
  GameClock,
  InventoryItem,
  NPCRelationshipState,
  OwnedVehicle,
  PlacedFurniture,
  PlayerNeeds,
  SaveData,
  SceneId,
  WeatherType,
} from '@/types/game';

export type BuildModeTool = 'select' | 'place' | 'move';

export interface NearbyInteractionPrompt {
  instanceId: string;
  itemName: string;
  label: string;
}

/**
 * GOLDEN RULE:
 * Never store 60 FPS transforms, physics velocities, camera angles or animation state here.
 * This store holds only low-frequency gameplay & UI state.
 * Components must always read via atomic selectors: useGameStore((s) => s.money).
 */
export interface GameStoreState {
  activeScene: SceneId;
  isPaused: boolean;
  photoModeActive: boolean;
  showDebugOverlay: boolean;
  graphicsQuality: GraphicsQuality;
  currentSlotId: string;
  currentSlotName: string;
  playtimeSeconds: number;
  toastMessage: string | null;

  playerName: string;
  money: number;
  appearance: CharacterAppearance;
  needs: PlayerNeeds;
  inventory: InventoryItem[];
  ownedClothingIds: string[];

  clock: GameClock;
  weather: WeatherType;
  currentDistrictLabel: string;
  activeLocationId: LocationId | null;
  lastCityReturnLocationId: LocationId | null;
  venueModalOpen: boolean;
  inventoryModalOpen: boolean;

  penthouseFurniture: PlacedFurniture[];
  ownedVehicles: OwnedVehicle[];
  activeVehicleInstanceId: string | null;
  isDriving: boolean;
  vehicleSpeedKmh: number;
  autoDriveOnCityEnter: boolean;
  relationships: Record<string, NPCRelationshipState>;
  activeDialogueNpcId: string | null;
  contactsModalOpen: boolean;
  penthouseGuestNpcId: string | null;

  // Build / Decoration mode UI state (low-frequency)
  buildModeActive: boolean;
  buildTool: BuildModeTool;
  selectedCatalogId: string | null;
  selectedInstanceId: string | null;
  placementRotation: 0 | 1 | 2 | 3;
  placementColor: string;
  placementMaterial: FurnitureMaterialVariant;
  nearbyInteraction: NearbyInteractionPrompt | null;

  // General Actions
  setActiveScene: (scene: SceneId) => void;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  setPhotoModeActive: (active: boolean) => void;
  togglePhotoMode: () => void;
  toggleDebugOverlay: () => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setTimeScale: (scale: number) => void;
  setWeather: (weather: WeatherType) => void;
  cycleWeather: () => void;
  setCurrentDistrictLabel: (label: string) => void;
  setToast: (message: string | null) => void;

  /** Called at low frequency (~2Hz) by the simulation bridge, never every frame */
  advanceSimulation: (deltaRealSeconds: number) => void;
  earnMoney: (amount: number, reason?: string) => boolean;
  spendMoney: (amount: number, reason?: string) => boolean;
  modifyNeeds: (delta: Partial<PlayerNeeds>) => void;
  setPlayerName: (name: string) => void;
  updateAppearance: (appearance: CharacterAppearance) => void;

  // Build / Decoration Actions
  setBuildModeActive: (active: boolean) => void;
  toggleBuildMode: () => void;
  startPlacingCatalogItem: (catalogId: string) => void;
  selectPlacedFurniture: (instanceId: string | null) => void;
  startMovingSelectedFurniture: () => void;
  cancelBuildTool: () => void;
  rotatePlacement: () => void;
  setPlacementStyle: (color: string, materialVariant: FurnitureMaterialVariant) => void;
  placeNewFurnitureAt: (gridX: number, gridZ: number) => boolean;
  moveFurnitureTo: (
    instanceId: string,
    gridX: number,
    gridZ: number,
    rotation: 0 | 1 | 2 | 3,
  ) => boolean;
  sellSelectedFurniture: () => boolean;
  setNearbyInteraction: (prompt: NearbyInteractionPrompt | null) => void;
  interactWithFurniture: (instanceId: string) => void;

  // Venues, Shops & Inventory Actions (Phase 3B)
  enterCityVenue: (locationId: LocationId) => void;
  exitInteriorToCity: () => void;
  setVenueModalOpen: (open: boolean) => void;
  setInventoryModalOpen: (open: boolean) => void;
  runVenueActivity: (activity: VenueActivity) => boolean;
  buyCatalogItem: (itemId: string, quantity?: number) => boolean;
  consumeInventoryItem: (itemId: string) => boolean;
  buyAndEquipClothing: (offer: ShopClothingOffer) => boolean;

  // Garage & Vehicles Actions (Phase 4)
  ensureStarterVehicle: () => OwnedVehicle;
  buyVehicleModel: (modelId: string) => boolean;
  selectActiveVehicle: (instanceId: string) => void;
  customizeActiveVehicle: (
    patch: Partial<Omit<OwnedVehicle, 'instanceId' | 'modelId' | 'tuning'>>,
  ) => boolean;
  upgradeActiveVehicleStat: (stat: 'engine' | 'brakes' | 'suspension') => boolean;
  setDrivingState: (isDriving: boolean, speedKmh?: number) => void;
  setAutoDriveOnCityEnter: (autoDrive: boolean) => void;

  // NPCs & Romance Actions (Phase 5A)
  openNpcDialogue: (npcId: string) => void;
  closeNpcDialogue: () => void;
  setContactsModalOpen: (open: boolean) => void;
  chooseNpcDialogue: (npcId: string, choice: NPCDialogueChoice) => void;
  giveGiftToNpc: (npcId: string, itemId: string) => GiftEvaluation | null;
  inviteNpcOnDate: (npcId: string, locationId: LocationId) => DateOutcome | null;
  inviteNpcToPenthouse: (npcId: string) => PenthouseInviteOutcome | null;
  dismissPenthouseGuest: () => void;
  confessRomanceToNpc: (npcId: string) => string | null;
  completeSpecialEventChoice: (npcId: string, choice: NPCDialogueChoice) => void;
  advanceNpcQuest: (
    npcId: string,
  ) => { success: boolean; message: string; affinityReward?: number } | null;

  // Persistence
  toSaveData: (slotId?: string, slotName?: string) => SaveData;
  hydrateFromSave: (save: SaveData) => void;
  resetNewGame: () => void;
}

const initialSave = createDefaultSave();

export const useGameStore = create<GameStoreState>((set, get) => ({
  activeScene: initialSave.activeScene,
  isPaused: false,
  photoModeActive: false,
  showDebugOverlay: true,
  graphicsQuality: 'medium',
  currentSlotId: initialSave.slotId,
  currentSlotName: initialSave.slotName,
  playtimeSeconds: initialSave.playtimeSeconds,
  toastMessage: null,

  playerName: initialSave.player.name,
  money: initialSave.player.money,
  appearance: initialSave.player.appearance,
  needs: initialSave.player.needs,
  inventory: initialSave.player.inventory,
  ownedClothingIds: initialSave.player.ownedClothingIds,

  clock: initialSave.clock,
  weather: initialSave.weather,
  currentDistrictLabel: 'Cobertura Panorâmica',
  activeLocationId: null,
  lastCityReturnLocationId: null,
  venueModalOpen: false,
  inventoryModalOpen: false,

  penthouseFurniture: initialSave.penthouse.furniture,
  ownedVehicles: initialSave.vehicles.owned,
  activeVehicleInstanceId: initialSave.vehicles.activeVehicleInstanceId,
  isDriving: false,
  vehicleSpeedKmh: 0,
  autoDriveOnCityEnter: false,
  relationships: initialSave.relationships,
  activeDialogueNpcId: null,
  contactsModalOpen: false,
  penthouseGuestNpcId: null,

  buildModeActive: false,
  buildTool: 'select',
  selectedCatalogId: null,
  selectedInstanceId: null,
  placementRotation: 0,
  placementColor: '#d6c7b2',
  placementMaterial: 'matte',
  nearbyInteraction: null,

  setActiveScene: (activeScene) =>
    set((state) => ({
      activeScene,
      buildModeActive: activeScene === 'penthouse' ? state.buildModeActive : false,
      nearbyInteraction: null,
    })),

  setPaused: (isPaused) =>
    set((state) => ({
      isPaused,
      photoModeActive: isPaused ? false : state.photoModeActive,
      clock: { ...state.clock, paused: isPaused },
    })),

  togglePaused: () => {
    const next = !get().isPaused;
    get().setPaused(next);
  },

  setPhotoModeActive: (photoModeActive) =>
    set((state) => ({
      photoModeActive,
      buildModeActive: photoModeActive ? false : state.buildModeActive,
    })),

  togglePhotoMode: () => {
    const state = get();
    if (state.isPaused || state.activeScene === 'creator' || state.activeScene === 'garage') return;
    state.setPhotoModeActive(!state.photoModeActive);
  },

  toggleDebugOverlay: () => set((state) => ({ showDebugOverlay: !state.showDebugOverlay })),
  setGraphicsQuality: (graphicsQuality) => set({ graphicsQuality }),

  setTimeScale: (timeScale) =>
    set((state) => ({
      clock: { ...state.clock, timeScale },
    })),

  setWeather: (weather) => set({ weather }),
  cycleWeather: () => {
    const next = getNextWeatherCycle(get().weather);
    set({
      weather: next,
      toastMessage: `Clima alterado: ${WEATHER_LABELS[next]}`,
    });
  },
  setCurrentDistrictLabel: (currentDistrictLabel) => set({ currentDistrictLabel }),
  setToast: (toastMessage) => set({ toastMessage }),

  advanceSimulation: (deltaRealSeconds) =>
    set((state) => {
      if (state.isPaused || state.clock.paused || state.buildModeActive || deltaRealSeconds <= 0) {
        return state;
      }
      const nextClock = advanceClock(state.clock, deltaRealSeconds);
      const deltaGameMinutes = deltaRealSeconds * state.clock.timeScale;
      const nextNeeds = tickNeeds(state.needs, deltaGameMinutes);

      // Reset daily gift counters whenever a new in-game day starts
      let nextRelationships = state.relationships;
      if (nextClock.day > state.clock.day) {
        nextRelationships = Object.fromEntries(
          Object.entries(state.relationships).map(([id, rel]) => [
            id,
            { ...rel, giftsGivenToday: 0 },
          ]),
        );
      }

      return {
        playtimeSeconds: state.playtimeSeconds + deltaRealSeconds,
        clock: nextClock,
        needs: nextNeeds,
        relationships: nextRelationships,
        penthouseGuestNpcId: nextClock.day > state.clock.day ? null : state.penthouseGuestNpcId,
      };
    }),

  earnMoney: (amount, reason) => {
    const result = creditMoney(get().money, amount);
    if (!result.success) return false;
    set({
      money: result.balance,
      toastMessage: reason ? `${reason} (+R$ ${Math.round(amount)})` : null,
    });
    return true;
  },

  spendMoney: (amount, reason) => {
    const result = debitMoney(get().money, amount);
    if (!result.success) {
      set({ toastMessage: result.error ?? 'Saldo insuficiente.' });
      return false;
    }
    set({
      money: result.balance,
      toastMessage: reason ? `${reason} (-R$ ${Math.round(amount)})` : null,
    });
    return true;
  },

  modifyNeeds: (delta) =>
    set((state) => ({
      needs: applyNeedDelta(state.needs, delta),
    })),

  setPlayerName: (playerName) => set({ playerName }),
  updateAppearance: (appearance) => set({ appearance }),

  setBuildModeActive: (active) =>
    set({
      buildModeActive: active,
      buildTool: 'select',
      selectedCatalogId: null,
      selectedInstanceId: null,
      nearbyInteraction: null,
      toastMessage: active ? 'Modo Decoração ativado (B para sair)' : 'Modo Viver (3ª Pessoa)',
    }),

  toggleBuildMode: () => {
    const state = get();
    if (state.activeScene !== 'penthouse') return;
    state.setBuildModeActive(!state.buildModeActive);
  },

  startPlacingCatalogItem: (catalogId) => {
    const item = getFurnitureItem(catalogId);
    if (!item) return;
    set({
      buildModeActive: true,
      buildTool: 'place',
      selectedCatalogId: catalogId,
      selectedInstanceId: null,
      placementRotation: 0,
      placementColor: item.defaultColor,
      placementMaterial: item.defaultMaterial,
    });
  },

  selectPlacedFurniture: (instanceId) => {
    if (!instanceId) {
      set({
        buildTool: 'select',
        selectedInstanceId: null,
        selectedCatalogId: null,
      });
      return;
    }
    const found = get().penthouseFurniture.find((f) => f.instanceId === instanceId);
    if (!found) return;
    const item = getFurnitureItem(found.catalogId);
    set({
      buildTool: 'select',
      selectedInstanceId: found.instanceId,
      selectedCatalogId: null,
      placementRotation: found.rotationQuarterTurns,
      placementColor: found.primaryColor ?? item?.defaultColor ?? '#f1f5f9',
      placementMaterial:
        (found.materialVariant as FurnitureMaterialVariant | undefined) ??
        item?.defaultMaterial ??
        'matte',
    });
  },

  startMovingSelectedFurniture: () => {
    const state = get();
    if (!state.selectedInstanceId) return;
    const found = state.penthouseFurniture.find((f) => f.instanceId === state.selectedInstanceId);
    if (!found) return;
    set({
      buildTool: 'move',
      placementRotation: found.rotationQuarterTurns,
    });
  },

  cancelBuildTool: () =>
    set({
      buildTool: 'select',
      selectedCatalogId: null,
      selectedInstanceId: null,
    }),

  rotatePlacement: () => {
    const state = get();
    const nextRot = ((state.placementRotation + 1) % 4) as 0 | 1 | 2 | 3;

    // If selecting a placed furniture (not actively moving), try rotating it in place!
    if (state.buildTool === 'select' && state.selectedInstanceId) {
      const target = state.penthouseFurniture.find((f) => f.instanceId === state.selectedInstanceId);
      if (!target) return;
      const check = validateFurniturePlacement(
        {
          catalogId: target.catalogId,
          gridX: target.gridX,
          gridZ: target.gridZ,
          rotationQuarterTurns: nextRot,
          ignoreInstanceId: target.instanceId,
        },
        state.penthouseFurniture,
      );
      if (!check.valid) {
        set({ toastMessage: check.reason ?? 'Não há espaço para rotacionar aqui.' });
        return;
      }
      set({
        placementRotation: nextRot,
        penthouseFurniture: state.penthouseFurniture.map((f) =>
          f.instanceId === target.instanceId ? { ...f, rotationQuarterTurns: nextRot } : f,
        ),
      });
      return;
    }

    set({ placementRotation: nextRot });
  },

  setPlacementStyle: (color, materialVariant) => {
    const state = get();
    if (state.buildTool === 'select' && state.selectedInstanceId) {
      set({
        placementColor: color,
        placementMaterial: materialVariant,
        penthouseFurniture: state.penthouseFurniture.map((f) =>
          f.instanceId === state.selectedInstanceId
            ? { ...f, primaryColor: color, materialVariant }
            : f,
        ),
      });
      return;
    }
    set({
      placementColor: color,
      placementMaterial: materialVariant,
    });
  },

  placeNewFurnitureAt: (gridX, gridZ) => {
    const state = get();
    if (!state.selectedCatalogId) return false;
    const item = getFurnitureItem(state.selectedCatalogId);
    if (!item) return false;

    const validation = validateFurniturePlacement(
      {
        catalogId: item.id,
        gridX,
        gridZ,
        rotationQuarterTurns: state.placementRotation,
      },
      state.penthouseFurniture,
    );

    if (!validation.valid) {
      audioManager.playSfx('build_error');
      set({ toastMessage: validation.reason ?? 'Posição inválida.' });
      return false;
    }

    const debit = debitMoney(state.money, item.price);
    if (!debit.success) {
      audioManager.playSfx('build_error');
      set({ toastMessage: 'Dinheiro insuficiente para comprar este item!' });
      return false;
    }

    audioManager.playSfx('build_place');

    const placed: PlacedFurniture = {
      instanceId: `furn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      catalogId: item.id,
      gridX,
      gridZ,
      rotationQuarterTurns: state.placementRotation,
      primaryColor: state.placementColor,
      materialVariant: state.placementMaterial,
    };

    set({
      money: debit.balance,
      penthouseFurniture: [...state.penthouseFurniture, placed],
      toastMessage: `${item.name} comprado (-R$ ${item.price})`,
    });
    return true;
  },

  moveFurnitureTo: (instanceId, gridX, gridZ, rotation) => {
    const state = get();
    const existing = state.penthouseFurniture.find((f) => f.instanceId === instanceId);
    if (!existing) return false;

    const validation = validateFurniturePlacement(
      {
        catalogId: existing.catalogId,
        gridX,
        gridZ,
        rotationQuarterTurns: rotation,
        ignoreInstanceId: instanceId,
      },
      state.penthouseFurniture,
    );

    if (!validation.valid) {
      set({ toastMessage: validation.reason ?? 'Posição inválida.' });
      return false;
    }

    set({
      penthouseFurniture: state.penthouseFurniture.map((f) =>
        f.instanceId === instanceId
          ? { ...f, gridX, gridZ, rotationQuarterTurns: rotation }
          : f,
      ),
      buildTool: 'select',
      placementRotation: rotation,
      toastMessage: 'Móvel reposicionado!',
    });
    return true;
  },

  sellSelectedFurniture: () => {
    const state = get();
    if (!state.selectedInstanceId) return false;
    const existing = state.penthouseFurniture.find((f) => f.instanceId === state.selectedInstanceId);
    if (!existing) return false;

    const item = getFurnitureItem(existing.catalogId);
    const refund = item ? calculateResaleValue(item.price) : 0;
    const credited = creditMoney(state.money, refund);

    audioManager.playSfx('cash');
    set({
      money: credited.balance,
      penthouseFurniture: state.penthouseFurniture.filter((f) => f.instanceId !== existing.instanceId),
      selectedInstanceId: null,
      buildTool: 'select',
      toastMessage: item ? `${item.name} vendido (+R$ ${refund})` : 'Item vendido!',
    });
    return true;
  },

  setNearbyInteraction: (nearbyInteraction) => {
    const prev = get().nearbyInteraction;
    if (prev?.instanceId === nearbyInteraction?.instanceId) return;
    set({ nearbyInteraction });
  },

  interactWithFurniture: (instanceId) => {
    const state = get();
    const placed = state.penthouseFurniture.find((f) => f.instanceId === instanceId);
    if (!placed) return;
    const item = getFurnitureItem(placed.catalogId);
    if (!item?.interaction) return;

    const { energyDelta, hungerDelta, moodDelta, label } = item.interaction;
    set({
      needs: applyNeedDelta(state.needs, {
        energy: energyDelta,
        hunger: hungerDelta,
        mood: moodDelta,
        fun: moodDelta ? Math.round(moodDelta * 0.7) : 0,
      }),
      toastMessage: `${label} concluído!`,
    });
  },

  enterCityVenue: (locationId) => {
    audioManager.playSfx('door_chime');
    if (locationId === 'penthouse_tower') {
      set({
        activeScene: 'penthouse',
        activeLocationId: null,
        lastCityReturnLocationId: 'penthouse_tower',
        venueModalOpen: false,
        nearbyInteraction: null,
      });
      return;
    }
    set({
      activeLocationId: locationId,
      lastCityReturnLocationId: locationId,
      activeScene: 'interior',
      venueModalOpen: false,
      nearbyInteraction: null,
    });
  },

  exitInteriorToCity: () =>
    set({
      activeScene: 'city',
      venueModalOpen: false,
      nearbyInteraction: null,
    }),

  setVenueModalOpen: (venueModalOpen) => set({ venueModalOpen }),
  setInventoryModalOpen: (inventoryModalOpen) => set({ inventoryModalOpen }),

  runVenueActivity: (activity) => {
    const state = get();
    const res = executeVenueActivity(
      { money: state.money, needs: state.needs, clock: state.clock },
      activity,
    );
    if (!res.success) {
      set({ toastMessage: res.message });
      return false;
    }
    audioManager.playSfx('cash');
    set({
      money: res.money,
      needs: res.needs,
      clock: res.clock,
      toastMessage: res.message,
    });
    return true;
  },

  buyCatalogItem: (itemId, quantity = 1) => {
    const item = getCatalogItem(itemId);
    if (!item) return false;
    const state = get();
    const res = purchaseCatalogItem(state.money, state.inventory, item, quantity);
    if (!res.success) {
      set({ toastMessage: res.message });
      return false;
    }
    set({
      money: res.money,
      inventory: res.inventory,
      toastMessage: res.message,
    });
    return true;
  },

  consumeInventoryItem: (itemId) => {
    const item = getCatalogItem(itemId);
    if (!item?.consumeEffects) return false;
    const state = get();
    const nextInv = removeInventoryItem(state.inventory, itemId, 1);
    if (!nextInv) return false;
    set({
      inventory: nextInv,
      needs: applyNeedDelta(state.needs, item.consumeEffects),
      toastMessage: `Usou ${item.name}!`,
    });
    return true;
  },

  buyAndEquipClothing: (offer) => {
    const state = get();
    const res = purchaseClothingOffer(state.money, state.ownedClothingIds, offer);
    if (!res.success) {
      set({ toastMessage: res.message });
      return false;
    }
    const nextApp = cloneAppearance(state.appearance);
    if (offer.slot === 'top') {
      nextApp.outfit.topId = offer.styleId;
      nextApp.outfit.topColor = offer.defaultColor;
    } else if (offer.slot === 'bottom') {
      nextApp.outfit.bottomId = offer.styleId;
      nextApp.outfit.bottomColor = offer.defaultColor;
    } else if (offer.slot === 'shoes') {
      nextApp.outfit.shoesId = offer.styleId;
      nextApp.outfit.shoesColor = offer.defaultColor;
    } else {
      nextApp.outfit.accessoryId = offer.styleId;
      nextApp.outfit.accessoryColor = offer.defaultColor;
    }

    set({
      money: res.money,
      ownedClothingIds: res.ownedClothingIds,
      appearance: nextApp,
      toastMessage: res.message,
    });
    return true;
  },

  ensureStarterVehicle: () => {
    const state = get();
    if (state.ownedVehicles.length > 0) {
      const active =
        state.ownedVehicles.find((v) => v.instanceId === state.activeVehicleInstanceId) ??
        state.ownedVehicles[0]!;
      if (state.activeVehicleInstanceId !== active.instanceId) {
        set({ activeVehicleInstanceId: active.instanceId });
      }
      return active;
    }
    const starter = createStarterOwnedVehicle();
    set({
      ownedVehicles: [starter],
      activeVehicleInstanceId: starter.instanceId,
    });
    return starter;
  },

  buyVehicleModel: (modelId) => {
    const model = getVehicleModel(modelId);
    if (!model) return false;
    const state = get();
    const debit = debitMoney(state.money, model.price);
    if (!debit.success) {
      set({ toastMessage: 'Saldo insuficiente para comprar este carro.' });
      return false;
    }
    const nextVehicle = createOwnedVehicleFromModel(model.id);
    audioManager.playSfx('cash');
    set({
      money: debit.balance,
      ownedVehicles: [...state.ownedVehicles, nextVehicle],
      activeVehicleInstanceId: nextVehicle.instanceId,
      toastMessage: `${model.brand} ${model.name} entregue na sua garagem!`,
    });
    return true;
  },

  selectActiveVehicle: (instanceId) => {
    const found = get().ownedVehicles.find((v) => v.instanceId === instanceId);
    if (!found) return;
    set({ activeVehicleInstanceId: found.instanceId });
  },

  customizeActiveVehicle: (patch) => {
    const state = get();
    const active = state.ownedVehicles.find((v) => v.instanceId === state.activeVehicleInstanceId);
    if (!active) return false;

    // Charge cosmetic install fee only when switching to a paid wheel/spoiler
    let fee = 0;
    if (patch.wheelId && patch.wheelId !== active.wheelId) {
      fee += VEHICLE_WHEELS.find((w) => w.id === patch.wheelId)?.price ?? 0;
    }
    if (patch.spoilerId !== undefined && patch.spoilerId !== active.spoilerId) {
      fee += VEHICLE_SPOILERS.find((s) => s.id === (patch.spoilerId ?? 'none'))?.price ?? 0;
    }

    let nextMoney = state.money;
    if (fee > 0) {
      const debit = debitMoney(state.money, fee);
      if (!debit.success) {
        set({ toastMessage: `Saldo insuficiente (custo da peça: R$ ${fee}).` });
        return false;
      }
      nextMoney = debit.balance;
    }

    const updated: OwnedVehicle = {
      ...active,
      ...patch,
      plate: patch.plate !== undefined ? sanitizeLicensePlate(patch.plate) : active.plate,
    };

    set({
      money: nextMoney,
      ownedVehicles: state.ownedVehicles.map((v) =>
        v.instanceId === active.instanceId ? updated : v,
      ),
      toastMessage: fee > 0 ? `Customização aplicada (-R$ ${fee})` : null,
    });
    return true;
  },

  upgradeActiveVehicleStat: (stat) => {
    const state = get();
    const active = state.ownedVehicles.find((v) => v.instanceId === state.activeVehicleInstanceId);
    if (!active) return false;

    const currentLevel = active.tuning[stat];
    const cost = getNextUpgradeCost(currentLevel);
    if (cost === null) {
      set({ toastMessage: 'Este componente já está no nível máximo!' });
      return false;
    }

    const debit = debitMoney(state.money, cost);
    if (!debit.success) {
      set({ toastMessage: `Saldo insuficiente (upgrade: R$ ${cost}).` });
      return false;
    }

    const nextLevel = currentLevel + 1;
    const updated: OwnedVehicle = {
      ...active,
      tuning: {
        ...active.tuning,
        [stat]: nextLevel,
      },
    };

    const labels = { engine: 'Motor', brakes: 'Freios', suspension: 'Suspensão' } as const;
    set({
      money: debit.balance,
      ownedVehicles: state.ownedVehicles.map((v) =>
        v.instanceId === active.instanceId ? updated : v,
      ),
      toastMessage: `${labels[stat]} melhorado para Nv.${nextLevel} (-R$ ${cost})!`,
    });
    return true;
  },

  setDrivingState: (isDriving, speedKmh = 0) => {
    const prev = get();
    if (prev.isDriving === isDriving && prev.vehicleSpeedKmh === speedKmh) return;
    set({ isDriving, vehicleSpeedKmh: speedKmh });
  },

  setAutoDriveOnCityEnter: (autoDriveOnCityEnter) => set({ autoDriveOnCityEnter }),

  openNpcDialogue: (npcId) =>
    set((state) => ({
      activeDialogueNpcId: npcId,
      relationships: state.relationships[npcId]
        ? state.relationships
        : { ...state.relationships, [npcId]: createInitialRelationship(npcId) },
    })),

  closeNpcDialogue: () => set({ activeDialogueNpcId: null }),
  setContactsModalOpen: (contactsModalOpen) => set({ contactsModalOpen }),

  chooseNpcDialogue: (npcId, choice) => {
    audioManager.playSfx(choice.affinityDelta >= 0 ? 'romance_up' : 'romance_down');
    set((state) => {
      const current = state.relationships[npcId] ?? createInitialRelationship(npcId);
      const updated = applyAffinityDelta(current, choice.affinityDelta);
      return {
        relationships: { ...state.relationships, [npcId]: updated },
        needs: applyNeedDelta(state.needs, {
          mood: choice.moodDelta ?? 0,
          social: choice.affinityDelta >= 0 ? 8 : 2,
          fun: choice.affinityDelta > 0 ? 3 : 0,
        }),
      };
    });
  },

  giveGiftToNpc: (npcId, itemId) => {
    const npc = getNPCById(npcId);
    const item = getCatalogItem(itemId);
    if (!npc || !item) return null;

    const state = get();
    const current = state.relationships[npcId] ?? createInitialRelationship(npcId);
    if (current.giftsGivenToday >= MAX_GIFTS_PER_DAY) {
      set({ toastMessage: `${npc.name} já recebeu presentes suficientes hoje.` });
      return null;
    }

    const nextInv = removeInventoryItem(state.inventory, itemId, 1);
    if (!nextInv) return null;

    const evaluation = evaluateGiftForNPC(npc, item);
    const updated = {
      ...applyAffinityDelta(current, evaluation.affinityDelta),
      giftsGivenToday: current.giftsGivenToday + 1,
    };

    audioManager.playSfx(evaluation.affinityDelta >= 0 ? 'romance_up' : 'romance_down');
    set({
      inventory: nextInv,
      relationships: { ...state.relationships, [npcId]: updated },
      needs: applyNeedDelta(state.needs, {
        mood: evaluation.affinityDelta > 0 ? 8 : -3,
        social: 10,
      }),
      toastMessage: `Presente entregue para ${npc.name} (${evaluation.affinityDelta >= 0 ? `+${evaluation.affinityDelta}` : evaluation.affinityDelta} ❤)`,
    });
    return evaluation;
  },

  inviteNpcOnDate: (npcId, locationId) => {
    const npc = getNPCById(npcId);
    if (!npc) return null;
    const state = get();
    const current = state.relationships[npcId] ?? createInitialRelationship(npcId);
    const outcome = evaluateDateInvitation(npc, current, locationId);

    if (!outcome.accepted) {
      set({ toastMessage: outcome.narrative });
      return outcome;
    }

    const updated = applyAffinityDelta(current, outcome.affinityDelta);
    const nextClock = advanceClock(
      { ...state.clock, timeScale: 1, paused: false },
      outcome.durationMinutes,
    );

    set({
      relationships: { ...state.relationships, [npcId]: updated },
      needs: applyNeedDelta(state.needs, {
        mood: outcome.moodDelta,
        social: 24,
        fun: 18,
        energy: -10,
      }),
      clock: { ...nextClock, timeScale: state.clock.timeScale, paused: state.clock.paused },
      toastMessage: `Encontro incrível com ${npc.name} (+${outcome.affinityDelta} ❤)!`,
    });
    return outcome;
  },

  inviteNpcToPenthouse: (npcId) => {
    const npc = getNPCById(npcId);
    if (!npc) return null;
    const state = get();
    const current = state.relationships[npcId] ?? createInitialRelationship(npcId);
    const outcome = evaluatePenthouseInvite(npc, current);
    if (!outcome.accepted) {
      set({ toastMessage: outcome.narrative });
      return outcome;
    }

    const updated = applyAffinityDelta(current, outcome.affinityDelta);
    audioManager.playSfx('romance_up');
    set({
      relationships: { ...state.relationships, [npcId]: updated },
      needs: applyNeedDelta(state.needs, {
        social: outcome.socialDelta,
        fun: outcome.funDelta,
        mood: 15,
      }),
      penthouseGuestNpcId: npc.id,
      activeScene: 'penthouse',
      activeLocationId: null,
      activeDialogueNpcId: null,
      nearbyInteraction: null,
      toastMessage: `${npc.name} está visitando sua cobertura!`,
    });
    return outcome;
  },

  dismissPenthouseGuest: () => {
    const guestId = get().penthouseGuestNpcId;
    if (!guestId) return;
    const npc = getNPCById(guestId);
    set({
      penthouseGuestNpcId: null,
      toastMessage: npc ? `${npc.name} se despediu e voltou para a cidade.` : 'Visita encerrada.',
    });
  },

  confessRomanceToNpc: (npcId) => {
    const npc = getNPCById(npcId);
    if (!npc) return null;
    const state = get();
    const current = state.relationships[npcId] ?? createInitialRelationship(npcId);
    if (!canAskToDateOfficially(current)) {
      return 'Precisamos construir mais afinidade (≥ 65) antes desse passo!';
    }

    const updated: NPCRelationshipState = {
      ...applyAffinityDelta(current, 12),
      stage: 'dating',
    };
    audioManager.playSfx('quest_complete');
    set({
      relationships: { ...state.relationships, [npcId]: updated },
      needs: applyNeedDelta(state.needs, { mood: 30, social: 25, fun: 25 }),
      toastMessage: `Agora você e ${npc.name} estão namorando! ❤️`,
    });
    return `"Sim!! Eu estava esperando você dizer isso. Agora somos oficialmente um casal!" ❤️`;
  },

  completeSpecialEventChoice: (npcId, choice) => {
    const npc = getNPCById(npcId);
    if (!npc) return;
    set((state) => {
      const current = state.relationships[npcId] ?? createInitialRelationship(npcId);
      const updated = applyAffinityDelta(current, choice.affinityDelta);
      const completedEvents = updated.completedEvents.includes(npc.specialEvent.id)
        ? updated.completedEvents
        : [...updated.completedEvents, npc.specialEvent.id];

      return {
        relationships: {
          ...state.relationships,
          [npcId]: { ...updated, completedEvents },
        },
        needs: applyNeedDelta(state.needs, {
          mood: choice.moodDelta ?? 0,
          social: choice.affinityDelta >= 0 ? 8 : 2,
          fun: choice.affinityDelta > 0 ? 3 : 0,
        }),
        toastMessage: `Evento Especial "${npc.specialEvent.title}" concluído!`,
      };
    });
  },

  advanceNpcQuest: (npcId) => {
    const npc = getNPCById(npcId);
    if (!npc) return null;
    const state = get();
    const current = state.relationships[npcId] ?? createInitialRelationship(npcId);

    if (!isStageAtLeast(current.stage, npc.personalQuest.minStage)) {
      return { success: false, message: 'Alcance mais afinidade para desbloquear esta missão.' };
    }

    const step = npc.personalQuest.steps[current.questStep];
    if (!step) {
      return { success: false, message: 'Missão já foi concluída!' };
    }

    let nextInv = state.inventory;
    if (step.requiredItemId) {
      const removed = removeInventoryItem(state.inventory, step.requiredItemId, 1);
      if (!removed) {
        const reqItem = getCatalogItem(step.requiredItemId);
        const msg = `Você precisa ter "${reqItem?.name ?? step.requiredItemId}" na mochila primeiro!`;
        set({ toastMessage: msg });
        return { success: false, message: msg };
      }
      nextInv = removed;
    }

    const credited = creditMoney(state.money, step.moneyReward);
    const updated: NPCRelationshipState = {
      ...applyAffinityDelta(current, step.affinityReward),
      questStep: current.questStep + 1,
    };

    audioManager.playSfx('quest_complete');
    set({
      inventory: nextInv,
      money: credited.balance,
      relationships: { ...state.relationships, [npcId]: updated },
      toastMessage: `Missão de ${npc.name} avançou (+R$ ${step.moneyReward}, +${step.affinityReward} ❤)!`,
    });

    return {
      success: true,
      message: step.completionResponse,
      affinityReward: step.affinityReward,
    };
  },

  toSaveData: (slotId, slotName) => {
    const state = get();
    return {
      schemaVersion: CURRENT_SAVE_VERSION,
      slotId: slotId ?? state.currentSlotId,
      slotName: slotName ?? state.currentSlotName,
      savedAt: new Date().toISOString(),
      playtimeSeconds: Math.floor(state.playtimeSeconds),
      activeScene: state.activeScene,
      player: {
        name: state.playerName,
        money: state.money,
        appearance: state.appearance,
        needs: state.needs,
        inventory: state.inventory,
        ownedClothingIds: state.ownedClothingIds,
      },
      clock: { ...state.clock, paused: false },
      weather: state.weather,
      penthouse: {
        furniture: state.penthouseFurniture,
      },
      vehicles: {
        owned: state.ownedVehicles,
        activeVehicleInstanceId: state.activeVehicleInstanceId,
      },
      relationships: state.relationships,
    };
  },

  hydrateFromSave: (save) =>
    set({
      activeScene: save.activeScene,
      currentSlotId: save.slotId,
      currentSlotName: save.slotName,
      playtimeSeconds: save.playtimeSeconds,
      playerName: save.player.name,
      money: save.player.money,
      appearance: save.player.appearance,
      needs: save.player.needs,
      inventory: save.player.inventory,
      ownedClothingIds: save.player.ownedClothingIds,
      clock: { ...save.clock, paused: false },
      weather: save.weather,
      penthouseFurniture: save.penthouse.furniture,
      ownedVehicles: save.vehicles.owned,
      activeVehicleInstanceId: save.vehicles.activeVehicleInstanceId,
      relationships: save.relationships,
      isPaused: false,
      photoModeActive: false,
      penthouseGuestNpcId: null,
      buildModeActive: false,
      selectedInstanceId: null,
      selectedCatalogId: null,
      nearbyInteraction: null,
      toastMessage: `Save "${save.slotName}" carregado!`,
    }),

  resetNewGame: () => {
    const fresh = createDefaultSave();
    get().hydrateFromSave(fresh);
    set({ toastMessage: 'Novo jogo iniciado.' });
  },
}));
