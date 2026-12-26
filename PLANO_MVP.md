# Plano de Desenvolvimento — Polychaete Survivors (MVP)

Este documento descreve o escopo e as etapas para construir a primeira versão jogável (**MVP**) de **Polychaete Survivors**, um jogo 2D de sobrevivência e ação (*estilo arena survivors com hotbar manual estilo Tibia*) ambientado no bentos marinho e inspirado na biologia de **Polychaeta** e **Syllidae**.

---

## 1. Escopo Fechado do MVP

Para garantir que o projeto chegue rápido a um estado jogável e divertido, o MVP terá:

* **1 Mapa:** Recife de Esponjas e Corais (**arena 2D limitada** com bordas físicas e **câmera seguindo o jogador**).
* **1 Personagem Jogável:** *Syllis* (corpo segmentado dinâmico que cresce conforme o nível).
* **4 Inimigos Comuns + 1 Chefe (Boss):**
  1. **Copépode / Anfípode** (Enxame rápido, pouca vida)
  2. **Siri Jovem / Caranguejo-eremita** (Tanque lento, muita vida)
  3. **Nemertino** (Emboscador rápido e fino)
  4. **Água-viva Pequena** (Flutua e emite pulso de área)
  5. **Boss — Blênio / Peixe-góbio** (Surge aos 3 minutos de partida com ataque telegrafado)
* **4 Habilidades Ativas (Hotbar Manual estilo Tibia — teclas `1`, `2`, `3`, `4`):**
  * O jogador **começa com apenas 1 ataque** desbloqueado (*Faringe Eversível*) e vai **desbloqueando os outros progressivamente** ao subir de nível (limite máximo de **4 ataques**), podendo **evoluir os mesmos ataques** conforme progride na partida.
  1. **Faringe Eversível (Inicial — Tecla `1`):** Bote frontal que causa dano e empurra inimigos.
  2. **Cerdas (*Chaetae*) Protetoras (Tecla `2`):** Espinhos/projéteis que orbitam o corpo ou disparam em volta.
  3. **Estolonização (Estolão Isca — Tecla `3`):** Solta um segmento traseiro que atrai inimigos e explode.
  4. **Pulso Bioluminescente (Tecla `4`):** Onda circular de luz que causa dano em área e aplica lentidão.
* **4 Adaptações Passivas:**
  1. **Parapódios Largos** (+Velocidade de movimento)
  2. **Cutícula Espessa** (+Vida máxima)
  3. **Antenas Sensíveis** (+Alcance de ataque e raio de coleta de XP)
  4. **Metameria Acelerada** (-Tempo de recarga das habilidades e +segmentos)
* **Duração da Partida:** 3 a 4 minutos até o Boss (vitória ao derrotá-lo).

---

## 2. Stack Tecnológica Sugerida

Pensando na sua experiência como **Web Dev (.NET)** e na simplicidade para 2D no navegador:

* **Engine / Renderização:** **HTML5 Canvas 2D + TypeScript + Vite** (stack confirmada).
  * *Por quê?* Zero curva de aprendizado de engines pesadas, controle total do loop (`requestAnimationFrame`) e fácil de integrar depois.
* **Integração .NET (Opcional no MVP):** O build estático do jogo pode ser servido diretamente pela pasta `wwwroot` de um projeto **ASP.NET Core** (e no futuro ganhar uma Minimal API para ranking/recordes).
* **Estratégia Visual (Híbrida):**
  * **Corpo do Poliqueta (Jogador):** Desenhado proceduralmente no Canvas (cadeia de segmentos/metâmeros que se seguem com ondulação orgânica).
  * **Inimigos, Boss e Coletáveis:** Sprites 2D gerados via IA, recortados e renderizados no Canvas.

---

## 3. Etapas de Desenvolvimento

