import { Component, inject, signal, computed, OnInit, ElementRef, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api';
import { InvoiceDetail, JobCardSummary } from '../../core/models/models';
import { apiErrorMessage } from '../../core/utils/api-error';
import { downloadPdf } from '../../core/utils/pdf-download';

@Component({
  selector: 'app-billing',
  imports: [FormsModule],
  templateUrl: './billing.html',
  styleUrl: './billing.css',
})
export class BillingComponent implements OnInit {
  api = inject(ApiService);

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  invoices = signal<InvoiceDetail[]>([]);
  loading = signal(true);
  error = signal('');
  selectedInvoice = signal<InvoiceDetail | null>(null);
  detailLoading = signal(false);
  search = signal('');
  dateFrom = signal('');
  dateTo = signal('');

  // Upload state
  uploading = signal(false);
  uploadError = signal('');
  uploadSuccess = signal('');
  dragOver = signal(false);

  unpaidOnly = signal(false);

  unpaidInvoices = computed(() => this.invoices().filter((i) => !i.paymentMethod));
  outstanding = computed(() => this.unpaidInvoices().reduce((s, i) => s + (i.grandTotal ?? 0), 0));

  filteredInvoices = computed(() => {
    const q = this.search().toLowerCase().trim();
    const base = this.unpaidOnly() ? this.unpaidInvoices() : this.invoices();
    if (!q) return base;
    return base.filter(
      (inv) =>
        inv.invoiceNumber?.toLowerCase().includes(q) ||
        inv.originalJobCardNumber?.toLowerCase().includes(q) ||
        inv.vehicleRegNo?.toLowerCase().includes(q) ||
        inv.serviceType?.toLowerCase().includes(q),
    );
  });

  ngOnInit(): void {
    this.loadInvoices();
  }

  applyDateFilter(): void {
    this.loadInvoices();
  }

  clearDateFilter(): void {
    this.dateFrom.set('');
    this.dateTo.set('');
    this.loadInvoices();
  }

  private loadInvoices(): void {
    this.loading.set(true);
    this.api.getInvoices(this.dateFrom() || undefined, this.dateTo() || undefined).subscribe({
      next: (list) => {
        this.invoices.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        const msg = apiErrorMessage(
          err,
          err?.message ?? `Server error (${err?.status ?? 'unknown'})`,
        );
        this.error.set(`Failed to load invoices. ${msg}`);
        this.loading.set(false);
      },
    });
  }

  // downloadInvoicePdf returns a cold Observable (so callers can track completion and
  // avoid double-firing it — see job-card-detail's downloadPdf) — it must be subscribed
  // to actually run, so this can't be called bare from the template anymore.
  downloadingPdf = signal(false);
  downloadPdf(inv: InvoiceDetail): void {
    if (this.downloadingPdf()) return;
    this.downloadingPdf.set(true);
    this.api.downloadInvoicePdf(inv.id, inv.invoiceNumber + '.pdf').subscribe({
      next: () => this.downloadingPdf.set(false),
      error: () => this.downloadingPdf.set(false),
    });
  }

  proformaBusy = signal(false);
  proformaError = signal('');
  pickerOpen = signal(false);
  pickerLoading = signal(false);
  pickerError = signal('');
  pickerCards = signal<JobCardSummary[]>([]);
  pickerSearch = signal('');

  pickerFiltered = computed(() => {
    const q = this.pickerSearch().toLowerCase().trim();
    const list = this.pickerCards();
    const hit = !q
      ? list
      : list.filter(
          (c) =>
            c.jobCardNumber?.toLowerCase().includes(q) ||
            c.vehicleRegNumber?.toLowerCase().includes(q) ||
            c.customerName?.toLowerCase().includes(q),
        );
    return hit.slice(0, 50);
  });

  openProformaPicker(): void {
    this.pickerOpen.set(true);
    this.pickerSearch.set('');
    this.pickerError.set('');
    this.proformaError.set('');
    this.pickerLoading.set(true);
    this.api.getJobCards().subscribe({
      next: (list) => {
        this.pickerCards.set([...list].sort((a, b) => b.id - a.id));
        this.pickerLoading.set(false);
      },
      error: (err) => {
        this.pickerError.set(apiErrorMessage(err, 'Failed to load job cards.'));
        this.pickerLoading.set(false);
      },
    });
  }

  closeProformaPicker(): void {
    this.pickerOpen.set(false);
  }

  openProforma(jobCardId: number | undefined, jobCardNumber?: string): void {
    if (!jobCardId || this.proformaBusy()) return;
    this.proformaError.set('');
    this.proformaBusy.set(true);
    downloadPdf(
      this.api.getProformaPdfBlob(jobCardId),
      'Proforma-' + (jobCardNumber || jobCardId) + '.pdf',
      (err) => {
        if (err)
          this.proformaError.set(apiErrorMessage(err, 'Failed to generate proforma invoice.'));
        this.proformaBusy.set(false);
      },
    );
  }

  invForm = { gatePassNumber: '', gatePassDate: '', irn: '', ackNumber: '', ackDate: '', signedQr: '' };
  savingInv = signal(false);
  invError = signal('');
  invSaved = signal(false);

  private fillInvForm(d: InvoiceDetail): void {
    this.invForm = {
      gatePassNumber: d.gatePassNumber ?? '',
      gatePassDate: d.gatePassDate ?? '',
      irn: d.irn ?? '',
      ackNumber: d.ackNumber ?? '',
      ackDate: d.ackDate ?? '',
      signedQr: d.signedQr ?? '',
    };
  }

  saveInvoiceDetails(inv: InvoiceDetail): void {
    const f = this.invForm;
    this.savingInv.set(true);
    this.invError.set('');
    this.invSaved.set(false);
    this.api
      .updateInvoiceDetails(inv.id, {
        gatePassNumber: f.gatePassNumber,
        gatePassDate: f.gatePassDate || null,
        irn: f.irn,
        ackNumber: f.ackNumber,
        ackDate: f.ackDate,
        signedQr: f.signedQr,
      })
      .subscribe({
        next: (d) => {
          this.selectedInvoice.set(d);
          this.fillInvForm(d);
          this.invoices.update((list) => list.map((i) => (i.id === d.id ? { ...i, ...d } : i)));
          this.savingInv.set(false);
          this.invSaved.set(true);
        },
        error: (err) => {
          this.invError.set(apiErrorMessage(err, 'Failed to save invoice details.'));
          this.savingInv.set(false);
        },
      });
  }

  hasIgst(inv: InvoiceDetail): boolean {
    return (inv.lineItems ?? []).some((li) => (li.igstAmount ?? 0) > 0);
  }

  openInvoice(inv: InvoiceDetail): void {
    this.invError.set('');
    this.invSaved.set(false);
    this.fillInvForm(inv);
    this.selectedInvoice.set(inv);
    this.detailLoading.set(true);
    this.api.getInvoice(inv.id).subscribe({
      next: (detail) => {
        this.selectedInvoice.set(detail);
        this.fillInvForm(detail);
        this.detailLoading.set(false);
      },
      error: () => {
        this.detailLoading.set(false);
      },
    });
  }

  closeDetail(): void {
    this.selectedInvoice.set(null);
  }

  // ── PDF Upload ──────────────────────────────────────────────────────────────

  triggerFileInput(): void {
    this.fileInput.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.processFile(file);
    (event.target as HTMLInputElement).value = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDragLeave(): void {
    this.dragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.processFile(file);
  }

  private processFile(file: File): void {
    if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
      this.uploadError.set('Please upload a PDF file.');
      return;
    }
    this.uploading.set(true);
    this.uploadError.set('');
    this.uploadSuccess.set('');

    const reader = new FileReader();
    reader.onload = () => {
      this.api.uploadInvoicePdf(reader.result as ArrayBuffer).subscribe({
        next: (inv) => {
          this.uploadSuccess.set(
            `Invoice ${inv.invoiceNumber} imported — Job Card ${inv.originalJobCardNumber ?? ''} created/updated.`,
          );
          this.uploading.set(false);
          // Refresh list and open the new invoice
          this.api
            .getInvoices(this.dateFrom() || undefined, this.dateTo() || undefined)
            .subscribe((list) => {
              this.invoices.set(list);
              this.openInvoice(inv);
            });
        },
        error: (err) => {
          this.uploadError.set(apiErrorMessage(err, 'Failed to process PDF.'));
          this.uploading.set(false);
        },
      });
    };
    reader.readAsArrayBuffer(file);
  }

  // ── Formatters ──────────────────────────────────────────────────────────────

  fmt(n: number | undefined | null): string {
    if (n == null) return '—';
    return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  fmtDate(d: string | undefined): string {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  labelOf(s: string | undefined): string {
    if (!s) return '—';
    return s.replace(/_/g, ' ');
  }
}
