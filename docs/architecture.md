# NextPSA frontend architecture

## Project Explorer and model data

The dashboard links directly to the FT and ET workspaces and reports counts from the active demo project. The explorer lists 51 table views alongside the two graphical workspaces. Use Ctrl+K to find a view or record. The selected record determines the relationships shown in the lower pane.

- `features/data/project-catalog.ts` defines the folders, column order and relationship tabs for each view.
- `ProjectData.snapshot()` reads the FT, ET and Basic Event repositories and session settings. The pure `projectRecords` function builds a lookup by view and ID. References use the pair of keys so two record types can share an ID.
- `ModelDataComponent` renders `#/data/:view` and `#/data/:view/:record`. A related FT or ET opens the corresponding `#/model/:type/:id` workspace.
- The demo includes illustrative inputs, CCF records, groups and analysis settings. Empty tables retain their schema. A future API can supply rows and references from the model database.
- Basic Event edits and MUX and BE-BE settings last until reload. Other tables support inspection and filtered CSV export. Formula checks only validate input syntax and references. No analysis engine runs or creates results.

Run `node --test tests/*.test.mjs` to check the catalog, references, sequence ordering, expression validation and FT transfers.

## Layering

- `core/models`: framework-independent PSA record contracts
- `core/data`: repository abstraction / current mocks
- `gojs`: all diagram-specific concerns
- `features`: Angular route features and record editors
- `styles.scss`: NextPSA tokens and global application styling

The UI must not depend directly on a future database implementation. The mock repository will be replaced by HTTP repositories without changing feature components.

## Planned feature boundaries

- persistent model storage and reliability-data editing
- CCF and conditional probability calculations
- analysis execution and result storage
- MCS BDD
- I&AB
- cloud run monitor
- results workspaces
- integrity / compare
- transactional RSA import/export
