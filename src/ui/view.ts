import { counterDocuments, travelerDialogue, travelerPortrait } from './counter-view';
import { presentTraveler } from '../content/traveler-presentation';
import { campaignView } from './campaign-view';
import type { CampaignProgress } from '../game/campaign';
import { inspectionVerdictPanel, mediumConfirmation, mediumPanel, mediumPresentation, mediumReference, mediumRegulations, mediumSummary } from './medium-view';
import type { MediumState } from '../game/medium';
import { inspectionContent, isInspection } from '../content/inspection';
import { escape } from './html';
export { escape } from './html';
import { art, back, briefing } from './scenes';
import { tutorialPanel, tutorialPresentation, tutorialReference, tutorialSummary } from './tutorial-view';
import type { TutorialProgress } from '../game/tutorial';
import type { BankMode, Traveler, VerdictReason } from '../game/types';
import type { InfiniteDay } from '../content/infinite';
import { demo } from '../content/demo';
import { TUTORIAL_STEPS } from '../content/tutorial';
import { formatTime, LEVELS, Session } from '../game/session';
import type { PresentedDocuments, QueryResult } from '../sql/protocol';
import { isReadOnlyQuery } from '../sql/tokens';
import { schemaReference, type SchemaView } from './schema-view';

export type Screen = 'inicio' | 'niveis' | 'apresentacao' | 'posto' | 'resultado' | 'campanha';
const deskTabs = [
  ['terminal', 'Terminal SQL'], ['schema', 'Esquema'], ['rules', 'Regras'], ['history', 'Histórico'],
] as const;
export type DeskTab = typeof deskTabs[number][0];
export type DeskLayout = 'side' | 'stacked';

export function availableDeskTabs(mode: BankMode) {
  return deskTabs.filter(([key]) => key !== 'rules' || isInspection(mode));
}
export interface HistoryEntry { sql: string; success: boolean; detail: string }
export interface ViewModel {
  screen: Screen;
  deskTab: DeskTab;
  deskSecondary: DeskTab | null;
  deskLayout: DeskLayout;
  schemaView: SchemaView;
  campaign?: CampaignProgress;
  notice?: string;
  mode: BankMode;
  infiniteDay?: InfiniteDay;
  tutorial: TutorialProgress;
  easyCompleted: boolean;
  mediumCompleted?: boolean;
  advancedCompleted?: boolean;
  medium?: MediumState;
  verdictReason?: VerdictReason;
  verdictError?: string;
  session: Session;
  sql: string;
  selectedTraveler: number;
  notes?: Record<number, string>; // Preserva anotações de salvamentos anteriores.
  compactDesk?: boolean;
  documents?: readonly PresentedDocuments[];
  busy: boolean;
  loading: boolean;
  connected: boolean;
  error: string;
  result: QueryResult | null;
  history: HistoryEntry[];
  attempts: number;
  successes: number;
}

const missions = [
  { label: 'Fácil', description: 'Monte o banco', action: 'easy', artwork: 'missao-facil' },
  { label: 'Médio', description: 'Fiscalize viajantes', action: 'medium', artwork: 'missao-media' },
  { label: 'Avançado', description: 'Cruze os registros', action: 'advanced', artwork: 'missao-avancada' },
] as const;

function home(vm: ViewModel): string {
  return `<main id="conteudo" tabindex="-1" class="home">
    <section class="title-menu">
      <h1><span>Alfândega</span><strong>Kepler-9</strong></h1>
      <button class="primary play" data-action="levels" ${vm.loading ? 'disabled' : ''}>Jogar</button>
      <nav class="actions" aria-label="Menu principal">
        <button class="secondary" data-action="infinite" ${vm.loading ? 'disabled' : ''}>Modo Infinito</button>
        <button class="text-button" data-action="campaign">Campanha</button>
        <button class="text-button" data-action="help">Manual</button>
      </nav>
    </section>
    <div class="title-cabin" aria-hidden="true"><img src="${art('cabine')}" alt="" width="1254" height="1254"></div>
  </main>`;
}

