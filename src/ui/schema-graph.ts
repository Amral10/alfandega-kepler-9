import { TABLES } from '../content/schema';

export const graph = { width: 704, height: 598, cardWidth: 190, titleHeight: 38, rowHeight: 24 };

const initialPositions: Record<string, readonly [number, number]> = {
  documentos: [12, 12], vistos: [12, 207], analises_biologicas: [12, 402],
  viajantes: [257, 207], restricoes: [257, 402],
  exames: [502, 12], viagens: [502, 207], vereditos: [502, 402],
};
const relations = TABLES.filter(table => table.travelerReference).map(table => table.name);
const arrows: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1],
};
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function graphLink(name: string, positions = initialPositions): string {
  const [x, y] = positions[name];
  const [centerX, centerY] = positions.viajantes;
  const left = x < centerX;
  const fromX = left ? x + graph.cardWidth : x;
  const toX = left ? centerX : centerX + graph.cardWidth;
  const fromY = y + graph.titleHeight + graph.rowHeight * 1.5;
  const toY = centerY + graph.titleHeight + graph.rowHeight / 2;
  const bendX = (fromX + toX) / 2;
  return `M ${fromX} ${fromY} C ${bendX} ${fromY}, ${bendX} ${toY}, ${toX} ${toY}`;
}

export class SchemaGraph {
  private positions = { ...initialPositions };
  private scale = 1;

  mount(viewport: HTMLElement): void {
    const stage = viewport.querySelector<HTMLElement>('.schema-stage')!;
    const canvas = viewport.querySelector<HTMLElement>('.schema-canvas')!;
    const controls = viewport.parentElement!.querySelector<HTMLElement>('.graph-controls')!;
    const indicator = controls.querySelector<HTMLOutputElement>('output')!;
    const zoomOut = controls.querySelector<HTMLButtonElement>('[data-zoom="out"]')!;
    const zoomIn = controls.querySelector<HTMLButtonElement>('[data-zoom="in"]')!;
    const nodes = new Map(TABLES.map(table => [
      table.name, canvas.querySelector<HTMLElement>(`[data-table="${table.name}"]`)!,
    ]));
    const paths = relations.map(name => [name, canvas.querySelector<SVGPathElement>(`[data-link="${name}"]`)!] as const);

    const draw = () => {
      for (const [name, node] of nodes) {
        const [x, y] = this.positions[name];
        node.style.left = `${x}px`;
        node.style.top = `${y}px`;
      }
      for (const [name, path] of paths) path.setAttribute('d', graphLink(name, this.positions));
    };
    const drawZoom = () => {
      stage.style.width = `${Math.ceil(graph.width * this.scale)}px`;
      stage.style.height = `${Math.ceil(graph.height * this.scale)}px`;
      canvas.style.transform = `scale(${this.scale})`;
      indicator.value = `${Math.round(this.scale * 100)}%`;
      zoomOut.disabled = this.scale === 0.5;
      zoomIn.disabled = this.scale === 2;
    };
    const zoom = (direction: number, x: number, y: number) => {
      const previous = this.scale;
      this.scale = clamp(Math.round((previous + direction * 0.1) * 10) / 10, 0.5, 2);
      const ratio = this.scale / previous;
      const left = (viewport.scrollLeft + x) * ratio - x;
      const top = (viewport.scrollTop + y) * ratio - y;
      drawZoom();
      viewport.scrollTo(left, top);
    };
    const move = (name: string, x: number, y: number) => {
      const height = nodes.get(name)!.offsetHeight;
      this.positions[name] = [
        clamp(x, 0, graph.width - graph.cardWidth),
        clamp(y, 0, graph.height - height),
      ];
      draw();
    };

    controls.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('[data-zoom]');
      if (!button) return;
      if (button.dataset.zoom === 'reset') {
        this.positions = { ...initialPositions };
        this.scale = 1;
        draw();
        drawZoom();
        viewport.scrollTo(0, 0);
      } else {
        zoom(button === zoomIn ? 1 : -1, viewport.clientWidth / 2, viewport.clientHeight / 2);
      }
    });
    viewport.addEventListener('wheel', event => {
      if (!(event.ctrlKey || event.metaKey) || !event.deltaY) return;
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      zoom(event.deltaY < 0 ? 1 : -1, event.clientX - rect.left, event.clientY - rect.top);
    }, { passive: false });

    for (const [name, node] of nodes) {
      const handle = node.querySelector<HTMLButtonElement>('button')!;
      let drag: { pointer: number; x: number; y: number } | null = null;
      handle.addEventListener('pointerdown', event => {
        if (event.button !== 0 || drag) return;
        const [x, y] = this.positions[name];
        const rect = canvas.getBoundingClientRect();
        drag = { pointer: event.pointerId, x: (event.clientX - rect.left) / this.scale - x, y: (event.clientY - rect.top) / this.scale - y };
        handle.setPointerCapture(event.pointerId);
        node.classList.add('is-dragging');
      });
      handle.addEventListener('pointermove', event => {
        if (drag?.pointer !== event.pointerId) return;
        const rect = canvas.getBoundingClientRect();
        move(name, (event.clientX - rect.left) / this.scale - drag.x, (event.clientY - rect.top) / this.scale - drag.y);
      });
      handle.addEventListener('lostpointercapture', () => {
        drag = null;
        node.classList.remove('is-dragging');
      });
      handle.addEventListener('keydown', event => {
        const delta = arrows[event.key];
        if (!delta || !event.key.startsWith('Arrow')) return;
        event.preventDefault();
        const [x, y] = this.positions[name];
        move(name, x + delta[0] * 12, y + delta[1] * 12);
      });
    }
    draw();
    drawZoom();
  }
}
