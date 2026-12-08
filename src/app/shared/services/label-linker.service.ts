import { Injectable } from '@angular/core';

const CONTROLS = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea';

@Injectable({ providedIn: 'root' })
export class LabelLinkerService {
  private observer: MutationObserver | null = null;
  private counter = 0;
  private scheduled = false;

  start(): void {
    if (this.observer || typeof MutationObserver === 'undefined') return;
    this.observer = new MutationObserver(() => this.schedule());
    this.observer.observe(document.body, { childList: true, subtree: true });
    this.schedule();
  }

  stop(): void {
    this.observer?.disconnect();
    this.observer = null;
  }

  private schedule(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    requestAnimationFrame(() => { this.scheduled = false; this.link(); });
  }

  private link(): void {
    document.querySelectorAll<HTMLLabelElement>('label:not([for])').forEach(label => {
      if (label.querySelector(CONTROLS)) return;
      const control = this.findControl(label);
      if (!control) return;
      if (!control.id) control.id = `fld-${++this.counter}`;
      label.htmlFor = control.id;
    });
  }

  private findControl(label: HTMLLabelElement): Element | null {
    let el: Element | null = label.nextElementSibling;
    if (el && el.matches(CONTROLS)) return el;
    if (el) { const inner = el.querySelector(CONTROLS); if (inner && !el.matches('label')) return inner; }
    const parent = label.parentElement;
    if (parent) {
      const labels = parent.querySelectorAll(':scope > label');
      const controls = parent.querySelectorAll(`:scope > ${CONTROLS.split(', ').join(', :scope > ')}`);
      if (labels.length === 1 && controls.length === 1) return controls[0];
    }
    return null;
  }
}