function levels(vm: ViewModel): string {
  const completed = [vm.easyCompleted, vm.mediumCompleted, vm.advancedCompleted];
  return `<main id="conteudo" tabindex="-1" class="level-map scene-page">
    ${back('home')}
    <h1>Escolha seu turno</h1>
    <div class="level-grid">${LEVELS.map((level, index) => {
      const mission = missions[index];
      return `<article class="level-card">
        <img src="${art(mission.artwork)}" alt="" width="260" height="260">
        <h2>${mission.label}</h2><p>${mission.description}</p>
        ${completed[index] ? '<p class="completed">✓ Concluído</p>' : ''}
        <button class="${index === 0 ? 'primary' : 'secondary'}" data-action="${mission.action}" ${level.available ? '' : 'disabled'}
          aria-label="Iniciar nível ${mission.label.toLowerCase()}">${level.available ? 'Iniciar' : 'Indisponível'}</button>
      </article>`;
    }).join('')}</div>
    <button class="text-button demo-link" data-action="demo">Testar o terminal</button>
  </main>`;
}

function presentation(vm: ViewModel): string {
  if (vm.mode === 'facil') return tutorialPresentation(vm);
  if (isInspection(vm.mode)) return mediumPresentation(vm);
  return briefing(vm, 'Teste o terminal', escape(demo.briefing),
    '<p>Comece consultando os viajantes no Terminal SQL. Você pode voltar aos níveis quando quiser.</p>');
}

