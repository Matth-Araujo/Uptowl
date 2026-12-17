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
- [x] **Etapa 1 — Iluminação e Câmera** (Concluída — tags `v2-etapa-1` / `v2-etapa-1.1`)
- [x] **Etapa 2 — Prova de Conceito de Personagem `.glb` (1 personagem)** (Concluída — tag `v2-etapa-2`)
- [x] **Etapa 3 — Física do Carro e Trânsito com Colisão Próxima** (Concluída — tag `v2-etapa-3`)
- [x] **Etapa 4 — Escala de NPCs, Minimapa, Modo Foto, Visita à Cobertura e Necessidades** (Concluída — tag `v2-etapa-4`)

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
  - **Pointer Lock estilo GTA & Inércia (`InputManager.ts`, `Engine.ts`, `ThirdPersonCamera.ts`, `CharacterController.ts`, `CityScene.ts`):** Clique no canvas trava o cursor em cenas jogáveis (`ESC` solta sem abrir o Menu de Pausa na mesma tecla; destrava automaticamente ao abrir Pausa, Modo Decoração, diálogos, modais, Criador ou Garagem; mantém arrastar mouse como fallback). Amortecimento exponencial independente de FPS (`expDamp` / `expDampAngle`) na câmera 3ª pessoa, câmera chase do carro (com cooldown de `1.25s` após olhar manualmente) e aceleração/desaceleração + *coyote time* + *jump buffer* no personagem. FOV dinâmico suave (`58° → 72°` dirigindo, `58° → 61°` correndo). Pitch vertical ampliado (`-1.05..1.2 rad` a pé, `-0.55..0.9 rad` no carro) preservando ângulo para cima ao encostar no chão.
- **V2 — Etapa 2 (Prova de Conceito de Personagem `.glb` — 1 personagem):**
  - **Modelo de teste (NÃO é arte final):** Aplicado apenas em `avatar.base_female` (personagem padrão do jogador). `avatar.base_male` e os **20 NPCs** permanecem procedurais até a Etapa 4. A arquitetura foi mantida **100% agnóstica de malha** (`AvatarGlbProfile` em `assetManifest.ts`) para permitir troca futura (ex.: MakeHuman/MPFB2) sem reescrever `AssetManager`, `AnimationMixer` ou `CharacterRig`.
  - **Assets otimizados com Meshopt (`928 KB` total em `public/assets/avatars/`):**
    - `poc_avatar.glb` (`559 KB`, de `~16 MB` brutos): `Superhero_Female_FullBody` (65 ossos, 3 malhas, 3 skins) com texturas PBR redimensionadas (`1024`/`512`), albedo de pele normalizado para permitir a troca dos 14 tons de pele preservando lábios/sardas/sombreamento, e **3 camadas de roupa com skinning real** (`MAT_Outfit_Top`, `MAT_Outfit_Bottom`, `MAT_Outfit_Shoes`) geradas a partir da própria malha inflada ao longo das normais (compartilhando os 65 ossos e os *morph targets*, sem clipping).
    - `poc_hair.glb` (`174 KB`, de `~5.8 MB` brutos): `Hair_Long` encaixado no osso `Head` via `bone.attach()` em *bind pose*, com albedo em tons de cinza para tingimento com qualquer cor de cabelo e normal map preservado.
    - `poc_animations.glb` (`187 KB`, de `7.44 MB` brutos): biblioteca separada com apenas 4 clipes sem *root motion* (`Idle_Loop`, `Walk_Loop`, `Sprint_Loop`, `Jump_Loop`), casando **65/65 ossos** com `poc_avatar.glb`. Foram removidas `512` tracks de `scale` e `translation` fora de `root`/`pelvis` (técnica padrão de *retargeting* por rotação) para evitar que as proporções do manequim masculino estiquem os ombros/braços de outros esqueletos.
  - **ATENÇÃO — Morph targets sintéticos:** Os 2 *morph targets* (`weight` e `muscle`) presentes em `poc_avatar.glb` foram **gerados por script** (`scripts/prepare-poc-avatar.mjs`) via deslocamento radial suave. Eles **apenas validam o pipeline** de leitura e aplicação de blend shapes glTF — **não** substituem morph targets faciais/corporais esculpidos (o criador de personagem definitivo ainda exigirá uma malha base com *shape keys* reais, como MakeHuman/MPFB2).
  - **Roupa encaixada no esqueleto:** Como o pack base gratuito não traz roupas separadas, `scripts/prepare-poc-avatar.mjs` gera 3 primitivas `SkinnedMesh` embutidas no próprio `poc_avatar.glb` (camiseta, calça e tênis) acompanhando os 65 ossos, deformando junto com `weight`/`muscle` e trocando de cor ao vivo no criador (substituindo o antigo cilindro rígido).
  - **Decoders & Mixamo:** `AssetManager` registra `MeshoptDecoder` (embutido), `DRACOLoader` e `KTX2Loader` (servidos localmente de `public/decoders/`, sem `draco_encoder.js` e sem CDN). `public/assets/mixamo/` e `raw-assets/` bloqueados no `.gitignore`. *(Nota: as texturas da PoC usam JPEG/PNG otimizados pois `toktx` não está instalado localmente; `KTX2Loader` já está pronto para texturas KTX2 futuras.)*
  - **Animações & Criador:** `avatarAnimation.ts` (máquina de estados com histerese, duração de *crossfade*, casador de clipes e classificador de slots) + botões de preview de pose (`Idle | Andar | Correr | Pular`) no `CharacterCreatorUI.tsx`.
