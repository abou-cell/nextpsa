import test from 'node:test';
import assert from 'node:assert/strict';
import { projectRecords, records, dataPath } from '../src/app/features/data/project-records.ts';
import { viewById, views, parameterTypes } from '../src/app/features/data/project-catalog.ts';
import { formulaError } from '../src/app/features/data/relation-validation.ts';

const event = {
  id: 'B', description: 'Shared event', state: 'NORMAL', reliabilityModel: 3, symbol: 'CIRCLE',
  parameterRefs: [{code:'q', parameterId:'Q', mean:0.01}], systemId: 'S', componentId:'C',
  attributes: ['DEMO'], ccfGroupIds: ['COUPLED'], memo: 'Some text'
};
const tree = id => ({
  id, description:id, topGateId:'TOP-'+id,
  nodes: [
    { key:'g', category:'TOP_EVENT', id:'TOP-'+id, state:'NORMAL', gateType:'OR', description:id },
    { key:'occurrence-'+id, category:'BASIC_EVENT', id:'B', state:'NORMAL' }
  ],
  links:[{from:'g', to:'occurrence-'+id, negated:true}]
});
function fixture() {
  const parent = tree('FT-A');
  parent.nodes.push({ key:'tr', id:'TOP-FT-B', category:'TRANSFER', description:'Transfer' });
  parent.links.push({ from:'g', to:'tr' });
  const et = {
    id:'ET', description:'Event tree', initiatingCode:'IE', initiatingEvent:'Example',
    functionEvents:[{id:'FN',description:'Success',code:'F'}],
    nodes:[3,1,2].map(n => ({category:'SEQUENCE', sequenceNo:n, label:'Seq '+n, consequence:'A, B'}))
  };
  return projectRecords([parent, tree('FT-B')], [et], [event], {
    mux:new Map([['SET',['B','IE-IE']]]), formulas:new Map([['B','[IE-IE]*0.5']])
  });
}

test('the 51 data views include all 17 parameters and have unique routes, columns and tabs', () => {
  assert.equal(views.length,51);
  assert.equal(viewById.size,51);
  assert.equal(parameterTypes.length,17);
  for (const v of views) {
    assert.equal(new Set(v.columns).size, v.columns.length);
    assert.equal(new Set(v.tabs).size, v.tabs.length);
    assert.ok(v.tabs.length > 0);
  }
  for (const [code] of parameterTypes) assert.ok(viewById.has('parameter-'+code.toLowerCase()));
});

test('one shared basic event resolves both occurrences, its parameter and the linked FT', () => {
  const model = fixture();
  const basic = model.get('basic-events').get('B');
  assert.deepEqual(basic.tabs['Fault Tree'].map(x=>x.target.id), ['FT-A','FT-B']);
  assert.deepEqual(model.get('parameter-q').get('Q').tabs['Basic Event'][0].target,{view:'basic-events',id:'B'});
  const inputs = model.get('gates').get('TOP-FT-A').tabs.Input;
  assert.equal(inputs[0].fields.Negated,'Yes');
  assert.equal(inputs[1].fields.Transfer,'Yes');
  assert.deepEqual(dataPath(inputs[1].target),['/model','fault-tree','FT-B']);
  assert.equal(basic.tabs['MUX Sets'][0].target.id,'SET');
  assert.equal(model.get('be-relations').get('B').tabs.Input[0].target.id,'IE-IE');
});

test('sequences stay in numeric order and many-to-many consequences resolve in both directions', () => {
  const model = fixture();
  const seq = records(model, 'sequences');
  assert.deepEqual(seq.map(s=>s.id),['ET-1','ET-2','ET-3']);
  assert.deepEqual(seq[0].tabs.Consequence.map(c=>c.target.id),['A','B']);
  assert.equal(model.get('consequences').get('B').tabs.Sequence.length,3);
  assert.equal(model.get('consequence-analysis-cases').get('@B').tabs['Event Tree'].length,1);
  assert.deepEqual(dataPath(seq[0].tabs['Event Tree'][0].target),['/model','event-tree','ET']);
});

test('every projected target has a corresponding row, route and visible relation tab', () => {
  const index = fixture();
  for (const [view,table] of index) {
    if (['fault-tree','event-tree'].includes(view)) continue;
    const def = viewById.get(view);
    assert.ok(def,view);
    for (const row of table.values()) {
      for (const [key,details] of Object.entries(row.tabs)) {
        assert.ok(def.tabs.includes(key), view+' / '+key);
        for (const {target} of details) {
          if (target) assert.ok(index.get(target.view)?.has(target.id), JSON.stringify(target));
        }
      }
    }
  }
});

test('formulas are checked as plain data and never evaluated', () => {
  const validate = value => formulaError('A', value, ['A','B-1','C']);
  assert.equal(validate('([B-1]+[C])*1e-3'),'');
  for (const value of ['','[A]','[UNKNOWN]','[C] +','([C]','[C][B-1]', 'alert(1)', '1+2']) {
    assert.ok(validate(value),value);
  }
});
