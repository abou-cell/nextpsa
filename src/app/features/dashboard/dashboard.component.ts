import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProjectData } from '../data/project-data.service';
import { dataPath, records } from '../data/project-records';
import { views } from '../data/project-catalog';

@Component({
  selector: 'app-dashboard', standalone: true, imports: [RouterLink],
  template: `
    <main>
      <header>
        <div><small>Project overview</small><h1>NPP Example Project</h1></div>
        <a class="open" routerLink="/data/basic-events">Browse model data
          <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12M9 3l5 5-5 5"/></svg>
        </a>
      </header>
      <section class="workspaces">
        @for (group of workspaces; track group.id) {
          <article>
            <h2>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
                @if (group.id === 'fault-tree') {
                  <path d="M7 2h10v6H7zM12 8v5M5 16v-3h14v3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/>
                } @else {<path d="M1 4h22M6 4v16h17M14 4v8h9"/>}
              </svg>
              {{group.name}}<b>{{group.trees.length}}</b>
            </h2>
            @for (tree of group.trees; track tree.id) {
              <a [routerLink]="path(tree)">
                <strong>{{tree.id}}</strong><span>{{tree.fields['Description']}}</span>
                <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13 13 3M5 3h8v8"/></svg>
              </a>
            }
          </article>
        }
      </section>
      <h2 class="section-title">Model data</h2>
      <section class="data">
        @for (group of shortcuts; track group.name) {
          <article>
            <h2>{{group.name}}</h2>
            @for (link of group.views; track link.id) {
              <a [routerLink]="['/data',link.id]">{{link.title}}<b>{{index.get(link.id)?.size ?? 0}}</b></a>
            }
          </article>
        }
      </section>
      <p>Demo project · Changes are kept in memory until you reload the page.</p>
    </main>
  `,
  styles: [`
    main {max-width:1450px;margin:auto;padding:clamp(14px,2.4vw,36px);color:#152f4c}
    header,h2,a {display:flex;align-items:center;gap:12px}
    header {justify-content:space-between;margin-bottom:22px;flex-wrap:wrap}
    small,p {color:#58718b;font-size:12px}
    h1 {margin:5px 0 0;font-size:25px;letter-spacing:-.7px}
    section {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
    .data {grid-template-columns:repeat(3,minmax(0,1fr))}
    article {background:white;border:1px solid #d6e1ed;border-radius:10px;overflow:hidden}
    h2 {margin:0;font-size:14px;letter-spacing:-.2px;padding:17px}
    .section-title {font-size:17px;padding:25px 0 12px}
    svg {width:23px;height:23px;color:#245fc9}
    a {color:inherit;text-decoration:none;padding:13px 17px;border-top:1px solid #e8eef4;font-weight:500}
    a:hover {color:#174fba;background:#f1f7ff}
    .open {color:white;background:#235ad1;border-radius:7px;padding:11px 15px}
    .open:hover {background:#1643a9}
    b,.arrow {margin-left:auto}
    .arrow {width:14px;height:14px;flex:none;color:inherit;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round}
    b {padding:2px 6px;background:#edf3fb;color:#46617d;border-radius:4px;font-size:11px}
    a span {color:#536b83;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    strong {min-width:88px;color:#1b54bb}
    p {margin-top:22px}
    @media(max-width:1150px) {.workspaces span {display:block;white-space:normal}}
    @media(max-width:1050px) {.data {grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:700px) {section,.data {grid-template-columns:1fr}}
  `]
})
export class DashboardComponent {
  readonly index = inject(ProjectData).snapshot();
  readonly path = dataPath;
  readonly workspaces = [
    { id: 'fault-tree', name: 'Fault Tree Workspace', trees: records(this.index, 'fault-tree') },
    { id: 'event-tree', name: 'Event Tree Workspace', trees: records(this.index, 'event-tree') }
  ];
  readonly shortcuts = ['Event Tree', 'Event', 'Common Cause Failure', 'Parameter', 'Attributes & Groups', 'Analysis Case']
    .map(name => ({ name, views: views.filter(v => v.group === name).slice(0, 4) }));
}
