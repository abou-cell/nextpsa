import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, ViewChild, computed, effect, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FaultTreeTransfers } from '../../core/models/fault-tree-transfers';
import { ActivatedRoute, Router } from '@angular/router';
import { BasicEventRecord, FaultTreeModel, FaultTreeNodeData, GateRecord } from '../../core/models/psa.models';
import { MockPsaRepository } from '../../core/data/mock-psa.repository';
import { FaultTreeEditorComponent, TransferPlacement } from '../../gojs/fault-tree/fault-tree-editor.component';
import { GateRecordDialogComponent } from './gate-record-dialog.component';
import { BasicEventRecordDialogComponent } from '../data/basic-event-record-dialog.component';
import { ChangeNodeEventDialogComponent } from './change-node-event-dialog.component';
import { FaultTreeWorkspaceService } from './fault-tree-workspace.service';

type RecordChoice =
  | { mode: 'change'; node: FaultTreeNodeData }
  | { mode: 'transfer'; placement: TransferPlacement }
  | { mode: 'jump' };

@Component({
  selector: 'app-fault-tree-page',
  standalone: true,
  imports: [
    CommonModule,
    FaultTreeEditorComponent,
    GateRecordDialogComponent,
    BasicEventRecordDialogComponent,
    ChangeNodeEventDialogComponent
  ],
  template: `
    <section class="feature-page">

      <div class="workspace-tabs">
        <div
          *ngFor="let workspace of workspaceService.workspaces()"
          class="workspace-tab"
          [class.active]="workspace.id === workspaceService.activeWorkspaceId()"
          [class.detaching]="workspace.id === draggingWorkspaceId() && workspaceDetachArmed">
          <button
            type="button"
            class="workspace-select"
            title="Double-click to open in a new browser tab, or drag upward to detach"
            (click)="activateWorkspace(workspace.id)"
            (dblclick)="openWorkspaceInBrowserTab($event, workspace.id)"
            (pointerdown)="startWorkspaceDetachDrag($event, workspace.id)">
            {{ workspace.label }}
          </button>
          <button
            type="button"
            class="workspace-close"
            title="Close workspace"
            [disabled]="workspaceService.workspaces().length === 1"
            (click)="closeWorkspace($event, workspace.id)">×</button>
        </div>
        <button
          type="button"
          class="event-tree-workspace-tab"
          title="Open Event Tree Workspace"
          (click)="openEventTreeWorkspace()">
          Event Tree Workspace
        </button>
        <div class="workspace-actions">
          <button type="button">Validate</button>
          <button type="button" class="primary">Save model</button>
        </div>
      </div>

      <div
        class="workspace-body"
        [style.grid-template-rows]="'minmax(0, 1fr) 8px ' + browserHeight() + 'px'">
        <main
          class="diagram-panel"
          [class.properties-docked]="propertiesDocked()"
          [style.grid-template-columns]="propertiesDocked()
            ? 'minmax(0, 1fr) ' + propertiesWidth() + 'px'
            : null">
          <app-fault-tree-editor
            #faultTreeEditor
            [model]="repository.faultTree()"
            [transfers]="transfers()"
            (parentJump)="jumpToParent($event)"
            (transferRequested)="choice.set({ mode: 'transfer', placement: $event })"
            (selectedNodeChange)="onSelection($event)"
            (recordOpen)="openRecord($event)"
            (changeNodeEvent)="openChangeNode($event)"
            (tagColorChange)="onEditorTagColorChange($event)"
            (propertiesRequested)="openPropertiesWindow()">
          </app-fault-tree-editor>

          <aside
            *ngIf="propertiesOpen()"
            class="properties-window"
            [class.docked]="propertiesDocked()"
            [style.left.px]="!propertiesDocked() ? propertiesPosition()?.x : null"
            [style.top.px]="!propertiesDocked() ? propertiesPosition()?.y : null"
            [style.right]="!propertiesDocked() && !propertiesPosition() ? '10px' : null"
            [style.width.px]="propertiesWidth()"
            [style.height.px]="!propertiesDocked() ? propertiesHeight() : null"
            aria-label="Properties">
            <div
              class="properties-window-header draggable"
              [title]="propertiesDocked()
                ? 'Drag toward the editor to undock. Double-click keeps it docked.'
                : 'Drag to move. Double-click to dock on the right.'"
              (pointerdown)="startPropertiesDrag($event)"
              (dblclick)="dockPropertiesWindow()">
              <strong>Properties</strong>
              <button
                type="button"
                class="properties-close"
                title="Close Properties"
                aria-label="Close Properties"
                (pointerdown)="$event.stopPropagation()"
                (dblclick)="$event.stopPropagation()"
                (click)="closePropertiesWindow()">×</button>
            </div>

            <ng-container *ngIf="selectedNode() as node; else noPropertySelection">
              <div class="property-section">
                <h3>General</h3>
                <div class="property-row"><span>ID</span><strong>{{ node.id }}</strong></div>
                <div class="property-row"><span>Description</span><strong>{{ node.description }}</strong></div>
                <div class="property-row"><span>Category</span><strong>{{ node.category }}</strong></div>
                <div class="property-row"><span>State</span><strong>{{ node.state }}</strong></div>
                <div class="property-row" *ngIf="node.gateType"><span>Gate type</span><strong>{{ node.gateType }}</strong></div>
                <div class="property-row" *ngIf="node.reliabilityModel !== undefined"><span>Reliability</span><strong>Type {{ node.reliabilityModel }}</strong></div>
              </div>
              <div class="property-section">
                <h3>Relations</h3>
                <div class="property-row"><span>Direct inputs</span><strong>{{ selectedDirectInputs().length }}</strong></div>
                <div class="property-row"><span>Underlying BE</span><strong>{{ selectedBasicEvents().length }}</strong></div>
              </div>
              <button type="button" class="open-record" (click)="openRecord(node)">Open record</button>
            </ng-container>

            <ng-template #noPropertySelection>
              <div class="properties-empty">Select a Gate, Basic Event, House Event or Transfer in the FT editor.</div>
            </ng-template>

            <span
              *ngIf="!propertiesDocked()"
              class="properties-resize-corner"
              role="separator"
              aria-label="Resize Properties window"
              title="Drag to resize Properties"
              (pointerdown)="startPropertiesResize($event)">
            </span>

            <span
              *ngIf="propertiesDocked()"
              class="properties-dock-resizer"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize docked Properties panel"
              title="Drag to change Properties width"
              (pointerdown)="startDockedPropertiesResize($event)">
            </span>
          </aside>
        </main>

        <div
          class="browser-resizer"
          [class.dragging]="isResizingBrowser"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize Fault Tree list"
          title="Drag to resize the Fault Tree list"
          (pointerdown)="startBrowserResize($event)">
          <span></span>
        </div>

        <section class="fault-tree-browser-panel">
          <div class="ft-table-wrap">
            <table
              #treeTable class="ft-table"
              aria-label="Fault Trees in project"
              [style.min-width.px]="tableMinWidth()">
              <colgroup>
                <col [style.width.px]="columnWidths()[0]">
                <col [style.width.px]="columnWidths()[1]">
                <col [style.width.px]="columnWidths()[2]">
                <col [style.width.px]="columnWidths()[3]">
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">
                    ID Fault Tree
                    <span class="column-resizer" role="separator" aria-orientation="vertical"
                      title="Drag to resize column; double-click to reset"
                      (pointerdown)="startColumnResize($event, 0)"
                      (dblclick)="resetColumnWidth(0)"></span>
                  </th>
                  <th scope="col">
                    Description
                    <span class="column-resizer" role="separator" aria-orientation="vertical"
                      title="Drag to resize column; double-click to reset"
                      (pointerdown)="startColumnResize($event, 1)"
                      (dblclick)="resetColumnWidth(1)"></span>
                  </th>
                  <th scope="col">
                    Edited date
                    <span class="column-resizer" role="separator" aria-orientation="vertical"
                      title="Drag to resize column; double-click to reset"
                      (pointerdown)="startColumnResize($event, 2)"
                      (dblclick)="resetColumnWidth(2)"></span>
                  </th>
                  <th scope="col">
                    Edited by
                    <span class="column-resizer" role="separator" aria-orientation="vertical"
                      title="Drag to resize column; double-click to reset"
                      (pointerdown)="startColumnResize($event, 3)"
                      (dblclick)="resetColumnWidth(3)"></span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  *ngFor="let tree of projectFaultTrees()"
                  [class.selected]="isTableRowSelected(tree.id)"
                  [class.tagged]="!!tree.tagColor"
                  [style.background-color]="tree.tagColor || null"
                  [style.height.px]="rowHeight(tree.id)"
                  tabindex="0"
                  (click)="selectFaultTree(tree, $event)"
                  (keydown.enter)="selectFaultTree(tree)"
                  (keydown.space)="selectFaultTree(tree)">
                  <td class="ft-id">
                    {{ tree.id }}
                    <span class="row-resizer"
                      title="Drag to resize row; double-click to reset"
                      (pointerdown)="startRowResize($event, tree.id)"
                      (dblclick)="resetRowHeight(tree.id)"></span>
                  </td>
                  <td class="ft-description">
                    {{ tree.description }}
                    <span class="row-resizer"
                      (pointerdown)="startRowResize($event, tree.id)"
                      (dblclick)="resetRowHeight(tree.id)"></span>
                  </td>
                  <td class="ft-edited-date">
                    01/10/2026
                    <span class="row-resizer"
                      (pointerdown)="startRowResize($event, tree.id)"
                      (dblclick)="resetRowHeight(tree.id)"></span>
                  </td>
                  <td class="ft-edited-by">
                    AR
                    <span class="row-resizer"
                      (pointerdown)="startRowResize($event, tree.id)"
                      (dblclick)="resetRowHeight(tree.id)"></span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="browser-footer">
            <strong>
              Fault Trees in project ({{ projectFaultTrees().length }})
              <span class="tagged-count">No of tagged records = {{ taggedFaultTreeCount() }}</span>
            </strong>
          </div>
        </section>
      </div>

    </section>

    <app-gate-record-dialog
      [gate]="openGate()"
      [directInputs]="dialogDirectInputs()"
      [basicEvents]="dialogBasicEvents()"
      (close)="closeGate()"
      (openBasicEvent)="openBasicEventRecord($event)">
    </app-gate-record-dialog>

    <app-basic-event-record-dialog
      [event]="openBasicEvent()"
      (close)="openBasicEvent.set(null)"
      (save)="saveBasicEvent($event)">
    </app-basic-event-record-dialog>

    @if (choice(); as request) {
      <app-change-node-event-dialog
        [mode]="request.mode"
        [current]="request.mode === 'change' ? request.node : repository.faultTree()"
        [candidates]="choiceCandidates()"
        (close)="choice.set(null)"
        (apply)="applyChoice($event)">
      </app-change-node-event-dialog>
    }
  `,
  styles: [`
    :host { display: block; height: 100%; min-height: 0; }
    .feature-page { height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr); min-height: 0; }
    .workspace-tabs { min-height: 42px; display: flex; align-items: flex-end; gap: 4px; padding: 0 10px; background: #f3f7fb; border-bottom: 1px solid var(--nps-border); overflow-x: auto; }
    .workspace-tab { height: 36px; display: flex; align-items: stretch; border: 1px solid transparent; border-radius: 7px 7px 0 0; overflow: hidden; flex: 0 0 auto; }
    .workspace-tab.active { background: #fff; border-color: var(--nps-border); border-bottom-color: #fff; }
    .workspace-tab.detaching { border-color: #60a5fa; background: #eff6ff; box-shadow: 0 -2px 0 #2563eb inset; }
    .workspace-select, .workspace-close { border: 0; background: transparent; cursor: pointer; font: inherit; }
    .workspace-select { min-width: 150px; padding: 0 10px 0 12px; color: var(--nps-text-muted); font-size: 10px; text-align: left; cursor: grab; touch-action: none; }
    .workspace-select:active { cursor: grabbing; }
    .workspace-tab.active .workspace-select { color: var(--nps-text); font-weight: 700; }
    .workspace-close { width: 28px; color: #7b8da1; font-size: 16px; }
    .workspace-close:hover:not(:disabled) { background: #fee2e2; color: #b91c1c; }
    .workspace-close:disabled { opacity: .25; cursor: default; }
    .event-tree-workspace-tab { height:36px; min-width:150px; padding:0 12px; border:1px solid transparent; border-radius:7px 7px 0 0; background:transparent; color:var(--nps-text-muted); font:inherit; font-size:10px; text-align:left; cursor:pointer; flex:0 0 auto; }
    .event-tree-workspace-tab:hover { background:#eaf2ff; color:var(--nps-blue); }
    .workspace-actions { margin-left: auto; display: flex; align-items: center; gap: 7px; padding: 0 6px 4px 12px; }
    .workspace-actions button { height: 31px; border: 1px solid var(--nps-border); border-radius: 8px; background: #fff; color: var(--nps-text); padding: 0 12px; font-size: 10px; cursor: pointer; }
    .workspace-actions button.primary { background: var(--nps-blue); color: #fff; border-color: var(--nps-blue); }

    .workspace-body { min-height: 0; display: grid; background: var(--nps-app-bg); overflow: hidden; }
    .diagram-panel { position: relative; min-width: 0; min-height: 0; overflow: hidden; }
    .diagram-panel.properties-docked { display: grid; }
    .browser-resizer { position: relative; z-index: 8; cursor: row-resize; background: #eef3f8; border-top: 1px solid #d5dee8; border-bottom: 1px solid #d5dee8; touch-action: none; }
    .browser-resizer:hover, .browser-resizer.dragging { background: #dbeafe; }
    .browser-resizer span { position: absolute; left: 50%; top: 50%; width: 42px; height: 3px; border-radius: 999px; background: #94a3b8; transform: translate(-50%, -50%); }
    .browser-resizer:hover span, .browser-resizer.dragging span { background: var(--nps-blue); }
    .fault-tree-browser-panel { min-width: 0; min-height: 0; overflow: hidden; background: #fff; display: grid; grid-template-rows: minmax(0, 1fr) 24px; }
    .ft-table-wrap { min-height: 0; overflow: auto; background: #fff; }
    .browser-footer { display: flex; align-items: center; gap: 8px; min-height: 24px; padding: 0 8px; border-top: 1px solid var(--nps-border); background: #f8fafc; overflow: hidden; }
    .browser-footer strong { font-size: 9px; line-height: 1; color: var(--nps-text); white-space: nowrap; }
    .tagged-count { margin-left: 8px; color: var(--nps-text-muted); font-weight: 600; }
    .ft-table { width: 100%; border-collapse: collapse; table-layout: fixed; background: #fff; color: #111827; }
    .ft-table th, .ft-table td { position: relative; min-height: 24px; padding: 0 14px; border-bottom: 1px solid #dfe6ee; border-right: 1px solid #dfe6ee; text-align: left; vertical-align: middle; font-size: 11px; color: #111827; background: transparent; opacity: 1; visibility: visible; }
    .ft-table th { height: 25px; }
    .ft-table th:last-child, .ft-table td:last-child { border-right: 0; }
    .ft-table thead th { position: sticky; top: 0; z-index: 3; background: #f3f6fa; color: #1f2937; font-weight: 800; }
    .column-resizer { position: absolute; top: 0; right: -4px; z-index: 6; width: 8px; height: 100%; cursor: col-resize; touch-action: none; }
    .column-resizer::after { content: ''; position: absolute; top: 0; bottom: 0; left: 3px; width: 1px; background: transparent; }
    .column-resizer:hover::after { background: var(--nps-blue); }
    .row-resizer { position: absolute; left: 0; right: 0; bottom: -4px; z-index: 5; height: 8px; cursor: row-resize; touch-action: none; }
    .row-resizer::after { content: ''; position: absolute; left: 0; right: 0; top: 3px; height: 1px; background: transparent; }
    .row-resizer:hover::after { background: var(--nps-blue); }
    .ft-table tbody tr { cursor: pointer; background: #fff; scroll-margin-top: 26px; }
    .ft-table tbody tr:hover { background: #f6f9fd; }
    .ft-table tbody tr.selected { outline: 1px solid #93c5fd; outline-offset: -1px; box-shadow: inset 3px 0 0 var(--nps-blue); background-image: linear-gradient(rgba(219,234,254,.42), rgba(219,234,254,.42)); }
    .ft-table tbody tr.selected .ft-id { color: var(--nps-blue); font-weight: 800; }
    .ft-table tbody tr.tagged td { font-weight: 600; }
    .ft-id { font-weight: 700; }
    .ft-description { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .properties-window {
      position: absolute;
      top: 10px;
      right: 10px;
      z-index: 30;
      width: 310px;
      max-width: calc(100% - 8px);
      max-height: calc(100% - 8px);
      overflow: auto;
      background: #fff;
      border: 1px solid var(--nps-border);
      border-radius: 8px;
      box-shadow: 0 10px 28px rgba(15, 23, 42, .18);
    }
    .properties-window.docked {
      position: relative;
      top: auto;
      right: auto;
      left: auto;
      z-index: 4;
      max-height: none;
      height: 100%;
      border: 0;
      border-left: 1px solid var(--nps-border);
      border-radius: 0;
      box-shadow: none;
    }
    .properties-window-header {
      position: sticky;
      top: 0;
      z-index: 2;
      height: 38px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 8px 0 12px;
      background: #f8fafc;
      border-bottom: 1px solid var(--nps-border);
    }
    .properties-window-header strong { font-size: 11px; }
    .properties-window-header.draggable { cursor: move; user-select: none; touch-action: none; }
    .properties-window.docked .properties-window-header { cursor: grab; }
    .properties-resize-corner {
      position: absolute;
      right: -1px;
      bottom: -1px;
      width: 18px;
      height: 18px;
      cursor: nwse-resize;
      touch-action: none;
    }
    .properties-resize-corner::before,
    .properties-resize-corner::after {
      content: '';
      position: absolute;
      right: 3px;
      bottom: 3px;
      width: 9px;
      height: 1px;
      background: #94a3b8;
      transform: rotate(-45deg);
      transform-origin: right center;
    }
    .properties-resize-corner::after {
      right: 6px;
      bottom: 3px;
      width: 5px;
    }
    .properties-resize-corner:hover::before,
    .properties-resize-corner:hover::after { background: var(--nps-blue); }

    .properties-dock-resizer {
      position: absolute;
      top: 0;
      bottom: 0;
      left: -4px;
      z-index: 8;
      width: 8px;
      cursor: col-resize;
      touch-action: none;
    }
    .properties-dock-resizer::after {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      left: 3px;
      width: 1px;
      background: #cbd5e1;
    }
    .properties-dock-resizer:hover::after { background: var(--nps-blue); }
    .properties-close {
      width: 28px;
      height: 26px;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: #64748b;
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
    }
    .properties-close:hover { background: #fee2e2; border-color: #fecaca; color: #b91c1c; }
    .property-section { padding: 12px; border-bottom: 1px solid var(--nps-border); }
    .property-section h3 { margin: 0 0 8px; color: var(--nps-text-muted); font-size: 9px; letter-spacing: .07em; text-transform: uppercase; }
    .property-row { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 8px; padding: 5px 0; font-size: 10px; }
    .property-row span { color: var(--nps-text-muted); }
    .property-row strong { overflow-wrap: anywhere; }
    .properties-empty { padding: 18px 12px; color: var(--nps-text-muted); font-size: 10px; line-height: 1.5; }
    .open-record { margin: 12px; height: 30px; border: 1px solid var(--nps-blue); border-radius: 7px; background: var(--nps-blue); color: #fff; padding: 0 10px; font-size: 10px; cursor: pointer; }

    @media (max-width: 1150px) {
      .workspace-select { min-width: 132px; }
    }
  `]
})
export class FaultTreePageComponent {
  @ViewChild('faultTreeEditor') private faultTreeEditor?: FaultTreeEditorComponent;
  @ViewChild('treeTable') private treeTable?: ElementRef<HTMLTableElement>;

