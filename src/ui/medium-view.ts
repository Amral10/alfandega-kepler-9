import type { ViewModel } from './view';
import { escape } from './html';
import { briefing, report } from './scenes';
import { INFINITE_CASE_COUNT } from '../content/infinite';
import { inspectionContent } from '../content/inspection';
import { REASON_LABELS } from '../content/medium';
import { canConfirmMedium, createMediumState, getPedagogicalProgress, mediumTotals, type MediumReceipt } from '../game/medium';
import { formatTime } from '../game/session';

export function mediumPresentation(vm: ViewModel): string {
  if (vm.mode === 'infinito') return briefing(vm, `Modo Infinito · Dia ${vm.infiniteDay!.day}`,
    `Fiscalize ${INFINITE_CASE_COUNT} viajantes em 10 minutos. Consulte o regulamento e registre os vereditos no Terminal SQL.`,
    '<p>Ao terminar o dia, confira o resultado e abra o próximo turno para receber novos viajantes.</p>', 'home');
  const advanced = vm.mode === 'avancado';
  const { travelers } = inspectionContent(vm.mode, vm.infiniteDay);
  return briefing(vm, 'Antes do turno', advanced
    ? 'Cruze os registros da estação para fiscalizar os viajantes. Registre cada veredito no terminal.'
    : 'O banco oficial chegou. Confira os registros e salve seu veredito com SQL.',
    `<p>${travelers.length} viajantes · Referência de 15/06/2186</p>
     <p>Uma decisão correta vale 10 pontos. Uma justificativa correta vale mais 5.</p>
     ${advanced ? '' : '<p>No primeiro atendimento, pratique inserir, atualizar e excluir rascunhos antes de salvar o veredito.</p>'}`);
}

export function mediumRegulations(vm: ViewModel): string {
  const content = inspectionContent(vm.mode, vm.infiniteDay);
  return `<section class="regulations"><h2>Regulamento</h2>
    <ol>${content.rules(vm.medium?.index ?? 0).map(rule => `<li>${escape(rule)}</li>`).join('')}</ol>
    <h3>Códigos de motivo</h3>
    <p><code>aprovado</code> aceita 1 para permitir e 0 para negar.</p>
    <dl class="reason-list">${Object.entries(REASON_LABELS)
      .filter(([code]) => vm.mode !== 'medio' || code !== 'historico')
      .map(([code, label]) => `<div><dt><code>${code}</code></dt><dd>${escape(label)}</dd></div>`).join('')}</dl>
  </section>`;
}

function receiptView(receipt: MediumReceipt): string {
  return `<details class="receipt"><summary>${escape(receipt.name)} · ${receipt.points}/15 pontos</summary>
    <p>Seu registro: ${receipt.approved ? 'aprovado' : 'negado'} · ${escape(receipt.reason)}.</p>
    <p>Decisão ${receipt.decisionCorrect ? 'correta' : 'incorreta'} · Motivo ${receipt.reasonCorrect ? 'correto' : 'incorreto'}.</p>
  </details>`;
}

export function mediumPanel(vm: ViewModel): string {
  if (vm.mode === 'infinito') return `<section class="mission" aria-labelledby="titulo-investigacao">
    <h2 id="titulo-investigacao">Fiscalize o viajante</h2>
    <p>Confira a ficha e as regras, investigue os registros e confirme um veredito no terminal.</p>
    <button class="text-button" data-action="focus-editor" ${vm.busy ? 'disabled' : ''}>Ir ao editor SQL</button>
  </section>`;
  const state = vm.medium ?? createMediumState(inspectionContent(vm.mode, vm.infiniteDay).level, vm.infiniteDay);
  const task = inspectionContent(vm.mode, vm.infiniteDay).tasks[state.index];
  const progress = getPedagogicalProgress(state);
  return `<section class="mission" aria-labelledby="titulo-investigacao">
    <h2 id="titulo-investigacao">${escape(task.title)}</h2>
    <p>${escape(task.explanation)}</p>
    <p class="small ${state.investigated ? 'success-text' : 'muted'}">${state.investigated
      ? '✓ Investigação concluída'
      : `Recursos exigidos: ${escape(task.required.join(' · '))}`}</p>
    <details><summary>Domínio de SQL · ${progress.percent}%</summary>
      <p>${progress.used.length} de ${progress.targets.length} recursos praticados.</p>
      <p>Utilizados: ${progress.used.length ? escape(progress.used.join(' · ')) : 'nenhum ainda'}.</p>
    </details>
  </section>`;
}