function resultTables(result: QueryResult | null): string {
  if (!result) return '<p class="muted">Sem resultados.</p>';
  if (!result.tables.length) return `<p class="success-text">Comando concluído. ${result.changes} registro(s) alterado(s).</p>`;
  return result.tables.map((table, index) => `<section aria-label="Resultado ${index + 1}">
    <p class="small muted">${table.rows.length} linha(s)${table.truncated ? ' · limite de exibição atingido' : ''}</p>
    <div class="table-scroll" tabindex="0" role="region" aria-label="Tabela de resultados ${index + 1}">
      <table><thead><tr>${table.columns.map(column => `<th scope="col">${escape(column)}</th>`).join('')}</tr></thead>
        <tbody>${table.rows.map(row => `<tr>${row.map(cell => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
    ${table.rows.length ? '' : '<p class="small muted">Nenhum registro encontrado.</p>'}
  </section>`).join('');
}

function travelerCard(vm: ViewModel, traveler: Traveler, count: number, appearance: ReturnType<typeof presentTraveler>, documents?: PresentedDocuments): string {
  const training = vm.mode === 'facil';
  const showStory = training && vm.tutorial.step.id === 'cadastrar';
  return `<details class="passport" id="traveler-card" data-keep-open${!vm.compactDesk ? ' open' : ''}>
    <summary>Ficha de <span class="traveler-name">${escape(traveler.nome)}</span> <span class="traveler-id">#${traveler.id}</span></summary>
    <dl class="traveler-profile">
      <div><dt>Espécie</dt><dd>${escape(traveler.especie)}</dd></div>
      <div><dt>Origem</dt><dd>${escape(traveler.origem)}</dd></div>
      <div><dt>Destino</dt><dd>${escape(traveler.destino)}</dd></div>
    </dl>
    ${documents ? counterDocuments(documents) : ''}
    ${showStory ? `<p class="story"><strong>História da viagem</strong><br>${escape(traveler.historia)}</p>`
      : `<details id="traveler-story-${traveler.id}" class="traveler-story" data-keep-open>
        <summary>História da viagem</summary>
        <p>${escape(traveler.historia)}</p>
        ${travelerDialogue(traveler.id, appearance)}
      </details>`}
    ${isInspection(vm.mode) ? '' : `<div class="pager">
      <button class="secondary" id="previous-traveler" data-action="previous" ${vm.selectedTraveler === 0 ? 'disabled' : ''} aria-label="Ficha anterior">←</button>
      <span>Ficha ${vm.selectedTraveler + 1} de ${count}</span>
      <button class="secondary" id="next-traveler" data-action="next" ${vm.selectedTraveler === count - 1 ? 'disabled' : ''} aria-label="Próxima ficha">→</button>
    </div>`}
  </details>`;
}

function consoleScreen(vm: ViewModel): string {
  return `<section aria-label="Terminal SQL">
    ${vm.connected ? '' : '<p class="small muted">SQLite desconectado.</p>'}
    <label class="sr-only" for="sql-editor">Escreva seu comando SQL</label>
    <textarea id="sql-editor" rows="2" maxlength="20000" spellcheck="false" autocapitalize="off" autocomplete="off"
      placeholder="Escreva seu SQL aqui" aria-describedby="editor-shortcut" ${vm.busy ? 'readonly' : ''}>${escape(vm.sql)}</textarea>
    <div class="editor-toolbar">
      <span id="editor-shortcut" class="small muted">Ctrl / ⌘ + Enter</span>
      ${vm.busy ? '<button class="secondary" data-action="cancel">Interromper</button>' : ''}
      <button class="primary" data-action="execute" ${vm.busy || !vm.connected || !vm.sql.trim() ? 'disabled' : ''}>${vm.busy ? 'Executando…' : '▶ Executar SQL'}</button>
    </div>
    <div class="results" aria-busy="${vm.busy}" aria-live="polite">
      <h3>Resultado</h3>
      ${vm.error ? `<p class="error" role="alert">${escape(vm.error)}</p>` : ''}
      ${vm.error && vm.result ? '<p class="small muted">Último resultado concluído</p>' : ''}
      ${resultTables(vm.result)}
    </div>
    ${vm.mode === 'infinito' ? mediumConfirmation(vm) : ''}
  </section>`;
}

function historyScreen(vm: ViewModel): string {
  const entries = vm.history.map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => !isInspection(vm.mode) || (entry.success && isReadOnlyQuery(entry.sql)));
  return `<section><h2>Suas consultas</h2>${entries.length ? entries.map(({ entry, index }) =>
    `<article class="history-entry"><pre><code>${escape(entry.sql)}</code></pre>
      <button class="secondary" data-action="history" data-index="${index}" ${vm.busy ? 'disabled' : ''}>Usar no terminal</button>
      <span class="small muted">${entry.success ? 'Concluída' : 'Com erro'}</span>
    </article>`).join('') : '<p class="muted">O histórico ainda está vazio.</p>'}</section>`;
}

function deskPanel(vm: ViewModel, tab: DeskTab): string {
  switch (tab) {
    case 'terminal': return consoleScreen(vm);
    case 'rules': return mediumRegulations(vm);
    case 'history': return historyScreen(vm);
    case 'schema': return `${isInspection(vm.mode) ? mediumReference(vm) : ''}
      ${schemaReference(vm.schemaView, vm.mode === 'facil')}
      ${vm.mode === 'facil' ? `<details class="desk-glossary" id="desk-glossary" data-keep-open><summary>Glossário do operador</summary>${tutorialReference()}</details>` : ''}`;
  }
}

function deskConsole(vm: ViewModel): string {
  const tabs = availableDeskTabs(vm.mode);
  const secondary = vm.deskSecondary;
  return `<section class="console ${secondary ? 'is-split' : ''}" aria-label="Computador do posto">
    <div class="console-toolbar">
      <nav class="console-tabs" aria-label="Painel principal">${tabs.map(([key, label]) =>
        `<button id="desk-tab-${key}" data-action="desk-tab" data-tab="${key}" aria-pressed="${vm.deskTab === key}">${label}</button>`).join('')}</nav>
      <button class="secondary" id="desk-split" data-action="desk-split" aria-label="${secondary ? 'Fechar' : 'Abrir'} segundo painel" aria-expanded="${!!secondary}"${secondary ? ' aria-controls="desk-secondary"' : ''}>
        ${secondary ? 'Unir' : 'Dividir'}
      </button>
    </div>
    ${secondary ? `<div class="console-options">
      <label for="desk-secondary-tab">Segundo painel</label>
      <select id="desk-secondary-tab">
        ${tabs.filter(([key]) => key !== vm.deskTab).map(([key, label]) => `<option value="${key}" ${key === secondary ? 'selected' : ''}>${label}</option>`).join('')}
      </select>
      <label for="desk-layout">Disposição</label>
      <select id="desk-layout">
        <option value="side" ${vm.deskLayout === 'side' ? 'selected' : ''}>Lado a lado</option>
        <option value="stacked" ${vm.deskLayout === 'stacked' ? 'selected' : ''}>Empilhado</option>
      </select>
    </div>` : ''}
    <div class="console-panes ${secondary && vm.deskLayout === 'side' ? 'side-by-side' : ''}">
      <section class="monitor-screen" aria-label="Painel principal">${deskPanel(vm, vm.deskTab)}</section>
      ${secondary ? `<section class="monitor-screen" id="desk-secondary" aria-label="Segundo painel">${deskPanel(vm, secondary)}</section>` : ''}
    </div>
  </section>`;
}

const deskTitles: Record<BankMode, string> = {
  demo: 'Demonstração',
  facil: 'Nível Fácil',
  medio: 'Nível Médio',
  avancado: 'Nível Avançado',
  infinito: 'Modo Infinito',
};

function desk(vm: ViewModel): string {
  const inspection = isInspection(vm.mode);
  const travelers: readonly (Traveler & { portrait?: string })[] = inspection ? inspectionContent(vm.mode, vm.infiniteDay).travelers : demo.travelers;
  const index = inspection ? vm.medium?.index ?? 0 : vm.selectedTraveler;
  const traveler = travelers[index];
  const appearance = traveler && presentTraveler(traveler, vm.infiniteDay);
  const documents = vm.documents?.find(entry => entry.travelerId === traveler?.id);
  const training = vm.mode === 'facil';
  const endless = vm.mode === 'infinito';
  const hasVerdictBar = inspection && !endless;
  const isDemo = vm.mode === 'demo';
  const progress = inspection ? `${endless ? `Dia ${vm.infiniteDay!.day} · ` : ''}Viajante ${index + 1} de ${travelers.length}`
    : training ? `Etapa ${vm.tutorial.position + 1} de ${TUTORIAL_STEPS.length}` : '';
  return `<main id="conteudo" tabindex="-1" class="desk${hasVerdictBar ? ' desk-with-verdict' : ''}">
    <header class="desk-heading">
      <h1>${deskTitles[vm.mode]}</h1>
      ${progress ? `<p class="shift-progress">${progress}</p>` : ''}
      <div class="desk-controls">
        ${isDemo ? '<button class="text-button" data-action="levels">Voltar aos níveis</button>'
          : `<strong id="clock" role="timer" aria-label="Tempo restante">${formatTime(vm.session.remaining())}</strong>`}
        <details class="shift-menu"><summary>${isDemo ? 'Opções' : 'Turno'}</summary>
          <div class="shift-options">
            <button class="text-button" data-action="help">Manual</button>
            ${endless ? '' : `<button class="text-button" data-action="restart" ${vm.busy ? 'disabled' : ''}>Reiniciar</button>`}
            ${isDemo ? '' : `
              <button class="text-button" data-action="finish">Encerrar turno</button>
              <p class="small muted">Sair do posto encerra o turno.</p>
              <button class="text-button" data-action="levels">Níveis</button>
            `}
            <button class="text-button" data-action="campaign">Campanha</button>
            <button class="text-button" data-action="home">Menu principal</button>
          </div>
        </details>
      </div>
    </header>
    <div class="workspace">
      ${isDemo ? `<section class="mission demo-guide" aria-labelledby="demo-guide-title">
        <h2 id="demo-guide-title">Exploração livre</h2>
        <p>Teste <code>SELECT * FROM viajantes;</code>. Sem cronômetro ou tarefas obrigatórias.</p>
        <details id="demo-visas" data-keep-open><summary>Como conferir vistos</summary>
          <p>Use <code>vistos.viajante_id</code> para identificar a pessoa e compare <code>vistos.validade</code> com <code>${escape(demo.referenceDate)}</code>. Em <code>restricoes</code>, consulte as exigências pelo campo <code>destino</code>.</p>
        </details>
      </section>` : ''}
      <aside class="traveler-column">
        ${training ? tutorialPanel(vm) : ''}
        ${traveler && appearance ? `<div class="traveler-overview">
          ${training ? '' : travelerPortrait(appearance)}
          ${travelerCard(vm, traveler, travelers.length, appearance, documents)}
        </div>` : ''}
        ${inspection ? mediumPanel(vm) : ''}
        ${inspection ? `<details class="queue" id="traveler-queue" data-keep-open><summary>Fila</summary>
          <ol>${travelers.map((entry, position) => `<li ${position === index ? 'aria-current="step"' : ''}>
            ${escape(entry.nome)} · ${position < index ? 'Confirmado' : position === index ? 'Em atendimento' : 'Aguardando'}</li>`).join('')}</ol>
        </details>` : ''}
      </aside>
      ${deskConsole(vm)}
    </div>
    ${hasVerdictBar ? inspectionVerdictPanel(vm) : ''}
  </main>`;
}

function summary(vm: ViewModel): string {
  if (vm.mode === 'facil') return tutorialSummary(vm);
  if (isInspection(vm.mode)) return mediumSummary(vm);
  return levels(vm);
}

export function renderView(vm: ViewModel): string {
  const content = {
    inicio: home, niveis: levels, campanha: campaignView, apresentacao: presentation, posto: desk, resultado: summary,
  }[vm.screen](vm);
  const notice = vm.notice ? `<div class="global-notice" role="status"><p>${escape(vm.notice)}</p>
    <button class="text-button" data-action="reset-campaign">Reiniciar campanha</button>
    <button class="secondary" data-action="dismiss-notice">Fechar aviso</button></div>` : '';
  return notice + content;
}
