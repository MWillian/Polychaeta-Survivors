# Polychaeta Survivors

Jogo 2D de sobrevivência no navegador inspirado na biologia marinha de **Polychaeta** e da família **Syllidae**.

Você controla o **Syllinho**, um poliqueta segmentado no **Recife de Esponjas e Corais**, desviando de predadores bentônicos, coletando plâncton para evoluir suas habilidades e enfrentando o **Chefe Blênio** aos 3 minutos de partida.

**Jogue online:** https://mwillian.github.io/Polychaeta-Survivors/

## Funcionalidades

* **Partida Padrão:** Ondas progressivas de inimigos marinhos (*Copépodes*, *Siris Jovens*, *Nemertinos* e *Águas-vivas* com pulso urticante) até o confronto contra o **Chefe Blênio** (`03:00`).
* **Modo Sandbox (Testes):** Acessível pelo Menu Inicial para spawnar qualquer inimigo e testar todos os níveis das habilidades e passivas em tempo real.
* **Glossário Biológico:** Acessível pelo Menu Inicial com explicações sobre os animais, estruturas e processos naturais do jogo, além de links diretos de pesquisa no Google.
* **Áudio Chiptune:** Efeitos sonoros e 3 trilhas musicais (*Menu*, *Partida* e *Chefe*) sintetizadas via **Web Audio API**.
* **Visual Marinho:** Fundo animado com algas ondulantes, esponjas, bolhas, sprites 2D e bordas de corais ao redor da arena.

## Controles

* **Movimentação:** `W`, `A`, `S`, `D` ou `Setas`
* **Ataque Manual (`1`):** *Faringe Eversível* (projétil direcionado ao inimigo mais próximo)
* **Habilidades Automáticas (`2`–`4`):** *Cerdas Protetoras*, *Estolonização* e *Pulso Bioluminescente* (desbloqueadas e evoluídas no Level Up)
* **Evoluções:** Clique em um dos 3 cards ao subir de nível
* **Pausar:** `ESC` ou `P`
* **Silenciar Áudio:** `M` ou botão de caixa de som nos menus
* **Reiniciar (Game Over / Vitória):** `R` ou `Enter`

## Tecnologias

* **HTML5 Canvas 2D**
* **TypeScript**
* **Vite**
* **Web Audio API**

## Como rodar localmente

```bash
npm install
npm run dev
```

## Build e Deploy Estático

```bash
npm run build
npm run preview
```

O build gera a pasta `dist/` com caminhos relativos (`base: './'`), publicado automaticamente no **GitHub Pages** via GitHub Actions (`.github/workflows/deploy.yml`) a cada push na `main`.