- **V2 — Etapa 3 (Física do Carro e Trânsito com Colisão Próxima):**
  - **Lógica pura (`src/simulation/vehiclePhysics.ts`):** Curva de torque (`1.28×` na arrancada até `0` na velocidade máxima), correção do bug de `2× engineForce` (divisão AWD traseira somando exatamente `1.0×` entre as 4 rodas), tuning por carroceria (`sedan`, `hatch`, `coupe`, `convertible`, `suv`, `supercar`), barras estabilizadoras (*anti-roll*), aderência dinâmica de drift e seletor dos carros de trânsito próximos.
  - **Direção calibrada (`VehicleController.ts` + `VehicleRig.ts`):** Massa exata via `setMass`, `angularDamping` reduzido (`2.8 → ~0.95–1.15`) com barras *anti-roll* dianteira/traseira para inclinação natural nas curvas sem capotar, freio de mão (`Espaço`) atuando **somente nas rodas traseiras** com queda/recuperação suave de aderência lateral e leve assistência de contra-esterço para teclado, além de curso visual da suspensão lido de `wheelSuspensionLength(i)`.
  - **Trânsito com colisão real próxima (`CityTrafficSystem.ts` + `CityScene.ts`):** Pool fixo de **8 corpos `kinematicPositionBased`** no Rapier (sem criar/destruir corpos a 60 FPS), alocados apenas aos carros mais próximos dentro de `55m` (os livres ficam estacionados em `y = -120`). Simulação e sincronização movidas para `fixedUpdate` (60 Hz) com trava anti-esmagamento (`stopTimer` de `2.0s` ao encostar/quase encostar no jogador ou no carro parado).
- **V2 — Etapa 4 (Escala e Extras):**
  - **Avatar masculino & 20 NPCs animados com LOD (`assetManifest.ts`, `CityNPCManager.ts`, `InteriorScene.ts`):** Gerados `poc_avatar_male.glb` (`535 KB`) e `poc_hair_male.glb` (`120 KB`, `Hair_SimpleParted`) com *morph targets* sintéticos `weight`/`muscle` e 4 roupas com *skinning* real, compartilhando `poc_animations.glb` (`187 KB`). Todos os 20 NPCs românticos (10 mulheres + 10 homens) carregam as malhas cacheadas com **LOD em 3 níveis**: `< 38m` `AnimationMixer` completo (60 FPS); `38–85m` `AnimationMixer` reduzido (~8 Hz escalonado); `85–165m` proxy `InstancedMesh` em **1 draw call**. Os 60 pedestres de fundo permanecem em `InstancedMesh` (3 draw calls).
  - **Minimapa / Radar (`minimap.ts`, `Minimap.tsx`, `Engine.ts`, `CityScene.ts`):** Radar circular estilo GTA desenhado imperativamente em `<canvas>` via `ref` a **10 Hz** (zero re-renders no React / zero dados de posição no Zustand), exibindo malha de avenidas, 8 locais (com clamp na borda quando fora do raio), NPCs próximos, carro estacionado e seta direcional do jogador.
  - **Modo Foto (`P` ou botão na HUD — `Engine.ts`, `PhotoModeUI.tsx`, `InputManager.ts`):** Congela física/simulação, oculta HUD e `DebugOverlay`, libera câmera orbital livre (arrastar mouse, `WASD`, `Q/E` altura, `Shift` rápido, scroll zoom) em Cidade, Cobertura e Interiores, com slider de `FOV` (`28°–90°`), botão `Ocultar [H]` e captura `PNG` sem ativar `preserveDrawingBuffer`.
  - **Convidar romance para a cobertura (`relationship.ts`, `useGameStore.ts`, `DialogueModalUI.tsx`, `PenthouseScene.ts`):** `evaluatePenthouseInvite` (desbloqueado com afinidade `≥ 35` ou estágio *Paquera/Namorando*). Ao aceitar, o NPC aparece na sala da Cobertura (com `.glb` animado, virando-se para o jogador, `[E]` para conversar, ocultado da cidade enquanto visita) e pode ser dispensado pela HUD ou diálogo.
  - **Necessidades & Save v2 (`needs.ts`, `types/game.ts`, `saveSchema.ts`, `migrations.ts`, `GameHUD.tsx`):** `PlayerNeeds` expandido para `energy`, `hunger`, `social`, `fun` (mantendo `mood` para compatibilidade legada), `CURRENT_SAVE_VERSION` elevado para **`2`** com migração automática `v0 → v1 → v2` (inicializando `social`/`fun` a partir do `mood` antigo). Interações sociais e encontros recarregam `social` e `fun`.

---

## Assets Externos & Licenças
| Asset ID | Origem | Licença | Observação |
|---|---|---|---|
| `avatar.base_female` (`poc_avatar.glb`, `poc_hair.glb`) | Quaternius — Universal Base Characters (Standard) | **CC0 1.0 Universal** | **PoC / teste (não é arte final)**. URLs e texto original em `public/assets/avatars/LICENSE-QUATERNIUS.txt`. Morphs `weight`/`muscle` são **sintéticos**. |
| `poc_animations.glb` (`Idle/Walk/Sprint/Jump`) | Quaternius — Universal Animation Library (Standard) | **CC0 1.0 Universal** | 4 clipes sem *root motion* extraídos de `UAL1_Standard.glb` e comprimidos com Meshopt. |
| `avatar.base_male` (`poc_avatar_male.glb`, `poc_hair_male.glb`) | Quaternius — Universal Base Characters (Standard) | **CC0 1.0 Universal** | `Superhero_Male_FullBody` + `Hair_SimpleParted` comprimidos com Meshopt (**não é arte final**; morphs `weight`/`muscle` são **sintéticos**). |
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
