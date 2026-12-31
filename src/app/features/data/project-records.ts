import type { BasicEventRecord, FaultTreeModel, FaultTreeNodeData } from '../../core/models/psa.models';
import type { EventTreeModel } from '../event-tree/event-tree.models';

export type Fields = Record<string, string>;
export type Target = { view: string; id: string };
export interface Detail {
  fields: Fields;
  target?: Target;
}
export interface ModelRow extends Target {
  fields: Fields;
  tabs: Record<string, Detail[]>;
}
export type Index = Map<string, Map<string, ModelRow>>;
export interface ProjectSettings {
  mux: Map<string, string[]>;
  formulas: Map<string, string>;
}

export function records(index: Index, view: string): ModelRow[] {
  return Array.from(index.get(view)?.values() ?? []);
}

export function dataPath(target: Target): string[] {
  return ['fault-tree', 'event-tree'].includes(target.view)
    ? ['/model', target.view, target.id] : ['/data', target.view, target.id];
}

const numberFormat = (n: number) => Number.isFinite(n) ? n.toExponential(3).replace('e', 'E') : '';
const state = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const models = ['Undefined', 'Repairable', 'Tested', 'Probability', 'Mission Time', 'Frequency', 'Non-repairable', 'Defined by events'];
const types: Record<string, string> = {
  BASIC_EVENT: 'Basic Event', HOUSE_EVENT: 'House Event', GATE: 'Gate', TOP_EVENT: 'Gate', TRANSFER: 'Gate'
};

