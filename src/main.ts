import { SchemaGraph } from './ui/schema-graph';
import { newCampaign, recordLevel } from './game/campaign';
import { demo } from './content/demo';
import { NOTE_MAX_LENGTH, INFINITE_SAVE_KEY, readProgress, writeProgress, clearProgress, encodeBytes, checkpointFromSave, type SavedGame, type StoragePort } from './game/persistence';
import './style.css';
import { inspectionContent, isInspection } from './content/inspection';
import { canConfirmMedium, isVerdictReason } from './game/medium';
import { durationFor, formatTime, Session } from './game/session';
import { TutorialProgress } from './game/tutorial';
import type { BankMode, VerdictChoice } from './game/types';
import { SqlClient } from './sql/client';
import { sqlWords } from './sql/tokens';
import { availableDeskTabs, renderView, type DeskTab, type ViewModel, type Screen } from './ui/view';

const root = document.querySelector<HTMLDivElement>('#app')!;
const dialog = document.querySelector<HTMLDialogElement>('#ajuda')!;
const sql = new SqlClient();
const schemaGraph = new SchemaGraph();
const vm: ViewModel = {
  screen: 'inicio', deskTab: 'terminal', deskSecondary: null, deskLayout: 'side', schemaView: 'list', campaign:newCampaign(), mode: 'demo', tutorial: new TutorialProgress(), easyCompleted: false, connected: false, session: new Session(), sql: '',
  selectedTraveler: 0, busy: false, loading: false, error: '', result: null,
  history: [], attempts: 0, successes: 0,
};

let restoring=true;
let preserveInvalidSave=false;
let lastGame:SavedGame|null=null;
let infiniteGame:SavedGame|null=null;
let storage:StoragePort|null=null;
try { storage=window.localStorage; } catch { vm.notice='Armazenamento bloqueado: a partida funciona, mas o progresso não pode ser salvo neste navegador.'; }
function syncCampaign():void {
  recordLevel(vm.campaign!,vm.mode,vm.session,vm.tutorial,vm.medium);
  vm.easyCompleted=vm.campaign!.completed.includes('facil');
  vm.mediumCompleted=vm.campaign!.completed.includes('medio');
  vm.advancedCompleted=vm.campaign!.completed.includes('avancado');
}
function captureGame():SavedGame|null {
  if(vm.session.startedAt===null||vm.screen==='apresentacao')return null;
  if(vm.busy||vm.loading) {
    if(lastGame&&lastGame.mode===vm.mode&&lastGame.session.startedAt===vm.session.startedAt)
      return {...lastGame,notes:{...vm.notes},session:vm.session.serialize(),screen:vm.session.phase==='encerrada'?'resultado':lastGame.screen};
    return lastGame;
  }
  const checkpoint=sql.exportCheckpoint();
  if(!checkpoint||checkpoint.mode!==vm.mode)return null;
  return {mode:vm.mode,screen:vm.screen,session:vm.session.serialize(),tutorial:vm.tutorial.serialize(),
    checkpoint:{mode:checkpoint.mode,bytes:encodeBytes(checkpoint.bytes),medium:checkpoint.medium},
    sql:vm.sql.slice(0,20000),selectedTraveler:vm.selectedTraveler,notes:{...vm.notes},
    history:vm.history.map(h=>({...h,sql:h.sql.slice(0,20000),detail:h.detail.slice(0,2000)})),attempts:vm.attempts,successes:vm.successes};
}
function saveNow():void {
  if (restoring) return;
  if (vm.mode === 'infinito') {
    const game = captureGame();
    if (!game) return;
    lastGame = infiniteGame = game;
    const message = storage && writeProgress(storage,
      { campaign: newCampaign(), game, savedAt: Date.now() }, INFINITE_SAVE_KEY);
    if (message) vm.notice = message;
    return;
  }
  if (preserveInvalidSave || !storage) return;
  lastGame = captureGame();
  const message = writeProgress(storage, { campaign: vm.campaign!, game: lastGame, savedAt: Date.now() });
  if (message) vm.notice = message;
}

async function restoreGame(game: SavedGame): Promise<boolean> {
  await sql.restore(checkpointFromSave(game));
  vm.mode = game.mode;
  vm.session = Session.restore(game.session);
  vm.tutorial = TutorialProgress.restore(game.tutorial);
  vm.medium = sql.mediumState;
  vm.infiniteDay = vm.medium?.day;
  vm.verdictReason = undefined;
  vm.verdictError = undefined;
  vm.sql = game.sql;
  vm.selectedTraveler = game.selectedTraveler;
  vm.notes = { ...game.notes };
  vm.noteTraveler = undefined;
  vm.history = game.history;
  vm.attempts = game.attempts;
  vm.successes = game.successes;
  vm.result = null;
  vm.error = '';
  const expired = vm.session.tick();
  vm.screen = expired ? 'resultado' : game.screen;
  lastGame = game;
  return expired;
}

