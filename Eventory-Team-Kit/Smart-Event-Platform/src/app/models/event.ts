export interface NewEvent {
  customerId: string;
  name: string;
  type: string;
  date: string;
  // The team has yet to decide the location format and checklist entry fields.
  location: string | Readonly<Record<string, unknown>>;
  attendees: number;
  budget: number;
  description: string;
  image?: string;
  requirements: readonly unknown[];
}

export interface EventRecord extends NewEvent {
  id: string;
}

export type EventChanges = Partial<Omit<NewEvent, 'customerId'>>;
