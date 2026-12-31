import { CommonModule } from '@angular/common';
import { Component, HostListener, ViewChild, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { ProjectExplorerComponent } from './features/data/project-explorer.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterLink, ProjectExplorerComponent, RouterOutlet],
  template: `
    <ng-container *ngIf="!isStandaloneRoute(); else standaloneRoute">
    <div class="app-shell" [class.hidden-panel]="!panelVisible()">
      <header class="global-topbar">
        <button type="button" class="toggle-nav" (click)="panelVisible.set(!panelVisible())" title="Toggle project explorer" aria-label="Toggle project explorer" [attr.aria-expanded]="panelVisible()">
          <svg width="17" height="17" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="2" width="15" height="14" rx="2"/><path d="M7 2v14"/></svg>
        </button>
        <a class="brand" routerLink="/dashboard">
          <span class="brand-mark">N</span>
          <span>
            <strong>NextPSA</strong>
            <small>Cloud PRA Workbench</small>
          </span>
        </a>

        <button class="project-switcher" type="button" routerLink="/dashboard" title="Project overview">
          <span>Project</span>
          <strong>NPP Example Project</strong>
          <span>⌄</span>
        </button>

        <button class="global-search" type="button" (click)="findRecords()">
          <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8" cy="8" r="5.8"/><path d="M12.5 12.5L18 18"/></svg>
          <span>Search model…</span>
          <kbd>Ctrl K</kbd>
        </button>

        <div class="top-actions">
          @if (router.url.startsWith('/data/') || router.url.startsWith('/dashboard')) {
            <button type="button" class="ghost" routerLink="/dashboard">Overview</button>
            <button type="button" class="run" routerLink="/data/ft-analysis-cases">Analysis cases</button>
          } @else {
            <button type="button" class="ghost">Save</button>
            <button type="button" class="run">▶ Run Analysis</button>
          }
          <div class="language-selector">
            <button
              type="button"
              class="language-button"
              [attr.aria-expanded]="languageMenuOpen()"
              aria-haspopup="menu"
              title="Choose language"
              (click)="languageMenuOpen.set(!languageMenuOpen())">
              {{ currentLanguage() }} <span>⌄</span>
            </button>
            <div *ngIf="languageMenuOpen()" class="language-menu" role="menu">
              <button type="button" role="menuitem" [class.active]="currentLanguage() === 'EN'" (click)="selectLanguage('EN')">
                <strong>EN</strong><span>English</span>
              </button>
              <button type="button" role="menuitem" [class.active]="currentLanguage() === 'FR'" (click)="selectLanguage('FR')">
                <strong>FR</strong><span>Français</span>
              </button>
              <button type="button" role="menuitem" [class.active]="currentLanguage() === 'CH'" (click)="selectLanguage('CH')">
                <strong>CH</strong><span>中文</span>
              </button>
              <button type="button" role="menuitem" [class.active]="currentLanguage() === 'AR'" (click)="selectLanguage('AR')">
                <strong>AR</strong><span>العربية</span>
              </button>
            </div>
          </div>
          <button type="button" class="avatar" title="PRA Engineer">AR</button>
        </div>
      </header>

      <aside class="sidebar">
        @defer (on immediate) {
          <app-project-explorer #explorer (click)="closeOnMobile($event)" />
        }
      </aside>

      <main class="content">
        <router-outlet></router-outlet>
      </main>
    </div>
    </ng-container>

    <ng-template #standaloneRoute>
      <main class="standalone-content">
        <router-outlet></router-outlet>
      </main>
    </ng-template>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .app-shell { height: 100%; display: grid; grid-template-columns: 254px minmax(0, 1fr); grid-template-rows: 58px minmax(0, 1fr); background: var(--nps-app-bg); }
    .global-topbar { grid-column: 1 / -1; background: var(--nps-topbar); color: #fff; display: flex; align-items: center; gap: 14px; padding: 0 14px; box-shadow: 0 1px 0 rgba(255,255,255,.06); z-index: 20; }
    .brand { width: 202px; display: flex; align-items: center; gap: 9px; color: #fff; text-decoration: none; }
    .brand-mark { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 9px; background: linear-gradient(135deg, #38bdf8, #2563eb); font-weight: 900; }
    .brand strong, .brand small { display: block; }
    .brand strong { font-size: 14px; }
    .brand small { margin-top: 1px; color: #a9c3df; font-size: 8px; letter-spacing: .04em; }
    .project-switcher, .global-search, .top-actions button { height: 36px; border: 1px solid rgba(255,255,255,.1); border-radius: 9px; color: #e8f2ff; background: #173454; font: inherit; }
    .project-switcher { width: 240px; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 7px; padding: 0 11px; text-align: left; cursor: pointer; }
    .project-switcher span { color: #9db7d2; font-size: 8px; }
    .project-switcher strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; }
    .global-search { flex: 1; max-width: 600px; display: flex; align-items: center; gap: 9px; padding: 0 11px; color: #a9c3df; font-size: 10px; }
    .global-search kbd { margin-left: auto; border: 1px solid #42627e; border-radius: 5px; padding: 2px 5px; background: #102945; color: #cfe0f2; font: 8px Inter, sans-serif; }
    .top-actions { margin-left: auto; display: flex; align-items: center; gap: 7px; }
    .top-actions button { padding: 0 11px; cursor: pointer; font-size: 10px; }
    .top-actions .ghost { background: transparent; }
    .top-actions .run { background: var(--nps-blue); border-color: var(--nps-blue); color: #fff; font-weight: 700; }
    .language-selector { position:relative; }
    .top-actions .language-button { min-width:58px; display:flex; align-items:center; justify-content:center; gap:6px; background:#173454; font-weight:700; }
    .language-button span { color:#9db7d2; font-size:9px; }
    .language-menu {
      position:absolute;
      top:42px;
      right:0;
      width:156px;
      padding:5px;
      border:1px solid #315170;
      border-radius:9px;
      background:#102945;
      box-shadow:0 12px 28px rgba(0,0,0,.28);
      z-index:100;
    }
    .language-menu button {
      width:100%;
      height:32px;
      display:grid;
      grid-template-columns:30px 1fr;
      align-items:center;
      gap:7px;
      padding:0 8px;
      border:0;
      border-radius:6px;
      background:transparent;
      color:#dceaff;
      text-align:left;
    }
    .language-menu button:hover, .language-menu button.active { background:#1b3c61; }
    .language-menu strong { font-size:10px; }
    .language-menu span { color:#a9c3df; font-size:9px; }
    .top-actions .avatar { width: 36px; padding: 0; border-radius: 50%; background: #e0ecff; color: #173454; font-weight: 800; }
    .sidebar { grid-column: 1; grid-row: 2; min-height: 0; display: flex; flex-direction: column; background: var(--nps-sidebar); color: #dceaff; border-right: 1px solid #173454; }
    .app-shell.hidden-panel { grid-template-columns:0 minmax(0,1fr) }
    .hidden-panel .sidebar { display:none }
    .toggle-nav {padding:6px; border:0;border-radius:4px;background:none;color:#c5d7eb;cursor:pointer;display:flex}
    .toggle-nav:hover {background:#173454}
    .global-search {cursor:pointer;font-size:12px;white-space:nowrap;overflow:hidden;min-width:0}
    .global-search span {overflow:hidden;text-overflow:ellipsis}
    .global-topbar {gap:10px}
    .global-topbar .brand {width:auto!important; min-width:175px; margin-right:12px}
    .content { grid-column: 2; grid-row: 2; min-width: 0; min-height: 0; overflow: auto; }
    .standalone-content { width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; background: var(--nps-app-bg); }
    @media (max-width: 1100px) {
      .app-shell { grid-template-columns: 222px minmax(0,1fr); }
      .brand { width: 170px; }
      .project-switcher { width: 190px; }
    }
    @media (max-width: 930px) {
      .global-search,.project-switcher {display:none}
      .app-shell {grid-template-columns:0 minmax(0,1fr)}
      .sidebar {width:260px; position:fixed;left:0;top:58px;bottom:0;z-index:90;box-shadow:6px 0 14px #081b3140}
    }
    @media (max-width: 600px) {
      .top-actions .ghost,.top-actions .run,.top-actions .avatar {display:none}
    }
  `]
})
export class AppComponent {
  readonly currentLanguage = signal<'EN' | 'FR' | 'CH' | 'AR'>('EN');
  readonly languageMenuOpen = signal(false);

  @ViewChild('explorer') explorer?: ProjectExplorerComponent;
  readonly panelVisible = signal(window.innerWidth > 930);
  constructor(protected readonly router: Router) {}

  @HostListener('document:keydown.control.k', ['$event'])
  @HostListener('document:keydown.meta.k', ['$event'])
  findRecords(event?: Event) {
    if (!this.explorer || document.querySelector('dialog[open]')) return;
    event?.preventDefault();
    this.panelVisible.set(true);
    requestAnimationFrame(() => this.explorer?.focusSearch());
  }

  closeOnMobile(e: MouseEvent) {
    if (window.innerWidth <= 930 && (e.target as Element).closest('a')) this.panelVisible.set(false);
  }

  selectLanguage(language: 'EN' | 'FR' | 'CH' | 'AR'): void {
    this.currentLanguage.set(language);
    this.languageMenuOpen.set(false);
  }

  isStandaloneRoute(): boolean {
    return this.router.url.startsWith('/standalone/');
  }

}
