import { presentTraveler } from '../content/traveler-presentation';
import { NOTE_MAX_LENGTH } from '../game/persistence';
import type { Traveler } from '../game/types';
import type { PresentedDocuments } from '../sql/protocol';
import { escape } from './html';
import { art } from './scenes';
import type { ViewModel } from './view';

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
  return `<section class="counter-documents" aria-labelledby="counter-title">
    <h2 id="counter-title">Documentos no balcão</h2>
    <p class="small muted">Confira as cópias apresentadas e compare com os registros oficiais no terminal.</p>
    <div class="counter-papers">
      ${paper(travelerId, 'identity', 'Passaporte', identity && [
        ['Número', identity.number], ['Nome no documento', identity.name], ['Validade', identity.expires],
      ])}
      ${paper(travelerId, 'visa', 'Visto', visa && [['Destino autorizado', visa.destination], ['Validade', visa.expires]])}
    </div>
  </section>`;
}

export function notebook(vm: ViewModel, travelers: readonly Traveler[], current?: Traveler): string {
  const selected = travelers.find(entry => entry.id === vm.noteTraveler) ?? current;
  return `<section class="notebook" aria-labelledby="notebook-title">
    <h2 id="notebook-title">Caderno do fiscal</h2>
    ${selected ? `<label for="note-traveler">Viajante</label>
    <select id="note-traveler">${travelers.map(traveler => `<option value="${traveler.id}" ${traveler.id === selected.id ? 'selected' : ''}>${escape(traveler.nome)} · #${traveler.id}</option>`).join('')}</select>
    <label for="note-editor">Anotações</label>
    <textarea id="note-editor" data-traveler-id="${selected.id}" maxlength="${NOTE_MAX_LENGTH}"
      placeholder="Registre o que precisa conferir neste caso" aria-describedby="note-storage">
${escape(vm.notes?.[selected.id] ?? '')}</textarea>
    <p class="small muted" id="note-storage">As anotações são salvas com o turno neste navegador.</p>` : ''}
  </section>`;
}
