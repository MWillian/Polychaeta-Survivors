interface GlossaryEntry {
  title: string;
  category: 'Protagonista' | 'Habilidade' | 'Passiva' | 'Inimigo' | 'Chefe';
  description: string;
  searchQuery: string;
}

const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    title: 'Syllinho (Poliqueta Syllidae)',
    category: 'Protagonista',
    description:
      'Poliquetas da família Syllidae são vermes marinhos segmentados muito comuns em recifes, algas e esponjas. Possuem prostômio com antenas, olhos e corpo dividido em metâmeros.',
    searchQuery: 'Syllidae Polychaeta marine worm',
  },
  {
    title: 'Faringe Eversível (Proventrículo)',
    category: 'Habilidade',
    description:
      'Sílides possuem uma faringe muscular eversível ligada ao proventrículo, projetada para fora da boca para capturar ou sugar microinvertebrados.',
    searchQuery: 'Syllidae pharynx proventriculus Polychaeta',
  },
  {
    title: 'Cerdas (Chaetae) Protetoras',
    category: 'Habilidade',
    description:
      'O nome Polychaeta significa "muitas cerdas". Essas estruturas quitinosas nos parapódios auxiliam na locomoção e na defesa contra predadores.',
    searchQuery: 'Polychaeta chaetae setae parapodia',
  },
  {
    title: 'Estolonização (Esquizogamia)',
    category: 'Habilidade',
    description:
      'Processo reprodutivo típico de Syllidae: a região posterior cheia de gametas (estolão) se destaca e nada de forma autônoma na coluna d’água.',
    searchQuery: 'Syllidae stolonization schizogamy epitoky',
  },
  {
    title: 'Pulso Bioluminescente',
    category: 'Habilidade',
    description:
      'Inspirado em gêneros como Odontosyllis, famosos por emitirem clarões intensos de bioluminescência durante o enxameamento noturno ligado ao ciclo lunar.',
    searchQuery: 'Odontosyllis bioluminescence Syllidae',
  },
  {
    title: 'Parapódios Largos',
    category: 'Passiva',
    description:
      'Apêndices laterais pares presentes em cada metâmero dos poliquetas, usados como remos para rastejar no substrato ou nadar.',
    searchQuery: 'Polychaeta parapodia anatomy',
  },
  {
    title: 'Cutícula Espessa',
    category: 'Passiva',
    description:
      'Camada externa flexível secretada pela epiderme que protege o corpo do poliqueta contra abrasão na areia e ataques menores.',
    searchQuery: 'Polychaeta cuticle body wall',
  },
  {
    title: 'Antenas e Cirros Sensíveis',
    category: 'Passiva',
    description:
      'Órgãos sensoriais táteis e quimiorreceptores localizados na cabeça (prostômio) para detectar presas, predadores e correntes.',
    searchQuery: 'Polychaeta prostomium antennae cirri',
  },
  {
    title: 'Metameria Acelerada',
    category: 'Passiva',
    description:
      'Organização corporal em segmentos repetidos (metâmeros), acompanhada de grande capacidade de crescimento e regeneração em poliquetas.',
    searchQuery: 'Annelida Polychaeta metameric segmentation regeneration',
  },
  {
    title: 'Copépode / Anfípode',
    category: 'Inimigo',
    description:
      'Pequenos crustáceos extremamente abundantes no bentos marinho e sobre algas e esponjas, formando enxames ágeis.',
    searchQuery: 'marine benthic Copepoda Amphipoda',
  },
  {
    title: 'Siri Jovem / Caranguejo',
    category: 'Inimigo',
    description:
      'Crustáceos decápodes com carapaça calcificada resistente e quelípodos (pinças), predadores oportunistas do fundo marinho.',
    searchQuery: 'Decapoda crab marine benthos predator',
  },
  {
    title: 'Nemertino (Verme-fita)',
    category: 'Inimigo',
    description:
      'Invertebrados marinhos alongados do filo Nemertea que deslizam pelo substrato e caçam outros vermes, incluindo poliquetas.',
    searchQuery: 'Nemertea ribbon worm marine predator',
  },
  {
    title: 'Água-viva Pequena',
    category: 'Inimigo',
    description:
      'Cnidários com cnidócitos (células urticantes) que liberam descargas ao redor, criando zonas de perigo.',
    searchQuery: 'Cnidaria jellyfish nematocyst sting',
  },
  {
    title: 'Peixe Blênio (Chefe)',
    category: 'Chefe',
    description:
      'Peixes bentônicos ágeis que vivem em frestas de recifes e corais, sendo predadores naturais vorazes de poliquetas e pequenos crustáceos.',
    searchQuery: 'Blennioidei reef fish benthic predator',
  },
];

