# ARCHITECTURE.md — Solaria (Simulação de Vida 3D)

> Referência técnica permanente de decisões arquiteturais, convenções e schemas de dados.
> Leia este documento junto com `PROGRESS.md` antes de alterar qualquer código.

---

## 1. Decisões Arquiteturais Principais

1. **Three.js Puro + React/Tailwind (HUD/Menus):**
   - A engine 3D (`src/engine/`) roda totalmente fora do React, com `WebGLRenderer` único e troca de `SceneController`.
   - **Por quê:** garante a Regra de Ouro de 60 FPS (zero re-render React por frame), controle explícito sobre `InstancedMesh`, chunks, LOD, `dispose()` e *fixed timestep* da física Rapier (`1/60s`).
2. **Física Rapier (`@dimforge/rapier3d-compat`):**
   - Versão `-compat` com WASM embutido para funcionar direto no Vite sem plugins extras.
   - `KinematicCharacterController` será reutilizado tanto na Cobertura (Fase 2) quanto na Cidade (Fase 3A+).
   - `DynamicRayCastVehicleController` será usado para os carros (Fase 4).
3. **Regra de Ouro de Estado (60 FPS vs. Baixa Frequência):**
   - **Proibido** guardar posição, rotação, velocidade, câmera ou animação no Zustand ou `useState`.
   - O Zustand (`src/store/useGameStore.ts`) recebe apenas estado de simulação/UI de baixa frequência (relógio e necessidades sincronizados a 2 Hz; dinheiro, inventário, móveis, afinidade e diálogos apenas em eventos).
   - Componentes React devem **sempre** usar selectors atômicos (`useGameStore((s) => s.money)`), nunca assinar o store inteiro.
4. **Persistência IndexedDB via Dexie (NUNCA `localStorage`):**
   - Banco `SolariaLifeSimDB` com tabela `saves` indexada por `slotId`, `savedAt`, `schemaVersion`.
   - Versionamento explícito (`CURRENT_SAVE_VERSION`) + pipeline em `src/persistence/migrations.ts`.
   - Suporte a slots manuais, autosave e export/import JSON.
5. **Carregador de Assets `.glb` com Fallback Procedural:**
   - `AssetManager` (`src/engine/AssetManager.ts`) usa `GLTFLoader` com cache + `SkeletonUtils.clone` para malhas com esqueleto, consultando `src/data/assetManifest.ts`.
   - Se `glbUrl` for `null` ou falhar, instancia automaticamente o gerador procedural registrado para aquele `assetId`.
6. **Avatar Preparado para Morph Targets:**
   - `CharacterAppearance.morphTargets` armazena pesos normalizados (`Record<string, number>`).
   - No modelo base `.glb` futuro, os pesos vão direto para `mesh.morphTargetInfluences`; no placeholder procedural, os mesmos pesos controlam proporções de sub-malhas e texturas procedurais.

---

## 2. Convenções de Código e Nomes

- **TypeScript `strict: true`** com `noUncheckedIndexedAccess: true`, `noUnusedLocals: true`, `noUnusedParameters: true`.
- **Path alias:** `@/*` mapeia para `src/*`.
- **Separação de camadas:**
  - `src/simulation/`: funções 100% puras, sem dependência de Three.js, DOM ou React. Toda nova regra de jogo nasce aqui com testes Vitest em `tests/simulation/`.
  - `src/engine/`: código Three.js / Rapier / Input / Audio. Nunca importar React nem chamar `setState` a 60 FPS.
  - `src/scenes/`: implementações de `SceneController`.
  - `src/data/`: dados estáticos em arquivos TS/JSON separados (`furniture.ts`, `vehicles.ts`, `npcs/<id>.ts`, etc.).
  - `src/ui/`: componentes React + Tailwind.
- **Nomenclatura:**
  - Classes e Componentes React: `PascalCase` (`SandboxScene`, `GameHUD`).
  - Funções, variáveis, arquivos utilitários: `camelCase` (`advanceClock`, `saveService.ts`).
  - IDs de dados: `snake_case` ou `categoria.nome_item` (`prop.sandbox_monolith`, `sofa_modern`, `npc_lucas_moretti`).

---

## 3. Schemas de Dados Principais (`src/types/game.ts`)

| Schema | Propósito | Campos-Chave |
|---|---|---|
| `SaveDataV1` | Save completo no IndexedDB | `schemaVersion`, `slotId`, `slotName`, `savedAt`, `playtimeSeconds`, `activeScene`, `player`, `clock`, `weather`, `penthouse`, `vehicles`, `relationships` |
| `CharacterAppearance` | Jogador e NPCs (morph-ready) | `gender`, `skinTone`, `morphTargets`, `eyeShape`, `eyeColor`, `hairStyle`, `hairLength`, `hairColor`, `facialMarks`, `makeup`, `outfit` |
| `PlacedFurniture` | Móvel colocado na cobertura | `instanceId`, `catalogId`, `gridX`, `gridZ`, `rotationQuarterTurns`, `primaryColor`, `materialVariant` |
| `OwnedVehicle` | Carro na garagem | `instanceId`, `modelId`, `primaryColor`, `finish`, `wheelId`, `windowTint`, `neonColor`, `spoilerId`, `plate`, `interiorColor`, `tuning` |
| `NPCRelationshipState` | Progresso de romance por NPC | `npcId`, `affinity`, `stage` (`acquaintance`/`friend`/`crush`/`dating`), `giftsGivenToday`, `completedEvents`, `questStep` |
| `GameClock` | Relógio do mundo | `day`, `minuteOfDay` (`0..1439`), `timeScale`, `paused` |
| `PlayerNeeds` | Necessidades básicas | `energy`, `hunger`, `mood` (`0..100`) |

---

## 4. Orçamento de Performance (Meta: 60 FPS em Notebook Médio)

- Pixel ratio limitado a `Math.min(window.devicePixelRatio, 2)`.
- Draw calls alvo na cidade: `< 150` (via `InstancedMesh` para prédios, árvores, postes e pedestres distantes).
- Cidade em chunks `120m × 120m` (janela ativa `3×3`, unload fora do raio).
- 3 níveis de LOD (LOD0 `< 35m`, LOD1 `35–90m`, LOD2 `> 90m`).
- Monitoramento contínuo via `DebugOverlay` (`F3`).
