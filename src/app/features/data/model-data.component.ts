import { Component, ElementRef, HostListener, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BasicEventRecord } from '../../core/models/psa.models';
import { BasicEventRecordDialogComponent } from './basic-event-record-dialog.component';
import { ProjectData } from './project-data.service';
import { breadcrumbs, titleOf, viewById, views } from './project-catalog';
import { Detail, ModelRow, Target, dataPath, records } from './project-records';
import { RelationsEditorComponent } from './relations-editor.component';

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

@Component({
  selector: 'app-model-data', standalone: true,
  imports: [RouterLink, BasicEventRecordDialogComponent, RelationsEditorComponent],
  templateUrl: './model-data.component.html',
  styleUrl: './model-data.component.scss'
})
export class ModelDataComponent {
  readonly data = inject(ProjectData);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  @ViewChild('grid') grid!: ElementRef<HTMLElement>;
  @ViewChild('properties') properties!: ElementRef<HTMLDialogElement>;
  readonly view = signal(views[0]);
  readonly path = dataPath;
  readonly titleOf = titleOf;
  readonly crumbs = computed(() => breadcrumbs(this.view()));
  readonly filter = signal('');
  readonly taggedOnly = signal(false);
  readonly selectedId = signal('');
  readonly tab = signal('');
  readonly sort = signal({ key: '', direction: 1 });
  readonly widths = signal<Record<string, number>>({});
  readonly detailHeight = signal(34);
  readonly editEvent = signal<BasicEventRecord | null>(null);
  readonly editingSettings = signal(false);
  readonly isSettings = computed(() => ['mux-sets','be-relations'].includes(this.view().id));
  readonly index = computed(() => this.data.snapshot());
  readonly rows = computed(() => records(this.index(), this.view().id));
  readonly eventIds = computed(() => records(this.index(), 'basic-events').map(r => r.id));
  readonly tagged = computed(() => this.rows().filter(row => this.isTagged(row)).length);
  readonly shown = computed(() => {
    const term = this.filter().trim().toLowerCase();
    const rows = this.rows().filter(r => (!this.taggedOnly() || this.isTagged(r)) &&
      this.view().columns.some(c => r.fields[c]?.toLowerCase().includes(term)));
    const {key, direction} = this.sort();
    if (!key) return rows;
    return rows.sort((a,b) => {
      const x = a.fields[key] ?? '', y = b.fields[key] ?? '';
      if (!x || !y) return Number(!x) - Number(!y);
      return direction * (Number.isFinite(+x) && Number.isFinite(+y) ? +x - +y : collator.compare(x,y));
    });
  });
  readonly selected = computed<ModelRow | undefined>(() => this.shown().find(r => r.id === this.selectedId()) ?? this.shown()[0]);
  readonly details = computed<Detail[]>(() => this.selected()?.tabs[this.tab()] ?? []);
  readonly headings = computed(() => [...new Set(this.details().flatMap(d => Object.keys(d.fields)))]);
  readonly references = computed(() => {
    const entries = Object.values(this.selected()?.tabs ?? {}).flat();
    return entries.flatMap(d => d.target ? [d.target] : []);
  });
  readonly gridWidth = computed(() => this.view().columns.reduce((sum,c) => sum + this.width(c), 40));
  readonly editable = computed(() => this.view().id === 'basic-events' && this.data.psa.basicEvent(this.selected()?.id ?? ''));
  count(tab: string) { return this.selected()?.tabs[tab]?.length ?? 0; }
  private drag?: { name: string; start: number; value: number };

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const v = viewById.get(params.get('view') ?? '');
      if (!v) { void this.router.navigate(['/data/basic-events'], {replaceUrl:true}); return; }
      this.view.set(v);
      this.detailHeight.set(v.id === 'ccf-fault-trees' ? 57 : 34);
      this.selectedId.set(params.get('record') ?? '');
      this.filter.set('');
      this.taggedOnly.set(false);
      this.widths.set({});
      this.sort.set({ key: '', direction: 1 });
      const tab = this.route.snapshot.queryParamMap.get('tab');
      this.tab.set(tab && v.tabs.includes(tab) ? tab : v.tabs[0]);
      this.editEvent.set(null);
      this.editingSettings.set(false);
      this.properties?.nativeElement.close();
      requestAnimationFrame(() => {
        this.grid?.nativeElement.scrollTo(0,0);
        this.grid?.nativeElement.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
      });
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      if (params.get('edit') === '1' && this.isSettings()) this.editingSettings.set(true);
      const tab = params.get('tab');
      this.tab.set(tab && this.view().tabs.includes(tab) ? tab : this.view().tabs[0]);
    });
  }

  width(c: string) {
    return this.widths()[c] ?? (c === 'ID' ? 154 : c === 'Description' ? 248 : c === 'Formula' || c === 'Memo' ? 280 :
      c === 'Model' ? 124 : Math.max(83, c.length * 6.6 + 34));
  }
  sortBy(key: string) {
    this.sort.update(s => ({key, direction: s.key === key ? -s.direction : 1}));
  }
  isTagged(row: ModelRow) { return this.data.tags().has(row.view + '/' + row.id); }
  tag(row: ModelRow) { this.data.toggleTag(row.view + '/' + row.id); }

  @HostListener('document:keydown.alt.t', ['$event'])
  tagSelection(event: Event) {
    const row = this.selected();
    if (!row || this.editEvent() || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    this.tag(row);
  }

  keypress(event: KeyboardEvent, row: ModelRow) {
    if (event.key === 'Enter') { this.open(row); return; }
    const offset = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!offset) return;
    event.preventDefault();
    const i = this.shown().indexOf(row) + offset;
    if (this.shown()[i]) {
      this.selectedId.set(this.shown()[i].id);
      this.grid.nativeElement.querySelectorAll<HTMLElement>('tbody tr')[i]?.focus();
    }
  }

  open(row: ModelRow) {
    this.selectedId.set(row.id);
    const be = this.editable();
    if (be) this.editEvent.set(be);
    else if (this.isSettings()) this.editingSettings.set(true);
    else this.properties.nativeElement.showModal();
  }
  linkField(d: Detail): string {
    return Object.keys(d.fields).find(key => d.fields[key] === d.target?.id) ?? Object.keys(d.fields)[0];
  }
  go(target: Target) { void this.router.navigate(dataPath(target)); }
  finishSettings(id: string | null) {
    this.editingSettings.set(false);
    if (this.route.snapshot.queryParamMap.has('edit')) {
      void this.router.navigate([], {relativeTo: this.route, queryParams: {}, replaceUrl: true});
    }
    if (id !== null) {
      this.filter.set('');
      this.taggedOnly.set(false);
      this.selectedId.set(id);
    }
  }
  save(event: BasicEventRecord) {
    this.data.psa.updateBasicEvent(event);
    this.editEvent.set(null);
  }
  changeTab(tab: string) {
    this.tab.set(tab);
    if (this.route.snapshot.queryParamMap.has('tab')) {
      void this.router.navigate([], { relativeTo: this.route, queryParams: {tab}, replaceUrl: true });
    }
  }
  startResize(e: PointerEvent, name = '') {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.drag = {name, start: name ? e.clientX : e.clientY, value: name ? this.width(name) : this.detailHeight()};
  }
  @HostListener('document:pointermove', ['$event'])
  move(e: PointerEvent) {
    if (!this.drag) return;
    const {name, start, value} = this.drag;
    if (name) this.widths.update(w => ({...w, [name]: Math.max(80, value + e.clientX - start)}));
    else this.detailHeight.set(Math.max(20, Math.min(68, value + (start - e.clientY) / this.grid.nativeElement.parentElement!.clientHeight * 100)));
  }
  @HostListener('document:pointerup')
  @HostListener('document:pointercancel')
  endResize() { this.drag = undefined; }
  resizeKeys(e: KeyboardEvent) {
    if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    this.detailHeight.update(v => Math.max(20, Math.min(68, v + (e.key === 'ArrowUp' ? 5 : -5))));
  }

  exportCsv() {
    const columns = this.view().columns;
    const quote = (s: string) => {
      const safe = /^[\s]*[=+@-]/.test(s) && !Number.isFinite(+s) ? "'" + s : s;
      return '"' + safe.replaceAll('"','""') + '"';
    };
    const lines = [columns, ...this.shown().map(r => columns.map(c => r.fields[c] ?? ''))];
    const csv = lines.map(line => line.map(quote).join(',')).join('\r\n');
    const href = URL.createObjectURL(new Blob(['\uFEFF',csv], { type:'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.download = this.view().id + '.csv';
    anchor.href = href;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
}
