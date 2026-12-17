# PROGRESS.md — Memória Viva do Projeto (Solaria)

> **OBRIGATÓRIO:** Leia este arquivo e `ARCHITECTURE.md` no início de cada sessão antes de editar qualquer código. Atualize este arquivo ao final de cada fase.

## Status Geral das Fases
- [x] **Fase 0 — Fundação & Infraestrutura** (Concluída)
- [x] **Fase 1 — Criador de Personagem** (Concluída)
- [x] **Fase 2 — Apartamento (Cobertura), Modo Decoração e Controle em 3ª Pessoa** (Concluída)
- [x] **Fase 3A — Cidade Aberta (Chunks, Instancing, LOD, Dia/Noite, Clima, Trânsito, Pedestres)** (Concluída)
- [x] **Fase 3B — Locais Visitáveis, Interiores e Lojas** (Concluída)
- [x] **Fase 4 — Carros, Garagem e Customização (`DynamicRayCastVehicleController`)** (Concluída)
- [x] **Fase 5A — Sistema de NPCs e Romance (4 NPCs piloto: 2 homens + 2 mulheres)** (Concluída)
- [x] **Fase 5B — 16 NPCs Restantes (total 20 NPCs românticos)** (Concluída)
- [x] **Fase 6 — Polimento Final (Áudio, Iluminação, Pós-processamento, Otimização)** (Concluída)

### Evolução V2 (Qualidade Visual, Personagens & Física)
- [x] **Passo 0 — Auditoria da Engine** (Concluído)
- [x] **Etapa 1 — Iluminação e Câmera** (Concluída)
- [ ] **Etapa 2 — Prova de Conceito de Personagem `.glb` (1 personagem)**
- [ ] **Etapa 3 — Física do Carro e Trânsito com Colisão Próxima**
- [ ] **Etapa 4 — Escala de NPCs, Minimapa, Modo Foto, Visita à Cobertura e Necessidades**

---

## Estrutura de Pastas Final
```text
/
├── ARCHITECTURE.md
├── PROGRESS.md
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── types/          (game.ts, npc.ts)
│   ├── data/
│   │   ├── assetManifest.ts, avatarOptions.ts, furniture.ts, items.ts, locations.ts, shops.ts, vehicles.ts
│   │   └── npcs/       (index.ts + 20 arquivos individuais: 10 homens + 10 mulheres)
│   ├── simulation/     (appearance, buildingGrid, cameraMath, cityWorld, clock, economy, graphicsSettings, needs, npcScheduler, relationship, vehicleTuning, venues, weather)
│   ├── persistence/    (db.ts, saveSchema.ts, migrations.ts, saveService.ts, characterService.ts)
│   ├── store/          (useGameStore.ts)
│   ├── engine/         (Engine, InputManager, PhysicsWorld, AssetManager, AudioManager, CharacterController, ThirdPersonCamera, VehicleController, avatar/, vehicle/, procedural/, world/[..., Skydome, ContactShadow])
│   ├── scenes/         (CharacterCreatorScene, PenthouseScene, CityScene, InteriorScene, GarageScene, SandboxScene)
│   └── ui/             (creator/, build/, hud/, menus/, shops/, garage/, social/)
└── tests/              (14 suítes Vitest cobrindo toda a lógica pura e persistência IndexedDB)
```

---

