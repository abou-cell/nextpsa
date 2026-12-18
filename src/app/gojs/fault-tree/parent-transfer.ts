import * as go from 'gojs';
import type { FaultTreeModel } from '../../core/models/psa.models';

/** A view-only part keeps the return marker out of the tree layout, model and clipboard. */
export function parentTransfer(
  parents: readonly FaultTreeModel[],
  jump: (mode: 'first' | 'choose') => void
): go.Part {
  const $ = go.GraphObject.make;
  const red = '#dc2626';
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
      geometryString: 'M0 52 L38 52 L38 36 M19 36 L38 4 L57 36 Z',
      strokeCap: 'square',
      stroke: red, strokeWidth: 2.5, strokeJoin: 'round', fill: null
    }),
    $(go.TextBlock, id, {
      position: new go.Point(67, 6), font: 'bold 14px Inter, sans-serif', stroke: red
    }),
    $(go.TextBlock, parents.length > 1 ? `+${parents.length - 1}  ▾` : '', {
      position: new go.Point(67, 27), font: '600 11px Inter, sans-serif', stroke: '#2563eb',
      visible: parents.length > 1, background: 'transparent',
      click: (event: go.InputEvent) => {
        event.handled = true;
        if (event.left) jump('choose');
      }
    })
  );
}
