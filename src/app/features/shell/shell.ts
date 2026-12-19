import { Component, OnDestroy, OnInit, inject, computed, signal, effect } from '@angular/core';
import { RouterOutlet, RouterLink, Router, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { filter, map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/services/auth';
import { ApiService } from '../../core/services/api';
import { IdleTimeoutService } from '../../core/services/idle-timeout.service';
import { SeoService } from '../../core/services/seo.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { UiHostComponent } from '../../shared/components/ui-host/ui-host';
import { LabelLinkerService } from '../../shared/services/label-linker.service';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/job-cards': 'Job Cards',
  '/job-cards/new': 'New Job Card',
  '/inventory': 'Inventory',
  '/parts': 'Parts Catalogue',
  '/codes': 'Service Codes',
  '/billing': 'Billing',
  '/reports': 'Reports',
  '/users': 'Users',
  '/settings/dealer': 'Dealer Profile',
  '/technicians': 'Technicians',
  '/vehicles': 'Vehicles',
  '/attendance': 'Attendance',
  '/unauthorized': 'Access denied',
};

interface NavItem { label: string; link: string; icon: string; also?: string; staffHidden?: boolean; adminOnly?: boolean; }
interface NavGroup { label: string; items: NavItem[]; }

const NAV_GROUPS: NavGroup[] = [
  { label: 'Workshop', items: [
    { label: 'Dashboard', link: '/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { label: 'Job Cards', link: '/job-cards', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M9 13h6M9 17h4' },
    { label: 'Vehicles', link: '/vehicles', staffHidden: true, icon: 'M5 17a2 2 0 104 0 2 2 0 00-4 0zm10 0a2 2 0 104 0 2 2 0 00-4 0zM3 17V11l2.5-5.5h11L19 11v6M3 11h16M7 11V6.5' },
    { label: 'Billing', link: '/billing', staffHidden: true, icon: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z' },
    { label: 'Service Codes', link: '/codes', icon: 'M8 9l-3 3 3 3m8-6l3 3-3 3M13 6l-2 12' },
  ]},
  { label: 'Stock', items: [
    { label: 'Inventory', link: '/inventory', also: '/parts', staffHidden: true, icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4' },
  ]},
  { label: 'People', items: [
    { label: 'Technicians', link: '/technicians', staffHidden: true, icon: 'M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6z' },
    { label: 'Attendance', link: '/attendance', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
  ]},
  { label: 'Admin', items: [
    { label: 'Reports', link: '/reports', staffHidden: true, icon: 'M4 20V10m6 10V4m6 16v-7m4 7H2' },
    { label: 'Dealer Profile', link: '/settings/dealer', staffHidden: true, icon: 'M3 21h18M5 21V7l7-4 7 4v14M9 9h1m4 0h1M9 13h1m4 0h1M9 17h6' },
    { label: 'Users', link: '/users', adminOnly: true, icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z' },
  ]},
];

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, FormsModule, UiHostComponent],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class ShellComponent implements OnInit, OnDestroy {
  private a11y = inject(LabelLinkerService);
  auth        = inject(AuthService);
  idleTimeout = inject(IdleTimeoutService);
  private api    = inject(ApiService);
  private router = inject(Router);
  private seo    = inject(SeoService);

  today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  sidebarOpen     = signal(false);
  accountMenuOpen = signal(false);
  showChangePwd   = signal(false);
  changePwdForm   = signal({ current: '', next: '', confirm: '' });
  changePwdError  = signal('');
  changePwdDone   = signal(false);
  changePwdSaving = signal(false);

  navGroups = computed(() =>
    NAV_GROUPS
      .map(g => ({ label: g.label, items: g.items.filter(i => !(i.staffHidden && this.auth.isTechnician()) && !(i.adminOnly && !this.auth.isAdmin())) }))
      .filter(g => g.items.length > 0)
  );

  mobileTabs = computed(() => {
    const staff = this.auth.isTechnician();
    return staff
      ? [NAV_GROUPS[0].items[0], NAV_GROUPS[0].items[1], NAV_GROUPS[2].items[1]]
      : [NAV_GROUPS[0].items[0], NAV_GROUPS[0].items[1], NAV_GROUPS[0].items[3], NAV_GROUPS[1].items[0]];
  });

  searchText = signal('');

  isActive(item: NavItem): boolean {
    const u = (this.url() ?? '').split('?')[0];
    return u === item.link || u.startsWith(item.link + '/') || (!!item.also && (u === item.also || u.startsWith(item.also + '/')));
  }

  submitSearch(): void {
    const q = this.searchText().trim();
    this.router.navigate(['/job-cards'], { queryParams: q ? { q } : {} });
  }

  userInitial = computed(() => (this.auth.user()?.name ?? '?').charAt(0).toUpperCase());

  private url = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      map(e => {
        this.sidebarOpen.set(false);
        return (e as NavigationEnd).urlAfterRedirects;
      })
    ),
    { initialValue: this.router.url }
  );

  pageTitle = computed(() => {
    const u = this.url() ?? '';
    if (u.match(/^\/job-cards\/\d+$/)) return 'Job Card Detail';
    return PAGE_TITLES[u] ?? PAGE_TITLES[u.split('?')[0]] ?? 'Workshop';
  });

  private _ = effect(() => {
    this.seo.setPage({
      title: this.pageTitle(),
      description: 'Sevis auto workshop management — job cards, inventory, billing, and technician tracking.',
      url: `https://auto.sevis.store${this.url() ?? ''}`,
    });
  });

  ngOnInit(): void  { this.idleTimeout.start(); this.a11y.start(); }
  ngOnDestroy(): void { this.idleTimeout.stop(); this.a11y.stop(); }

  toggleSidebar() { this.sidebarOpen.update(v => !v); }
  toggleAccountMenu() { this.accountMenuOpen.update(v => !v); }

  openChangePwd() {
    this.accountMenuOpen.set(false);
    this.changePwdForm.set({ current: '', next: '', confirm: '' });
    this.changePwdError.set('');
    this.changePwdDone.set(false);
    this.showChangePwd.set(true);
  }

  closeChangePwd() { this.showChangePwd.set(false); }

  submitChangePwd() {
    const f = this.changePwdForm();
    this.changePwdError.set('');
    if (!f.current) { this.changePwdError.set('Current password is required.'); return; }
    if (f.next.length < 8) { this.changePwdError.set('New password must be at least 8 characters.'); return; }
    if (!/[A-Z]/.test(f.next)) { this.changePwdError.set('New password must contain at least one uppercase letter.'); return; }
    if (!/[0-9]/.test(f.next)) { this.changePwdError.set('New password must contain at least one digit.'); return; }
    if (f.next !== f.confirm) { this.changePwdError.set('Passwords do not match.'); return; }
    this.changePwdSaving.set(true);
    this.api.changePassword(f.current, f.next).subscribe({
      next: () => { this.changePwdDone.set(true); this.changePwdSaving.set(false); setTimeout(() => this.closeChangePwd(), 1500); },
      error: (err) => { this.changePwdError.set(apiErrorMessage(err, 'Failed to change password.')); this.changePwdSaving.set(false); },
    });
  }

  logout() {
    this.accountMenuOpen.set(false);
    this.api.logout().subscribe({
      complete: () => this.auth.clearSession(),
      error: () => this.auth.clearSession(),
    });
  }
}
