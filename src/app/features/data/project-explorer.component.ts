import { CommonModule } from '@angular/common';
import { Component, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { FaultTreeWorkspaceService } from '../fault-tree/fault-tree-workspace.service';
import { analysisFolders, projectFolders, titleOf, viewById, views } from './project-catalog';
import { dataPath } from './project-records';
import { ProjectData } from './project-data.service';

interface Entry {
  id: string;
  title: string;
  path?: string[];
  children?: Entry[];
}

const leaves = (group: string) => views.filter(v => v.group === group)
  .map(v => ({ id: v.id, title: v.title, path: ['/data', v.id] }));
const folder = (title: string, children: Entry[]): Entry => ({ id: title, title, children });

@Component({
  selector: 'app-project-explorer', standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './project-explorer.component.html',
  styleUrl: './project-explorer.component.scss'
})
export class ProjectExplorerComponent {
  private readonly data = inject(ProjectData);
  private readonly router = inject(Router);
  private readonly workspaces = inject(FaultTreeWorkspaceService);
  @ViewChild('filter') filter!: ElementRef<HTMLInputElement>;
  @ViewChild('tree') tree!: ElementRef<HTMLElement>;
  readonly query = signal('');
  readonly active = signal('');
  readonly expanded = signal(new Set(['Event Tree', 'Event']));
  readonly folders = [...projectFolders, ...analysisFolders, 'Tools'];
  readonly entries = computed<Entry[]>(() => [
    { id: 'fault-tree', title: 'Fault Tree', path: ['/model/fault-tree', this.workspaces.activeWorkspace().faultTreeId] },
    folder('Event Tree', [
      { id: 'event-tree', title: 'Event Tree', path: ['/model/event-tree', this.data.et.eventTree().id] },
      ...leaves('Event Tree')
    ]),
    ...projectFolders.slice(1, -1).map(group => folder(group, leaves(group))),
    folder('Analyses & Results', [
      ...analysisFolders.map(group => folder(group, leaves(group))),
      ...leaves('Analyses & Results'),
      { id: 'results', title: 'Results', path: ['/results'] }
    ]),
    ...leaves(''),
    folder('Tools', [
      { id: 'mcs-bdd', title: 'MCS BDD', path: ['/analysis/mcs-bdd'] },
      { id: 'iab', title: 'I&AB', path: ['/analysis/iab'] },
      { id: 'integrity', title: 'Integrity Check', path: ['/tools/integrity'] },
      { id: 'rsa', title: 'RSA Import / Export', path: ['/tools/rsa'] }
    ])
  ]);
  readonly matches = computed(() => {
    const term = this.query().trim().toLowerCase();
    if (!term) return { views: [], records: [] };
    const matches = (s: string) => s.toLowerCase().includes(term);
    const rank = (v: string) => v.toLowerCase() === term ? 0 : v.toLowerCase().startsWith(term) ? 1 : 2;
    const flatten = (entries: Entry[]): Entry[] => entries.flatMap(e => e.children ? flatten(e.children) : [e]);
    const pages = flatten(this.entries()).filter(e => matches(e.title + ' ' + (viewById.get(e.id)?.group ?? ''))).sort((a, b) => rank(a.title) - rank(b.title));
    const results = [...this.data.snapshot().values()].flatMap(table => [...table.values()])
      .filter(row => matches(row.id + ' ' + row.fields['Description']))
      .sort((a, b) => rank(a.id) - rank(b.id))
      .map(row => ({ id: row.view + '/' + row.id, title: row.id, type: titleOf(row.view), path: dataPath(row) }));
    return { views: pages, records: results };
  });

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationEnd) this.reveal(event.urlAfterRedirects);
    });
    this.reveal(this.router.url);
  }

  private reveal(url: string) {
    const parts = url.split('?')[0].split('/');
    const key = parts[2] ?? parts[1];
    this.active.set(this.router.parseUrl(url).queryParams['tab'] === 'Results' ? 'results' : key);
    this.query.set('');
    const group = viewById.get(key)?.group;
    const next = new Set(this.expanded());
    if (group) next.add(group);
    if (key === 'event-tree') next.add('Event Tree');
    if (key === 'results' || analysisFolders.includes(group ?? '')) next.add('Analyses & Results');
    if (['tools','analysis'].includes(parts[1])) next.add('Tools');
    this.expanded.set(next);
    requestAnimationFrame(() => this.tree?.nativeElement.querySelector('.active')?.scrollIntoView({block: 'nearest'}));
  }
  expandAll() { this.expanded.set(new Set(this.folders)); }
  collapseAll() { this.expanded.set(new Set()); }
  toggle(group: string) {
    const next = new Set(this.expanded());
    if (next.has(group)) next.delete(group);
    else next.add(group);
    this.expanded.set(next);
  }
  openWorkspace(e: MouseEvent, entry: Entry) {
    if (['mux-sets', 'be-relations'].includes(entry.id)) {
      void this.router.navigate(['/data',entry.id], {queryParams: {edit: '1'}, replaceUrl: true});
      return;
    }
    if (entry.id !== 'fault-tree') return;
    e.preventDefault();
    this.workspaces.openWorkspace();
    void this.router.navigate(['/model/fault-tree/PTR-LOPC']);
  }
  focusSearch() {
    this.filter.nativeElement.focus();
    this.filter.nativeElement.select();
  }
  firstMatch() {
    const m = this.matches();
    const exact = m.records.find(r => r.title.toLowerCase() === this.query().trim().toLowerCase());
    const path = exact?.path ?? m.views[0]?.path ?? m.records[0]?.path;
    if (path) { this.query.set(''); void this.router.navigate(path); }
  }
}