### Etapa 0 — Setup e Game Loop Base
* **Objetivo:** Ter uma tela em branco rodando a 60 FPS com câmera funcional.
* **Tarefas:**
  * Inicializar projeto Vite + TypeScript (ou HTML/JS puro se preferir sem build).
  * Criar elemento `<canvas>` responsivo ocupando a viewport.
  * Implementar o loop principal com cálculo de `deltaTime` (`update(dt)` e `render(ctx)`).
  * Criar sistema de câmera 2D centralizada no jogador (respeitando os limites da arena) e um fundo simples (grid/areia + bordas visíveis da arena) para perceber o movimento.

### Etapa 1 — O Poliqueta (Jogador) e Movimentação
* **Objetivo:** Controlar o verme pela arena com sensação orgânica de movimento.
* **Tarefas:**
  * Capturar input de teclado (`WASD` / Setas) para movimentação e limitar a posição do jogador dentro das bordas da arena.
  * Implementar física de **cadeia de segmentos**: a cabeça se move na direção do input, e cada segmento (metâmero) segue o segmento anterior mantendo uma distância fixa.
  * Desenhar cabeça (com antenas/olhos simples), segmentos com parapódios laterais animados e cauda.
  * Adicionar atributos base do jogador (`hp`, `maxHp`, `speed`, `xp`, `level`).

### Etapa 2 — Inimigos, Ondas (Spawner) e Colisão
* **Objetivo:** Povoar a arena com perigos reais e fluxo contínuo.
* **Tarefas:**
  * Criar classe/estrutura base de Inimigo (`x`, `y`, `radius`, `hp`, `speed`, `damage`, `type`).
  * Implementar *Spawner* que gera inimigos fora da borda da câmera em intervalos configuráveis (tabela de ondas por tempo: 0–1 min, 1–2 min, 2–3 min).
  * Implementar IA de movimento: perseguição direta (Copépode), lenta (Siri), rápida/corte (Nemertino) e flutuação com pulso (Água-viva).
  * Implementar colisão círculo-círculo:
    * Inimigo ↔ Inimigo (separação suave para não empilharem no mesmo ponto).
    * Inimigo ↔ Jogador (causa dano com pequeno tempo de invencibilidade / *i-frames* após o golpe).

### Etapa 3 — Combate Manual (Hotbar), XP e Tela de Level Up
* **Objetivo:** Fechar o loop principal de sobrevivência, uso tático de habilidades e evolução.
* **Tarefas:**
  * Implementar **hotbar de habilidades** acionadas manualmente pelo jogador (teclas `1` a `4`), com indicador visual de *cooldown* em cada slot.
  * Iniciar a partida com apenas **1 ataque desbloqueado** (*Faringe Eversível*), permitindo desbloquear novos ataques (até o limite de 4) e evoluir os ataques já adquiridos.
  * Criar entidades de projétil/área (bote frontal, cerdas orbitais, estolão com timer + explosão, onda circular de luz).
  * Implementar *drop* de **Plâncton (XP)** ao derrotar inimigos (e chance rara de **Fragmento de Esponja** para cura).
  * Implementar coleta magnética quando o jogador entra no raio das *Antenas Sensíveis*.
  * Criar modal/overlay de **Level Up**: pausa o jogo, sorteia 3 opções (desbloquear novo ataque até o limite de 4, evoluir ataque existente ou pegar passiva) e aplica a escolha.

### Etapa 4 — Sprites, Arte do Mapa e Feedback Visual ("Juice")
* **Objetivo:** Substituir formas geométricas provisórias por identidade visual marinha.
* **Tarefas:**
  * Definir estilo visual único (ex: *Pixel Art* ou *Ilustração 2D estilizada*).
  * Gerar e preparar os sprites dos inimigos, Boss, itens e props do cenário (esponjas/corais).
  * Criar um `AssetLoader` para pré-carregar as imagens antes de iniciar a partida.
  * Adicionar feedback de impacto:
    * Flash branco rápido no inimigo ao levar dano.
    * Números de dano flutuantes.
    * Partículas simples ao derrotar inimigos ou explodir o estolão.
    * Fundo texturizado de Recife de Esponjas com elementos decorativos.

