import { presentTraveler } from '../content/traveler-presentation';
import type { PresentedDocuments } from '../sql/protocol';
import { escape } from './html';
import { art } from './scenes';

export function travelerPortrait(appearance: ReturnType<typeof presentTraveler>): string {
  return `<div class="booth booth-traveler" data-light="${appearance.light}" aria-hidden="true">
    <img src="${art(appearance.portrait)}" alt="" width="320" height="320">
    <img class="booth-accessory" src="${art(`acessorio-${appearance.accessory}`)}" alt="" width="192" height="192">
  </div>`;
}

export function travelerDialogue(id: number, appearance: ReturnType<typeof presentTraveler>): string {
  return `<section class="traveler-dialogue" aria-label="Conversa com o viajante">
    <blockquote>“${escape(appearance.greeting)}”</blockquote>
    <details id="purpose-${id}" data-keep-open name="traveler-dialogue">
      <summary>Motivo da viagem</summary>
      <blockquote>“${escape(appearance.purpose)}”</blockquote>
    </details>
    <details id="route-${id}" data-keep-open name="traveler-dialogue">
      <summary>Sobre o trajeto</summary>
      <blockquote>“${escape(appearance.route)}”</blockquote>
    </details>
  </section>`;
}

function paper(id: number, kind: 'identity' | 'visa', title: string, fields: [string, string][] | undefined): string {
  return `<details id="counter-${kind}-${id}" data-keep-open class="counter-paper">
    <summary>${title}</summary>
    ${fields ? `<dl>${fields.map(([label, value]) => `<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>`
      : '<p>Documento não apresentado.</p>'}
  </details>`;
}

export function counterDocuments({ travelerId, identity, visa }: PresentedDocuments): string {
  return `<section class="counter-papers" aria-label="Documentos apresentados">
      ${paper(travelerId, 'identity', 'Passaporte', identity && [
        ['Número', identity.number], ['Nome no documento', identity.name], ['Validade', identity.expires],
      ])}
      ${paper(travelerId, 'visa', 'Visto', visa && [['Destino autorizado', visa.destination], ['Validade', visa.expires]])}
  </section>`;
}
