import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api';
import { AppUser } from '../../core/models/models';
import { StateComponent } from '../../shared/components/state/state';

type SortKey = 'name' | 'email' | 'role' | 'id';

const PAGE_SIZE = 25;
const TEST_PATTERN = /^(test|worker|idem|p4)/i;

const ROLE_STYLES: Record<string, { bg: string; fg: string }> = {
  ADMIN: { bg: '#f3e8ff', fg: '#7e22ce' },
  DEALER: { bg: '#dbeafe', fg: '#1d4ed8' },
  OWNER: { bg: '#dbeafe', fg: '#1d4ed8' },
  GM: { bg: '#e0e7ff', fg: '#4338ca' },
  MANAGER: { bg: '#e0e7ff', fg: '#4338ca' },
  SERVICE_ADVISOR: { bg: '#cffafe', fg: '#0e7490' },
  SUPERVISOR: { bg: '#ccfbf1', fg: '#0f766e' },
  SENIOR_TECHNICIAN: { bg: '#dcfce7', fg: '#15803d' },
  TECHNICIAN: { bg: '#dcfce7', fg: '#15803d' },
  HELPER: { bg: '#fef9c3', fg: '#a16207' },
  CUSTOMER: { bg: '#f1f5f9', fg: '#475569' },
  BROKER: { bg: '#ffedd5', fg: '#c2410c' },
};

@Component({
  selector: 'app-users',
  imports: [FormsModule, StateComponent],
  templateUrl: './users.html',
  styleUrl: './users.css',
})
export class UsersComponent implements OnInit {
  private api = inject(ApiService);

  users = signal<AppUser[]>([]);
  loading = signal(true);
  error = signal('');
  search = signal('');
  roleFilter = signal('');
  showTest = signal(false);
  sortKey = signal<SortKey>('id');
  sortDir = signal<1 | -1>(1);
  page = signal(1);

  isTest(u: AppUser): boolean {
    return TEST_PATTERN.test(u.name ?? '') || TEST_PATTERN.test((u.email ?? '').split('@')[0]);
  }

  visibleBase = computed(() =>
    this.showTest() ? this.users() : this.users().filter((u) => !this.isTest(u)),
  );
  testCount = computed(() => this.users().filter((u) => this.isTest(u)).length);

  roles = computed(() => {
    const counts = new Map<string, number>();
    this.visibleBase().forEach((u) => {
      if (u.role) counts.set(u.role, (counts.get(u.role) ?? 0) + 1);
    });
    return [...counts.entries()]
      .map(([role, count]) => ({ role, count }))
      .sort((a, b) => b.count - a.count);
  });

  filtered = computed(() => {
    const q = this.search().toLowerCase().trim();
    const role = this.roleFilter();
    let list = this.visibleBase();
    if (role) list = list.filter((u) => u.role === role);
    if (q) {
      list = list.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone ?? '').includes(q) ||
          (u.role ?? '').toLowerCase().includes(q),
      );
    }
    const key = this.sortKey();
    const dir = this.sortDir();
    return [...list].sort((a, b) => {
      const av = key === 'id' ? a.id : String(a[key] ?? '').toLowerCase();
      const bv = key === 'id' ? b.id : String(b[key] ?? '').toLowerCase();
      return av < bv ? -dir : av > bv ? dir : 0;
    });
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  pageRows = computed(() => {
    const p = Math.min(this.page(), this.totalPages());
    return this.filtered().slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);
  });
  rangeLabel = computed(() => {
    const total = this.filtered().length;
    if (!total) return '0 users';
    const p = Math.min(this.page(), this.totalPages());
    return `${(p - 1) * PAGE_SIZE + 1}–${Math.min(p * PAGE_SIZE, total)} of ${total}`;
  });

  setSearch(v: string): void {
    this.search.set(v);
    this.page.set(1);
  }
  setRole(r: string): void {
    this.roleFilter.set(r);
    this.page.set(1);
  }
  setShowTest(v: boolean): void {
    this.showTest.set(v);
    this.roleFilter.set('');
    this.page.set(1);
  }

  sort(key: SortKey): void {
    if (this.sortKey() === key) this.sortDir.set(this.sortDir() === 1 ? -1 : 1);
    else {
      this.sortKey.set(key);
      this.sortDir.set(1);
    }
    this.page.set(1);
  }

  sortMark(key: SortKey): string {
    return this.sortKey() === key ? (this.sortDir() === 1 ? '▲' : '▼') : '';
  }

  prev(): void {
    this.page.set(Math.max(1, this.page() - 1));
  }
  next(): void {
    this.page.set(Math.min(this.totalPages(), this.page() + 1));
  }

  roleLabel(role?: string): string {
    return (role ?? '').replace(/_/g, ' ');
  }
  roleStyle(role?: string): { bg: string; fg: string } {
    return ROLE_STYLES[role ?? ''] ?? { bg: '#f1f5f9', fg: '#475569' };
  }

  initials(name: string): string {
    return name
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }

  avatarColor(name: string): string {
    const colors = [
      '#3b82f6',
      '#8b5cf6',
      '#06b6d4',
      '#10b981',
      '#f59e0b',
      '#ef4444',
      '#ec4899',
      '#6366f1',
    ];
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % colors.length;
    return colors[h];
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.getUsers().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load users.');
        this.loading.set(false);
      },
    });
  }
}
