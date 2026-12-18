import type { FaultTreeModel, FaultTreeNodeData } from './psa.models';

/** A transfer references a tree record. Its occurrence key is local to the diagram. */
export class FaultTreeTransfers {
  readonly parents: FaultTreeModel[];
  readonly destinations: FaultTreeModel[];
  private readonly byId = new Map<string, FaultTreeModel>();
  private readonly byTopGate = new Map<string, FaultTreeModel>();

  constructor(trees: readonly FaultTreeModel[], current: FaultTreeModel) {
    for (const tree of trees) {
      if (!tree.nodes.some(node => node.category === 'TOP_EVENT' && node.id === tree.topGateId)) continue;
      this.byId.set(tree.id, tree);
      this.byTopGate.set(tree.topGateId, tree);
    }

    // Visit trees in browser order. Several occurrences on one page count as one parent.
    const incoming = new Map<string, Set<FaultTreeModel>>();
    for (const tree of this.byId.values()) {
      if (!tree.nodes.some(node => node.category === 'TRANSFER')) continue;
      const connected = connectedKeys(tree);
      for (const node of tree.nodes) {
        if (node.category !== 'TRANSFER' || !connected.has(node.key)) continue;
        const target = this.resolve(node);
        if (!target || tree === target) continue;
        const parents = incoming.get(target.id) ?? new Set<FaultTreeModel>();
        parents.add(tree);
        incoming.set(target.id, parents);
      }
    }
    this.parents = [...(incoming.get(current.id) ?? [])];

    // Targeting an ancestor would create a circular transfer, even several pages up.
    const blocked = new Set([current.id]);
    for (const id of blocked) {
      for (const parent of incoming.get(id) ?? []) blocked.add(parent.id);
    }
    this.destinations = trees.filter(tree => this.byId.has(tree.id) && !blocked.has(tree.id));
  }

  canAttach(node: FaultTreeNodeData): boolean {
    if (node.category !== 'TRANSFER') return true;
    const target = this.resolve(node);
    return !!target && this.destinations.includes(target);
  }

  resolve(node: FaultTreeNodeData): FaultTreeModel | undefined {
    if (node.category !== 'TRANSFER') return undefined;
    return this.byId.get(node.id) ?? this.byTopGate.get(node.id);
  }
}

/** Free symbols and detached branches do not make a tree a logical parent. */
function connectedKeys(tree: FaultTreeModel): Set<string> {
  const root = tree.nodes.find(node => node.category === 'TOP_EVENT' && node.id === tree.topGateId);
  if (!root) return new Set();
  const children = new Map<string, string[]>();
  for (const link of tree.links) {
    const keys = children.get(link.from) ?? [];
    keys.push(link.to);
    children.set(link.from, keys);
  }
  const connected = new Set([root.key]);
  for (const key of connected) {
    for (const child of children.get(key) ?? []) connected.add(child);
  }
  return connected;
}
