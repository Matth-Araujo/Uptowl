# Uptowl

Jogo de **simulação de vida 3D em terceira pessoa**, com visual estilizado semi-realista inspirado em **The Sims** e **GTA 6**, rodando diretamente no navegador com **Three.js**, **Rapier3D**, **React**, **Tailwind CSS**, **Zustand**, **Dexie (IndexedDB)** e **Howler.js**.

---

## Principais Recursos

- **Criador de Personagem 3D:** gênero (masculino/feminino), 14 tons de pele, corpo e rosto com suporte a morph targets, olhos, 10 estilos de cabelo + comprimento, sardas, pintas, cicatrizes, maquiagem, roupas e acessórios personalizáveis, preview 3D giratório 360° e biblioteca de personagens salvos no IndexedDB.
- **Cobertura de Luxo & Modo Decoração (estilo The Sims):** cobertura panorâmica (`20×16m`) com janelas de vidro piso-teto, ciclo dia/noite visível pela janela, 26 móveis em 5 categorias (**Sala**, **Quarto**, **Cozinha**, **Banheiro**, **Varanda**), grade com snap, rotação, troca de cor/material, colisão e preview válido/inválido (**verde/vermelho**).
- **Cidade Aberta (`Solaria Bay`):** mapa `600m × 600m` dividido em chunks `120m × 120m` com streaming por distância, `InstancedMesh`, 3 níveis de LOD, ciclo dia/noite, 4 climas (Sol, Nublado, Chuva 3D, Pôr do Sol), trânsito em waypoints e 60 pedestres instanciados.
- **Locais Visitáveis, Interiores & Lojas:** 7 locais com interiores 3D e interação (**Café Solaria**, **Restaurante Aurora**, **Shopping Solaria Plaza**, **Academia Pulse 24h**, **Balada Eclipse Neon**, **Parque Central** e **Calçadão da Baía**), turnos de trabalho remunerados, loja de roupas (equipa em tempo real), loja de presentes/itens e mochila.
- **Carros, Garagem & Direção Arcade:** garagem privativa com 6 modelos (sedã, hatch, cupê, conversível, SUV, superesportivo), customização completa (cor, pintura, rodas, insulfilm, neon, spoiler, placa personalizada, interior e upgrades de motor/freios/suspensão) e física arcade suave usando `DynamicRayCastVehicleController` do Rapier.
- **20 NPCs Adultos & Sistema de Romance:** 10 homens e 10 mulheres adultos (cada um em arquivo individual em `src/data/npcs/`), com aparência própria, rotina diária 24h, pathfinding, diálogos com escolhas, presentes (gostos/desgostos), encontros pela cidade, níveis de afinidade (`Conhecido → Amigo → Paquera → Namorando`), eventos especiais e missões pessoais. Aberto a namoro independente de gênero.
- **Persistência, Áudio & Pós-Processamento:** saves versionados com migração no **IndexedDB (Dexie)**, export/import JSON, áudio via Howler.js + síntese WebAudio procedural (SFX, motor dinâmico, chuva), pós-processamento estilizado (`UnrealBloomPass`) e 3 perfis gráficos (`60 FPS` / `Médio` / `Alto`).

---

## Pré-requisitos

Para rodar o jogo localmente, você precisa de:

1. **Node.js 20+ (LTS)** e **npm** instalados na máquina.
   - Para verificar se já estão instalados:
     ```bash
     node -v
     npm -v
     ```
   - Caso não tenha instalado no Linux/macOS, recomenda-se instalar via `nvm`:
     ```bash
     curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
     source ~/.bashrc
     nvm install --lts
     ```
   - No Windows, baixe o instalador LTS em [nodejs.org](https://nodejs.org/).
2. **Navegador moderno com suporte a WebGL2** (Chrome, Edge, Firefox ou Brave atualizados).
3. *(Opcional)* **Gamepad / Controle** compatível com a Gamepad API do navegador.

---

## Como Instalar e Rodar

1. **Clone o repositório:**
   ```bash
   git clone https://github.com/Matth-Araujo/Uptowl.git
   cd Uptowl
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Inicie o servidor de desenvolvimento:**
   ```bash
   npm run dev
   ```

4. **Abra no navegador:**
   Acesse o endereço exibido no terminal (normalmente `http://localhost:5173`).

---

## Scripts Úteis

| Comando | Descrição |
|---|---|
| `npm run dev` | Sobe o servidor local com HMR (Vite) |
| `npm test` | Executa toda a suíte de testes unitários (Vitest — 54 testes) |
| `npm run typecheck` | Verifica tipagem TypeScript em modo `strict` |
| `npm run build` | Gera o build de produção otimizado em `dist/` |
| `npm run preview` | Pré-visualiza o build de produção localmente |

---

## Controles

### A Pé (Cobertura, Cidade e Interiores)
- **`W A S D` / Setas** (ou Analógico Esquerdo): andar
- **`Shift`** (ou `LB`): correr
- **`Espaço`** (ou `A` no controle): pular
- **Arrastar Mouse** (ou Analógico Direito): girar câmera em 3ª pessoa
- **Scroll do Mouse**: aproximar / afastar câmera
- **`E`** (ou `X` no controle): interagir (entrar em locais, falar com NPCs, usar móveis)

### Dirigindo na Cidade
- **`F`** (ou botão **Entrar / Sair do Carro**): entrar ou sair do veículo
- **`W / S`**: acelerar / frear e dar ré
- **`A / D`**: esterçar
- **`Espaço`**: freio de mão
- **`R`**: endireitar o carro se travar/capotar

### Modo Decoração (na Cobertura)
- **`B`**: alternar entre **Modo Viver** e **Modo Decoração**
- **Clique Esquerdo**: comprar/posicionar móvel ou selecionar móvel existente
- **`R`**: rotacionar móvel em 90°
- **`X` / `Delete`**: cancelar ferramenta ativa
- **`W A S D` + Arrastar Mouse + Scroll**: movimentar, girar e dar zoom na câmera

### Geral & Debug
- **`ESC`** (ou `Start` no controle): Menu de Pausa, Slots de Save (IndexedDB), Volume e Qualidade Gráfica
- **`F3`**: exibir / ocultar overlay de Debug (FPS, frame time, draw calls, triângulos, corpos Rapier e chunks ativos)

---

## Arquitetura & Documentação

- [ARCHITECTURE.md](./ARCHITECTURE.md) — decisões técnicas, Regra de Ouro de performance 60 FPS, schemas de dados e convenções.
- [PROGRESS.md](./PROGRESS.md) — histórico de todas as fases entregues (Fases 0 a 6) e registro de assets/licenças.
- `src/data/` — dados modulares (móveis, itens, lojas, veículos, locais e 20 arquivos individuais de NPCs em `src/data/npcs/`).
- `src/simulation/` — lógica pura 100% testável com Vitest.
- `src/engine/` — engine 3D Three.js + física Rapier3D isolada do React.
- `src/ui/` — interface React + Tailwind CSS.
