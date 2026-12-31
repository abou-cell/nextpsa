# RiskSpectrum → NextPSA traceability

This document is the implementation crosswalk for the frontend.

| RiskSpectrum source concept | NextPSA implementation | Status |
|---|---|---|
| Fault tree top event / gate / basic event / house event / transfer | `FaultTreeEditorComponent` using GoJS | Implemented in V1 slice |
| Gate operators OR, AND, K/N, NOR, NAND, XOR, Comment / Continuation / Undefined | Domain `GateType` and palette/template foundation | Partially implemented visually; full palette follows |
| NOT operator on an input | `FaultTreeLinkData.negated` | Modelled; visual indicator planned |
| Gate record and input relationships | Gate record dialog | Implemented |
| Basic Event record | Basic Event dialog | Implemented |
| Reliability models 1–7 | `ReliabilityModelType` domain model | Modelled; detailed per-model editor follows |
| Project Explorer | `ProjectExplorerComponent` | Searchable navigation, direct links and record details |
| Parameters q, r, f, TR, TI, TF, TM and CCF factors | Parameter views and reverse references | 17 table views |
| Common cause failure | Group, event, gate and CCF fault tree | Linked demo views with a diagram |
| Attributes, systems, components, groups, procedures and failure modes | Attributes & Groups | Six table views |
| MUX Sets and BE-BE Relations | `RelationsEditorComponent` | Session editing and input checks |
| Memos and users | Project Explorer | Demo records with no authentication |
| Event Tree / Initiating Event / Function Event / Branch Point / BC Set / Sequence / Consequence | GoJS editor and linked event data | Interactive views |
| MCS, uncertainty, importance/sensitivity, time dependent | Analysis cases and specification views | Configuration preview with empty result fields |
| MCS BDD: MCS Limit, Q Limit, FV Limit, Max nodes | Analysis feature boundary | Planned |
| I&AB six tabs and Assign References | Analysis feature boundary | Planned |
| RSA main records SYS/FTR/GAT/BEV/HEV/PAR/ATT/CCG/MEM; GIN/EXC relations | Tools/RSA feature boundary | Planned |

## Design rule

RiskSpectrum is the functional/domain reference. NextPSA is a cloud/web redesign. New web features such as global command search, cloud jobs, audit/version review and deep linking are labelled as NextPSA enhancements rather than attributed to RiskSpectrum.
