import type { ViewModel } from './view';
import { escape } from './html';
import { briefing, report } from './scenes';
import { inspectionContent } from '../content/inspection';
import { REASON_LABELS } from '../content/medium';
import { createMediumState, getPedagogicalProgress, isVerdictReason, mediumTotals, type MediumReceipt } from '../game/medium';
import { formatTime } from '../game/session';

export function mediumPresentation(vm: ViewModel): string {
  const { travelers } = inspectionContent(vm.mode, vm.infiniteDay);
  const endless = vm.mode === 'infinito';
  return briefing(vm, endless ? `Modo Infinito · Dia ${vm.infiniteDay!.day}` : 'Antes do turno',
    'Consulte as regras e investigue no Terminal SQL. Escolha um motivo no rodapé e clique em Aprovar ou Recusar para avançar.',
    `<p>${travelers.length} viajantes · Referência de 15/06/2186</p><p>A decisão correta vale 10 pontos e o motivo correto vale mais 5.</p>`,
    endless ? 'home' : 'levels');
}

export function mediumRegulations(vm: ViewModel): string {
  const content = inspectionContent(vm.mode, vm.infiniteDay);
  return `<section class="regulations"><h2>Regulamento</h2>
    <ol>${content.rules(vm.medium?.index ?? 0).map(rule => `<li>${escape(rule)}</li>`).join('')}</ol>
  </section>`;
}

function receiptView(receipt: MediumReceipt): string {
  return `<details class="receipt"><summary>${escape(receipt.name)} · ${receipt.points}/15 pontos</summary>
    <p>Seu registro: ${receipt.approved ? 'aprovado' : 'negado'} · ${escape(receipt.reason)}.</p>
    <p>Decisão ${receipt.decisionCorrect ? 'correta' : 'incorreta'} · Motivo ${receipt.reasonCorrect ? 'correto' : 'incorreto'}.</p>
  </details>`;
}

export function mediumPanel(vm: ViewModel): string {
  const content = inspectionContent(vm.mode, vm.infiniteDay);
  const state = vm.medium ?? createMediumState(content.level, vm.infiniteDay);
  const task = content.tasks[state.index];
  const progress = getPedagogicalProgress(state);
  const lastReceipt = state.receipts.at(-1);
  return `<section class="mission compact-mission" aria-labelledby="titulo-investigacao">
    <h2 id="titulo-investigacao">Como avançar</h2>
    <p>Confira as regras, consulte o banco e decida no rodapé.</p>
    ${task ? `<details id="inspection-exercise" data-keep-open>
      <summary>Exercício SQL opcional${state.investigated ? ' · concluído' : ''}</summary>
      <h3>${escape(task.title)}</h3>
      <p>${escape(task.explanation)}</p>
      <p class="small muted">${escape(task.required.join(' · '))}</p>
      <p class="small muted">Domínio de SQL · ${progress.used.length}/${progress.targets.length}</p>
    </details>` : ''}
    ${lastReceipt ? receiptView(lastReceipt) : ''}
  </section>`;
}

export function inspectionVerdictPanel(vm: ViewModel): string {
  const content = inspectionContent(vm.mode, vm.infiniteDay);
  const state = vm.medium;
  const traveler = content.travelers[state?.index ?? 0];
  if (!traveler) return '';
  const disabled = vm.busy || !vm.connected || !state;
  const canSubmit = !disabled && isVerdictReason(content.level, vm.verdictReason);
  return `<section class="inspection-verdict" aria-labelledby="titulo-veredito">
    <div class="verdict-bar-content">
      <div class="verdict-traveler">
        <h2 id="titulo-veredito">Veredito</h2>
        <p id="verdict-traveler-name">${escape(traveler.nome)}</p>
      </div>
      <label class="sr-only" for="verdict-reason">Motivo do veredito</label>
      <select id="verdict-reason" aria-describedby="verdict-traveler-name"${disabled ? ' disabled' : ''}>
        <option value="">Selecione um motivo</option>
        ${Object.entries(REASON_LABELS).filter(([code]) => isVerdictReason(content.level, code))
          .map(([code, label]) => `<option value="${code}"${code === vm.verdictReason ? ' selected' : ''}>${escape(label)}</option>`).join('')}
      </select>
      <div class="verdict-actions">
        <button class="primary" data-action="submit-verdict" data-approved="true"${canSubmit ? '' : ' disabled'}>Aprovar</button>
        <button class="secondary" data-action="submit-verdict" data-approved="false"${canSubmit ? '' : ' disabled'}>Recusar</button>
      </div>
      ${vm.verdictError ? `<p class="error" role="alert">${escape(vm.verdictError)}</p>` : ''}
    </div>
  </section>`;
}

export function mediumReference(): string {
  return '<p class="small muted">Cadastros oficiais em modo somente leitura. Registre sua decisão no rodapé.</p>';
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
