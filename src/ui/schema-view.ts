import { TABLES } from '../content/schema';

export type SchemaView = 'list' | 'graph';

function schemaList(): string {
  return TABLES.map(table => `<details data-keep-open id="schema-table-${table.name}">
    <summary><code>${table.name}</code></summary>
    <p class="schema-fields">${table.columns.map(([name, type]) => `<code>${name} <span class="muted">${type}</span></code>`).join('')}</p>
    ${table.travelerReference ? '<p class="small muted"><code>viajante_id</code> referencia <code>viajantes.id</code>.</p>' : ''}
  </details>`).join('');
}

function schemaGraph(): string {
  const width = 704;
  const height = 586;
  const cardWidth = 190;
  const titleHeight = 38;
  const rowHeight = 24;
  const positions: Record<string, [number, number]> = {
    documentos: [12, 12], vistos: [12, 207], analises_biologicas: [12, 402],
    viajantes: [257, 207], restricoes: [257, 402],
    exames: [502, 12], viagens: [502, 207], vereditos: [502, 402],
  };
  const [centerX, centerY] = positions.viajantes;
  const idY = centerY + titleHeight + rowHeight / 2;
  const paths = TABLES.filter(table => table.travelerReference).map(table => {
    const [x, y] = positions[table.name];
    const left = x < centerX;
    const fromX = left ? x + cardWidth : x;
    const toX = left ? centerX : centerX + cardWidth;
    const fromY = y + titleHeight + rowHeight * 1.5;
    const bendX = (fromX + toX) / 2;
    return `<path d="M ${fromX} ${fromY} C ${bendX} ${fromY}, ${bendX} ${idY}, ${toX} ${idY}" marker-end="url(#schema-arrow)"/>`;
  }).join('');
  return `<p class="small muted" id="schema-legend">PK = chave primária · FK = chave estrangeira. As setas apontam para a coluna referenciada. Em painéis estreitos, use a rolagem para ver o grafo inteiro.</p>
    <div class="schema-viewport" tabindex="0" id="schema-viewport" role="region" aria-label="Grafo de tabelas com rolagem" aria-describedby="schema-legend">
      <div class="schema-canvas" style="--graph-width:${width}px;--graph-height:${height}px;--card-width:${cardWidth}px;--card-title:${titleHeight}px;--field-height:${rowHeight}px">
        <svg class="schema-links" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false">
          <defs><marker id="schema-arrow" markerWidth="7" markerHeight="7" refX="7" refY="3.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L7 3.5 L0 7 Z"/></marker></defs>
          ${paths}
        </svg>
        ${TABLES.map(table => {
          const [x, y] = positions[table.name];
          return `<article class="schema-node" style="left:${x}px;top:${y}px">
            <h3>${table.name}</h3>
            <ul>${table.columns.map(([name, type]) => `<li>
              <code>${name}</code><span class="schema-type">${type}</span>
              ${name === 'id' ? '<abbr title="Chave primária">PK</abbr>' : name === 'viajante_id' && table.travelerReference
                ? '<abbr title="Chave estrangeira"><span class="sr-only">Referencia viajantes.id</span>FK</abbr>' : ''}
            </li>`).join('')}</ul>
          </article>`;
        }).join('')}
      </div>
    </div>`;
}

export function schemaReference(view: SchemaView, training: boolean): string {
  return `<section class="schema-panel" aria-labelledby="schema-title">
    <h2 id="schema-title">Esquema de referência</h2>
    ${training ? '<p class="small muted">No treinamento, você cria apenas a tabela viajantes. As demais fazem parte dos próximos turnos.</p>' : ''}
    <div class="schema-switch" role="group" aria-label="Visualização do esquema">
      <button id="schema-list" data-action="schema-view" data-view="list" aria-pressed="${view === 'list'}">Lista</button>
      <button id="schema-graph" data-action="schema-view" data-view="graph" aria-pressed="${view === 'graph'}">Grafo</button>
    </div>
    ${view === 'graph' ? schemaGraph() : schemaList()}
  </section>`;
}
