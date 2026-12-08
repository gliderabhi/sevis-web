import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-state',
  template: `
    @if (loading()) {
      <div class="st st-skel" aria-busy="true">
        @for (i of rows; track i) { <div class="skel"></div> }
      </div>
    } @else if (error()) {
      <div class="st st-err" role="alert">
        <p>{{ error() }}</p>
        <button type="button" (click)="retry.emit()">Try again</button>
      </div>
    } @else if (empty()) {
      <div class="st st-empty"><p>{{ emptyText() }}</p></div>
    }
  `,
  styles: [`
    .st { padding: 24px; text-align: center; }
    .st p { margin: 0 0 12px; font-size: 14px; color: #64748b; }
    .st-err p { color: #b91c1c; }
    .st-err button { min-height: 44px; padding: 0 18px; border: none; border-radius: 10px; background: #2563eb; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
    .st-skel { display: flex; flex-direction: column; gap: 12px; text-align: left; }
    .skel { height: 44px; border-radius: 10px; background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%); background-size: 200% 100%; animation: shimmer 1.2s infinite; }
    @keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
  `],
})
export class StateComponent {
  loading = input(false);
  error = input('');
  empty = input(false);
  emptyText = input('Nothing here yet.');
  rows = [1, 2, 3, 4];
  retry = output<void>();
}
