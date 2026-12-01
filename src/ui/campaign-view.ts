import type { ViewModel } from './view';
import { campaignTotals, newCampaign } from '../game/campaign';
import { TUTORIAL_STEPS } from '../content/tutorial';
import { LEVELS } from '../game/session';
import { inspectionContent } from '../content/inspection';
import { escape } from './html';
import { art, back, robot } from './scenes';

export function campaignView(vm: ViewModel): string {
  const campaign = vm.campaign ?? newCampaign();
  const totals = campaignTotals(campaign);
  const labels = ['Fácil', 'Médio', 'Avançado'];
  const icons = ['missao-facil', 'missao-media', 'missao-avancada'];
  return `<main id="conteudo" tabindex="-1" class="campaign-scene scene-page">
    ${back('home')}
    <div class="campaign-layout"><div class="campaign-robot" aria-hidden="true">${robot()}</div>
      <section class="campaign-board">
        <h1>Sua campanha</h1>
        <p class="campaign-count">${campaign.completed.length} de ${LEVELS.length} turnos concluídos</p>
        <div class="campaign-levels">${LEVELS.map((level, index) => {
          const result = campaign.results[level.id];
          const complete = campaign.completed.includes(level.id);
          const max = index === 0 ? TUTORIAL_STEPS.length : inspectionContent(level.id).travelers.length * 15;
          const objectives = result?.objectives.map(objective =>
            index === 0 ? TUTORIAL_STEPS.find(step => step.id === objective)?.concept ?? objective : objective);
          return `<details class="campaign-level">
            <summary><img src="${art(icons[index])}" alt="" width="64" height="64">
              <span>${labels[index]}</span><span class="campaign-status"><span aria-hidden="true">${complete ? '✓' : '○'}</span>
              ${complete ? 'Concluído' : result ? 'Interrompido' : 'Ainda não iniciado'}</span></summary>
            <p>${index === 0 ? `${objectives?.length ?? 0}/${max} tarefas concluídas`
              : `${result?.points ?? 0}/${max} pontos · ${result?.pending ?? max / 15} pendentes`}</p>
            ${objectives?.length ? `<p class="small">Objetivos SQL: ${escape(objectives.join(' · '))}</p>` : ''}
          </details>`;
        }).join('')}</div>
        <p class="small muted">${totals.points}/${totals.maxPoints} pontos nos vereditos · Progresso salvo neste navegador</p>
        <div class="actions">
          <button class="primary" data-action="levels">Continuar →</button>
          <button class="text-button" data-action="reset-campaign">Reiniciar campanha</button>
        </div>
      </section>
    </div>
  </main>`;
}
