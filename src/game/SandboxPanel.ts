import type { AbilityManager, ActiveSkillId, PassiveId } from './Abilities';
import { ENEMY_CONFIGS, type EnemyType } from './Enemy';
import type { PolychaetePlayer } from './PolychaetePlayer';

export interface SandboxCallbacks {
  onSpawnEnemy: (type: EnemyType, count: number) => void;
  onClearEnemies: () => void;
  onHealPlayer: () => void;
  onExitSandbox: () => void;
  getAbilities: () => AbilityManager;
  getPlayer: () => PolychaetePlayer;
}

/**
 * Painel lateral de testes (Modo Sandbox) para spawnar inimigos e ajustar habilidades/passivas.
 */
export class SandboxPanel {
  private readonly root: HTMLDivElement;
  private readonly callbacks: SandboxCallbacks;
  private readonly activeLevelLabels = new Map<ActiveSkillId, HTMLSpanElement>();
  private readonly passiveLevelLabels = new Map<PassiveId, HTMLSpanElement>();

  constructor(callbacks: SandboxCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'sandbox-panel';
    this.root.className = 'sandbox-panel hidden';
    this.buildDom();
    document.body.appendChild(this.root);
  }

  public show(): void {
    this.refresh();
    this.root.classList.remove('hidden');
  }

  public hide(): void {
    this.root.classList.add('hidden');
  }

  public destroy(): void {
    this.root.remove();
  }

  public refresh(): void {
    const abilities = this.callbacks.getAbilities();
    for (const skill of abilities.actives) {
      const label = this.activeLevelLabels.get(skill.id);
      if (label) {
        label.textContent = skill.level === 0 ? 'Bloq.' : `Nv.${skill.level}/5`;
      }
    }
    for (const passive of abilities.passives) {
      const label = this.passiveLevelLabels.get(passive.id);
      if (label) {
        label.textContent = `Nv.${passive.level}/5`;
      }
    }
  }

