import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api';
import { AuthService } from '../../core/services/auth';
import { Technician, TechnicianSalary } from '../../core/models/models';
import { apiErrorMessage } from '../../core/utils/api-error';
import { UiService } from '../../shared/services/ui.service';
import { StateComponent } from '../../shared/components/state/state';

const BLANK = (): Partial<Technician> => ({ name: '', phone: '', specialisation: 'MECHANICAL', employeeCode: '', panNumber: '', aadhaarNumber: '', baseRate: 100, userId: null, supervisorTechnicianId: null });
const BLANK_LOGIN = () => ({ email: '', password: '', role: 'TECHNICIAN' });

// Workshop staff hierarchy — every one of these is created the same way a
// technician always was (Technician record + DealerTechnicianAssignment to
// this dealer), the login role just reflects where they sit in the ladder.
const STAFF_ROLES = [
  { value: 'HELPER', label: 'Helper' },
  { value: 'TECHNICIAN', label: 'Technician' },
  { value: 'SENIOR_TECHNICIAN', label: 'Senior Technician' },
  { value: 'SUPERVISOR', label: 'Supervisor' },
  { value: 'SERVICE_ADVISOR', label: 'Service Advisor' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'GM', label: 'GM' },
  { value: 'OWNER', label: 'Owner' },
];

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// Standard Indian PAN format: 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F).
const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

@Component({
  selector: 'app-technicians',
  imports: [FormsModule, StateComponent],
  templateUrl: './technicians.html',
  styleUrl: './technicians.css',
})
export class TechniciansComponent implements OnInit {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private ui = inject(UiService);
  canManageSalary = computed(() => ['ADMIN', 'DEALER', 'OWNER', 'GM', 'MANAGER'].includes(this.auth.user()?.role ?? ''));

  technicians = signal<Technician[]>([]);
  loading = signal(true);
  error = signal('');
  search = signal('');
  statusFilter = signal<'active' | 'inactive' | 'all'>('active');
  specFilter = signal('');
  showTest = signal(false);
  menuOpenId = signal<number | null>(null);
  detail = signal<Technician | null>(null);

  // Add/Edit modal
  showForm = signal(false);
  saving = signal(false);
  formError = signal('');
  editingId = signal<number | null>(null);
  form = signal<Partial<Technician>>(BLANK());
  loginForm = signal(BLANK_LOGIN());

  specialisations = ['MECHANICAL', 'ELECTRICAL', 'BODYWORK', 'AC', 'GENERAL'];
  staffRoles = STAFF_ROLES;
  months = MONTHS;

  // Salary modal
  salaryTechnician = signal<Technician | null>(null);
  salaries = signal<TechnicianSalary[]>([]);
  salaryLoading = signal(false);
  savingSalary = signal(false);
  salaryError = signal('');
  salaryForm = signal({ month: new Date().getMonth() + 1, year: new Date().getFullYear(), baseSalary: 0, bonus: 0, deductions: 0, notes: '' });

  isTest(t: Technician): boolean {
    return /^(test|idem|p4|worker)/i.test(t.name ?? '') || /^EMP-TEST/i.test(t.employeeCode ?? '');
  }

  testCount = computed(() => this.technicians().filter(t => this.isTest(t)).length);

  specOptions = computed(() => [...new Set(this.technicians().map(t => t.specialisation).filter((x): x is string => !!x))].sort());

  filtered = computed(() => {
    const q = this.search().toLowerCase().trim();
    const status = this.statusFilter();
    const spec = this.specFilter();
    const withTest = this.showTest();
    return this.technicians().filter(t => {
      if (!withTest && this.isTest(t)) return false;
      if (status === 'active' && !t.active) return false;
      if (status === 'inactive' && t.active) return false;
      if (spec && t.specialisation !== spec) return false;
      if (!q) return true;
      return t.name.toLowerCase().includes(q) ||
        (t.employeeCode ?? '').toLowerCase().includes(q) ||
        (t.specialisation ?? '').toLowerCase().includes(q) ||
        (t.phone ?? '').includes(q);
    });
  });

  toggleMenu(id: number, ev: Event): void {
    ev.stopPropagation();
    this.menuOpenId.set(this.menuOpenId() === id ? null : id);
  }

  closeMenu(): void { this.menuOpenId.set(null); }

  openDetail(t: Technician): void { this.closeMenu(); this.detail.set(t); }
  closeDetail(): void { this.detail.set(null); }

  specLabel(s?: string): string { return (s ?? '').replace(/_/g, ' '); }

  ngOnInit(): void { this.load(); }

  load(): void {
    this.api.getTechnicians().subscribe({
      next: (list) => { this.technicians.set(list); this.loading.set(false); },
      error: () => { this.error.set('Failed to load technicians.'); this.loading.set(false); },
    });
  }

  // ── Add/Edit ──────────────────────────────────────────────────────────────
  openAdd(): void {
    this.editingId.set(null);
    this.form.set(BLANK());
    this.loginForm.set(BLANK_LOGIN());
    this.formError.set('');
    this.showForm.set(true);
  }

  openEdit(t: Technician): void {
    this.closeMenu();
    this.editingId.set(t.id);
    this.form.set({ name: t.name, phone: t.phone, specialisation: t.specialisation, employeeCode: t.employeeCode, panNumber: '', aadhaarNumber: '', baseRate: t.baseRate || 100, userId: t.userId ?? null, supervisorTechnicianId: t.supervisorTechnicianId ?? null });
    this.formError.set('');
    this.showForm.set(true);
  }

  // Anyone but the person currently being edited — "reports to" is one level (direct
  // supervisor only), so no rank filtering here; see TechnicianController.validateSupervisor
  // for the one constraint actually enforced (same dealer, not yourself).
  supervisorOptions = computed(() => {
    const editing = this.editingId();
    return this.technicians().filter(t => t.active && t.id !== editing);
  });

