import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { FaultTreeNodeData } from '../../core/models/psa.models';
import { gateCaption, hasOutputNegationBubble } from './fault-tree-symbols';

interface PaletteItem {
  label: string;
  path: string;
  node: FaultTreeNodeData;
  divider?: boolean;
}

export interface PaletteDrop {
  node: FaultTreeNodeData;
  clientX: number;
  clientY: number;
}

// Draw at toolbar size. Leave room above inverted gates and below XOR for
// features that merge into the outline when an entire diagram node is scaled.
const symbols: readonly PaletteItem[] = [
  {
    label: 'AND', path: 'M5 24V14Q5 4 15 4H17Q27 4 27 14V24Z',
    node: { key: 'palette-and', category: 'GATE', id: 'AND gate', description: 'All inputs TRUE', gateType: 'AND', state: 'NORMAL', recordType: 'GAT' }
  },
  {
    label: 'OR', path: 'M4 24Q7 11 16 4Q25 11 28 24Q16 19 4 24Z',
    node: { key: 'palette-or', category: 'GATE', id: 'OR gate', description: 'At least one input TRUE', gateType: 'OR', state: 'NORMAL', recordType: 'GAT' }
  },
  {
    label: 'NAND', path: 'M5 24V16Q5 6 15 6H17Q27 6 27 16V24Z',
    node: { key: 'palette-nand', category: 'GATE', id: 'NAND (NOT AND)', description: 'Negated AND', gateType: 'NAND', state: 'NORMAL', recordType: 'GAT' }
  },
  {
    label: 'NOR', path: 'M4 24Q7 13 16 6Q25 13 28 24Q16 19 4 24Z',
    node: { key: 'palette-nor', category: 'GATE', id: 'NOR (NOT OR)', description: 'Negated OR', gateType: 'NOR', state: 'NORMAL', recordType: 'GAT' }
  },
  {
    label: 'XOR', path: 'M5 21Q8 10 16 4Q24 10 27 21Q16 16 5 21Z M4 25Q16 19.5 28 25',
    node: { key: 'palette-xor', category: 'GATE', id: 'XOR gate', description: 'Exactly one input TRUE', gateType: 'XOR', state: 'NORMAL', recordType: 'GAT' }
  },
  {
    label: 'K/N', path: 'M4 5H28V23H4Z',
    node: { key: 'palette-kn', category: 'GATE', id: 'K/N gate', description: 'K out of N inputs', gateType: 'KOFN', k: 2, state: 'NORMAL', recordType: 'GAT' }
  },
  {
    label: 'Basic', path: 'M16 4a10 10 0 1 1 0 20a10 10 0 1 1 0-20Z', divider: true,
    node: { key: 'palette-be', category: 'BASIC_EVENT', id: 'Basic Event', description: 'Root-cause event', symbol: 'CIRCLE', state: 'NORMAL', recordType: 'BEV' }
  },
  {
    label: 'Undev.', path: 'M16 4L29 14L16 24L3 14Z',
    node: { key: 'palette-undeveloped', category: 'BASIC_EVENT', id: 'Undeveloped Event', description: 'Undeveloped fault-tree branch', symbol: 'DIAMOND', state: 'NORMAL', recordType: 'BEV' }
  },
  {
    label: 'House', path: 'M5 24V11L16 4L27 11V24Z',
    node: { key: 'palette-he', category: 'HOUSE_EVENT', id: 'House Event', description: 'TRUE / FALSE logical switch', state: 'FALSE', recordType: 'HEV' }
  },
  {
    label: 'Transfer', path: 'M16 4L28 24H4Z', divider: true,
    node: { key: 'palette-xfr', category: 'TRANSFER', id: 'Transfer', description: 'Link to another fault tree', state: 'NORMAL', recordType: 'FTR' }
  }
];

@Component({
  selector: 'app-fault-tree-palette',
  standalone: true,
  host: {
    '(window:keydown.escape)': 'cancelDrag()',
    '(window:blur)': 'cancelDrag()'
  },
  template: `
    <div class="palette-toolbar">
      <strong>Fault Tree Symbols</strong>
      <div class="symbols" role="group" aria-label="Fault Tree Symbols">
        @for (item of items; track item.node.key) {
          <button type="button" [class.divider]="item.divider"
            [attr.aria-label]="item.node.id" [title]="item.node.id + ' — ' + item.node.description"
            (click)="activate($event, item.node)"
            (pointerdown)="press($event)" (pointermove)="move($event, item)"
            (pointerup)="release($event)" (lostpointercapture)="cancelDrag()">
            <span class="symbol" [class.dragging]="dragged === item"
              [style.transform]="dragged === item ? offset : null">
              <svg viewBox="0 0 32 28" aria-hidden="true" focusable="false">
                <path [attr.d]="item.path" />
                @if (inverted(item.node.gateType)) {
                  <circle cx="16" cy="3.5" r="2.5" />
                }
                @if (item.node.gateType === 'KOFN') {
                  <text x="16" y="14" text-anchor="middle" dominant-baseline="central">{{ caption(item.node.gateType, item.node.k) }}</text>
                }
              </svg>
              <span>{{ item.label }}</span>
            </span>
          </button>
        }
      </div>
      <span class="hint" role="status" [class.armed]="branchId || parentId">
        @if (branchId) {
          Branch: {{ branchId }} → click a free component
        } @else if (parentId) {
          Parent: {{ parentId }} → click a symbol
        } @else {
          Select a gate, then click a symbol
        }
      </span>
    </div>
  `,
  styleUrl: './fault-tree-palette.component.scss'
})
export class FaultTreePaletteComponent {
  @Input() parentId: string | null = null;
  @Input() branchId: string | null = null;
  @Output() readonly pick = new EventEmitter<FaultTreeNodeData>();
  @Output() readonly place = new EventEmitter<PaletteDrop>();

  readonly items = symbols;
  readonly inverted = hasOutputNegationBubble;
  readonly caption = gateCaption;

  private start?: PointerEvent;
  private suppressClick = false;
  dragged?: PaletteItem;
  offset = '';

  // Capture keeps a drag on the same button across the canvas, including on touch.
  press(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) return;
    (event.currentTarget as HTMLButtonElement).setPointerCapture(event.pointerId);
    this.start = event;
    this.suppressClick = false;
  }

  move(event: PointerEvent, item: PaletteItem): void {
    if (this.start?.pointerId !== event.pointerId) return;
    const dx = event.clientX - this.start.clientX;
    const dy = event.clientY - this.start.clientY;
    if (!this.dragged && Math.hypot(dx, dy) < 5) return;
    this.dragged = item;
    this.suppressClick = true;
    this.offset = `translate(${dx}px, ${dy}px)`;
  }

  release(event: PointerEvent): void {
    if (this.start?.pointerId !== event.pointerId) return;
    const dropped = this.dragged;
    this.start = undefined;
    this.dragged = undefined;
    if (dropped) this.place.emit({ node: dropped.node, clientX: event.clientX, clientY: event.clientY });
  }

  cancelDrag(): void {
    if (this.start) this.suppressClick = true;
    this.start = undefined;
    this.dragged = undefined;
  }

  activate(event: MouseEvent, node: FaultTreeNodeData): void {
    // Pointer capture produces a click after pointerup. Keyboard activation has no pointer.
    if (!this.suppressClick || event.detail === 0) this.pick.emit(node);
  }
}
