import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent)
  },
  {
    path: 'standalone/fault-tree/:id',
    loadComponent: () =>
      import('./features/fault-tree/fault-tree-standalone.component').then((m) => m.FaultTreeStandaloneComponent)
  },
  {
    path: 'model/fault-tree/:id',
    loadComponent: () =>
      import('./features/fault-tree/fault-tree-page.component').then((m) => m.FaultTreePageComponent)
  },
  {
    path: 'model/event-tree/:id',
    loadComponent: () =>
      import('./features/event-tree/event-tree-page.component').then((m) => m.EventTreePageComponent)
  },
  {
    path: 'model-builder/generation',
    loadComponent: () => import('./features/model-builder/model-builder.component').then((m) => m.ModelBuilderComponent),
    data: { workspace: 'generation' }
  },
  {
    path: 'model-builder/generated-ft',
    loadComponent: () => import('./features/model-builder/model-builder.component').then((m) => m.ModelBuilderComponent),
    data: { workspace: 'generated-ft' }
  },
  {
    path: 'model-builder/knowledge-base/rules',
    loadComponent: () => import('./features/model-builder/model-builder.component').then((m) => m.ModelBuilderComponent),
    data: { workspace: 'rules' }
  },
  {
    path: 'model-builder/knowledge-base',
    loadComponent: () => import('./features/model-builder/model-builder.component').then((m) => m.ModelBuilderComponent),
    data: { workspace: 'knowledge-base' }
  },
  {
    path: 'model-builder/:domain',
    loadComponent: () => import('./features/model-builder/model-builder.component').then((m) => m.ModelBuilderComponent)
  },
  { path: 'data', pathMatch: 'full', redirectTo: 'data/basic-events' },
  {
    path: 'data/:view/:record',
    loadComponent: () => import('./features/data/model-data.component').then(m => m.ModelDataComponent)
  },
  {
    path: 'data/:view',
    loadComponent: () => import('./features/data/model-data.component').then(m => m.ModelDataComponent)
  },
  { path: 'analysis/cases', redirectTo: 'data/ft-analysis-cases' },
  {
    path: 'analysis/mcs-bdd',
    loadComponent: () =>
      import('./features/placeholder/feature-placeholder.component').then((m) => m.FeaturePlaceholderComponent),
    data: {
      title: 'MCS BDD',
      description: 'MCS Limit, Pivot Q Limit, Pivot FV Limit, Maximal Number of Nodes and Run Using Generated MCS.'
    }
  },
  {
    path: 'analysis/iab',
    loadComponent: () =>
      import('./features/placeholder/feature-placeholder.component').then((m) => m.FeaturePlaceholderComponent),
    data: {
      title: 'I&AB Editor',
      description: 'Basic Event, Grace Delay Event, Deterministic Failure Event, Sequence MTTR, Grace Delay Time, Deterministic Failure Time and Assign References.'
    }
  },
  { path: 'results', redirectTo: '/data/ft-analysis-cases?tab=Results' },
  {
    path: 'tools/integrity',
    loadComponent: () =>
      import('./features/placeholder/feature-placeholder.component').then((m) => m.FeaturePlaceholderComponent),
    data: {
      title: 'Model Integrity Check',
      description: 'Record-level validation with direct navigation back to the relevant GoJS node or data record.'
    }
  },
  {
    path: 'tools/rsa',
    loadComponent: () =>
      import('./features/placeholder/feature-placeholder.component').then((m) => m.FeaturePlaceholderComponent),
    data: {
      title: 'RSA Import / Export',
      description: 'Transactional import preview for SYS, FTR, GAT, BEV, HEV, PAR, ATT, CCG and MEM plus GIN/EXC relationships.'
    }
  },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: '**', redirectTo: 'dashboard' }
];