  closeForm(): void { this.showForm.set(false); }

  save(): void {
    const f = this.form();
    const lf = this.loginForm();
    const id = this.editingId();

    if (!f.name?.trim()) { this.formError.set('Name is required.'); return; }

    // Checked before the login account is created below — an invalid PAN used to only
    // surface once technician-record creation itself failed, which by then had already
    // created a real (orphaned) login with no technician profile attached to it.
    const pan = f.panNumber?.trim().toUpperCase();
    if (pan && !PAN_PATTERN.test(pan)) {
      this.formError.set('PAN must be in the format ABCDE1234F (5 letters, 4 digits, 1 letter).');
      return;
    }

    if (!id) {
      if (!lf.email?.trim()) { this.formError.set('Login email is required.'); return; }
      if (!lf.password || lf.password.length < 8) { this.formError.set('Password must be at least 8 characters.'); return; }
      if (!/[A-Z]/.test(lf.password)) { this.formError.set('Password must contain at least one uppercase letter.'); return; }
      if (!/[0-9]/.test(lf.password)) { this.formError.set('Password must contain at least one digit.'); return; }
    }

    this.saving.set(true);
    this.formError.set('');

    if (id) {
      this.api.updateTechnician(id, f).subscribe({
        next: () => { this.saving.set(false); this.closeForm(); this.ui.toast('Technician updated'); this.load(); },
        error: (err) => { this.formError.set(apiErrorMessage(err, 'Failed to save.')); this.saving.set(false); },
      });
      return;
    }

    // New technician: create login first, then create technician with userId
    this.api.registerTechnician({ name: f.name!.trim(), email: lf.email.trim(), password: lf.password, phone: f.phone, role: lf.role }).subscribe({
      next: (res) => {
        this.api.createTechnician({ ...f, userId: res.userId }).subscribe({
          next: () => { this.saving.set(false); this.closeForm(); this.load(); },
          error: (err) => { this.formError.set(apiErrorMessage(err, 'Failed to create technician.')); this.saving.set(false); },
        });
      },
      error: (err) => { this.formError.set(apiErrorMessage(err, 'Failed to create login account.')); this.saving.set(false); },
    });
  }

  async deactivate(t: Technician): Promise<void> {
    this.closeMenu();
    if (!await this.ui.confirm(`Mark ${t.name} as inactive? Their historical records will be preserved.`, { title: 'Deactivate technician', confirmLabel: 'Deactivate' })) return;
    this.api.deleteTechnician(t.id).subscribe({
      next: () => { this.ui.toast(`${t.name} deactivated`); this.load(); },
      error: (err) => this.ui.error(apiErrorMessage(err, 'Could not deactivate.')),
    });
  }

  async reassign(t: Technician): Promise<void> {
    this.closeMenu();
    if (!await this.ui.confirm(`Re-activate ${t.name} at this dealer? A new assignment will be created.`, { title: 'Re-activate technician', confirmLabel: 'Re-activate', danger: false })) return;
    this.api.reassignTechnician(t.id, { specialisation: t.specialisation }).subscribe({
      next: () => { this.ui.toast(`${t.name} re-activated`); this.load(); },
      error: (err) => this.ui.error(apiErrorMessage(err, 'Could not re-activate.')),
    });
  }

  // ── Salary ────────────────────────────────────────────────────────────────
  openSalary(t: Technician): void {
    this.closeMenu();
    this.salaryTechnician.set(t);
    this.salaryError.set('');
    this.salaryForm.set({ month: new Date().getMonth() + 1, year: new Date().getFullYear(), baseSalary: 0, bonus: 0, deductions: 0, notes: '' });
    this.salaryLoading.set(true);
    this.api.getSalariesByTechnician(t.id).subscribe({
      next: (list) => { this.salaries.set(list); this.salaryLoading.set(false); },
      error: () => this.salaryLoading.set(false),
    });
  }

  closeSalary(): void { this.salaryTechnician.set(null); }

  saveSalary(): void {
    const t = this.salaryTechnician();
    if (!t) return;
    const f = this.salaryForm();
    this.savingSalary.set(true);
    this.salaryError.set('');
    this.api.upsertSalary({ technicianId: t.id, ...f }).subscribe({
      next: () => {
        this.savingSalary.set(false);
        this.api.getSalariesByTechnician(t.id).subscribe({ next: (list) => this.salaries.set(list) });
      },
      error: (err) => { this.salaryError.set(apiErrorMessage(err, 'Failed to save salary.')); this.savingSalary.set(false); },
    });
  }

  markPaid(s: TechnicianSalary): void {
    const t = this.salaryTechnician();
    if (!t) return;
    this.api.markSalaryPaid(s.id).subscribe({
      next: () => this.api.getSalariesByTechnician(t.id).subscribe({ next: (list) => this.salaries.set(list) }),
    });
  }

  async deleteSalary(s: TechnicianSalary): Promise<void> {
    const t = this.salaryTechnician();
    if (!t || !await this.ui.confirm('Delete this salary record?', { title: 'Delete salary record', confirmLabel: 'Delete' })) return;
    this.api.deleteSalary(s.id).subscribe({
      next: () => this.api.getSalariesByTechnician(t.id).subscribe({ next: (list) => this.salaries.set(list) }),
    });
  }

  netPay(): number {
    const f = this.salaryForm();
    return (f.baseSalary || 0) + (f.bonus || 0) - (f.deductions || 0);
  }

  monthName(m: number): string { return MONTHS[m - 1]; }

  initials(name: string): string {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }

  fmtDate(d: string | undefined): string {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  fmt(n: number): string {
    return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }
}
