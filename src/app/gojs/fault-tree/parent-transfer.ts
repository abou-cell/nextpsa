import * as go from 'gojs';
import type { FaultTreeModel } from '../../core/models/psa.models';
import { FT_BRANCH_LINE, FT_RECORD_TEXT, transferSymbol } from './fault-tree-symbols';

/** A view-only part keeps the return marker out of the tree layout, model and clipboard. */
export function parentTransfer(
  parents: readonly FaultTreeModel[],
  jump: (mode: 'first' | 'choose') => void
): go.Part {
  const $ = go.GraphObject.make;
  const id = parents[0].id;
  return $(go.Part, 'Position', {
      name: 'PARENT_TRANSFER',
      layerName: 'Foreground',
      isLayoutPositioned: false,
      selectable: false, movable: false, copyable: false, deletable: false,
      cursor: 'pointer',
      background: 'transparent',
      click: (event: go.InputEvent) => {
        event.handled = true;
        if (event.left && event.clickCount === 1) jump('first');
      },
      contextMenu: $('ContextMenu',
        $('ContextMenuButton', { click: () => jump('choose') },
          $(go.TextBlock, 'Jump', { width: 112, margin: new go.Margin(5, 8), font: '12px Inter, sans-serif' }))
      ),
      toolTip: $('ToolTip', $(go.TextBlock,
        parents.length > 1 ? `Open ${id} · Right-click → Jump to choose a parent` : `Open parent tree ${id}`,
        { margin: 5, font: '11px Inter, sans-serif' }))
    },
    $(go.Shape, {
      ...FT_BRANCH_LINE,
      geometryString: 'M0 52 L38 52 L38 36',
      strokeCap: 'square',
      fill: null
    }),
    transferSymbol().set({ position: new go.Point(25, 10) }),
    $(go.TextBlock, id, {
      ...FT_RECORD_TEXT,
      position: new go.Point(60, parents.length > 1 ? 10 : 17)
    }),
    $(go.TextBlock, parents.length > 1 ? `+${parents.length - 1}  ▾` : '', {
      ...FT_RECORD_TEXT,
      position: new go.Point(60, 25),
      visible: parents.length > 1, background: 'transparent',
      click: (event: go.InputEvent) => {
        event.handled = true;
        if (event.left) jump('choose');
      }
    })
  );
}
