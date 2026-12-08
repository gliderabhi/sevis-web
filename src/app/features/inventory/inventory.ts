import { Component, inject, signal, computed, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UiService } from '../../shared/services/ui.service';
import { ApiService } from '../../core/services/api';
import { InventoryImportResult, InventoryItem, Part } from '../../core/models/models';
import { PartPickerComponent } from '../../shared/components/part-picker/part-picker';
import { apiErrorMessage } from '../../core/utils/api-error';

@Component({
  selector: 'app-inventory',
  imports: [FormsModule, RouterLink, PartPickerComponent],
  templateUrl: './inventory.html',
  styleUrl: './inventory.css',
})
export class InventoryComponent implements OnInit {
  private api = inject(ApiService);
  private ui = inject(UiService);

  @ViewChild(PartPickerComponent) partPicker?: PartPickerComponent;

  items = signal<InventoryItem[]>([]);
  loading = signal(true);
  error = signal('');
  showForm = signal(false);
  saving = signal(false);
  formError = signal('');

  selectedItem = signal<InventoryItem | null>(null);
  selectedCategoryFilter = signal<'ALL' | 'PART' | 'ANCILLARY'>('ALL');

  // Form model
  form: Partial<InventoryItem> = { name: '', sku: '', quantity: 1, price: 0, category: 'PART' };

  onPartSelected(part: Part): void {
    this.form.name = part.description;
    this.form.sku = part.partNumber;
    if (part.mrpPrice) this.form.price = part.mrpPrice;
  }

  onPartCleared(): void {
    this.form.name = '';
    this.form.sku = '';
  }

  setCategory(category: 'PART' | 'ANCILLARY'): void {
    this.form.category = category;
    if (category === 'ANCILLARY' && (!this.form.sku || this.form.sku.startsWith('PART-'))) {
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      this.form.sku = `ANC-${randomSuffix}`;
    }
  }

  filteredItems = computed(() => {
    const f = this.selectedCategoryFilter();
    const list = this.items();
    if (f === 'ALL') return list;
    return list.filter((i) => (i.category || 'PART').toUpperCase() === f);
  });

  stockValue = computed(() =>
    this.filteredItems().reduce((sum, i) => sum + i.quantity * i.price, 0)
  );

  lowStockCount = computed(() =>
    this.filteredItems().filter((i) => i.quantity < 5).length
  );

  partCount = computed(() =>
    this.items().filter((i) => (i.category || 'PART').toUpperCase() === 'PART').length
  );

  ancillaryCount = computed(() =>
    this.items().filter((i) => (i.category || '').toUpperCase() === 'ANCILLARY').length
  );

  ngOnInit(): void {
    this.loadItems();
  }

  private loadItems(): void {
    this.loading.set(true);
    this.api.getInventory().subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load inventory.');
        this.loading.set(false);
      },
    });
  }

  openAdd(defaultCategory: 'PART' | 'ANCILLARY' = 'PART'): void {
    this.selectedItem.set(null);
    const sku = defaultCategory === 'ANCILLARY' ? `ANC-${Math.floor(1000 + Math.random() * 9000)}` : '';
    this.form = { name: '', sku, quantity: 1, price: 0, category: defaultCategory };
    this.formError.set('');
    this.partPicker?.clear();
    this.showForm.set(true);
  }

  openEdit(item: InventoryItem): void {
    this.selectedItem.set(item);
    this.form = { ...item, category: item.category || 'PART' };
    this.formError.set('');
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
    this.selectedItem.set(null);
  }

  saveItem(): void {
    if (!this.form.name || !this.form.sku) {
      this.formError.set('Name and SKU are required.');
      return;
    }
    this.saving.set(true);
    this.formError.set('');

    const existing = this.selectedItem();
    if (existing) {
      this.api.updateInventoryItem(existing.id, this.form as InventoryItem).subscribe({
        next: (updated) => {
          this.items.update((list) => list.map((i) => (i.id === updated.id ? updated : i)));
          this.closeForm();
          this.saving.set(false);
        },
        error: (err) => {
          this.formError.set(apiErrorMessage(err, 'Failed to update item.'));
          this.saving.set(false);
        },
      });
    } else {
      this.api.createInventoryItem(this.form).subscribe({
        next: (created) => {
          this.items.update((list) => [...list, created]);
          this.closeForm();
          this.saving.set(false);
        },
        error: (err) => {
          this.formError.set(apiErrorMessage(err, 'Failed to create item.'));
          this.saving.set(false);
        },
      });
    }
  }

  async deleteItem(item: InventoryItem): Promise<void> {
    if (!(await this.ui.confirm(`Delete "${item.name}"? This cannot be undone.`, { title: 'Delete item', confirmLabel: 'Delete' }))) return;
    this.api.deleteInventoryItem(item.id).subscribe({
      next: () => {
        this.items.update((list) => list.filter((i) => i.id !== item.id));
        this.ui.toast('Item deleted');
      },
      error: () => this.ui.error('Failed to delete item.'),
    });
  }

  showImport = signal(false);
  importMode = signal<'add' | 'set'>('add');
  importFile = signal<File | null>(null);
  importBusy = signal(false);
  importError = signal('');
  importPreview = signal<InventoryImportResult | null>(null);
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

  setImportMode(mode: 'add' | 'set'): void {
    this.importMode.set(mode);
    if (this.importFile()) this.runImport(false);
  }

  private runImport(apply: boolean): void {
    const file = this.importFile();
    if (!file) return;
    this.importBusy.set(true);
    this.importError.set('');
    this.api.importInventory(file, this.importMode(), apply).subscribe({
      next: (res) => {
        this.importBusy.set(false);
        if (apply) {
          this.showImport.set(false);
          this.loadItems();
          this.ui.toast(`Stock updated: ${res.added} added, ${res.updated} updated`);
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
    this.api.downloadStockTemplate().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'stock-import-sample.xlsx';
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.importError.set('Could not download the sample file.'),
    });
  }

  fmt(n: number): string {
    return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }
}
