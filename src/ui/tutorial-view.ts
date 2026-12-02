import { GLOSSARY, TUTORIAL_STEPS } from '../content/tutorial';
import { formatTime } from '../game/session';
import { escape } from './html';
import { briefing, report } from './scenes';
import type { ViewModel } from './view';

export function tutorialPresentation(vm: ViewModel): string {
  return briefing(vm, 'Treinamento', 'Confirme que o banco está vazio antes de montar o primeiro cadastro de Kepler-9.',
    '<p>Depois, crie a tabela, cadastre os três viajantes e consulte os dados no Terminal SQL.</p>');
}

export function tutorialPanel(vm: ViewModel): string {
  const { step, feedback, position } = vm.tutorial;
  const nextLabel = position === TUTORIAL_STEPS.length - 1 ? 'Concluir nível fácil' : 'Próxima tarefa';
  return `<section class="mission" aria-labelledby="titulo-tarefa">
    <p class="eyebrow">Objetivo da etapa</p>
    <h2 id="titulo-tarefa">${escape(step.title)}</h2>
    <p><strong>O que fazer</strong><br>${escape(step.instruction)}</p>
    ${step.exampleSql ? `<p><strong>Exemplo de consulta</strong></p>
      <pre class="tutorial-sql"><code>${escape(step.exampleSql)}</code></pre>` : ''}
    <p><strong>Resultado esperado</strong><br>${escape(step.expected)}</p>
    ${step.id === 'criar-tabela' ? `<details id="tutorial-repair-table" data-keep-open>
      <summary>Como corrigir uma tabela criada com erro</summary>
      <p>Para refazer a estrutura, coloque o comando abaixo antes do seu <code>CREATE TABLE</code> corrigido. Execute os dois juntos no terminal e prossiga nesta mesma etapa.</p>
      <pre class="tutorial-sql"><code>DROP TABLE IF EXISTS viajantes;</code></pre>
      <p class="small muted">O comando remove a tabela e os registros que ela contém.</p>
    </details>` : ''}
    <p class="small muted">Escreva seu comando no terminal e selecione <strong>Executar SQL</strong>. A próxima tarefa será liberada quando o objetivo for concluído.</p>
    <div class="feedback ${feedback?.satisfied ? 'success-text' : ''}" role="status">${feedback
      ? `${feedback.satisfied ? '✓ ' : ''}${escape(feedback.message)}`
      : ''}</div>
    <div class="actions">
      <button class="text-button" data-action="focus-editor" ${vm.busy ? 'disabled' : ''}>Ir ao editor SQL</button>
      <button class="secondary" data-action="advance" ${vm.busy || !feedback?.satisfied ? 'disabled' : ''}>${nextLabel} →</button>
    </div>
  </section>`;
}

export function tutorialReference(): string {
  return `<div>
    ${GLOSSARY.map((entry, index) => `<details data-keep-open id="glossary-field-${index}"><summary><code>${escape(entry.field)}</code></summary><p>${escape(entry.meaning)}</p></details>`).join('')}
  </div>`;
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
