import { useCallback, useEffect, useRef, useState } from 'react';
import type { LocationId } from '@/data/locations';
import { GameEngine } from '@/engine/Engine';
import { characterService } from '@/persistence/characterService';
import { AUTOSAVE_SLOT_ID } from '@/persistence/saveSchema';
import { saveService } from '@/persistence/saveService';
import {
  CharacterCreatorScene,
  type CreatorCameraFocus,
} from '@/scenes/CharacterCreatorScene';
import { CityScene } from '@/scenes/CityScene';
import { GarageScene, type GarageCameraFocus } from '@/scenes/GarageScene';
import { InteriorScene } from '@/scenes/InteriorScene';
import { PenthouseScene } from '@/scenes/PenthouseScene';
import { SandboxScene } from '@/scenes/SandboxScene';
import type { AvatarLocomotionState } from '@/simulation/avatarAnimation';
import { useGameStore } from '@/store/useGameStore';
import type { EngineDebugStats, SceneId } from '@/types/game';
import { BuildModeUI } from '@/ui/build/BuildModeUI';
import { CharacterCreatorUI } from '@/ui/creator/CharacterCreatorUI';
import { GarageUI } from '@/ui/garage/GarageUI';
import { GameHUD } from '@/ui/hud/GameHUD';
import { InventoryModal } from '@/ui/hud/InventoryModal';
import { Minimap, type MinimapHandle } from '@/ui/hud/Minimap';
import { PhotoModeUI } from '@/ui/hud/PhotoModeUI';
import { DebugOverlay } from '@/ui/menus/DebugOverlay';
import { PauseSaveMenu } from '@/ui/menus/PauseSaveMenu';
import { VenueModalUI } from '@/ui/shops/VenueModalUI';
import { ContactsModalUI } from '@/ui/social/ContactsModalUI';
import { DialogueModalUI } from '@/ui/social/DialogueModalUI';

const AUTOSAVE_INTERVAL_MS = 60_000;