  readonly browserHeight = signal(178);
  readonly draggingWorkspaceId = signal<number | null>(null);
  workspaceDetachArmed = false;
  private workspaceDragStartY = 0;
  readonly propertiesOpen = signal(false);
  readonly propertiesDocked = signal(false);
  readonly propertiesPosition = signal<{ x: number; y: number } | null>(null);
  readonly propertiesWidth = signal(310);
  readonly propertiesHeight = signal(360);

  private isDraggingProperties = false;
  private isPendingDockedPropertiesDrag = false;
  private dockedPropertiesPointerStartX = 0;
  private dockedPropertiesPointerStartY = 0;
  private isResizingProperties = false;
  private isResizingDockedProperties = false;
  private propertiesResizeStartX = 0;
  private propertiesResizeStartY = 0;
  private propertiesResizeStartWidth = 310;
  private propertiesResizeStartHeight = 360;
  private propertiesDragOffsetX = 0;
  private propertiesDragOffsetY = 0;
  readonly columnWidths = signal([180, 720, 140, 100]);
  readonly rowHeights = signal<Record<string, number>>({});
  readonly tableMinWidth = computed(() =>
    this.columnWidths().reduce((total, width) => total + width, 0)
  );

  isResizingBrowser = false;
  private resizeStartY = 0;
  private resizeStartHeight = 178;

