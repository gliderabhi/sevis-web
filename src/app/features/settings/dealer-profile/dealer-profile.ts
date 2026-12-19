import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api';
import { UiService } from '../../../shared/services/ui.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { DealerProfile } from '../../../core/models/models';

type FieldKey = Exclude<keyof DealerProfile, 'id' | 'dealerId' | 'updatedAt'>;
interface FieldDef { key: FieldKey; label: string; placeholder?: string; maxlength?: number; wide?: boolean; }

@Component({
  selector: 'app-dealer-profile',
  imports: [FormsModule],
  templateUrl: './dealer-profile.html',
  styleUrl: './dealer-profile.css',
})
export class DealerProfileComponent implements OnInit {
  private api = inject(ApiService);
  private ui = inject(UiService);

  loading = signal(true);
  saving = signal(false);
  error = signal('');
  updatedAt = signal('');

  sections: { title: string; fields: FieldDef[] }[] = [
    { title: 'Business', fields: [
      { key: 'legalName', label: 'Legal name', wide: true },
      { key: 'gstin', label: 'GSTIN', placeholder: '20AAAAA0000A1Z5', maxlength: 15 },
      { key: 'pan', label: 'PAN', maxlength: 10 },
      { key: 'phone', label: 'Phone' },
      { key: 'email', label: 'Email' },
    ]},
    { title: 'Address', fields: [
      { key: 'addressLine1', label: 'Address line 1', wide: true },
      { key: 'addressLine2', label: 'Address line 2', wide: true },
      { key: 'city', label: 'City' },
      { key: 'district', label: 'District' },
      { key: 'state', label: 'State' },
      { key: 'stateCode', label: 'State code', placeholder: 'Auto from GSTIN', maxlength: 2 },
      { key: 'pincode', label: 'Pincode', maxlength: 6 },
    ]},
    { title: 'Documents', fields: [
      { key: 'invoicePrefix', label: 'Invoice prefix', placeholder: 'e.g. IIIEKA' },
      { key: 'jobCardPrefix', label: 'Job card prefix', placeholder: 'e.g. JC-HilMot-KP1' },
      { key: 'courtCity', label: 'Court city (jurisdiction)' },
      { key: 'authorisedSignatory', label: 'Authorised signatory' },
    ]},
  ];

  form: Record<string, string> = {};

  ngOnInit(): void {
    this.api.getDealerProfile().subscribe({
      next: (p) => {
        this.fill(p);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err, 'Failed to load dealer profile.'));
        this.loading.set(false);
      },
    });
  }

  private fill(p: DealerProfile): void {
    const next: Record<string, string> = {};
    for (const s of this.sections) for (const f of s.fields) next[f.key] = (p[f.key] as string | undefined) ?? '';
    this.form = next;
    this.updatedAt.set(p.updatedAt ?? '');
  }

  onGstinChange(): void {
    const g = (this.form['gstin'] ?? '').trim().toUpperCase();
    this.form['gstin'] = g;
    if (g.length >= 2 && /^\d{2}/.test(g)) this.form['stateCode'] = g.substring(0, 2);
  }

  save(): void {
    this.saving.set(true);
    this.error.set('');
    const body: Record<string, string | null> = {};
    for (const k of Object.keys(this.form)) body[k] = this.form[k]?.trim() || null;
    this.api.saveDealerProfile(body as DealerProfile).subscribe({
      next: (p) => {
        this.fill(p);
        this.saving.set(false);
        this.ui.toast('Dealer profile saved');
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err, 'Failed to save dealer profile.'));
        this.saving.set(false);
      },
    });
  }
}
