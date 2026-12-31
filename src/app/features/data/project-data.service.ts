import { Injectable, inject, signal } from '@angular/core';
import { MockPsaRepository } from '../../core/data/mock-psa.repository';
import { EventTreeRepository } from '../event-tree/event-tree.repository';
import { ProjectSettings, projectRecords } from './project-records';

/** Matches the lifetime of the existing in-memory project repositories. */
@Injectable({ providedIn: 'root' })
export class ProjectData {
  readonly psa = inject(MockPsaRepository);
  readonly et = inject(EventTreeRepository);
  readonly settings = signal<ProjectSettings>({ mux: new Map(), formulas: new Map() });
  readonly tags = signal(new Set<string>());

  // GoJS also changes FT nodes in place. Take a new snapshot when entering a view.
  snapshot() {
    return projectRecords(this.psa.faultTrees(), this.et.eventTrees(), this.psa.basicEvents(), this.settings());
  }

  toggleTag(key: string) {
    this.tags.update(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
}