  private activeColumnResize: number | null = null;
  private columnResizeStartX = 0;
  private columnResizeStartWidth = 0;

  private activeRowResizeId: string | null = null;
  private activeRowResizeIds: string[] = [];
  private rowResizeStartY = 0;
  private rowResizeStartHeight = 23;

  readonly projectFaultTrees = computed(() => this.repository.faultTrees());
  readonly transfers = computed(() => new FaultTreeTransfers(this.projectFaultTrees(), this.repository.faultTree()));
  readonly taggedFaultTreeCount = computed(() =>
    this.projectFaultTrees().filter((tree) => !!tree.tagColor).length
  );
  readonly selectedTableTreeId = signal<string | null>(null);
  readonly selectedTableTreeIds = signal<string[]>([]);
  readonly tableTagColor = signal('#fff200');
  readonly selectedNode = signal<FaultTreeNodeData | null>(null);
  readonly openGate = signal<GateRecord | null>(null);
  readonly openBasicEvent = signal<BasicEventRecord | null>(null);
  readonly choice = signal<RecordChoice | null>(null);

  readonly selectedDirectInputs = computed(() => this.directInputsFor(this.selectedNode()?.id));
  readonly selectedBasicEvents = computed(() => {
    const node = this.selectedNode();
    return node && (node.category === 'GATE' || node.category === 'TOP_EVENT')
      ? this.repository.childBasicEvents(node.id)
      : [];
  });

