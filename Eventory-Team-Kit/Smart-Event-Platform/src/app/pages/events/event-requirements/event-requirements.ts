import { UiEmptyState, UiIcon, UiPageHeader, UiSheet } from '../../../shared/ui';
import { Component, DestroyRef, inject, type OnInit, signal } from '@angular/core';
import { EventPlannerPage } from '../../ai/a/event-planner/event-planner';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { EventRecord } from '../../../models/event';
import { AuthService } from '../../../services/auth';
import { BookingCatalog, CATALOG_RESOURCES, type CatalogResource } from '../../../services/booking-catalog';
import { EventsApi } from '../../../services/events-api';

interface RequirementLink {
  resource: CatalogResource;
  id: string;
  name: string;
}

interface Requirement {
  id: string;
  label: string;
  quantity: number;
  fulfilled: boolean;
  links: readonly RequirementLink[];
}

function isRequirement(value: unknown): value is Requirement {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<Requirement>;
  return typeof row.id === 'string' && typeof row.label === 'string' &&
    typeof row.quantity === 'number' && typeof row.fulfilled === 'boolean' && Array.isArray(row.links) &&
    row.links.every((link) => link && typeof link.id === 'string' &&
      typeof link.name === 'string' && CATALOG_RESOURCES.includes(link.resource));
}

