import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../../core/services/api';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { JobCardSummary, VehicleRecord } from '../../../core/models/models';

@Component({
  selector: 'app-job-card-create',
  imports: [FormsModule],
  templateUrl: './job-card-create.html',
  styleUrl: './job-card-create.css',
})
export class JobCardCreateComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);

  private vehicles: VehicleRecord[] = [];
  private pastCards: JobCardSummary[] = [];
  regHint = signal('');

  loading = signal(false);
  error = signal('');

  serviceTypes = [
    'PERIODIC_SERVICE',
    'RUNNING_REPAIR',
    'BODYWORK',
    'INSPECTION',
    'ACCIDENTAL',
    'WARRANTY',
  ];

  fuelTypes = ['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'HYBRID'];

  // Form model
  form = {
    customer: { phone: '', name: '', email: '', address: '' },
    vehicle: {
      regNumber: '', make: '', model: '', variant: '',
      year: null as number | null, fuelType: '', color: '', chassisNo: '',
    },
    serviceType: 'PERIODIC_SERVICE',
    kmIn: null as number | null,
    advisorName: '',
    expectedDelivery: '',
    customerComplaint: '',
  };

  ngOnInit(): void {
    this.api.getVehicles().subscribe({ next: v => (this.vehicles = v), error: () => {} });
    this.api.getJobCards().subscribe({ next: c => (this.pastCards = c), error: () => {} });
  }

  lookupVehicle(): void {
    const norm = (s: string) => (s ?? '').replace(/\s+/g, '').toUpperCase();
    const reg = norm(this.form.vehicle.regNumber);
    if (reg.length < 6) return;
    this.form.vehicle.regNumber = reg;
    const v = this.vehicles.find(x => norm(x.regNumber) === reg);
    if (!v) return;
    const f = this.form.vehicle;
    f.make = f.make || v.make || '';
    f.model = f.model || v.model || '';
    f.variant = f.variant || v.variant || '';
    f.year = f.year ?? v.year ?? null;
    f.fuelType = f.fuelType || v.fuelType || '';
    f.color = f.color || v.color || '';
    f.chassisNo = f.chassisNo || v.chassisNo || '';
    const last = this.pastCards.find(c => norm(c.vehicleRegNumber) === reg);
    if (last && !this.form.customer.phone) {
      this.form.customer.phone = last.customerPhone;
      this.form.customer.name = this.form.customer.name || last.customerName;
    }
    this.regHint.set('Known vehicle — details filled in');
  }

  labelOf(s: string): string {
    return s.replace(/_/g, ' ');
  }

  onSubmit(): void {
    if (
      !this.form.customer.phone ||
      !this.form.customer.name ||
      !this.form.vehicle.regNumber ||
      !this.form.vehicle.make ||
      !this.form.vehicle.model
    ) {
      this.error.set('Customer phone, name, vehicle registration, make and model are required.');
      return;
    }

    this.loading.set(true);
    this.error.set('');

    const body = {
      customer: {
        phone: this.form.customer.phone,
        name: this.form.customer.name,
        email: this.form.customer.email || null,
        address: this.form.customer.address || null,
      },
      vehicle: {
        regNumber: this.form.vehicle.regNumber,
        make: this.form.vehicle.make || null,
        model: this.form.vehicle.model || null,
        variant: this.form.vehicle.variant || null,
        year: this.form.vehicle.year || null,
        fuelType: this.form.vehicle.fuelType || null,
        color: this.form.vehicle.color || null,
        chassisNo: this.form.vehicle.chassisNo || null,
      },
      serviceType: this.form.serviceType,
      kmIn: this.form.kmIn ?? 0,
      advisorName: this.form.advisorName || null,
      expectedDelivery: this.form.expectedDelivery || null,
      customerComplaint: this.form.customerComplaint || null,
    };

    this.api.createJobCard(body).subscribe({
      next: (jc) => {
        this.router.navigate(['/job-cards', jc.id]);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err, 'Failed to create job card.'));
        this.loading.set(false);
      },
    });
  }

  cancel(): void {
    this.router.navigate(['/job-cards']);
  }
}