/** A projection of the two live workspaces. Links only hold keys, never copies of a target subtree. */
export function projectRecords(
  faults: FaultTreeModel[], events: EventTreeModel[], basics: BasicEventRecord[], settings: ProjectSettings
): Index {
  const index: Index = new Map();
  const all = (view: string) => records(index, view);
  const get = (view: string, id: string) => index.get(view)?.get(id);
  function add(view: string, id: string, description: string, extra: Fields = {}): ModelRow {
    const table = index.get(view) ?? new Map<string, ModelRow>();
    const existing = table.get(id);
    if (existing) return existing;
    const row = { view, id, fields: { ID: id, Description: description, ...extra }, tabs: {} };
    table.set(id, row);
    index.set(view, table);
    return row;
  }

  function link(from: ModelRow, tab: string, to: ModelRow, fields = to.fields): void {
    const list = from.tabs[tab] ??= [];
    if (!list.some(d => d.target?.id === to.id && d.target.view === to.view)) {
      list.push({ target: { view: to.view, id: to.id }, fields });
    }
  }
  function pair(a: ModelRow, tab: string, b: ModelRow, reverse: string, ab?: Fields, ba?: Fields): void {
    link(a, tab, b, ab);
    link(b, reverse, a, ba);
  }
  const note = (row: ModelRow, tab: string, fields: Fields) => (row.tabs[tab] ??= []).push({ fields });
  const memo = (row: ModelRow, text: string) => {
    const m = add('memos', row.id, row.fields['Description'], { Memo: text });
    note(m, 'Memo Text', { Memo: text });
    pair(row, 'Memo', m, 'Reference', { Memo: text }, { Record: row.id, Description: row.fields['Description'] });
  };

  function parameter(code: string, id: string, description: string, value: number, unit = ''): ModelRow {
    return add('parameter-' + code.toLowerCase(), id, description, {
      Mean: numberFormat(value), 'Distribution Type': 'Fixed', Unit: unit, Median: numberFormat(value),
      '5th perc.': numberFormat(value), '95th perc.': numberFormat(value)
    });
  }
  function uses(row: ModelRow, param: ModelRow, type: string, reverse: string): void {
    pair(row, 'Parameter', param, reverse, {
      'Parameter Type': type, Parameter: param.id, Value: param.fields['Mean'], Unit: param.fields['Unit']
    });
  }

  const source = add('attributes', 'MODEL_SOURCE=DEMO', 'Example model');
  const mode = add('failure-modes', 'FS', 'Failure to start');
  const unavailable = add('failure-modes', 'UNAV', 'Unavailable on demand');
  const base = add('systems', 'NPP', 'Example plant');
  const sys = (id: string) => add('systems', id, id === 'PTR' ? 'Spent fuel pool cooling' : id === 'ACP' ? 'AC power supply' : id);
  const group = add('event-groups', 'PTR-EVENTS', 'Pool cooling events');
  note(group, 'Group Specification', { 'Record Type': 'Basic Event', 'ID Filter': 'PTR*' });
  for (const event of basics) {
    const p = event.parameterRefs[0];
    const be = add('basic-events', event.id, event.description, {
      Mean: p ? numberFormat(p.mean) : '', Model: models[event.reliabilityModel], State: state(event.state),
      'Calculation Type': event.reliabilityModel === 5 ? 'F' : 'Q', 'Enabler Type': 'Both', Symbol: state(event.symbol)
    });
    for (const ref of event.parameterRefs) {
      const par = parameter(ref.code, ref.parameterId, event.description, ref.mean, ref.unit);
      uses(be, par, ref.code, 'Basic Event');
    }
    if (event.sequenceMttrId === 'MTTR-20') {
      uses(be, parameter('TR', 'MTTR-20', 'Mean repair time', 20, 'h'), 'Tr', 'Basic Event');
    }
    for (const id of event.attributes) pair(be, 'Attribute', add('attributes', id, id), 'Basic Event');
    if (event.systemId) link(base, 'Sub-System', sys(event.systemId));
    if (event.componentId) {
      const comp = add('components', event.componentId, event.description);
      const failure = event.id.endsWith('-FS') ? mode : unavailable;
      pair(comp, 'Basic Event', be, 'Component', { 'Basic Event': be.id, 'Failure Mode': failure.id });
      link(failure, 'Component', comp);
      if (event.systemId) pair(comp, 'System', sys(event.systemId), 'Component');
    }
    if (event.id.startsWith('PTR')) link(group, 'Basic Event', be);
    if (event.memo) memo(be, event.memo);
    for (const id of event.ccfGroupIds) {
      const ccf = add('ccf-groups', id, id === 'DG-CCF' ? 'Diesel generators' : id, { 'CCF Model': 'Beta factor' });
      pair(be, 'CCF Group', ccf, 'Basic Event');
    }
  }

  const trees = faults.map(t => add('fault-tree', t.id, t.description));
  const byTopGate = new Map(faults.map((tree, i) => [tree.topGateId, trees[i]]));
  const nodeView = (n: FaultTreeNodeData) => {
    if (n.category === 'BASIC_EVENT') return add('basic-events', n.id, n.description, {
      Model: models[n.reliabilityModel ?? 0], State: state(n.state), Symbol: state(n.symbol ?? 'CIRCLE')
    });
    if (n.category === 'HOUSE_EVENT') return add('house-events', n.id, n.description, { State: state(n.state) });
    if (n.category === 'GATE' || n.category === 'TOP_EVENT') return add('gates', n.id, n.description, {
      'Gate Type': n.gateType === 'KOFN' ? 'K/N' : n.gateType ?? '', 'K in K/N': n.k?.toString() ?? '',
      State: state(n.state), 'Calculation Type': 'Q'
    });
    return undefined;
  };
  faults.forEach((ft, i) => {
    const tree = trees[i];
    const byKey = new Map(ft.nodes.map(n => [n.key, n]));
    const systems = new Set<string>();
    for (const n of ft.nodes) {
      const row = nodeView(n);
      if (!row) continue;
      link(row, 'Fault Tree', tree);
      if (row.view === 'basic-events') {
        const system = basics.find(b => b.id === n.id)?.systemId;
        if (system) systems.add(system);
      } else {
        pair(source, types[n.category], row, 'Attribute');
      }
    }
    for (const id of systems) {
      const system = sys(id);
      link(system, 'Fault Tree', tree);
      const top = get('gates', ft.topGateId);
      if (top) link(system, 'Top Gate', top);
    }
    for (const l of ft.links) {
      const parent = byKey.get(l.from), child = byKey.get(l.to);
      if (!parent || !child) continue;
      const gate = get('gates', parent.id);
      const transfer = child.category === 'TRANSFER';
      const target = transfer ? (get('fault-tree', child.id) ?? byTopGate.get(child.id)) : nodeView(child);
      if (!gate || !target) continue;
      link(gate, 'Input', target, {
        Type: types[child.category], 'Input Event': child.id, Transfer: transfer ? 'Yes' : 'No',
        Negated: l.negated || child.negated ? 'Yes' : 'No', Description: child.description
      });
      if (child.category === 'HOUSE_EVENT') link(target, 'Gate', gate);
    }
  });

  // Example records fill categories not yet present in the two editors.
  const test = add('test-procedures', 'DG-START', 'Periodic diesel start test');
  pair(test, 'System', sys('ACP'), 'Test Procedure');
  for (const be of all('basic-events').filter(r => r.id.startsWith('DG'))) link(test, 'Event', be);
  const template = add('template-events', 'PUMP-TEST', 'Periodically tested pump', { Model: 'Tested', 'Enabler Type': 'Both', Symbol: 'Circle' });
  pair(template, 'Attribute', source, 'Template Event');
  uses(template, parameter('TI', 'TI-PUMP', 'Pump test interval', 720, 'h'), 'Ti', 'Template Event');
  uses(template, parameter('TF', 'TF-PUMP', 'Time to first test', 360, 'h'), 'Tf', 'Template Event');
  uses(template, parameter('TM', 'TM-PUMP', 'Pump mission time', 24, 'h'), 'Tm', 'Template Event');
  for (const ccf of all('ccf-groups')) {
    const common = add('ccf-events', ccf.id + '-ALL', ccf.fields['Description'] + ' • common failure', {
      Model: 'Probability', 'CCF Model': ccf.fields['CCF Model'], State: 'Normal', 'Calculation Type': 'Q'
    });
    pair(ccf, 'CCF Event', common, 'CCF Group');
    const beta = parameter('beta', 'B-' + ccf.id, ccf.fields['Description'] + ' beta factor', 0.05);
    uses(ccf, beta, 'Beta', 'CCF Group');
    uses(common, beta, 'Beta', 'CCF Event');
    for (const member of ccf.tabs['Basic Event']) {
      const be = get('basic-events', member.target!.id)!;
      link(common, 'Basic Event', be);
      const parents = be.tabs['Fault Tree'] ?? [];
      const cft = add('ccf-fault-trees', be.id, be.fields['Description'], { 'Parent Tree': parents.map(p => p.target?.id).join(', ') });
      const gate = add('ccf-gates', be.id, be.fields['Description'], { 'Gate Type': 'OR' });
      pair(ccf, 'CCF Fault Tree', cft, 'CCF Group');
      pair(gate, 'CCF Fault Tree', cft, 'Node Information');
      link(cft, 'Diagram', be);
      link(cft, 'Diagram', common);
      for (const p of parents) link(cft, 'Node Information', get('fault-tree', p.target!.id)!);
    }
  }

  const boundary = add('boundary-conditions', 'MAINT', 'Maintenance configuration');
  const house = get('house-events', 'HE-MAINT');
  if (house) pair(boundary, 'Condition', house, 'BC Set',
    { 'Record Type': 'House Event', Record: house.id, Value: 'True' }, { 'BC Set': boundary.id, 'House Event Value': 'True' });
  link(boundary, 'Attribute', source);
  link(sys('PTR'), 'BC Set', boundary);
  const eventInput = (row: ModelRow, input: ModelRow, type: string) =>
    link(row, 'Input', input, { 'Alt #': '1', 'Input Type': type, 'Input Event': input.id, 'BC Set': '' });
  for (const et of events) {
    const tree = add('event-tree', et.id, et.description);
    const ie = add('initiating-events', et.initiatingCode, et.initiatingEvent, { State: 'Normal' });
    link(ie, 'Event Tree', tree);
    const start = add('basic-events', 'IE-' + ie.id, ie.fields['Description'], {
      Model: 'Frequency', State: 'Normal', 'Calculation Type': 'F', Symbol: 'Circle'
    });
    // Example input frequencies are separate from calculated sequence results.
    const demoFrequency = ({'ET-LOCA': 1e-4, 'ET-SBO': 4.2e-6, 'ET-SFP': 6.1e-4} as Record<string, number>)[et.id];
    if (demoFrequency !== undefined) {
      const f = parameter('f', 'F-' + ie.id, ie.fields['Description'], demoFrequency, '1/y');
      start.fields['Mean'] = f.fields['Mean'];
      uses(start, f, 'f', 'Basic Event');
    }
    eventInput(ie, start, 'Basic Event');
    for (const fe of et.functionEvents) {
      const fn = add('function-events', fe.id, fe.description, { 'Success Treatment': 'Complement', State: 'Normal' });
      link(fn, 'Event Tree', tree, { 'Event Tree': et.id, Code: fe.code, Description: et.description });
      const ftId: Record<string, string> = { 'FE-AC': 'G-AC-FAIL', 'FE-MU': 'G-MAKEUP', 'FE-REC': 'PTR-LOPC' };
      const gate = get('gates', ftId[fe.id]);
      if (gate) eventInput(fn, gate, 'Gate');
      else if (['FE-ECC','FE-RHR','FE-DHR'].includes(fe.id)) {
        const input = add('basic-events', fe.id + '-FAIL', fe.description + ' unavailable', {
          Model: 'Undefined', State: 'Normal', 'Calculation Type': 'Q', Symbol: 'Circle'
        });
        eventInput(fn, input, 'Basic Event');
      }
    }
    const sequences = et.nodes.filter(n => n.category === 'SEQUENCE').sort((a,b) => (a.sequenceNo ?? 0) - (b.sequenceNo ?? 0));
    for (const seq of sequences) {
      const no = String(seq.sequenceNo ?? seq.key);
      const row = add('sequences', et.id + '-' + no, seq.label, {
        Mean: seq.frequency ?? '', 'Calculation Type': 'F', 'Event Tree': et.id, 'No.': no
      });
      link(row, 'Event Tree', tree);
      for (const c of (seq.consequence ?? '').split(',').map(s => s.trim()).filter(Boolean)) {
        const description: Record<string,string> = { OK: 'Successful sequence', 'SFP-OK': 'Pool cooling maintained', CD3: 'Core damage category 3', TEST: 'Test consequence' };
        const end = add('consequences', c, description[c] ?? c, { 'Calculation Type': 'F' });
        pair(row, 'Consequence', end, 'Sequence');
      }
    }
  }
  // Example analysis specifications. Never populate a result without an analysis run.
  function addAnalyses(): void {
    const mcs = add('mcs-specifications', 'DEFAULT', 'Minimal cut sets', {
      'Calculation Type': 'Q', Time: '100 h', 'Cutoff Type': 'Probabilistic', 'Absolute Cutoff': '1E-12', 'Relative Cutoff': '0', Approximation: 'First order'
    });
    const freq = add('mcs-specifications', 'FREQ', 'Frequency analysis', { 'Calculation Type': 'F', 'Cutoff Type': 'Probabilistic', 'Absolute Cutoff': '1E-15' });
    const unc = add('uncertainty-specifications', 'DEFAULT', 'Uncertainty sampling', {
      'Calculation Type': 'Q', Time: '100 h', 'Sampling Type': 'Monte Carlo', 'No. of Simulations': '1000', 'Seed Type': 'Fixed', Seed: '1'
    });
    const imp = add('importance-specifications', 'DEFAULT', 'Importance measures', {
      'Calculation Type': 'Q', 'Sensitivity Factor': '10', 'Basic Event': 'Yes', 'CCF Group': 'Yes', Parameter: 'Yes'
    });
    const td = add('time-specifications', 'DEFAULT', 'Time profile', { 'Start Time': '0 h', 'End Time': '100 h' });
    const configs: [string, ModelRow][] = [['Uncertainty',unc],['Importance',imp],['Time-dependent',td]];
    const setup = add('post-processing-specifications', 'DEFAULT', 'Cut set post-processing');
    const action = add('post-processing-actions', 'FILTER', 'Select diesel events');
    note(action, 'Action Rule', { 'Action Type': 'Include', 'ID Filter 1': 'DG*', 'ID Filter 2': '', 'ID Filter 3': '' });
    pair(setup, 'Action List', action, 'Post Proc. Setup', { '#': '1', 'Post Proc. Action': action.id });
    const collection = add('analysis-case-groups', 'ALL', 'All demonstration cases');
    note(collection, 'Group Specification', { Type: 'All cases', 'ID Filter': '*' });
    const analysis = (view: string, name: string, item: Pick<ModelRow, 'id' | 'fields'>, type: string) => {
      const row = add(view, '@' + item.id, item.fields['Description'], { 'Calculation Type': type });
      const details = { 'Top Type': name, 'Analysis Case': row.id, Result: 'No' };
      link(collection, 'Analysis Case', row, details);
      if (view !== 'mcs-analysis-cases') pair(row, 'BC Set', boundary, 'Analysis Case', undefined, details);
      const specs: [string, ModelRow][] = [['MCS', type === 'F' ? freq : mcs], ...configs];
      for (const [label, spec] of specs) {
        pair(row, 'Specification', spec, 'Analysis Case', {
          'Setup Type': label + ' Analysis Specification', 'Setup ID': spec.id, Run: label === 'MCS' ? 'Yes' : 'No', Result: 'No'
        }, details);
      }
      return row;
    };
    for (const t of faults) {
      const gate = get('gates', t.topGateId);
      if (gate) pair(analysis('ft-analysis-cases','Fault Tree',gate,'Q'), 'Gate', gate, 'Analysis Case');
    }
    for (const seq of all('sequences')) pair(analysis('sequence-analysis-cases','Sequence',seq,'F'), 'Sequence', seq, 'Analysis Case');
    for (const c of all('consequences')) {
      const ac = analysis('consequence-analysis-cases','Consequence',c,'F');
      pair(ac, 'Consequence', c, 'Analysis Case');
      for (const ref of c.tabs['Sequence']) {
        const seq = get('sequences', ref.target!.id)!;
        link(ac, 'Event Tree', get('event-tree', seq.fields['Event Tree'])!);
      }
    }
    analysis('mcs-analysis-cases','MCS',{ id: 'MCS', fields: { Description: 'External minimal cut sets' } },'Q');
  }

  addAnalyses();

  for (const [id, ids] of settings.mux) {
    const members = ids.flatMap(k => get('basic-events', k) ?? []);
    const set = add('mux-sets', id, 'Mutually exclusive events', { Members: String(members.length) });
    for (const member of members) pair(set, 'MUX Events', member, 'MUX Sets');
  }
  for (const [id, formula] of settings.formulas) {
    const relation = add('be-relations', id, 'Basic event expression', { Formula: formula });
    const dependent = get('basic-events', id);
    if (dependent) link(dependent, 'BE-BE Relations', relation);
    for (const match of formula.matchAll(/\[([^\]]+)\]/g)) {
      const be = get('basic-events', match[1]);
      if (be) pair(relation, 'Input', be, 'BE-BE Relations');
    }
  }
  const user = add('users', 'DEMO', 'Model engineer', { 'User Rights': 'Editor' });
  add('users', 'REVIEW', 'Model reviewer', { 'User Rights': 'Read only' });
  memo(user, 'Example user for this session. Access rights are illustrative.');
  memo(base, 'Demonstration project. Edits are kept until the page is reloaded.');
  return index;
}