  readonly dialogDirectInputs = computed(() => this.directInputsFor(this.openGate()?.id));
  readonly dialogBasicEvents = computed(() => {
    const gate = this.openGate();
    return gate ? this.repository.childBasicEvents(gate.id) : [];
  });

  readonly choiceCandidates = computed(() => {
    const request = this.choice();
    if (!request) return [];
    if (request.mode === 'change' && request.node.category !== 'TRANSFER') {
      return this.repository.replacementCandidates(request.node);
    }
    const graph = this.transfers();
    const trees = request.mode === 'jump' ? graph.parents : graph.destinations;
    const previous = request.mode === 'change' ? graph.resolve(request.node) : undefined;
    return trees.filter(tree => tree !== previous);
  });

  constructor(
    readonly repository: MockPsaRepository,
    readonly workspaceService: FaultTreeWorkspaceService,
    private readonly router: Router,
    private readonly route: ActivatedRoute
  ) {
    // Keep links, browser history and detached workspaces on the same FT.
    route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const id = params.get('id');
      if (id && id !== this.workspaceService.activeWorkspace()?.faultTreeId &&
          this.projectFaultTrees().some(tree => tree.id === id)) {
        this.workspaceService.setActiveFaultTree(id);
      }
    });
    effect(() => {
      const workspace = this.workspaceService.activeWorkspace();
      if (!workspace) return;
      const id = workspace.faultTreeId;
      untracked(() => this.repository.selectFaultTree(id));
      this.selectedTableTreeId.set(id);
      this.selectedTableTreeIds.set([id]);
      this.selectedNode.set(null);
      this.openGate.set(null);
      this.openBasicEvent.set(null);
      this.choice.set(null);
      if (this.route.snapshot.paramMap.get('id') !== id) {
        void this.router.navigate(['..', id], { relativeTo: this.route });
      }
      requestAnimationFrame(() => this.treeTable?.nativeElement.querySelector('tbody tr.selected')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    });
  }

  startWorkspaceDetachDrag(event: PointerEvent, workspaceId: number): void {
    if (event.button !== 0) return;

    this.draggingWorkspaceId.set(workspaceId);
    this.workspaceDragStartY = event.clientY;
    this.workspaceDetachArmed = false;

    const target = event.currentTarget as HTMLElement | null;
    target?.setPointerCapture?.(event.pointerId);
  }

  openWorkspaceInBrowserTab(event: MouseEvent, workspaceId: number): void {
    event.preventDefault();
    event.stopPropagation();
    this.openStandaloneWorkspace(workspaceId);
  }

  private openStandaloneWorkspace(workspaceId: number): void {
    const workspace = this.workspaceService.workspaces().find((item) => item.id === workspaceId);
    if (!workspace) return;

    const base = `${window.location.origin}${window.location.pathname}`;
    const url = `${base}#/standalone/fault-tree/${encodeURIComponent(workspace.faultTreeId)}`;
    const tab = window.open(url, '_blank');

    if (tab) {
      tab.opener = null;
    }
  }

  isTableRowSelected(treeId: string): boolean {
    return this.selectedTableTreeIds().includes(treeId);
  }

  openPropertiesWindow(): void {
    this.propertiesDocked.set(false);
    this.propertiesPosition.set(null);
    this.propertiesOpen.set(true);
    requestAnimationFrame(() => this.faultTreeEditor?.refreshViewport());
  }

  closePropertiesWindow(): void {
    this.propertiesOpen.set(false);
    this.propertiesDocked.set(false);
    this.propertiesPosition.set(null);
    this.isDraggingProperties = false;
    this.isPendingDockedPropertiesDrag = false;
    requestAnimationFrame(() => this.faultTreeEditor?.refreshViewport());
  }

  startPropertiesDrag(event: PointerEvent): void {
    if (event.button !== 0) return;

    const header = event.currentTarget as HTMLElement | null;
    const windowElement = header?.closest('.properties-window') as HTMLElement | null;
    const panel = windowElement?.parentElement as HTMLElement | null;
    if (!windowElement || !panel) return;

    event.preventDefault();

    const windowRect = windowElement.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();

    this.propertiesDragOffsetX = event.clientX - windowRect.left;
    this.propertiesDragOffsetY = event.clientY - windowRect.top;

    if (this.propertiesDocked()) {
      this.isPendingDockedPropertiesDrag = true;
      this.dockedPropertiesPointerStartX = event.clientX;
      this.dockedPropertiesPointerStartY = event.clientY;
    } else {
      this.propertiesPosition.set({
        x: windowRect.left - panelRect.left,
        y: windowRect.top - panelRect.top
      });
      this.isDraggingProperties = true;
    }

    header?.setPointerCapture?.(event.pointerId);
  }

  dockPropertiesWindow(): void {
    if (!this.propertiesOpen()) return;
    this.isDraggingProperties = false;
    this.isPendingDockedPropertiesDrag = false;
    this.propertiesDocked.set(true);
    this.propertiesHeight.set(360);
    requestAnimationFrame(() => this.faultTreeEditor?.refreshViewport());
  }

  startPropertiesResize(event: PointerEvent): void {
    if (this.propertiesDocked() || event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();

    this.isResizingProperties = true;
    this.propertiesResizeStartX = event.clientX;
    this.propertiesResizeStartY = event.clientY;
    this.propertiesResizeStartWidth = this.propertiesWidth();
    this.propertiesResizeStartHeight = this.propertiesHeight();

    const target = event.currentTarget as HTMLElement | null;
    target?.setPointerCapture?.(event.pointerId);
  }

  startDockedPropertiesResize(event: PointerEvent): void {
    if (!this.propertiesDocked() || event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();

    this.isResizingDockedProperties = true;
    this.propertiesResizeStartX = event.clientX;
    this.propertiesResizeStartWidth = this.propertiesWidth();

    const target = event.currentTarget as HTMLElement | null;
    target?.setPointerCapture?.(event.pointerId);
  }

  rowHeight(treeId: string): number {
    return this.rowHeights()[treeId] ?? 23;
  }

  startColumnResize(event: PointerEvent, columnIndex: number): void {
    event.preventDefault();
    event.stopPropagation();
    this.activeColumnResize = columnIndex;
    this.columnResizeStartX = event.clientX;
    this.columnResizeStartWidth = this.columnWidths()[columnIndex];

    const target = event.currentTarget as HTMLElement | null;
    target?.setPointerCapture?.(event.pointerId);
  }

  resetColumnWidth(columnIndex: number): void {
    const defaults = [180, 720, 140, 100];
    this.columnWidths.update((widths) =>
      widths.map((width, index) => index === columnIndex ? defaults[index] : width)
    );
  }

  startRowResize(event: PointerEvent, treeId: string): void {
    event.preventDefault();
    event.stopPropagation();

    const selectedIds = this.selectedTableTreeIds();
    this.activeRowResizeIds = selectedIds.includes(treeId) && selectedIds.length > 1
      ? [...selectedIds]
      : [treeId];

    this.activeRowResizeId = treeId;
    this.rowResizeStartY = event.clientY;
    this.rowResizeStartHeight = this.rowHeight(treeId);

    const target = event.currentTarget as HTMLElement | null;
    target?.setPointerCapture?.(event.pointerId);
  }

  resetRowHeight(treeId: string): void {
    const selectedIds = this.selectedTableTreeIds();
    const targetIds = selectedIds.includes(treeId) && selectedIds.length > 1
      ? selectedIds
      : [treeId];

    this.rowHeights.update((heights) => {
      const next = { ...heights };
      targetIds.forEach((id) => delete next[id]);
      return next;
    });
  }

  startBrowserResize(event: PointerEvent): void {
    event.preventDefault();
    this.isResizingBrowser = true;
    this.resizeStartY = event.clientY;
    this.resizeStartHeight = this.browserHeight();

    const target = event.currentTarget as HTMLElement | null;
    target?.setPointerCapture?.(event.pointerId);
  }

  @HostListener('window:pointermove', ['$event'])
  onBrowserResizeMove(event: PointerEvent): void {
    if (this.draggingWorkspaceId() !== null) {
      const upwardDistance = this.workspaceDragStartY - event.clientY;
      this.workspaceDetachArmed = event.clientY <= 16 || upwardDistance >= 55;
      return;
    }
    if (this.isPendingDockedPropertiesDrag && this.propertiesDocked()) {
      const dx = event.clientX - this.dockedPropertiesPointerStartX;
      const dy = event.clientY - this.dockedPropertiesPointerStartY;

      if (Math.hypot(dx, dy) >= 6) {
        const panel = document.querySelector('.diagram-panel') as HTMLElement | null;
        const properties = document.querySelector('.properties-window') as HTMLElement | null;
        if (!panel || !properties) return;

        const panelRect = panel.getBoundingClientRect();
        const propertiesRect = properties.getBoundingClientRect();

        this.propertiesPosition.set({
          x: Math.max(0, propertiesRect.left - panelRect.left),
          y: Math.max(0, propertiesRect.top - panelRect.top)
        });
        this.propertiesHeight.set(
          Math.max(180, Math.min(360, panelRect.height - 20))
        );
        this.propertiesDocked.set(false);
        this.isPendingDockedPropertiesDrag = false;
        this.isDraggingProperties = true;
        requestAnimationFrame(() => this.faultTreeEditor?.refreshViewport());
      } else {
        return;
      }
    }

    if (this.isResizingProperties && !this.propertiesDocked()) {
      const panel = document.querySelector('.diagram-panel') as HTMLElement | null;
      if (!panel) return;

      const panelRect = panel.getBoundingClientRect();
      const position = this.propertiesPosition() ?? {
        x: Math.max(0, panelRect.width - this.propertiesResizeStartWidth - 10),
        y: 10
      };

      const maxWidth = Math.max(240, panelRect.width - position.x);
      const maxHeight = Math.max(180, panelRect.height - position.y);
      const width = Math.max(240, Math.min(maxWidth, this.propertiesResizeStartWidth + (event.clientX - this.propertiesResizeStartX)));
      const height = Math.max(180, Math.min(maxHeight, this.propertiesResizeStartHeight + (event.clientY - this.propertiesResizeStartY)));

      this.propertiesWidth.set(Math.round(width));
      this.propertiesHeight.set(Math.round(height));
      return;
    }

    if (this.isResizingDockedProperties && this.propertiesDocked()) {
      const panel = document.querySelector('.diagram-panel') as HTMLElement | null;
      if (!panel) return;

      const panelWidth = panel.getBoundingClientRect().width;
      const delta = this.propertiesResizeStartX - event.clientX;
      const maxWidth = Math.max(280, Math.min(620, panelWidth * 0.6));
      const width = Math.max(240, Math.min(maxWidth, this.propertiesResizeStartWidth + delta));

      this.propertiesWidth.set(Math.round(width));
      requestAnimationFrame(() => this.faultTreeEditor?.refreshViewport());
      return;
    }

    if (this.isDraggingProperties && !this.propertiesDocked()) {
      const target = document.querySelector('.diagram-panel') as HTMLElement | null;
      const properties = document.querySelector('.properties-window') as HTMLElement | null;
      if (!target || !properties) return;

      const panelRect = target.getBoundingClientRect();
      const width = properties.offsetWidth;
      const height = properties.offsetHeight;
      const x = Math.max(0, Math.min(panelRect.width - width, event.clientX - panelRect.left - this.propertiesDragOffsetX));
      const y = Math.max(0, Math.min(panelRect.height - Math.min(height, panelRect.height), event.clientY - panelRect.top - this.propertiesDragOffsetY));

      this.propertiesPosition.set({ x: Math.round(x), y: Math.round(y) });
      return;
    }
    if (this.activeColumnResize !== null) {
      const index = this.activeColumnResize;
      const delta = event.clientX - this.columnResizeStartX;
      const minWidths = [100, 180, 105, 80];
      const maxWidth = index === 1 ? 1200 : 420;
      const nextWidth = Math.max(minWidths[index], Math.min(maxWidth, this.columnResizeStartWidth + delta));

      this.columnWidths.update((widths) =>
        widths.map((width, columnIndex) =>
          columnIndex === index ? Math.round(nextWidth) : width
        )
      );
      return;
    }

    if (this.activeRowResizeId) {
      const delta = event.clientY - this.rowResizeStartY;
      // Default row height is already compacted by ~40%: 23 px instead of 38 px.
      const nextHeight = Math.max(23, Math.min(120, this.rowResizeStartHeight + delta));

      this.rowHeights.update((heights) => {
        const next = { ...heights };
        this.activeRowResizeIds.forEach((id) => {
          next[id] = Math.round(nextHeight);
        });
        return next;
      });
      return;
    }

    if (!this.isResizingBrowser) return;

    const delta = this.resizeStartY - event.clientY;
    const maxHeight = Math.max(120, Math.min(420, window.innerHeight * 0.48));
    const nextHeight = Math.max(96, Math.min(maxHeight, this.resizeStartHeight + delta));

    this.browserHeight.set(Math.round(nextHeight));
    requestAnimationFrame(() => this.faultTreeEditor?.refreshViewport());
  }

  @HostListener('window:pointerup')
  stopBrowserResize(): void {
    const workspaceId = this.draggingWorkspaceId();
    if (workspaceId !== null) {
      const shouldDetach = this.workspaceDetachArmed;
      this.draggingWorkspaceId.set(null);
      this.workspaceDetachArmed = false;

      if (shouldDetach) {
        this.openStandaloneWorkspace(workspaceId);
        return;
      }
    }
    this.isPendingDockedPropertiesDrag = false;

    if (this.isResizingProperties || this.isResizingDockedProperties) {
      this.isResizingProperties = false;
      this.isResizingDockedProperties = false;
      requestAnimationFrame(() => this.faultTreeEditor?.refreshViewport());
      return;
    }

    if (this.isDraggingProperties) {
      this.isDraggingProperties = false;
      return;
    }

    const resizedTable = this.activeColumnResize !== null || this.activeRowResizeId !== null;
    this.activeColumnResize = null;
    this.activeRowResizeId = null;
    this.activeRowResizeIds = [];

    if (this.isResizingBrowser) {
      this.isResizingBrowser = false;
      requestAnimationFrame(() => this.faultTreeEditor?.refreshViewport());
      return;
    }

    if (resizedTable) {
      requestAnimationFrame(() => this.faultTreeEditor?.refreshViewport());
    }
  }

  @HostListener('window:keydown', ['$event'])
  onTableTagShortcut(event: KeyboardEvent): void {
    if (this.choice() || !event.altKey || event.key.toLowerCase() !== 't') return;
    if (this.selectedNode()) return;

    const selectedIds = this.selectedTableTreeIds();
    const fallbackId = this.selectedTableTreeId();
    const targetIds = selectedIds.length
      ? selectedIds
      : (fallbackId ? [fallbackId] : []);

    if (!targetIds.length) return;

    event.preventDefault();
    event.stopPropagation();

    targetIds.forEach((treeId) =>
      this.repository.setFaultTreeTagColor(treeId, this.tableTagColor())
    );
  }

  onEditorTagColorChange(color: string): void {
    this.tableTagColor.set(color);
  }

  openEventTreeWorkspace(): void {
    void this.router.navigate(['/model/event-tree/ET-LOCA']);
  }

  activateWorkspace(id: number): void {
    this.workspaceService.activateWorkspace(id);
  }

  closeWorkspace(event: MouseEvent, id: number): void {
    event.stopPropagation();
    this.workspaceService.closeWorkspace(id);
  }

  selectFaultTree(tree: FaultTreeModel, event?: MouseEvent): void {
    const multiSelect = !!event?.ctrlKey;

    if (multiSelect) {
      event?.preventDefault();
      event?.stopPropagation();

      this.selectedTableTreeIds.update((ids) =>
        ids.includes(tree.id)
          ? ids.filter((id) => id !== tree.id)
          : [...ids, tree.id]
      );
      this.selectedTableTreeId.set(tree.id);
      this.selectedNode.set(null);
      return;
    }

    this.workspaceService.setActiveFaultTree(tree.id);
  }

  onSelection(node: FaultTreeNodeData | null): void {
    this.selectedNode.set(node);
  }

  jumpToParent(mode: 'first' | 'choose'): void {
    const parents = this.transfers().parents;
    if (!parents.length) return;
    if (mode === 'first' || parents.length === 1) this.selectFaultTree(parents[0]);
    else this.choice.set({ mode: 'jump' });
  }

  openRecord(node: FaultTreeNodeData): void {
    if (node.category === 'TRANSFER') {
      const target = this.transfers().resolve(node);
      if (target && target !== this.repository.faultTree()) this.selectFaultTree(target);
      else this.openChangeNode(node);
      return;
    }
    if (node.recordType === 'GAT') {
      this.openGate.set(this.repository.gateRecord(node.id) ?? null);
      return;
    }
    if (node.recordType === 'BEV') {
      this.openBasicEvent.set(this.repository.basicEvent(node.id) ?? null);
    }
  }

  closeGate(): void {
    this.openGate.set(null);
  }

  openBasicEventRecord(event: BasicEventRecord): void {
    this.openBasicEvent.set(event);
  }

  saveBasicEvent(event: BasicEventRecord): void {
    this.repository.updateBasicEvent(event);
    this.openBasicEvent.set(this.repository.basicEvent(event.id) ?? null);
  }

  openChangeNode(node: FaultTreeNodeData): void {
    this.choice.set({ mode: 'change', node });
  }

  applyChoice(id: string): void {
    const request = this.choice();
    if (!request || !this.choiceCandidates().some(candidate => candidate.id === id)) return;
    this.choice.set(null);
    if (request.mode === 'change' && request.node.category !== 'TRANSFER') {
      this.repository.changeFaultTreeNodeReference(request.node.key, id);
      return;
    }
    const tree = this.projectFaultTrees().find(item => item.id === id);
    if (!tree) return;
    if (request.mode === 'jump') this.selectFaultTree(tree);
    else if (request.mode === 'transfer') this.faultTreeEditor?.addTransfer(request.placement, tree);
    else this.faultTreeEditor?.changeTransfer(request.node.key, tree);
  }

  private directInputsFor(parentId: string | undefined): FaultTreeNodeData[] {
    if (!parentId) return [];
    const model = this.repository.faultTree();
    const parentNode = model.nodes.find((node) => node.id === parentId);
    const parentKey = parentNode?.key ?? parentId;
    const childKeys = new Set(
      model.links.filter((link) => link.from === parentKey).map((link) => link.to)
    );
    return model.nodes.filter((node) => childKeys.has(node.key));
  }
}