export function App() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const minimapRef = useRef<MinimapHandle | null>(null);
  const [debugStats, setDebugStats] = useState<EngineDebugStats | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const activeScene = useGameStore((s) => s.activeScene);
  const photoModeActive = useGameStore((s) => s.photoModeActive);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const appearance = useGameStore((s) => s.appearance);
  const penthouseFurniture = useGameStore((s) => s.penthouseFurniture);
  const ownedVehicles = useGameStore((s) => s.ownedVehicles);
  const activeVehicleInstanceId = useGameStore((s) => s.activeVehicleInstanceId);

  const activeVehicle =
    ownedVehicles.find((v) => v.instanceId === activeVehicleInstanceId) ?? ownedVehicles[0];

  const switchScene = useCallback(async (sceneId: SceneId) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (sceneId === 'creator') {
      await engine.setScene(new CharacterCreatorScene());
    } else if (sceneId === 'city') {
      await engine.setScene(new CityScene());
    } else if (sceneId === 'garage') {
      await engine.setScene(new GarageScene());
    } else if (sceneId === 'interior') {
      const locId = useGameStore.getState().activeLocationId ?? 'cafe_solaria';
      await engine.setScene(new InteriorScene(locId));
    } else if (sceneId === 'sandbox') {
      await engine.setScene(new SandboxScene());
    } else {
      await engine.setScene(new PenthouseScene());
    }
  }, []);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    let cancelled = false;
    const engine = new GameEngine(container);
    engineRef.current = engine;
    engine.setDebugListener((stats) => {
      if (!cancelled) {
        setDebugStats(stats);
      }
    });
    engine.setMinimapListener((snapshot) => {
      minimapRef.current?.draw(snapshot);
    });

    // Hydrate last autosave or active player character, then boot into Solaria Bay City (Phase 5A)
    void (async () => {
      try {
        const autosave = await saveService.loadFromSlot(AUTOSAVE_SLOT_ID);
        if (!cancelled && autosave) {
          useGameStore.getState().hydrateFromSave({
            ...autosave,
            activeScene: 'city',
          });
        } else {
          const savedChar = await characterService.loadCharacter('active-player');
          if (!cancelled && savedChar) {
            const store = useGameStore.getState();
            store.setPlayerName(savedChar.name);
            store.updateAppearance(savedChar.appearance);
          }
        }
        useGameStore.getState().ensureStarterVehicle();
      } catch {
        // Ignore IndexedDB errors on boot
      }

      if (cancelled) return;
      await engine.init(new CityScene());
      if (!cancelled) {
        setReady(true);
      }
    })().catch((err) => {
      if (!cancelled) {
        setBootError(err instanceof Error ? err.message : 'Falha ao inicializar engine 3D.');
      }
    });

    const autosaveTimer = window.setInterval(() => {
      const store = useGameStore.getState();
      if (!store.isPaused) {
        void saveService.autosave(store.toSaveData());
      }
    }, AUTOSAVE_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(autosaveTimer);
      engine.setDebugListener(null);
      engine.setMinimapListener(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync graphics quality / post-processing preset with the 3D engine
  useEffect(() => {
    if (!ready) return;
    engineRef.current?.applyGraphicsQuality(graphicsQuality);
  }, [graphicsQuality, ready]);

  // Sync appearance edits with the active 3D scene
  useEffect(() => {
    if (!ready) return;
    engineRef.current?.dispatchSceneAction('set_appearance', appearance);
  }, [appearance, ready]);

  // Sync vehicle edits with GarageScene or CityScene
  useEffect(() => {
    if (!ready || !activeVehicle) return;
    if (activeScene === 'garage' || activeScene === 'city') {
      engineRef.current?.dispatchSceneAction('set_vehicle', activeVehicle);
    }
  }, [activeVehicle, activeScene, ready]);

  // Sync penthouse furniture with PenthouseScene
  useEffect(() => {
    if (!ready || activeScene !== 'penthouse') return;
    engineRef.current?.dispatchSceneAction('sync_furniture', penthouseFurniture);
  }, [penthouseFurniture, activeScene, ready]);

  // Keep 3D scene synced if loading a save or scene trigger changes activeScene in store
  useEffect(() => {
    if (!ready) return;
    if (engineRef.current && engineRef.current.getActiveSceneId() !== activeScene) {
      void switchScene(activeScene);
    }
  }, [activeScene, ready, switchScene]);

  const handleCameraFocus = (focus: CreatorCameraFocus) => {
    engineRef.current?.dispatchSceneAction('set_camera_focus', focus);
  };

  const handleGarageFocus = (focus: GarageCameraFocus) => {
    engineRef.current?.dispatchSceneAction('set_garage_focus', focus);
  };

  const handleAutoRotateChange = (enabled: boolean) => {
    engineRef.current?.dispatchSceneAction('set_auto_rotate', enabled);
  };

  const handleResetRotation = () => {
    engineRef.current?.dispatchSceneAction('reset_rotation');
  };

  const handlePreviewAnimation = (state: AvatarLocomotionState) => {
    engineRef.current?.dispatchSceneAction('set_preview_anim', state);
  };

  const handleConfirmCreator = async () => {
    const state = useGameStore.getState();
    try {
      await characterService.saveCharacter(state.playerName, state.appearance, 'active-player');
      await saveService.autosave(state.toSaveData());
    } catch {
      // Allow entering scene even if IndexedDB is unavailable
    }
    await switchScene('city');
    state.setToast(`Bem-vindo(a) a Solaria Bay, ${state.playerName}!`);
  };

  const handleDriveFromGarage = async () => {
    const store = useGameStore.getState();
    store.setAutoDriveOnCityEnter(true);
    await switchScene('city');
  };

  const handleTeleportCityLocation = (locationId: LocationId) => {
    engineRef.current?.dispatchSceneAction('teleport_location', locationId);
  };

  const handleToggleVehicle = () => {
    engineRef.current?.dispatchSceneAction('toggle_vehicle');
  };

  const handleGoToPenthouseBuildMode = async () => {
    await switchScene('penthouse');
    useGameStore.getState().setBuildModeActive(true);
  };

  const handleGoToContactLocation = async (locationId: LocationId) => {
    if (useGameStore.getState().activeScene !== 'city') {
      await switchScene('city');
    }
    engineRef.current?.dispatchSceneAction('teleport_location', locationId);
  };

  const handleCapturePhoto = () => {
    const dataUrl = engineRef.current?.captureScreenshot();
    if (!dataUrl) {
      useGameStore.getState().setToast('Não foi possível capturar a imagem.');
      return;
    }
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `uptown-photo-${Date.now()}.png`;
    link.click();
    useGameStore.getState().setToast('Foto salva como PNG!');
  };

  const handlePhotoFovChange = (fov: number) => {
    engineRef.current?.setPhotoModeFov(fov);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950">
      {/* 3D Engine Viewport (managed imperatively outside React) */}
      <div ref={viewportRef} className="h-full w-full" />

      {!ready && !bootError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 text-sm text-sky-200">
          Carregando Garagem Privativa e Física Rapier...
        </div>
      )}

      {bootError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950 p-6">
          <div className="max-w-md rounded-2xl border border-rose-500/40 bg-rose-950/40 p-5 text-sm text-rose-200">
            <h1 className="mb-2 font-bold text-white">Erro ao iniciar a Engine</h1>
            <p>{bootError}</p>
          </div>
        </div>
      )}

      {ready && (
        <>
          {!photoModeActive && <DebugOverlay stats={debugStats} />}
          {activeScene === 'city' && !photoModeActive && <Minimap ref={minimapRef} />}

          {activeScene === 'creator' ? (
            <CharacterCreatorUI
              onCameraFocus={handleCameraFocus}
              onAutoRotateChange={handleAutoRotateChange}
              onResetRotation={handleResetRotation}
              onPreviewAnimation={handlePreviewAnimation}
              onConfirmAndPlay={() => void handleConfirmCreator()}
            />
          ) : activeScene === 'garage' ? (
            <GarageUI
              onCameraFocus={handleGarageFocus}
              onAutoRotateChange={handleAutoRotateChange}
              onDriveInCity={() => void handleDriveFromGarage()}
              onBackToPenthouse={() => void switchScene('penthouse')}
            />
          ) : (
            <>
              <GameHUD
                onOpenCharacterCreator={() => void switchScene('creator')}
                onSwitchScene={(scene) => void switchScene(scene)}
                onTeleportCityLocation={handleTeleportCityLocation}
                onToggleVehicle={handleToggleVehicle}
              />
              <BuildModeUI />
              <VenueModalUI
                onGoToPenthouseBuildMode={() => void handleGoToPenthouseBuildMode()}
                onOpenGarage={() => void switchScene('garage')}
              />
              <InventoryModal />
              <DialogueModalUI />
              <ContactsModalUI onGoToLocation={(locId) => void handleGoToContactLocation(locId)} />
            </>
          )}

          <PhotoModeUI onCapture={handleCapturePhoto} onFovChange={handlePhotoFovChange} />
          <PauseSaveMenu />
        </>
      )}
    </div>
  );
}