export function mediumConfirmation(vm: ViewModel): string {
  const state = vm.medium ?? createMediumState(inspectionContent(vm.mode, vm.infiniteDay).level, vm.infiniteDay);
  const stage = {
    insert: 'Insira um rascunho',
    update: 'Atualize o rascunho',
    delete: 'Exclua o rascunho de treinamento',
    'final-insert': 'Insira o veredito final',
    ready: 'Revise seu veredito',
  }[state.practice];
  return `<section class="verdict-panel" aria-labelledby="titulo-veredito">
    <h2 id="titulo-veredito">${stage}</h2>
    <p class="muted small">A confirmação encerra o atendimento e exige um único rascunho.</p>
    <div role="status">${state.drafts.length ? state.drafts.map(draft => `<p>#${draft.id} · ${draft.aprovado ? 'Aprovar' : 'Negar'} · ${escape(draft.motivo)}</p>`).join('') : '<p class="small muted">Nenhum rascunho registrado.</p>'}</div>
    <button class="secondary" data-action="confirm-verdict" ${vm.busy || !canConfirmMedium(state) ? 'disabled' : ''}>Confirmar veredito →</button>
    ${state.drafts.length > 1 ? '<p class="small muted">Há mais de um rascunho para este viajante.</p>' : ''}
    ${state.receipts.length ? receiptView(state.receipts[state.receipts.length - 1]) : ''}
  </section>`;
}

export function mediumReference(): string {
  return '<p class="small muted">Os cadastros oficiais são somente leitura. Escreva apenas em rascunhos do viajante atual.</p>';
}

export function mediumSummary(vm: ViewModel): string {
  const content = inspectionContent(vm.mode, vm.infiniteDay);
  const state = vm.medium ?? createMediumState(content.level, vm.infiniteDay);
  const totals = mediumTotals(state);
  const count = content.travelers.length;
  const endless = vm.mode === 'infinito';
  const canContinue = vm.mode === 'medio' && totals.pending === 0;
  return report(`
    <p class="eyebrow">${endless ? 'Modo Infinito' : `Nível ${content.label}`}</p>
    <h1>${endless ? `Dia ${vm.infiniteDay!.day} encerrado` : 'Turno encerrado'}</h1>
    <p class="score">${totals.points} / ${count * 15}<span>pontos nos vereditos</span></p>
    <ul class="summary-stats"><li><strong>${totals.correct}</strong> acertos</li><li><strong>${totals.errors}</strong> erros</li><li><strong>${totals.pending}</strong> pendentes</li></ul>
    <p class="muted small">${vm.session.reason === 'tempo' ? 'Tempo esgotado.' : `Tempo restante: ${formatTime(vm.session.remaining())}.`}</p>
    <details><summary>Ver vereditos</summary>
      ${state.receipts.length ? state.receipts.map(receiptView).join('') : '<p>Nenhum veredito confirmado.</p>'}
      ${endless ? '' : `<p>SQL praticado: ${state.learned.length ? escape(state.learned.join(' · ')) : 'nenhum objetivo finalizado'}.</p>`}
    </details>
    <div class="actions">
      ${endless ? `<button class="primary" data-action="next-day" ${vm.busy ? 'disabled' : ''}>Iniciar dia ${vm.infiniteDay!.day + 1} →</button>
      <button class="text-button" data-action="home">Menu principal</button>` : `
      ${canContinue ? '<button class="primary" data-action="advanced">Próximo turno →</button>' : '<button class="primary" data-action="levels">Ver os níveis</button>'}
      <button class="secondary" data-action="restart" ${vm.busy ? 'disabled' : ''}>Tentar novamente</button>
      <button class="text-button" data-action="campaign">Ver campanha</button>`}
    </div>`);
}
