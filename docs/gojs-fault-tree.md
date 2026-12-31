# GoJS Fault Tree implementation

## Goal

The diagram must be recognisable as a PSA fault tree, not a generic flowchart.

## Mapping

- `TOP_EVENT`: top gate record + title block
- `GATE`: OR / AND / K/N / NOR / NAND / XOR
- `BASIC_EVENT`: circle symbol
- `HOUSE_EVENT`: house/pentagon symbol
- `TRANSFER`: transfer triangle
- `EXCHANGE_EVENT`: exchange marker
- NOT is an input/link property, not a standalone node

## Angular boundary

`FaultTreeEditorComponent` owns the GoJS `Diagram`. Its Angular child
`FaultTreePaletteComponent` renders ten SVG buttons and reports the chosen
symbol or the pointer coordinates of a drop. The editor emits these events
to the feature page.

- selected record changed
- record double-clicked
- model changed

The Angular feature page owns record dialogs, data persistence and validation.

## Symbol palette

Select a gate and click a symbol, or use Tab and Enter or Space. The gate
stays selected for repeated insertions. Dragging a symbol onto the canvas
uses the full GoJS record bounds for snapping, even at a different zoom.
Press Escape during a drag or release outside the canvas to cancel it.

The palette draws symbols at their display size so inversion bubbles and
the voting threshold stay legible. The XOR button and GoJS gate share one
outline with two inner diagonals and a single concave base. The outgoing
branch starts at the midpoint of that base.

## Transactions

All editing operations must use GoJS transactions. Angular repositories are updated from committed diagram changes rather than rebuilding the diagram on every signal update.

## First vertical slice

1. Open `PTR-LOPC`
2. click `G-AC-FAIL`
3. properties update
4. double click gate
5. open Gate Record
6. list recursively related Basic Events
7. double click `DG1-FS`
8. open Basic Event record
9. edit and save
10. repository version increments

## Transfers between fault trees

Select a gate, click the triangle in the symbol palette and choose the child tree.
Dropping the triangle on a gate opens the same picker. **Change node Event...**
retargets an existing occurrence while keeping its input link. These changes
use the same in-memory project as the other FT edits and last until reload.

Double-click the transfer box or symbol to open the child in the active workspace.
The triangle next to the top gate returns to the first direct parent in project
table order. Right-click that triangle or the top gate and choose **Jump** to
select another parent. A single parent opens immediately. The return marker is
a GoJS Part with no model node, port or logical input.

To test shared use, add a transfer from `MAKEUP-FT` to `XFR-AUX`, then open it.
The first parent should be `PTR-LOPC`. **Jump** should also offer `MAKEUP-FT`.
Removing that transfer should leave only `PTR-LOPC`.

Run the graph tests with `node --test tests/fault-tree-transfers.test.mjs`.