async function initialize():Promise<void> {
  try {
    if (!storage) return;
    const loaded = readProgress(storage);
    const endless = readProgress(storage, Date.now(), INFINITE_SAVE_KEY);
    if (endless.kind === 'ok') infiniteGame = endless.data.game;
    if (loaded.kind === 'ok') vm.campaign = loaded.data.campaign;
    if (loaded.kind === 'error') {
      vm.notice = loaded.message;
      preserveInvalidSave = true;
    }
    const activeInfinite = endless.kind === 'ok' && infiniteGame &&
      (infiniteGame.screen === 'posto' || infiniteGame.screen === 'resultado') &&
      (loaded.kind !== 'ok' || endless.data.savedAt >= loaded.data.savedAt);
    let game = activeInfinite ? infiniteGame : loaded.kind === 'ok' ? loaded.data.game : null;
    if (game?.mode === 'infinito') {
      try {
        vm.loading = true;
        const expired = await restoreGame(game);
        vm.notice = expired ? 'O tempo do último dia terminou. Veja o resultado e abra o próximo dia.' : 'Modo Infinito restaurado.';
        return;
      } catch {
        sql.dispose();
        vm.notice = 'O último dia do Modo Infinito não pôde ser restaurado.';
        infiniteGame = null;
        game = loaded.kind === 'ok' ? loaded.data.game : null;
      }
    }
    if (!game) return;
    vm.loading = true;
    const expired = await restoreGame(game);
    vm.notice = expired ? 'Seu prazo terminou enquanto a página estava fechada.' : 'Partida restaurada.';
  } catch {
    sql.dispose();
    vm.mode = 'demo';
    vm.session = new Session();
    vm.medium = undefined;
    vm.screen = 'inicio';
    vm.notice = 'Não foi possível restaurar o banco salvo. Ele foi preservado.';
    preserveInvalidSave = true;
  } finally {
    restoring = false;
    vm.loading = false;
    render(true);
  }
}

function prepareInfinite(day: number): void {
  vm.infiniteDay = { day, seed: crypto.getRandomValues(new Uint32Array(1))[0] };
  prepare('infinito');
}

async function openInfinite(): Promise<void> {
  if (!infiniteGame) {
    prepareInfinite(1);
    return;
  }
  saveNow();
  vm.loading = true;
  try {
    await restoreGame(infiniteGame);
    vm.screen = vm.session.phase === 'em-andamento' ? 'posto' : 'resultado';
    vm.deskTab = 'terminal';
    vm.deskSecondary = null;
  } catch {
    vm.notice = 'Não foi possível restaurar o dia salvo. Abra um novo turno para continuar.';
    const day = infiniteGame.checkpoint.medium?.day?.day ?? 1;
    vm.loading = false;
    prepareInfinite(day);
  } finally {
    vm.loading = false;
    render(true);
  }
}

function resetCampaign():void {
  if(vm.busy||vm.loading)return;
  sql.dispose();lastGame=null;preserveInvalidSave=false;
  if(storage&&!clearProgress(storage))vm.notice='O navegador não permitiu apagar o salvamento. O progresso atual foi zerado somente em memória.';
  else vm.notice='Campanha reiniciada. Os três níveis estão prontos para uma nova jornada.';
  vm.campaign=newCampaign();vm.mode='demo';vm.session=new Session();vm.tutorial=new TutorialProgress();vm.medium=undefined;
  vm.screen='inicio';vm.sql='';vm.history=[];vm.result=null;vm.error='';vm.attempts=0;vm.successes=0;
  render(true);
}

