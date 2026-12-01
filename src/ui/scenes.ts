import { TABLES } from '../content/schema';
import { formatTime } from '../game/session';
import { escape } from './html';
import type { ViewModel } from './view';

export const art = (file: string) => `${import.meta.env?.BASE_URL ?? './'}arte/${file}.webp`;
export const robot = () => `<img src="${art('robo')}" alt="" width="320" height="320">`;
export const back = (action: 'home' | 'levels') =>
  `<button class="secondary back" data-action="${action}">← Voltar</button>`;

export function briefing(vm: ViewModel, title: string, mission: string, details: string): string {
  return `<main id="conteudo" tabindex="-1" class="briefing scene-page">
    ${back('levels')}
    <section class="radio">
      <div class="radio-portrait">${robot()}</div>
      <div class="radio-copy">
        <h1>${title}</h1>
        <p class="lead">${mission}</p>
        <p class="brief-clock"><span aria-hidden="true">◷</span> ${formatTime(vm.session.durationSeconds)} <span class="sr-only">de duração inicial</span></p>
        <details><summary>Detalhes da missão</summary>${details}</details>
        ${vm.error ? `<p class="error" role="alert">${escape(vm.error)}</p>` : ''}
        <button class="primary" data-action="begin" ${vm.loading ? 'disabled' : ''}>${vm.loading ? 'Preparando terminal…' : 'Assumir o posto'}</button>
      </div>
    </section>
  </main>`;
}

export function report(content: string): string {
  return `<main id="conteudo" tabindex="-1" class="report-scene scene-page">
    <div class="report-portrait" aria-hidden="true">${robot()}</div>
    <article class="report">${content}</article>
  </main>`;
}

export function schemaReference(tables = TABLES): string {
  return `<section class="schema-panel"><h2>Esquema do banco</h2>
    ${tables.map(table => `<details><summary><code>${table.name}</code></summary>
      <p class="schema-fields">${table.fields.split(' · ').map(field => `<code>${field}</code>`).join('')}</p>
    </details>`).join('')}
  </section>`;
}
