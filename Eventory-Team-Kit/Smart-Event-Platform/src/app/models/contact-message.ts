export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  /** ISO 8601 date or date-time string. */
  date: string;
}
