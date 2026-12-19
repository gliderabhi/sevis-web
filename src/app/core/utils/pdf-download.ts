import { Observable } from 'rxjs';

export function downloadPdf(
  blob$: Observable<Blob>,
  filename: string,
  done: (err?: unknown) => void,
): void {
  const safeName = filename.replace(/[^A-Za-z0-9._-]+/g, '_');
  blob$.subscribe({
    next: (blob) => {
      const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      done();
    },
    error: (err) => done(err),
  });
}
