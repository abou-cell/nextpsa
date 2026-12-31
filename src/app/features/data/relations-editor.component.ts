import { AfterViewInit, Component, ElementRef, EventEmitter, Input, Output, ViewChild, inject } from '@angular/core';
import { ProjectData } from './project-data.service';
import { formulaError } from './relation-validation';

@Component({
  selector: 'app-relations-editor', standalone: true,
  templateUrl: './relations-editor.component.html',
  styleUrl: './relations-editor.component.scss'
})
export class RelationsEditorComponent implements AfterViewInit {
  @Input({required:true}) mux = false;
  @Input({required:true}) events: string[] = [];
  @Input() initial = '';
  @Output() done = new EventEmitter<string | null>();
  @ViewChild('modal') dialog!: ElementRef<HTMLDialogElement>;
  private readonly data = inject(ProjectData);
  // Only Save changes the session. Do not mutate member arrays in the service.
  readonly sets = new Map(this.data.settings().mux);
  readonly formulas = new Map(this.data.settings().formulas);
  readonly keys = ['(',')','⌫','7','8','9','÷','4','5','6','×','1','2','3','−','0','.','+'];
  active = '';
  filter = '';
  error = '';
  get ids() { return Array.from(this.mux ? this.sets.keys() : this.formulas.keys()); }
  get members() { return this.sets.get(this.active) ?? []; }
  get formula() { return this.formulas.get(this.active) ?? ''; }
  get available() {
    return this.events.filter(id => id.toLowerCase().includes(this.filter.toLowerCase()) &&
      (this.mux ? !this.members.includes(id) : id !== this.active));
  }
  ngOnInit() { this.active = this.initial || this.ids[0] || ''; }
  ngAfterViewInit() { this.dialog.nativeElement.showModal(); }
  select(id: string) { this.active = id; this.error = ''; this.filter = ''; }
  add(id: string) {
    id = id.trim();
    if (!id || !this.mux && !this.events.includes(id)) { this.error = 'Choose an event or enter a set ID.'; return; }
    if (this.ids.some(k => k.toLowerCase() === id.toLowerCase())) { this.error = 'This record already exists.'; return; }
    if (this.mux) this.sets.set(id, []);
    else this.formulas.set(id, '');
    this.select(id);
  }
  remove() {
    if (this.mux) this.sets.delete(this.active);
    else this.formulas.delete(this.active);
    this.select(this.ids[0] ?? '');
  }
  append(id: string) {
    if (!this.active) return;
    if (this.mux) this.sets.set(this.active, [...this.members, id]);
    else this.write(this.formula + '[' + id + ']');
    this.error = '';
  }
  drop(id: string) { this.sets.set(this.active, this.members.filter(m => m !== id)); }
  write(value: string) { this.formulas.set(this.active, value); this.error = ''; }
  enter(key: string) {
    const symbols: Record<string,string> = { '×':'*', '÷':'/', '−':'-' };
    this.write(key === '⌫' ? this.formula.replace(/\[[^\]]+\]$|.$/, '') : this.formula + (symbols[key] ?? key));
  }
  save() {
    if (this.mux) {
      for (const [id, members] of this.sets) {
        if (members.length < 2) { this.active = id; this.error = 'Select at least two events for this MUX set.'; return; }
      }
    } else {
      for (const [id, formula] of this.formulas) {
        const error = formulaError(id, formula, this.events);
        if (error) { this.active = id; this.error = error; return; }
      }
    }
    if (this.mux) {
      this.data.psa.basicEvents.update(events => events.map(event => ({
        ...event, muxSetIds: this.ids.filter(id => this.sets.get(id)?.includes(event.id))
      })));
    }
    this.data.settings.set({ mux: this.sets, formulas: this.formulas });
    this.done.emit(this.active);
  }
}
