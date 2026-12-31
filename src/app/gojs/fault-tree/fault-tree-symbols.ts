import * as go from 'gojs';
import { GateType } from '../../core/models/psa.models';

const ink = '#111111';
export const FT_RECORD_TEXT = { font: '10px Inter, "Segoe UI", sans-serif', stroke: ink };
export const FT_BRANCH_LINE = { stroke: ink, strokeWidth: 1.05 };

/**
 * Vector equivalents of the RiskSpectrum fault-tree symbol family.
 *
 * The editor scales each symmetric path to the gate's display size.
 * The GoJS editor renders connection ports separately, so the geometry itself
 * remains dedicated to the RiskSpectrum visual convention.
 */
const AND_GEOMETRY =
  'F M8 34 L8 18 Q8 6 20 6 L40 6 Q52 6 52 18 L52 34 Z';

const OR_GEOMETRY =
  'F M6 34 Q12 18 28 8 Q44 18 50 34 Q28 28 6 34 Z';

// The palette and diagram share the same outline. Keep the two inner edges
// separate so a color tag never fills the gap under the concave base.
export const XOR_PATH =
  'M4 24 C4 13 8 6 16 4 C24 6 28 13 28 24 Q16 16 4 24 Z ' +
  'M4 24 L16 4 M16 4 L28 24';

export function gateGeometry(type: GateType | undefined): string {
  switch (type) {
    case 'AND':
    case 'NAND':
      return AND_GEOMETRY;
    case 'OR':
    case 'NOR':
      return OR_GEOMETRY;
    case 'XOR':
      return 'F ' + XOR_PATH;
    default:
      return OR_GEOMETRY;
  }
}

export function isKofNGate(type: GateType | undefined): boolean {
  return type === 'KOFN';
}

export function hasOutputNegationBubble(type: GateType | undefined): boolean {
  return type === 'NAND' || type === 'NOR';
}

export function gateCaption(type: GateType | undefined, k?: number): string {
  if (type === 'KOFN') return k ? `${k}/N` : 'K/N';
  return type ?? 'UNDEFINED';
}

/** House Event: closed, symmetric house / pentagon. */
export const HOUSE_EVENT_GEOMETRY =
  'F M22 0 L42 15 L42 38 L2 38 L2 15 Z';

/** Transfer: closed, symmetric triangle. */
export const TRANSFER_GEOMETRY =
  'F M22 0 L42 38 L2 38 Z';

/** Both directions of a transfer use the same symbol at the diagram's scale. */
export function transferSymbol(): go.Shape {
  return new go.Shape({
    geometryString: TRANSFER_GEOMETRY,
    desiredSize: new go.Size(26, 26),
    stretch: go.Stretch.Fill,
    fill: '#ffffff',
    stroke: ink,
    strokeWidth: 1.2
  });
}