## Resumo Completo do Que Está Pronto (Fases 0 a 6)
- **Fase 0 (Fundação):** Vite + TypeScript strict + React 19 + Tailwind CSS v4 + Three.js puro (loop 60 FPS fora do React/Zustand) + Rapier (`@dimforge/rapier3d-compat`, fixed timestep 1/60s) + Zustand (selectors atômicos) + IndexedDB via Dexie com versionamento e migrações + `AssetManager` (`.glb` com cache + fallback procedural) + `InputManager` (Teclado/Mouse/Gamepad API) + `DebugOverlay` (`F3`).
- **Fase 1 (Criador de Personagem 3D):** Personalização completa (gênero, 14 tons de pele, corpo/rosto com morph targets, olhos, 10 cabelos, sardas/pintas/cicatrizes, maquiagem, roupas e acessórios com cores), `CharacterRig` pronto para blend shapes `.glb` + `CanvasTexture` facial dinâmico, estúdio giratório 360° e biblioteca de personagens no IndexedDB.
- **Fase 2 (Cobertura de Luxo & Decoração):** Cobertura panorâmica `20×16m` com janelas piso-teto, skyline instanciado e ciclo dia/noite; `KinematicCharacterController` + `ThirdPersonCamera` com raycast anti-colisão; Modo Decoração estilo The Sims (`26` móveis em 5 categorias, grade com snap, rotação, colisão entre móveis/paredes, preview verde/vermelho, troca de cor/material, compra/venda e persistência).
- **Fase 3A (Cidade Aberta `Solaria Bay`):** `5×5` chunks de `120m×120m` (`600m×600m`) com streaming `3×3`, `InstancedMesh` (prédios, janelas noturnas, árvores, postes, faixas), 3 níveis de LOD, ciclo dia/noite + 4 climas + chuva 3D em 1 draw call, trânsito em waypoints (24 carros com LOD e frenagem) e 60 pedestres instanciados (3 draw calls).
- **Fase 3B (Locais Visitáveis, Interiores & Lojas):** 7 locais temáticos com interiores 3D (`Café Solaria`, `Restaurante Aurora`, `Shopping Solaria Plaza`, `Academia Pulse 24h`, `Balada Eclipse Neon`, `Parque Central`, `Calçadão da Baía`), turnos remunerados de trabalho, Boutique de Moda (equipa em tempo real no 3D), loja de presentes/itens e Mochila.
- **Fase 4 (Carros, Garagem & Direção Rapier):** 6 modelos (`Urban S`, `Volt RS`, `Vortex GT`, `Sunset Spider` conversível, `Atlas SUV`, `Apex V12`), garagem privativa subterrânea com customização completa (cor, pintura, rodas, insulfilm, neon, spoiler, placa em `CanvasTexture`, interior, upgrades de Motor/Freios/Suspensão) e direção arcade suave na cidade com `DynamicRayCastVehicleController` + câmera chase com raycast + velocímetro + entrar/sair (`[F]`).
- **Fases 5A & 5B (20 NPCs Adultos & Romance):** 10 homens + 10 mulheres (`23–38` anos) em arquivos individuais sob `src/data/npcs/`, cada um com `CharacterRig` único, rotina 24h, pathfinding, LOD por distância, diálogos nos 4 estágios (`Conhecido → Amigo → Paquera → Namorando`), presentes com gostos/desgostos, encontros, eventos especiais, missões pessoais, romance aberto a qualquer gênero e app de Contatos com filtros/busca.
- **Fase 6 (Polimento Final):**
  - **Áudio (`AudioManager.ts`):** Howler.js pronto para `.mp3/.ogg` + sintetizador WebAudio procedural imediato para SFX de UI, compras, modo construção, romance, missões, ignição, motor dinâmico reativo à velocidade e chuva ambiente.
  - **Pós-Processamento Estilizado (`Engine.ts` + `graphicsSettings.ts`):** `EffectComposer` + `UnrealBloomPass` sutil + `OutputPass`, com 3 perfis gráficos trocáveis ao vivo no Menu de Pausa (`60 FPS` sem bloom / `Médio` equilibrado / `Alto` cinematográfico) + slider de volume master.
  - **Otimização de Bundle (`vite.config.ts`):** `manualChunks` separando `three`, `rapier`, `vendor` e `npcs` para carregamento e cache otimizados.