  private buildDom(): void {
    const header = document.createElement('div');
    header.className = 'sandbox-header';
    header.innerHTML = '<span>MODO SANDBOX</span>';

    const exitBtn = this.makeButton('Menu', 'sandbox-btn danger', () => {
      this.callbacks.onExitSandbox();
    });
    header.appendChild(exitBtn);
    this.root.appendChild(header);

    // Seção de Spawn de Inimigos
    const enemySection = this.makeSection('Spawnar Inimigos');
    const enemyTypes: EnemyType[] = ['copepod', 'crab', 'nemertean', 'jellyfish', 'blenny-boss'];

    for (const type of enemyTypes) {
      const cfg = ENEMY_CONFIGS[type];
      const row = document.createElement('div');
      row.className = 'sandbox-row';

      const nameEl = document.createElement('span');
      nameEl.className = 'sandbox-name';
      nameEl.textContent = cfg.label;
      row.appendChild(nameEl);

      const btnGroup = document.createElement('div');
      btnGroup.className = 'sandbox-btn-group';
      btnGroup.appendChild(
        this.makeButton('+1', 'sandbox-btn', () => this.callbacks.onSpawnEnemy(type, 1))
      );
      if (type !== 'blenny-boss') {
        btnGroup.appendChild(
          this.makeButton('+5', 'sandbox-btn', () => this.callbacks.onSpawnEnemy(type, 5))
        );
      }
      row.appendChild(btnGroup);
      enemySection.appendChild(row);
    }

    const utilRow = document.createElement('div');
    utilRow.className = 'sandbox-util-row';
    utilRow.appendChild(
      this.makeButton('Limpar Inimigos', 'sandbox-btn danger', () => this.callbacks.onClearEnemies())
    );
    utilRow.appendChild(
      this.makeButton('Curar HP', 'sandbox-btn success', () => this.callbacks.onHealPlayer())
    );
    enemySection.appendChild(utilRow);
    this.root.appendChild(enemySection);

    // Seção de Habilidades Ativas
    const abilities = this.callbacks.getAbilities();
    const activeSection = this.makeSection('Habilidades Ativas');
    for (const skill of abilities.actives) {
      const card = document.createElement('div');
      card.className = 'sandbox-skill-card';

      const topRow = document.createElement('div');
      topRow.className = 'sandbox-row';

      const tag = skill.autoCast ? 'AUTO' : skill.hotkey;
      const title = document.createElement('span');
      title.className = 'sandbox-name';
      title.textContent = `[${tag}] ${skill.name}`;

      const lvlSpan = document.createElement('span');
      lvlSpan.className = 'sandbox-level';
      this.activeLevelLabels.set(skill.id, lvlSpan);

      const controls = document.createElement('div');
      controls.className = 'sandbox-btn-group';
      controls.appendChild(
        this.makeButton('-', 'sandbox-btn small', () => {
          const current = this.callbacks.getAbilities().actives.find((s) => s.id === skill.id)?.level ?? 0;
          this.callbacks.getAbilities().setActiveLevel(skill.id, current - 1);
          this.refresh();
        })
      );
      controls.appendChild(lvlSpan);
      controls.appendChild(
        this.makeButton('+', 'sandbox-btn small', () => {
          const current = this.callbacks.getAbilities().actives.find((s) => s.id === skill.id)?.level ?? 0;
          this.callbacks.getAbilities().setActiveLevel(skill.id, current + 1);
          this.refresh();
        })
      );

      topRow.appendChild(title);
      topRow.appendChild(controls);

      const desc = document.createElement('p');
      desc.className = 'sandbox-desc';
      desc.textContent = skill.description;

      card.appendChild(topRow);
      card.appendChild(desc);
      activeSection.appendChild(card);
    }
    this.root.appendChild(activeSection);

    // Seção de Adaptações Passivas
    const passiveSection = this.makeSection('Adaptações Passivas');
    for (const passive of abilities.passives) {
      const card = document.createElement('div');
      card.className = 'sandbox-skill-card';

      const topRow = document.createElement('div');
      topRow.className = 'sandbox-row';

      const title = document.createElement('span');
      title.className = 'sandbox-name';
      title.textContent = passive.name;

      const lvlSpan = document.createElement('span');
      lvlSpan.className = 'sandbox-level';
      this.passiveLevelLabels.set(passive.id, lvlSpan);

      const controls = document.createElement('div');
      controls.className = 'sandbox-btn-group';
      controls.appendChild(
        this.makeButton('-', 'sandbox-btn small', () => {
          const ab = this.callbacks.getAbilities();
          const current = ab.passives.find((p) => p.id === passive.id)?.level ?? 0;
          ab.setPassiveLevel(passive.id, current - 1, this.callbacks.getPlayer());
          this.refresh();
        })
      );
      controls.appendChild(lvlSpan);
      controls.appendChild(
        this.makeButton('+', 'sandbox-btn small', () => {
          const ab = this.callbacks.getAbilities();
          const current = ab.passives.find((p) => p.id === passive.id)?.level ?? 0;
          ab.setPassiveLevel(passive.id, current + 1, this.callbacks.getPlayer());
          this.refresh();
        })
      );

      topRow.appendChild(title);
      topRow.appendChild(controls);

      const desc = document.createElement('p');
      desc.className = 'sandbox-desc';
      desc.textContent = passive.description;

      card.appendChild(topRow);
      card.appendChild(desc);
      passiveSection.appendChild(card);
    }
    this.root.appendChild(passiveSection);
  }

  private makeSection(titleText: string): HTMLDivElement {
    const section = document.createElement('div');
    section.className = 'sandbox-section';
    const h = document.createElement('h3');
    h.textContent = titleText;
    section.appendChild(h);
    return section;
  }

  private makeButton(label: string, className: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = label;
    btn.addEventListener('click', () => {
      onClick();
      btn.blur(); // Evita capturar Espaço/Enter do teclado do jogo
    });
    return btn;
  }
}
