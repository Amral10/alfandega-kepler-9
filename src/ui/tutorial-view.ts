import { GLOSSARY, TUTORIAL_STEPS } from '../content/tutorial';
import { formatTime } from '../game/session';
import { escape } from './html';
import { briefing, report, schemaReference } from './scenes';
import type { ViewModel } from './view';

export function tutorialPresentation(vm: ViewModel): string {
  return briefing(vm, 'Treinamento', 'Monte o primeiro cadastro de Kepler-9 a partir de um banco vazio.',
    '<p>Crie uma tabela, registre três viajantes e consulte os dados. As fichas ficam disponíveis durante o turno.</p>');
}

export function tutorialPanel(vm: ViewModel): string {
  const { step, feedback, position } = vm.tutorial;
  return `<section class="mission" aria-labelledby="titulo-tarefa">
    <h2 id="titulo-tarefa">${step.title}</h2>
    <p>${step.instruction}</p>
    <details><summary>O que será conferido</summary><p>${step.expected}</p></details>
    <div class="feedback ${feedback?.satisfied ? 'success-text' : ''}" role="status">${feedback
      ? feedback.satisfied ? '✓ Objetivo concluído.' : 'Objetivo ainda pendente. Confira os requisitos da tarefa.'
      : ''}</div>
    <button class="secondary" data-action="advance" ${vm.busy || !feedback?.satisfied ? 'disabled' : ''}>${position === TUTORIAL_STEPS.length - 1 ? 'Concluir nível fácil' : 'Próxima tarefa'} →</button>
  </section>`;
}

export function tutorialReference(): string {
  return `<section><h2>Glossário do operador</h2>
    <p>Você cria a tabela de viajantes neste turno. As outras tabelas são apresentadas aqui para os próximos níveis.</p>
    ${GLOSSARY.map(entry => `<details><summary><code>${escape(entry.field)}</code></summary><p>${escape(entry.meaning)}</p></details>`).join('')}
    ${schemaReference()}
  </section>`;
}

export function tutorialSummary(vm: ViewModel): string {
  const complete = vm.session.reason === 'concluido' && vm.tutorial.finished;
  return report(`
    <p class="eyebrow">Treinamento</p>
    <h1>${complete ? 'Cadastro pronto!' : 'Turno encerrado'}</h1>
    <p class="score">${vm.tutorial.completed.size} / ${TUTORIAL_STEPS.length}<span>tarefas concluídas</span></p>
    <p class="muted">${vm.successes} execuções concluídas · ${formatTime(vm.session.remaining())} restantes</p>
    <details><summary>Ver objetivos</summary>
      <ul class="learning-list">${TUTORIAL_STEPS.map(step => `<li>${vm.tutorial.completed.has(step.id) ? '✓' : '○'} ${step.concept}</li>`).join('')}</ul>
    </details>
    <div class="actions">
      ${complete ? '<button class="primary" data-action="medium">Próximo turno →</button>' : ''}
      <button class="${complete ? 'secondary' : 'primary'}" data-action="restart" ${vm.busy ? 'disabled' : ''}>Tentar novamente</button>
      <button class="text-button" data-action="levels" ${vm.busy ? 'disabled' : ''}>Ver os níveis</button>
    </div>`);
}