- **V2 — Etapa 1 (Iluminação e Câmera):**
  - **HDRI com PMREM (`Engine.ts` + `graphicsSettings.ts`):** Ambiente `RoomEnvironment` pré-filtrado em cache via `PMREMGenerator` aplicado em `scene.environment` (`low`: desligado / `medium`: `0.28` / `high`: `0.36`), com `ACESFilmicToneMapping` calibrado, `bloomThreshold > 1.0` (`1.18` médio / `1.12` alto) para que apenas superfícies emissivas/sol brilhem sem estourar calçadas claras, `HemisphereLight` com compensação de bounce no perfil `low`, texturas procedurais `256×256` em tile para calçada e asfalto (`CityChunkManager.ts`), `renderer.info.autoReset = false` para telemetria real de draw calls/triângulos com `EffectComposer` e contraste reforçado nos botões translúcidos da HUD (`GameHUD.tsx`).
  - **Skydome Procedural (`Skydome.ts` + `cameraMath.ts`):** Esfera em 1 draw call com gradiente atmosférico (zênite/horizonte/chão), disco/halo do sol e lua, estrelas cintilantes à noite e nuvens procedurais suaves (desligadas automaticamente no perfil `low`). Integrado em `CityScene` e `PenthouseScene` (sol alinhado às janelas panorâmicas `-Z`), com névoa combinando com a cor do horizonte.
  - **Sombras de Contato (`ContactShadow.ts`, `CharacterRig.ts`, `VehicleRig.ts`):** Decal radial suave compartilhando 1 única `CanvasTexture` `128×128` (com geometria/material próprios por rig para evitar double-dispose em trocas de cena) sob os pés de personagem/NPCs (com ajuste de altura/fade ao pular) e sob chassi + 4 rodas do carro (alinhada ao asfalto no `VehicleController`).
  - **Pointer Lock estilo GTA & Inércia (`InputManager.ts`, `Engine.ts`, `ThirdPersonCamera.ts`, `CharacterController.ts`, `CityScene.ts`):** Clique no canvas trava o cursor em cenas jogáveis (`ESC` solta sem abrir o Menu de Pausa na mesma tecla; destrava automaticamente ao abrir Pausa, Modo Decoração, diálogos, modais, Criador ou Garagem; mantém arrastar mouse como fallback). Amortecimento exponencial independente de FPS (`expDamp` / `expDampAngle`) na câmera 3ª pessoa, câmera chase do carro (com cooldown de `1.25s` após olhar manualmente) e aceleração/desaceleração + *coyote time* + *jump buffer* no personagem. FOV dinâmico suave (`58° → 72°` dirigindo, `58° → 61°` correndo).

---

## Assets Externos & Licenças
| Asset ID | Origem | Licença | Observação |
|---|---|---|---|
| `avatar.base_female` / `avatar.base_male` | Procedural (in-engine) | MIT | Morph-ready; pronto para troca por `.glb` (Mixamo/custom) |
| `furniture.*` (26 itens) | Procedural (in-engine) | MIT | Registrados em `ASSET_MANIFEST` (prontos para `.glb` Kenney/Quaternius CC0) |
| `vehicle.*` (6 modelos) | Procedural (in-engine) | MIT | Registrados em `ASSET_MANIFEST` (prontos para `.glb` Kenney/Quaternius CC0) |
| Cidade, interiores, trânsito e pedestres | Procedural / InstancedMesh | MIT | Arquitetura pronta para troca por `.glb` CC0 |
| Ambiente IBL (`RoomEnvironment`) & Skydome GLSL | Three.js / Procedural (in-engine) | MIT | Gerado em tempo de execução via `PMREMGenerator` e shader GLSL |
| Textura de sombra de contato | Procedural (`CanvasTexture` 128×128) | MIT | Compartilhada entre avatares e veículos |
| Áudio SFX / Motor / Chuva | WebAudio Procedural + Howler.js | MIT | Pronto para troca por arquivos `.mp3/.ogg` em `public/assets/audio/` |

---

## Limitações Conhecidas & Próximos Passos Opcionais Pós-MVP
- Todos os modelos 3D atuais são geometrias procedurais estilizadas (o `AssetManager` e o `CharacterRig` já estão preparados para substituição por modelos `.glb` de Kenney, Quaternius, Poly Haven e Mixamo sem alterar lógica).
- Os efeitos sonoros usam síntese WebAudio limpa como fallback até a inclusão de trilhas musicais e efeitos `.mp3/.ogg` em `public/assets/audio/` via `audioManager.register(...)`.
- O trânsito NPC circula em faixas/waypoints com frenagem segura sem colisão rígida carro-a-carro, priorizando 60 FPS estáveis em notebooks médios.
