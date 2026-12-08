import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, takeUntil } from 'rxjs';
import { ApiService } from '../../../core/services/api';
import { AuthService } from '../../../core/services/auth';
import { UiService } from '../../../shared/services/ui.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import {
  ServiceCode,
  ServiceCodeFacets,
  ServiceCodeImportResult,
} from '../../../core/models/models';

const PAGE_SIZE = 50;

interface CodeGroup {
  key: string;
  code: string;
  brand: string;
  description: string;
  rows: ServiceCode[];
}

@Component({
  selector: 'app-service-codes',
  imports: [FormsModule],
  templateUrl: './service-codes.html',
  styleUrl: './service-codes.css',
})
export class ServiceCodesComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private ui = inject(UiService);
  private destroy$ = new Subject<void>();
  private typing$ = new Subject<void>();
  private reqId = 0;

  canManage = computed(() => this.auth.isAdmin() || this.auth.isManagement());
  catalogueLabel = computed(() => (this.auth.isAdmin() ? 'global codes' : 'my codes'));

  facets = signal<ServiceCodeFacets>({ total: 0, brands: [], appliesTo: [], categories: [] });

  q = signal('');
  brand = signal('');
  appliesTo = signal('');
  category = signal('');

  rows = signal<ServiceCode[]>([]);
  total = signal(0);
  page = signal(0);
  hasMore = signal(false);
  loading = signal(false);
  loadingMore = signal(false);
  error = signal('');
  expanded = signal<Set<number>>(new Set());

  hasCriteria = computed(
    () => this.q().trim().length >= 2 || !!this.brand() || !!this.appliesTo() || !!this.category(),
  );
  hasFilters = computed(() => !!this.brand() || !!this.appliesTo() || !!this.category());

  groups = computed<CodeGroup[]>(() => {
    const map = new Map<string, CodeGroup>();
    for (const r of this.rows()) {
      const key = r.brand + '|' + r.code;
      let g = map.get(key);
      if (!g) {
        g = { key, code: r.code, brand: r.brand, description: r.description, rows: [] };
        map.set(key, g);
      }
      g.rows.push(r);
    }
    return [...map.values()];
  });

  chipCategories = computed(() => this.facets().categories.filter((c) => !/^\d+$/.test(c)));

  private openGroups = signal<Set<string>>(new Set());

  visibleRows(g: CodeGroup): ServiceCode[] {
    return g.rows.length <= 8 || this.openGroups().has(g.key) ? g.rows : g.rows.slice(0, 6);
  }

  isGroupOpen(g: CodeGroup): boolean {
    return this.openGroups().has(g.key);
  }

  toggleGroup(g: CodeGroup): void {
    this.openGroups.update((s) => {
      const n = new Set(s);
      if (n.has(g.key)) n.delete(g.key);
      else n.add(g.key);
      return n;
    });
  }

  ngOnInit(): void {
    this.loadFacets();
    this.typing$.pipe(debounceTime(280), takeUntil(this.destroy$)).subscribe(() => this.load(0));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadFacets(): void {
    this.api.getServiceCodeFacets().subscribe({ next: (f) => this.facets.set(f), error: () => {} });
  }

  onQueryInput(value: string): void {
    this.q.set(value);
    this.typing$.next();
  }

  setFilter(kind: 'brand' | 'appliesTo' | 'category', value: string): void {
    this[kind].set(value);
    this.load(0);
  }

  clearFilters(): void {
    this.brand.set('');
    this.appliesTo.set('');
    this.category.set('');
    this.load(0);
  }

  clearAll(): void {
    this.q.set('');
    this.brand.set('');
    this.appliesTo.set('');
    this.category.set('');
    this.load(0);
  }

  load(page: number): void {
    const id = ++this.reqId;
    if (!this.hasCriteria()) {
      this.rows.set([]);
      this.total.set(0);
      this.hasMore.set(false);
      this.loading.set(false);
      this.loadingMore.set(false);
      this.error.set('');
      return;
    }
    if (page === 0) this.loading.set(true);
    else this.loadingMore.set(true);
    this.error.set('');
    this.api
      .searchServiceCodes({
        q: this.q().trim(),
        brand: this.brand(),
        appliesTo: this.appliesTo(),
        category: this.category(),
        page,
        size: PAGE_SIZE,
      })
      .subscribe({
        next: (resp) => {
          if (id !== this.reqId) return;
          this.rows.update((prev) => (page === 0 ? resp.content : [...prev, ...resp.content]));
          this.total.set(Number(resp.totalElements));
          this.page.set(resp.number);
          this.hasMore.set(!resp.last);
          this.loading.set(false);
          this.loadingMore.set(false);
        },
        error: (err) => {
          if (id !== this.reqId) return;
          this.error.set(apiErrorMessage(err, 'Search failed.'));
          this.loading.set(false);
          this.loadingMore.set(false);
        },
      });
  }

  loadMore(): void {
    if (!this.hasMore() || this.loadingMore()) return;
    this.load(this.page() + 1);
  }

  isOpen(id: number): boolean {
    return this.expanded().has(id);
  }

  toggle(id: number): void {
    this.expanded.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  extraEntries(r: ServiceCode): [string, string][] {
    return Object.entries(r.extra ?? {});
  }

  hasDetails(r: ServiceCode): boolean {
    return this.extraEntries(r).length > 0 || r.editable;
  }

  copy(code: string): void {
    navigator.clipboard?.writeText(code).then(
      () => this.ui.toast('Copied ' + code),
      () => this.ui.toast('Could not copy'),
    );
  }

  num(n: number | null | undefined): string {
    if (n == null) return '—';
    return String(Number(n.toFixed(2)));
  }

  money(n: number | null | undefined): string {
    if (n == null || n === 0) return '—';
    return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  removeRow(r: ServiceCode): void {
    if (
      !confirm(`Delete code ${r.code} (${r.appliesTo || r.brand}) from ${this.catalogueLabel()}?`)
    )
      return;
    this.api.deleteServiceCode(r.id).subscribe({
      next: () => {
        this.rows.update((list) => list.filter((x) => x.id !== r.id));
        this.total.update((n) => Math.max(0, n - 1));
        this.loadFacets();
        this.ui.toast('Code deleted');
      },
      error: (err) => this.ui.toast(apiErrorMessage(err, 'Could not delete the code.')),
    });
  }

  removeBrand(): void {
    const b = this.brand();
    if (!b) return;
    const what = this.auth.isAdmin() ? `ALL global ${b} codes` : `all of your own ${b} codes`;
    if (!confirm(`Delete ${what}? This cannot be undone.`)) return;
    this.api.deleteServiceCodesForBrand(b).subscribe({
      next: (res) => {
        this.ui.toast(`${res.deleted} codes deleted`);
        this.loadFacets();
        this.load(0);
      },
      error: (err) => this.ui.toast(apiErrorMessage(err, 'Could not delete the codes.')),
    });
  }

  showImport = signal(false);
  importFile = signal<File | null>(null);
  importBrand = signal('');
  importBusy = signal(false);
  importError = signal('');
  importPreview = signal<ServiceCodeImportResult | null>(null);
  importFilter = signal<'ALL' | 'NEW' | 'UPDATE' | 'UNCHANGED' | 'ERROR'>('ALL');

  importRows = computed(() => {
    const p = this.importPreview();
    if (!p) return [];
    const f = this.importFilter();
    return (f === 'ALL' ? p.rows : p.rows.filter((r) => r.status === f)).slice(0, 500);
  });

  openImport(): void {
    this.importFile.set(null);
    this.importPreview.set(null);
    this.importError.set('');
    this.importFilter.set('ALL');
    if (!this.importBrand()) this.importBrand.set(this.brand() || this.facets().brands[0] || '');
    this.showImport.set(true);
  }

  closeImport(): void {
    if (this.importBusy()) return;
    this.showImport.set(false);
  }

  onImportFileChosen(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    this.importFile.set(file);
    this.importPreview.set(null);
    if (file) this.runImport(false);
  }

  onImportBrandChange(value: string): void {
    this.importBrand.set(value);
    if (this.importFile() && !this.importBusy()) this.runImport(false);
  }

  private runImport(apply: boolean): void {
    const file = this.importFile();
    if (!file) return;
    this.importBusy.set(true);
    this.importError.set('');
    this.api.importServiceCodes(file, apply, this.importBrand().trim() || undefined).subscribe({
      next: (res) => {
        this.importBusy.set(false);
        if (apply) {
          this.showImport.set(false);
          this.loadFacets();
          this.load(0);
          const ov = res.overrides ? `, ${res.overrides} override global` : '';
          this.ui.toast(`Codes updated: ${res.added} added, ${res.updated} updated${ov}`);
        } else {
          this.importPreview.set(res);
          this.importFilter.set('ALL');
        }
      },
      error: (err) => {
        this.importBusy.set(false);
        this.importPreview.set(null);
        this.importError.set(apiErrorMessage(err, 'Import failed.'));
      },
    });
  }

  confirmImport(): void {
    const p = this.importPreview();
    if (!p || p.added + p.updated === 0) return;
    this.runImport(true);
  }

  downloadTemplate(): void {
    this.api.downloadServiceCodesTemplate().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'service-codes-sample.xlsx';
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.importError.set('Could not download the sample file.'),
    });
  }
}
