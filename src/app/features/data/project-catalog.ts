/** Source of truth for the project explorer, routes and table headings. */
export interface DataView {
  id: string;
  title: string;
  group: string;
  columns: string[];
  tabs: string[];
}

export const parameterTypes = [
  ['q', 'Probability (q)'], ['r', 'Failure Rate (r)'], ['f', 'Frequency (f)'],
  ['TR', 'MTTR (Tr)'], ['TI', 'Test Interval (Ti)'], ['TF', 'Time to First Test (Tf)'],
  ['TM', 'Mission Time (Tm)'], ['beta', 'Beta Factor'], ['gamma', 'Gamma Factor'],
  ['delta', 'Delta Factor'], ...Array.from({ length: 7 }, (_, i) => ['alpha' + (i + 2), 'Alpha' + (i + 2) + ' Factor'])
];

const base = ['ID', 'Description'];
const view = (group: string, id: string, title: string, columns = '', tabs = ''): DataView => ({
  id, title, group,
  columns: [...base, ...columns.split('|').filter(Boolean)],
  tabs: [...tabs.split('|').filter(Boolean), ...(id === 'memos' ? [] : ['Memo'])]
});
const et = 'Event Tree';
const ev = 'Event';
const ccf = 'Common Cause Failure';
const attr = 'Attributes & Groups';
const cases = 'Analysis Case';
const specs = 'Analysis Specifications';
const settings = 'Analysis Settings';
const analyses = 'Analyses & Results';
const caseColumns = 'Calculation Type|MCS Result|UNC Mean|TD Mean|5th perc.|Median|95th perc.';

export const views: DataView[] = [
  view(et, 'initiating-events', 'Initiating Event', 'State', 'Input|Event Tree'),
  view(et, 'function-events', 'Function Event', 'Success Treatment|State', 'Input|Event Tree'),
  view(et, 'sequences', 'Sequence', 'Mean|Calculation Type|Event Tree|No.', 'Consequence|Analysis Case|Event Tree'),
  view(et, 'consequences', 'Consequence', 'Calculation Type', 'Sequence|Analysis Case'),
  view(ev, 'basic-events', 'Basic Event', 'Mean|Model|State|Calculation Type|Enabler Type|Symbol',
    'Parameter|Attribute|Component|Exchange Event|CCF Group|Fault Tree|Graph|MUX Sets|BE-BE Relations'),
  view(ev, 'gates', 'Gate', 'Mean|Gate Type|K in K/N|State|Calculation Type', 'Input|Attribute|Exchange Event|Analysis Case|Fault Tree'),
  view(ev, 'house-events', 'House Event', 'State', 'BC Set|Attribute|Fault Tree|Basic Event|Gate'),
  view(ev, 'template-events', 'Template Event', 'Model|Enabler Type|Symbol', 'Parameter|Attribute'),
  view(ccf, 'ccf-groups', 'CCF Group', 'CCF Model|Alpha-8 Bound', 'Basic Event|CCF Event|Parameter|CCF Fault Tree'),
  view(ccf, 'ccf-events', 'CCF Event', 'Mean|Model|CCF Model|State|Calculation Type', 'Basic Event|CCF Group|Parameter'),
  view(ccf, 'ccf-gates', 'CCF Gate', 'Gate Type', 'CCF Fault Tree'),
  view(ccf, 'ccf-fault-trees', 'CCF Fault Tree', 'Parent Tree', 'Diagram|CCF Group|Node Information'),
  ...parameterTypes.map(([code, title], index) => {
    const unit = index > 0 && index < 7 ? '|Unit' : '';
    return view('Parameter', 'parameter-' + code.toLowerCase(), title,
      'Mean|Distribution Type|Dist. Par. 1|Dist. Par. 2' + unit + '|Median|5th perc.|95th perc.',
      (index < 7 ? 'Basic Event|Template Event' : 'CCF Group') + '|CCF Event|DDP|Graph');
  }),
  view(attr, 'attributes', 'Attribute', '', 'Basic Event|Gate|House Event|Template Event'),
  view(attr, 'systems', 'System', '', 'Sub-System|Component|Fault Tree|Top Gate|BC Set|Test Procedure'),
  view(attr, 'components', 'Component', '', 'Basic Event|System'),
  view(attr, 'event-groups', 'Event Group', '', 'Group Specification|Basic Event'),
  view(attr, 'test-procedures', 'Test Procedure', '', 'System|Event'),
  view(attr, 'failure-modes', 'Failure Mode', '', 'Component'),
  view(cases, 'ft-analysis-cases', 'FT Analysis Case', caseColumns, 'Specification|Gate|BC Set|Results'),
  view(cases, 'sequence-analysis-cases', 'Sequence Analysis Case', caseColumns, 'Specification|Sequence|BC Set|Results'),
  view(cases, 'consequence-analysis-cases', 'Consequence Analysis Case', caseColumns, 'Specification|Consequence|Event Tree|BC Set|Results'),
  view(cases, 'mcs-analysis-cases', 'MCS Analysis Case', caseColumns, 'Specification|MCS List|Results'),
  view(cases, 'analysis-case-groups', 'Analysis Case Group', 'Text Result', 'Group Specification|Analysis Case|Results'),
  view(specs, 'mcs-specifications', 'MCS Analysis Specification', 'Calculation Type|Time|Cutoff Type|Absolute Cutoff|Relative Cutoff|Approximation', 'Analysis Case'),
  view(specs, 'post-processing-specifications', 'MCS Post Proc. Specification', '', 'Action List'),
  view(specs, 'uncertainty-specifications', 'Uncertainty Analysis Specification', 'Calculation Type|Time|Sampling Type|No. of Simulations|Seed Type|Seed', 'Analysis Case'),
  view(specs, 'importance-specifications', 'Importance Analysis Specification', 'Calculation Type|Sensitivity Factor|Basic Event|CCF Group|Parameter', 'Analysis Case'),
  view(specs, 'time-specifications', 'Time-dep. Analysis Specification', 'Start Time|End Time', 'Analysis Case'),
  view(settings, 'mux-sets', 'MUX Sets', 'Members', 'MUX Events'),
  view(settings, 'be-relations', 'BE-BE Relations', 'Formula', 'Input'),
  view(analyses, 'boundary-conditions', 'Boundary Condition Set', '', 'Condition|Analysis Case|Initiating Event/Function Event|Attribute'),
  view(analyses, 'post-processing-actions', 'MCS Post Proc. Action', '', 'Action Rule|Post Proc. Setup'),
  view('', 'memos', 'Memo', 'Memo', 'Memo Text|Reference'),
  view('', 'users', 'User', 'User Rights')
];

export const viewById = new Map(views.map(v => [v.id, v]));
export const analysisFolders = [cases, specs, settings];
export const projectFolders = [et, ev, ccf, 'Parameter', attr, analyses];
export const titleOf = (id: string) => viewById.get(id)?.title ??
  (id === 'fault-tree' ? 'Fault Tree' : id === 'event-tree' ? 'Event Tree' : id);
export function breadcrumbs(v: DataView): string[] {
  return ['Project', ...(analysisFolders.includes(v.group) ? [analyses] : []), ...(v.group ? [v.group] : [])];
}
