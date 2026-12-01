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

interface Bounds { left: number; top: number; right: number; bottom: number }
const initialBounds: Bounds = { left: 0, top: 0, right: graph.width, bottom: graph.height };

export function expandGraphBounds(bounds: Bounds, area: Bounds): Bounds {
  return {
    left: Math.min(bounds.left, Math.floor(area.left)),
    top: Math.min(bounds.top, Math.floor(area.top)),
    right: Math.max(bounds.right, Math.ceil(area.right)),
    bottom: Math.max(bounds.bottom, Math.ceil(area.bottom)),
  };
}

function edgeScroll(pixel: number, size: number): number {
  const threshold = Math.min(36, size / 3);
  if (pixel < threshold) return -clamp((threshold - pixel) / 2, 0, 18);
  if (pixel > size - threshold) return clamp((pixel - size + threshold) / 2, 0, 18);
  return 0;
}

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
  private bounds = initialBounds;

  mount(viewport: HTMLElement): void {
    const stage = viewport.querySelector<HTMLElement>('.schema-stage')!;
    const canvas = viewport.querySelector<HTMLElement>('.schema-canvas')!;
    const links = canvas.querySelector<SVGSVGElement>('.schema-links')!;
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
        node.style.left = `${x - this.bounds.left}px`;
        node.style.top = `${y - this.bounds.top}px`;
      }
      for (const [name, path] of paths) path.setAttribute('d', graphLink(name, this.positions));
    };
    const drawZoom = () => {
      const { left, top, right, bottom } = this.bounds;
      const width = right - left;
      const height = bottom - top;
      stage.style.width = `${Math.ceil(width * this.scale)}px`;
      stage.style.height = `${Math.ceil(height * this.scale)}px`;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      links.setAttribute('viewBox', `${left} ${top} ${width} ${height}`);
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
    const move = (name: string, x: number, y: number, panX = 0, panY = 0) => {
      const padding = 28;
      const previous = this.bounds;
      const scrollX = viewport.scrollLeft + panX;
      const scrollY = viewport.scrollTop + panY;
      this.positions[name] = [x, y];
      this.bounds = expandGraphBounds(previous, {
        left: x - padding, top: y - padding,
        right: x + graph.cardWidth + padding, bottom: y + nodes.get(name)!.offsetHeight + padding,
      });
      if (panX || panY) {
        this.bounds = expandGraphBounds(this.bounds, {
          left: previous.left + scrollX / this.scale, top: previous.top + scrollY / this.scale,
          right: previous.left + (scrollX + viewport.clientWidth) / this.scale,
          bottom: previous.top + (scrollY + viewport.clientHeight) / this.scale,
        });
      }
      drawZoom();
      draw();
      viewport.scrollTo(
        scrollX + (previous.left - this.bounds.left) * this.scale,
        scrollY + (previous.top - this.bounds.top) * this.scale,
      );
    };

    controls.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('[data-zoom]');
      if (!button) return;
      if (button.dataset.zoom === 'reset') {
        this.positions = { ...initialPositions };
        this.scale = 1;
        this.bounds = initialBounds;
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
      let drag: { pointer: number; offsetX: number; offsetY: number; clientX: number; clientY: number } | null = null;
      let frame = 0;
      const dragTo = (panX = 0, panY = 0) => {
        if (!drag) return;
        const rect = canvas.getBoundingClientRect();
        move(name,
          this.bounds.left + (drag.clientX - rect.left + panX) / this.scale - drag.offsetX,
          this.bounds.top + (drag.clientY - rect.top + panY) / this.scale - drag.offsetY,
          panX, panY);
      };
      const scrollAtEdge = () => {
        frame = 0;
        if (!drag || !viewport.isConnected) return;
        const rect = viewport.getBoundingClientRect();
        const dx = edgeScroll(drag.clientX - rect.left - viewport.clientLeft, viewport.clientWidth);
        const dy = edgeScroll(drag.clientY - rect.top - viewport.clientTop, viewport.clientHeight);
        if (!dx && !dy) return;
        dragTo(dx, dy);
        frame = requestAnimationFrame(scrollAtEdge);
      };
      handle.addEventListener('pointerdown', event => {
        if (event.button !== 0 || drag) return;
        const [x, y] = this.positions[name];
        const rect = canvas.getBoundingClientRect();
        drag = {
          pointer: event.pointerId, clientX: event.clientX, clientY: event.clientY,
          offsetX: this.bounds.left + (event.clientX - rect.left) / this.scale - x,
          offsetY: this.bounds.top + (event.clientY - rect.top) / this.scale - y,
        };
        handle.setPointerCapture(event.pointerId);
        node.classList.add('is-dragging');
      });
      handle.addEventListener('pointermove', event => {
        if (drag?.pointer !== event.pointerId) return;
        drag.clientX = event.clientX;
        drag.clientY = event.clientY;
        dragTo();
        if (!frame) frame = requestAnimationFrame(scrollAtEdge);
      });
      handle.addEventListener('lostpointercapture', () => {
        drag = null;
        cancelAnimationFrame(frame);
        frame = 0;
        node.classList.remove('is-dragging');
      });
      handle.addEventListener('keydown', event => {
        const delta = arrows[event.key];
        if (!delta || !event.key.startsWith('Arrow')) return;
        event.preventDefault();
        const [x, y] = this.positions[name];
        move(name, x + delta[0] * 12, y + delta[1] * 12);
        handle.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    }
    draw();
    drawZoom();
  }
}