@Component({
  selector: 'app-event-requirements',
  imports: [RouterLink, ReactiveFormsModule, EventPlannerPage, UiPageHeader, UiIcon, UiSheet, UiEmptyState],
  templateUrl: './event-requirements.html',
  styleUrls: ['../events.css', './event-requirements.css'],
})
export class EventRequirements implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);
  private readonly events = inject(EventsApi);
  private readonly catalog = inject(BookingCatalog);
  private readonly builder = inject(FormBuilder).nonNullable;
  private original: readonly unknown[] = [];
  private otherEntries: readonly unknown[] = [];
  private version = 0;
  private searchVersion = 0;

  protected readonly event = signal<EventRecord | null>(null);
  protected readonly entries = signal<Requirement[]>([]);
  protected readonly linksMissing = signal<Set<string>>(new Set());
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly changed = signal(false);
  protected readonly editing = signal<string | null>(null);
  protected readonly linking = signal<string | null>(null);
  protected readonly searching = signal(false);
  protected readonly results = signal<RequirementLink[]>([]);
  protected readonly searchNotice = signal('');
  protected readonly checklist = this.builder.group({
    label: ['', [Validators.required, Validators.maxLength(120)]],
    quantity: [1, [Validators.required, Validators.min(1)]],
  });
  protected readonly searchText = this.builder.control('');

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => void this.load(params.get('id') ?? ''));
  }

  protected retry(): void { void this.load(this.route.snapshot.paramMap.get('id') ?? ''); }

  protected edit(entry: Requirement): void {
    this.editing.set(entry.id);
    this.checklist.setValue({ label: entry.label, quantity: entry.quantity });
  }

  protected resetEdit(): void {
    this.editing.set(null);
    this.checklist.reset({ label: '', quantity: 1 });
  }

  protected addOrUpdate(): void {
    if (this.saving()) return;
    this.error.set('');
    const { label, quantity } = this.checklist.getRawValue();
    if (this.checklist.invalid || !label.trim() || !Number.isInteger(quantity) || quantity < 1) {
      this.error.set('Enter a requirement name and a positive whole quantity.');
      return;
    }
    const id = this.editing();
    if (id) {
      this.modify(id, (entry) => ({ ...entry, label: label.trim(), quantity }));
    } else {
      this.entries.update((entries) => [...entries, {
        id: crypto.randomUUID(), label: label.trim(), quantity, fulfilled: false, links: [],
      }]);
      this.markChanged();
    }
    this.resetEdit();
  }

  protected toggle(entry: Requirement, fulfilled: boolean): void {
    this.modify(entry.id, (current) => ({ ...current, fulfilled }));
  }

  protected removeEntry(entry: Requirement): void {
    this.entries.update((entries) => entries.filter((current) => current.id !== entry.id));
    if (this.editing() === entry.id) this.resetEdit();
    if (this.linking() === entry.id) this.closeSearch();
    this.markChanged();
  }

  protected openSearch(entry: Requirement): void {
    this.closeSearch();
    this.linking.set(entry.id);
  }

  protected closeSearch(): void {
    ++this.searchVersion;
    this.linking.set(null);
    this.results.set([]);
    this.searchText.reset();
    this.searching.set(false);
    this.searchNotice.set('');
  }

  protected async search(): Promise<void> {
    const query = this.searchText.getRawValue().trim();
    const version = ++this.searchVersion;
    this.results.set([]);
    this.searchNotice.set('');
    if (!query) {
      this.searchNotice.set('Enter a product or service name.');
      return;
    }
    this.searching.set(true);
    const requests = await Promise.allSettled(CATALOG_RESOURCES.map((resource) => this.catalog.search(resource, query)));
    if (version !== this.searchVersion) return;
    const results = requests.flatMap((result, index) => result.status === 'fulfilled' && result.value
      ? result.value.slice(0, 10).map((item) => ({ id: item.id, name: item.name, resource: CATALOG_RESOURCES[index] }))
      : []);
    this.results.set(results);
    const unavailable = requests.filter((result) => result.status === 'rejected' || !result.value).length;
    if (unavailable === requests.length) {
      this.searchNotice.set('Catalog APIs are not connected yet. You can still save your checklist.');
    } else if (unavailable) {
      this.searchNotice.set('Showing matches from the catalogs that are available.');
    } else if (!results.length) {
      this.searchNotice.set('No catalog items match your search.');
    }
    this.searching.set(false);
  }

  protected link(item: RequirementLink): void {
    const id = this.linking();
    if (!id) return;
    this.modify(id, (entry) => entry.links.some((link) => this.linkKey(link) === this.linkKey(item))
      ? entry
      : { ...entry, links: [...entry.links, item] });
    this.closeSearch();
  }

  protected unlink(entry: Requirement, item: RequirementLink): void {
    this.modify(entry.id, (current) => ({
      ...current, links: current.links.filter((link) => this.linkKey(link) !== this.linkKey(item)),
    }));
  }

  protected linkKey(link: RequirementLink): string { return `${link.resource}:${link.id}`; }

  protected async save(): Promise<void> {
    const event = this.event();
    if (!event || this.saving() || !this.changed()) return;
    this.saving.set(true);
    this.error.set('');
    this.message.set('');
    try {
      const user = await this.auth.ready();
      const fresh = user && await this.events.findForCustomer(event.id, user.uid);
      if (!fresh) throw new Error('This event could not be found in your account.');
      if (JSON.stringify(fresh.requirements ?? []) !== JSON.stringify(this.original)) {
        throw new Error('The checklist changed elsewhere. Reload the page before saving again.');
      }
      const requirements = [...this.entries(), ...this.otherEntries];
      await this.events.update(event.id, { requirements });
      this.original = requirements;
      this.changed.set(false);
      this.message.set('Requirements saved.');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not save the checklist.');
    } finally {
      this.saving.set(false);
    }
  }

  private async load(id: string): Promise<void> {
    const version = ++this.version;
    this.loading.set(true);
    this.changed.set(false);
    this.event.set(null);
    this.error.set('');
    this.message.set('');
    this.resetEdit();
    this.closeSearch();
    this.linksMissing.set(new Set());
    try {
      const user = await this.auth.ready();
      const event = user && await this.events.findForCustomer(id, user.uid);
      if (!event) throw new Error('This event could not be found in your account.');
      if (version !== this.version) return;
      this.original = Array.isArray(event.requirements) ? event.requirements : [];
      const entries: Requirement[] = [];
      const other: unknown[] = [];
      const ids = new Set<string>();
      for (const row of this.original) {
        if (isRequirement(row) && !ids.has(row.id)) {
          ids.add(row.id);
          entries.push(row);
        } else {
          other.push(row);
        }
      }
      this.otherEntries = other;
      this.entries.set(entries);
      this.event.set(event);
      this.loading.set(false);
      const uniqueLinks = new Map(entries.flatMap((entry) => entry.links.map((link) => [this.linkKey(link), link] as const)));
      const availability = await Promise.allSettled([...uniqueLinks].filter(([, link]) => this.catalog.configured(link.resource))
        .map(async ([key, link]) => ({ key, item: await this.catalog.item(link.resource, link.id) })));
      if (version === this.version) {
        this.linksMissing.set(new Set(availability.flatMap((result) =>
          result.status === 'fulfilled' && !result.value.item ? [result.value.key] : [],
        )));
      }
    } catch (error) {
      if (version === this.version) {
        this.error.set(error instanceof Error ? error.message : 'Could not open the checklist.');
      }
    } finally {
      if (version === this.version) this.loading.set(false);
    }
  }

  private modify(id: string, change: (entry: Requirement) => Requirement): void {
    this.entries.update((entries) => entries.map((entry) => entry.id === id ? change(entry) : entry));
    this.markChanged();
  }

  private markChanged(): void {
    this.changed.set(true);
    this.message.set('');
  }
}
