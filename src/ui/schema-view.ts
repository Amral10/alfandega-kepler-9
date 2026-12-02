import { TABLES } from '../content/schema';
import { graph, graphLink } from './schema-graph';

export type SchemaView = 'list' | 'graph';

function schemaList(): string {
  return TABLES.map(table => `<details data-keep-open id="schema-table-${table.name}">
    <summary><code>${table.name}</code></summary>
    <p class="schema-fields">${table.columns.map(([name, type]) => `<code>${name} <span class="muted">${type}</span></code>`).join('')}</p>
    ${table.travelerReference ? '<p class="small muted"><code>viajante_id</code> referencia <code>viajantes.id</code>.</p>' : ''}
  </details>`).join('');
}

function schemaGraph(): string {
  const { width, height, cardWidth, titleHeight, rowHeight } = graph;
  const paths = TABLES.filter(table => table.travelerReference).map(({ name }) =>
    `<path data-link="${name}" d="${graphLink(name)}" marker-end="url(#schema-arrow)"/>`).join('');
  return `<p class="small muted" id="schema-legend">Arraste pelo nome da tabela. Segure perto de uma borda para continuar movendo. Pelo teclado, selecione o nome e use as setas. Para ampliar ou reduzir, use + e − ou Ctrl / ⌘ com a roda do mouse. PK = chave primária · FK = chave estrangeira.</p>
    <div class="graph-controls" role="group" aria-label="Controles do grafo">
      <button type="button" data-zoom="out" aria-label="Diminuir zoom">−</button>
      <output aria-label="Zoom atual">100%</output>
      <button type="button" data-zoom="in" aria-label="Aumentar zoom">+</button>
      <button type="button" data-zoom="reset">Restaurar grafo</button>
    </div>
    <div class="schema-viewport" tabindex="0" id="schema-viewport" role="region" aria-label="Grafo de tabelas com rolagem" aria-describedby="schema-legend">
      <div class="schema-stage">
        <div class="schema-canvas" style="--graph-width:${width}px;--graph-height:${height}px;--card-width:${cardWidth}px;--card-title:${titleHeight}px;--field-height:${rowHeight}px">
          <svg class="schema-links" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false">
            <defs><marker id="schema-arrow" markerWidth="7" markerHeight="7" refX="7" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L7 3.5 L0 7 Z"/></marker></defs>
            ${paths}
          </svg>
          ${TABLES.map(table => `<article class="schema-node" data-table="${table.name}">
              <h3><button type="button" id="graph-table-${table.name}" aria-label="Mover tabela ${table.name}" aria-describedby="schema-legend">${table.name}</button></h3>
              <ul>${table.columns.map(([name, type]) => `<li>
                <code>${name}</code><span class="schema-type">${type}</span>
                ${name === 'id' ? '<abbr title="Chave primária">PK</abbr>' : name === 'viajante_id' && table.travelerReference
                  ? '<abbr title="Chave estrangeira"><span class="sr-only">Referencia viajantes.id</span>FK</abbr>' : ''}
              </li>`).join('')}</ul>
            </article>`).join('')}
        </div>
      </div>
    </div>`;
}

export function schemaReference(view: SchemaView, training: boolean): string {
  return `<section class="schema-panel" aria-labelledby="schema-title">
    <h2 id="schema-title">Esquema de referência</h2>
    ${training ? `<p class="small muted">No treinamento, você cria apenas a tabela viajantes. As demais tabelas do jogo fazem parte dos próximos turnos.</p>
      <details data-keep-open id="schema-catalog">
        <summary>Catálogo interno <code>sqlite_schema</code></summary>
        <p>O próprio SQLite mantém esta lista de objetos do banco. O catálogo fica fora do esquema das tabelas do jogo.</p>
        <p><code>name</code> é o nome do objeto e <code>type</code> é o seu tipo, como <code>table</code>. Já <code>viajantes.nome</code> guarda o nome da pessoa cadastrada.</p>
      </details>` : ''}
    <div class="schema-switch" role="group" aria-label="Visualização do esquema">
      <button id="schema-list" data-action="schema-view" data-view="list" aria-pressed="${view === 'list'}">Lista</button>
      <button id="schema-graph" data-action="schema-view" data-view="graph" aria-pressed="${view === 'graph'}">Grafo</button>
    </div>
    ${view === 'graph' ? schemaGraph() : schemaList()}
  </section>`;
}
