import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StateComponent } from '../../../shared/components/state/state';
import { ApiService } from '../../../core/services/api';
import { AuthService } from '../../../core/services/auth';
import { UiService } from '../../../shared/services/ui.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { Part, PartImportResult } from '../../../core/models/models';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-parts-catalogue',
  imports: [FormsModule, RouterLink, StateComponent],
  templateUrl: './parts-catalogue.html',
  styleUrl: './parts-catalogue.css',
})
export class PartsCatalogueComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private ui = inject(UiService);
  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();

  parts = signal<Part[]>([]);
  brands = signal<string[]>([]);
  selectedBrand = signal('');
  canManage = computed(() => this.auth.isAdmin() || this.auth.isManagement());
  catalogueLabel = computed(() => (this.auth.isAdmin() ? 'global catalogue' : 'my catalogue'));
  private stockBySku = signal<Map<string, number>>(new Map());

  stockOf(partNumber: string): number {
    return this.stockBySku().get((partNumber ?? '').trim().toLowerCase()) ?? 0;
  }
  loading = signal(true);
  loadingMore = signal(false);
  searching = signal(false);
  error = signal('');

  currentPage = signal(0);
  hasMore = signal(true);
  totalElements = signal(0);

  searchQuery = signal('');
  isSearchMode = signal(false);

  uniqueGroups = computed(() => {
    const groups = this.parts().map(p => p.productGroup).filter(Boolean);
    return [...new Set(groups)].sort();
  });

  selectedGroup = signal('');

  filteredParts = computed(() => {
    const group = this.selectedGroup();
    if (!group) return this.parts();
    return this.parts().filter(p => p.productGroup === group);
  });

  // Group filtering only narrows the page(s) already loaded (there's no server-side
  // "filter by group" call), so the header should reflect that filtered count while a
  // group is selected instead of always showing the full catalogue total — otherwise it
  // reads as if the filter never took effect.
  headerCount = computed(() => this.selectedGroup() ? this.filteredParts().length : this.totalElements());

  ngOnInit(): void {
    this.loadPage(0);
    this.loadBrands();
    this.api.getInventory().subscribe({
      next: items => this.stockBySku.set(new Map(items.map(i => [i.sku.trim().toLowerCase(), i.quantity]))),
      error: () => {},
    });

    this.searchSubject.pipe(
      debounceTime(350),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(q => {
      if (q.trim().length >= 2) {
        this.runSearch(q.trim());
      } else if (q.trim() === '') {
        this.clearSearch();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onSearchInput(q: string): void {
    this.searchQuery.set(q);
    this.searchSubject.next(q);
  }

  private runSearch(q: string): void {
    this.searching.set(true);
    this.isSearchMode.set(true);
    this.selectedGroup.set('');
    this.api.searchParts(q, this.selectedBrand() || undefined).subscribe({
      next: (results) => {
        this.parts.set(results);
        this.hasMore.set(false);
        this.totalElements.set(results.length);
        this.searching.set(false);
      },
      error: () => {
        this.error.set('Search failed.');
        this.searching.set(false);
      },
    });
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.isSearchMode.set(false);
    this.selectedGroup.set('');
    this.loadPage(0);
  }

  loadPage(page: number): void {
    if (page === 0) {
      this.loading.set(true);
      this.parts.set([]);
    } else {
      this.loadingMore.set(true);
    }
    this.error.set('');
    this.api.getParts(page, PAGE_SIZE, this.selectedBrand() || undefined).subscribe({
      next: (resp) => {
        this.parts.update(existing => page === 0 ? resp.content : [...existing, ...resp.content]);
        this.hasMore.set(!resp.last);
        this.currentPage.set(resp.number);
        this.totalElements.set(Number(resp.totalElements));
        this.loading.set(false);
        this.loadingMore.set(false);
      },
      error: () => {
        this.error.set('Failed to load parts catalogue.');
        this.loading.set(false);
        this.loadingMore.set(false);
      },
    });
  }

  loadMore(): void {
    if (!this.hasMore() || this.loadingMore() || this.isSearchMode()) return;
    this.loadPage(this.currentPage() + 1);
  }

  private loadBrands(): void {
    this.api.getPartBrands().subscribe({ next: b => this.brands.set(b), error: () => {} });
  }

  onBrandChange(brand: string): void {
    this.selectedBrand.set(brand);
    const q = this.searchQuery().trim();
    if (this.isSearchMode() && q.length >= 2) this.runSearch(q);
    else this.loadPage(0);
  }

  removePart(part: Part): void {
    if (!confirm(`Delete ${part.partNumber} (${part.brand}) from the catalogue?`)) return;
    this.api.deleteCatalogPart(part.id).subscribe({
      next: () => {
        this.parts.update(list => list.filter(p => p.id !== part.id));
        this.totalElements.update(n => Math.max(0, n - 1));
        this.loadBrands();
        this.ui.toast('Part deleted');
      },
      error: (err) => this.ui.toast(apiErrorMessage(err, 'Could not delete the part.')),
    });
  }

  showImport = signal(false);
  importFile = signal<File | null>(null);
  importBrand = signal('');
  importBusy = signal(false);
  importError = signal('');
  importPreview = signal<PartImportResult | null>(null);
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

  onImportBrandChange(brand: string): void {
    this.importBrand.set(brand);
    if (this.importFile() && !this.importBusy()) this.runImport(false);
  }

  private runImport(apply: boolean): void {
    const file = this.importFile();
    if (!file) return;
    this.importBusy.set(true);
    this.importError.set('');
    this.api.importParts(file, apply, this.importBrand().trim() || undefined).subscribe({
      next: (res) => {
        this.importBusy.set(false);
        if (apply) {
          this.showImport.set(false);
          this.loadBrands();
          this.clearSearch();
          const ov = res.overrides ? `, ${res.overrides} override global` : '';
          this.ui.toast(`Catalogue updated: ${res.added} added, ${res.updated} updated${ov}`);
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
    this.api.downloadPartsTemplate().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'parts-catalogue-sample.xlsx';
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.importError.set('Could not download the sample file.'),
    });
  }

  fmt(n: number | undefined): string {
    if (!n) return '—';
    return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  }
}