const GLOBE_ICON_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter">
  <circle cx="12" cy="12" r="9"/>
  <path d="M3.6 9h16.8M3.6 15h16.8"/>
  <ellipse cx="12" cy="12" rx="4" ry="9"/>
</svg>`;

/**
 * Modal de Glossário Biológico acessível pelo Menu Inicial,
 * com explicações e botão de pesquisa no Google para cada item.
 */
export class GlossaryModal {
  private readonly root: HTMLDivElement;
  private readonly onClose: () => void;

  constructor(onClose: () => void) {
    this.onClose = onClose;
    this.root = document.createElement('div');
    this.root.id = 'glossary-modal';
    this.root.className = 'glossary-backdrop hidden';
    this.buildDom();
    document.body.appendChild(this.root);
  }

  public show(): void {
    this.root.classList.remove('hidden');
  }

  public hide(): void {
    this.root.classList.add('hidden');
  }

  public isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public destroy(): void {
    this.root.remove();
  }

  private buildDom(): void {
    const dialog = document.createElement('div');
    dialog.className = 'glossary-dialog';

    const header = document.createElement('div');
    header.className = 'glossary-header';

    const titleWrap = document.createElement('div');
    titleWrap.innerHTML =
      '<h2>GLOSSÁRIO BIOLÓGICO</h2><p>Conheça os animais, estruturas e processos naturais que inspiraram o jogo</p>';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sandbox-btn danger glossary-close';
    closeBtn.textContent = 'FECHAR';
    closeBtn.addEventListener('click', () => {
      this.hide();
      this.onClose();
    });

    header.appendChild(titleWrap);
    header.appendChild(closeBtn);
    dialog.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'glossary-grid';

    for (const entry of GLOSSARY_ENTRIES) {
      const card = document.createElement('div');
      card.className = 'glossary-card';

      const top = document.createElement('div');
      top.className = 'glossary-card-top';

      const meta = document.createElement('div');
      meta.className = 'glossary-meta';

      const badge = document.createElement('span');
      badge.className = `glossary-badge badge-${entry.category.toLowerCase()}`;
      badge.textContent = entry.category;

      const title = document.createElement('h3');
      title.textContent = entry.title;

      meta.appendChild(badge);
      meta.appendChild(title);

      const searchBtn = document.createElement('a');
      searchBtn.className = 'glossary-search-btn';
      searchBtn.href = `https://www.google.com/search?q=${encodeURIComponent(entry.searchQuery)}`;
      searchBtn.target = '_blank';
      searchBtn.rel = 'noopener noreferrer';
      searchBtn.title = `Pesquisar "${entry.title}" no Google`;
      searchBtn.innerHTML = GLOBE_ICON_SVG;

      top.appendChild(meta);
      top.appendChild(searchBtn);

      const desc = document.createElement('p');
      desc.textContent = entry.description;

      card.appendChild(top);
      card.appendChild(desc);
      grid.appendChild(card);
    }

    dialog.appendChild(grid);
    this.root.appendChild(dialog);
  }
}