### Etapa 5 — Boss, Fluxo de Telas e Balanceamento
* **Objetivo:** Tornar o MVP um jogo completo do início ao fim.
* **Tarefas:**
  * Implementar o **Boss (Blênio)** aos 3:00 minutos: entra na arena com barra de vida própria no topo e ataque telegrafado (linha de aviso antes da investida).
  * Criar telas de **Menu Inicial**, **HUD** (tempo, barra de XP, HP e **hotbar estilo Tibia** com os 4 slots de ataque e seus cooldowns), **Pause**, **Game Over** e **Vitória**.
  * Jogar e ajustar números (curva de XP, velocidade dos inimigos, dano das habilidades) para que os 3 minutos sejam desafiadores e justos.
  * *(Opcional)* Adicionar efeitos sonoros básicos (coleta de XP, hit, level up, explosão).

---

## 4. Checklist de Sprites para o MVP

Antes de gerar as imagens, usaremos esta lista como guia:

| Categoria | Asset | Observação |
| :--- | :--- | :--- |
| **Inimigo 1** | Copépode / Anfípode | Pequeno, vista de cima (*top-down*) |
| **Inimigo 2** | Siri Jovem / Caranguejo | Carapaça larga, vista de cima |
| **Inimigo 3** | Nemertino | Corpo alongado/sinuoso |
| **Inimigo 4** | Água-viva Pequena | Translúcida/brilhante |
| **Boss** | Peixe Blênio / Góbio | Maior, aspecto predador, vista de cima |
| **Coletáveis** | Plâncton (XP) e Esponja (Cura) | Ícones simples e brilhantes |
| **Cenário** | Textura de areia + 2–3 corais/esponjas | Para compor o fundo da arena |

---

## 5. Planejamento de Deploy & Hospedagem

### Precisa de VPS dedicada?
**Não.** Como o MVP roda **100% no navegador do jogador** (HTML5 Canvas + TypeScript compilados pelo Vite em arquivos estáticos: HTML, JS, CSS e sprites), o servidor apenas entrega os arquivos iniciais — toda a lógica, física e renderização acontecem no cliente.

*(Uma VPS ou backend só seria necessário no futuro caso o jogo ganhasse multiplayer em tempo real ou um sistema pesado de servidor; até para um ranking global simples, bastaria uma API leve ou serviço gerenciado).*

### Provedores Gratuitos Recomendados (Static Hosting)
Qualquer um abaixo hospeda o build do Vite (`dist/`) gratuitamente, com HTTPS e deploy automático via GitHub:

1. **Cloudflare Pages** *(Recomendado)* — Plano gratuito com largura de banda ilimitada e CDN global muito rápida.
2. **Vercel / Netlify** — Planos gratuitos excelentes para Vite, com *preview deploys* automáticos a cada Pull Request/push.
3. **GitHub Pages** — 100% gratuito direto do repositório (basta configurar um GitHub Action simples para publicar a pasta `dist/`).
4. **Azure Static Web Apps** — Boa opção caso prefira manter tudo no ecossistema Microsoft/.NET (possui tier gratuito).

### Etapas de Deploy (Pós-Etapa 5)
1. **Build de Produção:** Rodar `npm run build` (Vite gera a pasta `dist/` otimizada e minificada).
2. **Teste Local do Build:** Validar com `npm run preview` se todos os sprites e caminhos relativos carregam sem erro 404.
3. **Publicação Contínua (CI/CD):** Conectar o repositório Git ao provedor escolhido (ex: Cloudflare Pages ou Vercel) configurando:
   * *Build command:* `npm run build`
   * *Output directory:* `dist`
4. **Compartilhamento:** Enviar o link público gerado para o seu irmão testar direto no navegador (PC ou celular).
