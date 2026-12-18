import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FaultTreeTransfers } from '../src/app/core/models/fault-tree-transfers.ts';

function tree(id, ...targets) {
  const root = { key: 'root', category: 'TOP_EVENT', id: 'TOP-' + id };
  const nodes = targets.map((target, index) => ({
    key: 'occurrence-' + index, category: 'TRANSFER', id: target
  }));
  return {
    id, topGateId: root.id, nodes: [root, ...nodes],
    links: nodes.map(node => ({ from: root.key, to: node.key }))
  };
}

test('resolves a transfer by tree or top gate ID independently of the occurrence key', () => {
  const parent = tree('PTR-LOPC', 'XFR-AUX', 'TOP-XFR-AUX');
  const child = tree('XFR-AUX');
  const graph = new FaultTreeTransfers([parent, child], parent);
  assert.equal(graph.resolve(parent.nodes[1]), child);
  assert.equal(graph.resolve(parent.nodes[2]), child);
  assert.equal(graph.resolve(child.nodes[0]), undefined);
  assert.deepEqual(graph.parents, []);
});

test('direct parents are unique and follow table order, including beyond the first three rows', () => {
  const a = tree('PTR-LOPC', 'XFR-AUX', 'XFR-AUX');
  const b = tree('MAKEUP-FT', 'XFR-AUX');
  const child = tree('XFR-AUX');
  const other = tree('OTHER', a.id);
  const graph = new FaultTreeTransfers([a, child, other, b], child);
  assert.deepEqual(graph.parents, [a, b]);
  assert.deepEqual(new FaultTreeTransfers([b, a, child], child).parents, [b, a]);
});

test('only connected transfers count, including those beneath an intermediate gate', () => {
  const a = tree('A', 'B');
  const b = tree('B');
  a.nodes.push({ key: 'gate', category: 'GATE', id: 'G' });
  a.links[0].from = 'gate';
  assert.deepEqual(new FaultTreeTransfers([a, b], b).parents, []);
  a.links.push({ from: 'root', to: 'gate' });
  assert.deepEqual(new FaultTreeTransfers([a, b], b).parents, [a]);
  a.nodes[1].id = 'missing';
  const after = new FaultTreeTransfers([a, b], b);
  assert.deepEqual(after.parents, []);
  assert.equal(after.resolve(a.nodes[1]), undefined);
});

test('blocks self and all ancestors, excludes pages without a valid top gate', () => {
  const a = tree('A', 'B');
  const b = tree('B', 'C');
  const c = tree('C');
  const d = tree('D');
  const empty = { ...tree('empty'), nodes: [] };
  const graph = new FaultTreeTransfers([a, b, c, d, empty], c);
  assert.deepEqual(graph.parents, [b]);
  assert.deepEqual(graph.destinations, [d]);
});

test('traversal terminates even when imported data already contains a cycle', () => {
  const a = tree('A', 'B');
  const b = tree('B', 'A');
  a.links.push({ from: 'root', to: 'root' });
  const graph = new FaultTreeTransfers([a, b], a);
  assert.deepEqual(graph.destinations, []);
});

test('rechecks a detached transfer when the destination becomes an ancestor', () => {
  const a = tree('A', 'B');
  a.links = [];
  const b = tree('B');
  const transfer = a.nodes[1];
  assert.ok(new FaultTreeTransfers([a, b], a).canAttach(transfer));
  const parent = tree('B', 'A');
  const graph = new FaultTreeTransfers([a, parent], a);
  assert.equal(graph.canAttach(transfer), false);
  assert.ok(graph.canAttach(a.nodes[0]));
});
