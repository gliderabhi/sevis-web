import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; kind: 'success' | 'error' | 'info'; text: string; }
export interface ConfirmRequest { title: string; message: string; confirmLabel: string; danger: boolean; resolve: (ok: boolean) => void; }

@Injectable({ providedIn: 'root' })
export class UiService {
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);
  readonly confirmRequest = signal<ConfirmRequest | null>(null);

  toast(text: string, kind: Toast['kind'] = 'success'): void {
    const id = this.nextId++;
    this.toasts.update(t => [...t, { id, kind, text }]);
    setTimeout(() => this.dismiss(id), kind === 'error' ? 6000 : 3500);
  }

  error(text: string): void { this.toast(text, 'error'); }

  dismiss(id: number): void { this.toasts.update(t => t.filter(x => x.id !== id)); }

  confirm(message: string, opts: { title?: string; confirmLabel?: string; danger?: boolean } = {}): Promise<boolean> {
    return new Promise(resolve => {
      this.confirmRequest.set({
        title: opts.title ?? 'Please confirm',
        message,
        confirmLabel: opts.confirmLabel ?? 'Confirm',
        danger: opts.danger ?? true,
        resolve: ok => { this.confirmRequest.set(null); resolve(ok); },
      });
    });
  }
}