function render(focusMain = false): void {
  syncCampaign();saveNow();
  vm.connected = sql.connected;
  vm.documents = sql.documents;
  const active = document.activeElement;
  const focused = active?.id;
  const selection = active instanceof HTMLTextAreaElement ? [active.selectionStart, active.selectionEnd] as const : null;
  const openReferences = Array.from(root.querySelectorAll<HTMLDetailsElement>('details[data-keep-open][open]'), entry => entry.id);
  const graph = root.querySelector('#schema-viewport');
  const graphScroll = graph ? { left: graph.scrollLeft, top: graph.scrollTop } : null;
  root.innerHTML = renderView(vm);
  for (const id of openReferences) root.querySelector<HTMLDetailsElement>(`#${id}`)?.setAttribute('open', '');
  const viewport = root.querySelector<HTMLElement>('#schema-viewport');
  if (viewport) {
    schemaGraph.mount(viewport);
    if (graphScroll) viewport.scrollTo(graphScroll);
  }
  if (focusMain) {
    document.querySelector<HTMLElement>('#conteudo')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  else if (focused) {
    const target = document.getElementById(focused);
    target?.focus({ preventScroll: true });
    if (selection && target instanceof HTMLTextAreaElement) target.setSelectionRange(...selection);
  }
}
function navigate(screen: Screen): void {
  if (vm.loading || vm.busy) return;
  if (vm.session.phase === 'em-andamento') {
    if (vm.mode === 'demo') vm.session.finish();
    else finish();
  }
  vm.screen = screen;
  render(true);
}
function finish(): void {
  if (!vm.session.tick()) vm.session.finish();
  vm.screen = 'resultado';
  sql.cancel();
  render(true);
}
function selectPrimaryTab(tab: DeskTab): void {
  if (vm.deskSecondary === tab) vm.deskSecondary = vm.deskTab;
  vm.deskTab = tab;
}
function showTerminal(): void {
  if (vm.deskSecondary !== 'terminal') selectPrimaryTab('terminal');
}
function setSql(value: string): void {
  vm.sql = value;
  showTerminal();
  render();
  const editor = document.querySelector<HTMLTextAreaElement>('#sql-editor');
  editor?.focus();
  editor?.setSelectionRange(0, 0);
}
async function begin(): Promise<void> {
  if (vm.busy || vm.loading) return;
  vm.loading = true;
  vm.error = '';
  render();
  try {
    await sql.reset(vm.mode, vm.infiniteDay);
    if (vm.mode !== 'infinito') preserveInvalidSave = false;
    vm.tutorial = new TutorialProgress();
    vm.session = new Session(durationFor(vm.mode));
    vm.medium = sql.mediumState;
    vm.session.start();
    vm.screen = 'posto';
    vm.deskTab = 'terminal';
    vm.deskSecondary = null;
    vm.verdictReason = undefined;
    vm.verdictError = undefined;
    vm.sql = '';
    vm.selectedTraveler = 0;
    vm.notes = {};
    vm.noteTraveler = undefined;
    vm.history = [];
    vm.attempts = 0;
    vm.successes = 0;
    vm.result = null;
  } catch (error) {
    vm.error = error instanceof Error ? error.message : 'Não foi possível abrir o banco.';
    vm.screen = 'apresentacao';
  } finally { vm.loading = false; render(true); }
}
async function execute(): Promise<void> {
  if (vm.busy || !vm.sql.trim() || vm.session.phase !== 'em-andamento') return;
  if (vm.session.tick()) { vm.screen = 'resultado'; render(true); return; }
  saveNow();
  const command = vm.sql;
  vm.busy = true;
  vm.error = '';
  vm.attempts++;
  vm.tutorial.feedback = null;
  render();
  const entry = { sql: command, success: false, detail: '' };
  try {
    const result = await sql.execute(command, vm.mode === 'facil' ? vm.tutorial.step.id : undefined);
    // O relógio pode expirar durante uma consulta; o turno permanece encerrado.
    const expired = vm.session.tick();
    if (expired) vm.screen = 'resultado';
    entry.success = true;
    entry.detail = `${result.statementCount} comando(s), ${result.changes} registro(s) alterado(s).`;
    vm.result = result;
    if (isInspection(vm.mode)) vm.medium = result.medium;
    if (vm.mode === 'facil') vm.tutorial.accept(result.validation, vm.session);
    vm.successes++;
  } catch (error) {
    vm.error = error instanceof Error ? error.message : 'Falha inesperada ao consultar o banco.';
    entry.detail = vm.error;
  } finally {
    const words = sqlWords(command);
    const relevantInspectionQuery = entry.success && (words[0] === 'SELECT' || words[0] === 'WITH');
    if (!isInspection(vm.mode) || relevantInspectionQuery) {
      vm.history.unshift(entry);
      vm.history = vm.history.slice(0, 20);
    }
    vm.busy = false;
    render();
    if (vm.screen === 'posto' && !dialog.open && document.activeElement?.id !== 'note-editor') {
      document.querySelector<HTMLTextAreaElement>('#sql-editor')?.focus();
    }
  }
}
function prepare(mode: BankMode): void {
  if (vm.session.phase === 'em-andamento' && vm.mode !== 'demo') { finish(); return; }
  vm.mode = mode;
  if (mode !== 'infinito') vm.infiniteDay = undefined;
  vm.session = new Session(durationFor(mode));
  vm.medium = undefined;
  vm.tutorial = new TutorialProgress();
  vm.error = '';
  navigate('apresentacao');
}
function advance(): void {
  if (vm.mode !== 'facil' || vm.busy) return;
  const advanced = vm.tutorial.advance(vm.session);
  if (vm.session.phase === 'encerrada') {
    if (vm.session.reason === 'concluido') vm.easyCompleted = true;
    vm.screen = 'resultado';
  } else if (advanced) {
    showTerminal();
    vm.sql = '';
    vm.result = null;
    vm.error = '';
  }
  render(advanced);
}
async function confirmVerdict(choice?: VerdictChoice): Promise<void> {
  if (!isInspection(vm.mode) || vm.busy || !vm.connected || !vm.medium || vm.session.phase !== 'em-andamento') return;
  if (vm.mode === 'infinito' ? !canConfirmMedium(vm.medium) : !choice || !isVerdictReason(vm.mode, choice.reason)) return;
  if (vm.session.tick()) { vm.screen = 'resultado'; render(true); return; }
  const travelers = inspectionContent(vm.mode, vm.infiniteDay).travelers;
  const traveler = travelers[vm.medium.index];
  if (!traveler) return;
  const { startedAt, durationSeconds } = vm.session;
  if (startedAt === null || durationSeconds === null) return;
  const deadline = startedAt + durationSeconds * 1000;
  vm.busy = true;
  vm.error = '';
  vm.verdictError = undefined;
  render();
  try {
    vm.medium = await sql.confirm(traveler.id, deadline, choice);
    vm.verdictReason = undefined;
    if (vm.mode !== 'infinito') vm.session.addBonusSeconds(60);
    if (vm.medium.index === travelers.length) {
      vm.session.finish('concluido');
      vm.screen = 'resultado';
    } else if (vm.session.tick()) vm.screen = 'resultado';
    else {
      vm.sql = '';
      vm.result = null;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Não foi possível confirmar.';
    if (choice) vm.verdictError = message;
    else vm.error = message;
  } finally {
    vm.busy = false;
    render(!choice || vm.screen !== 'posto');
    if (choice && vm.screen === 'posto') {
      root.querySelector<HTMLSelectElement>('#verdict-reason')?.focus({ preventScroll: true });
    }
  }
}
let inputSaveTimer: ReturnType<typeof setTimeout>;
function scheduleSave(): void {
  clearTimeout(inputSaveTimer);
  inputSaveTimer = setTimeout(saveNow, 250);
}
root.addEventListener('input', event => {
  if (event.target instanceof HTMLTextAreaElement && event.target.id === 'sql-editor') {
    vm.sql = event.target.value;
    scheduleSave();
    const button = root.querySelector<HTMLButtonElement>('[data-action="execute"]');
    if (button) button.disabled = vm.busy || !vm.connected || !vm.sql.trim();
  } else if (event.target instanceof HTMLTextAreaElement && event.target.id === 'note-editor') {
    const id = Number(event.target.dataset.travelerId);
    vm.notes = { ...vm.notes, [id]: event.target.value.slice(0, NOTE_MAX_LENGTH) };
    scheduleSave();
  }
});
root.addEventListener('change', event => {
  if (!(event.target instanceof HTMLSelectElement) || vm.loading) return;
  const { id, value } = event.target;
  if (id === 'verdict-reason' && isInspection(vm.mode) && !vm.busy) {
    vm.verdictReason = isVerdictReason(vm.mode, value) ? value : undefined;
    vm.verdictError = undefined;
    render();
    return;
  }
  if (id === 'note-traveler') {
    const travelers = isInspection(vm.mode) ? inspectionContent(vm.mode, vm.infiniteDay).travelers : demo.travelers;
    const selected = travelers.find(traveler => String(traveler.id) === value);
    if (selected) {
      vm.noteTraveler = selected.id;
      render();
    }
    return;
  }
  if (!vm.deskSecondary || vm.busy) return;
  if (id === 'desk-secondary-tab') {
    const tab = availableDeskTabs(vm.mode).find(([key]) => key === value && key !== vm.deskTab);
    if (!tab) return;
    vm.deskSecondary = tab[0];
  } else if (id === 'desk-layout' && (value === 'side' || value === 'stacked')) {
    vm.deskLayout = value;
  } else return;
  render();
});
root.addEventListener('keydown', event => {
  if (event.target instanceof HTMLTextAreaElement && event.target.id === 'sql-editor' && (event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    void execute();
  }
});
root.addEventListener('click', event => {
  const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!target || (target instanceof HTMLButtonElement && target.disabled)) return;
  event.preventDefault();
  const action = target.dataset.action;
  if (action === 'help') { dialog.showModal(); return; }
  if (action === 'cancel') { sql.cancel(); return; }
  if (action === 'finish') { finish(); return; }
  if (action === 'execute') { void execute(); return; }
  if (action === 'confirm-verdict') { void confirmVerdict(); return; }
  if (action === 'submit-verdict' && vm.verdictReason) {
    void confirmVerdict({ approved: target.dataset.approved === 'true', reason: vm.verdictReason });
    return;
  }
  if (vm.loading || vm.busy) return;
  switch (action) {
    case 'home': navigate('inicio'); break;
    case 'levels': navigate('niveis'); break;
    case 'campaign': navigate('campanha'); break;
    case 'reset-campaign': document.querySelector<HTMLDialogElement>('#reiniciar-campanha')!.showModal(); break;
    case 'dismiss-notice': vm.notice='';render();break;
    case 'infinite': void openInfinite(); break;
    case 'next-day':
      if (vm.mode === 'infinito' && vm.session.phase === 'encerrada' && vm.infiniteDay) {
        prepareInfinite(vm.infiniteDay.day + 1);
        void begin();
      }
      break;
    case 'demo': prepare('demo'); break;
    case 'easy': prepare('facil'); break;
    case 'medium': prepare('medio'); break;
    case 'advanced': prepare('avancado'); break;
    case 'focus-rules':
      if (isInspection(vm.mode)) {
        if (vm.deskTab !== 'rules' && vm.deskSecondary !== 'rules') {
          selectPrimaryTab('rules');
          render();
        }
        root.querySelector<HTMLElement>('#inspection-rules-title')?.focus();
      }
      break;
    case 'focus-editor':
      if (vm.deskTab !== 'terminal' && vm.deskSecondary !== 'terminal') {
        showTerminal();
        render();
      }
      root.querySelector<HTMLTextAreaElement>('#sql-editor')?.focus();
      break;
    case 'desk-tab': {
      const tab = availableDeskTabs(vm.mode).find(([key]) => key === target.dataset.tab);
      if (tab) {
        selectPrimaryTab(tab[0]);
        render();
      }
      break;
    }
    case 'desk-split':
      vm.deskSecondary = vm.deskSecondary ? null : vm.deskTab === 'terminal' ? 'schema' : 'terminal';
      render();
      break;
    case 'schema-view': {
      const view = target.dataset.view;
      if (view === 'list' || view === 'graph') {
        vm.schemaView = view;
        render();
      }
      break;
    }
    case 'begin': void begin(); break;
    case 'restart':
      if (vm.mode !== 'infinito') {
        if (!vm.session.tick()) vm.session.finish();
        syncCampaign();
        prepare(vm.mode);
      }
      break;
    case 'advance': advance(); break;
    case 'previous': vm.selectedTraveler = Math.max(0, vm.selectedTraveler - 1); render(); break;
    case 'next': vm.selectedTraveler = Math.min(2, vm.selectedTraveler + 1); render(); break;
    case 'history': { const entry = vm.history[Number(target.dataset.index)]; if (entry) setSql(entry.sql); break; }
  }
});
document.querySelector('#cancelar-reinicio')!.addEventListener('click',()=>document.querySelector<HTMLDialogElement>('#reiniciar-campanha')!.close());
document.querySelector('#confirmar-reinicio')!.addEventListener('click',()=>{document.querySelector<HTMLDialogElement>('#reiniciar-campanha')!.close();resetCampaign();});
window.addEventListener('pagehide',saveNow);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveNow();});
window.addEventListener('pageshow',()=>{if(!restoring&&vm.session.tick()){vm.screen='resultado';sql.cancel();render(true);}});
document.querySelector('#fechar-ajuda')!.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); } });
setInterval(() => {
  if (vm.session.phase !== 'em-andamento') return;
  if (vm.session.tick()) {
    sql.cancel();
    vm.screen = 'resultado';
    render(true);
    return;
  }
  const clock = document.getElementById('clock');
  const remaining = vm.session.remaining();
  if (clock && remaining !== null) {
    clock.textContent = formatTime(remaining);
    clock.classList.toggle('urgent', remaining <= 60);
  }
}, 250);
render();
void initialize();
