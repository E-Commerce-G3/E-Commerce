// Brief 13: AI Event Schedule Generator. Agent A.
// Start and end time, sessions, speakers and breaks → a proposed timetable the customer edits
// and saves into the event (the page saves through Abdallah's EventsApi).
import { bad, int, type Feature } from '../core/feature.ts';
import { describeEvent, readEventInput } from '../core/event-context.ts';
import { askJson, MODELS } from '../core/llm.ts';
import { JSON_ONLY } from './a-planner-common.ts';

interface Slot {
  start: string;
  end: string;
  title: string;
  type: 'session' | 'break' | 'meal' | 'opening' | 'closing' | 'networking' | 'other';
  speaker?: string;
}

const time = (v: unknown, field: string) => {
  const s = String(v ?? '');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) bad(`Enter the ${field} as HH:MM (24-hour).`);
  return s;
};
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

const feature: Feature = {
  brief: [13],
  name: 'planner-schedule',
  async handle(body) {
    const event = readEventInput(body);
    const start = time(body.startTime, 'start time');
    const end = time(body.endTime, 'end time');
    if (minutes(end) <= minutes(start)) bad('The end time must be after the start time.');
    const sessions = int(body.sessions, 'number of sessions', { min: 1, max: 30 })!;
    const breaks = int(body.breaks ?? 1, 'number of breaks', { min: 0, max: 10 })!;
    const speakers: string[] = Array.isArray(body.speakers)
      ? body.speakers.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 30)
      : [];
    if (speakers.some((s) => s.length > 80)) bad('A speaker name is too long (max 80 characters).');

    const result = await askJson<{ slots: Slot[]; notes: string[] }>(
      [
        {
          role: 'system',
          content:
            `You build event timetables. Use exactly ${sessions} session slot(s) and ${breaks} break(s) (meals count as breaks), inside ${start}–${end}, with no gaps or overlaps, in time order, times as HH:MM. ` +
            'Assign speakers to sessions in the order given (a speaker may take more than one session if there are fewer speakers). Add a short opening and closing if they fit. ' +
            `${JSON_ONLY} Shape: {"slots": [{"start": "HH:MM", "end": "HH:MM", "title": string, "type": "session"|"break"|"meal"|"opening"|"closing"|"networking"|"other", "speaker": string}], "notes": [string] (0-3 tips)}`,
        },
        { role: 'user', content: `${describeEvent(event)}\nStart ${start}, end ${end}. Sessions: ${sessions}. Breaks: ${breaks}. Speakers: ${speakers.join(', ') || 'not given'}.` },
      ],
      { model: MODELS.agent },
    );
    // Keep only well-formed slots inside the day, in order.
    const slots = (result.slots ?? [])
      .filter((s) => /^\d{2}:\d{2}$/.test(s?.start) && /^\d{2}:\d{2}$/.test(s?.end) && minutes(s.end) > minutes(s.start))
      .filter((s) => minutes(s.start) >= minutes(start) && minutes(s.end) <= minutes(end))
      .sort((a, b) => minutes(a.start) - minutes(b.start))
      .slice(0, 40);
    if (!slots.length) bad('The AI could not build a schedule for those times. Try again.');
    return { start, end, slots, notes: (result.notes ?? []).slice(0, 3) };
  },
};

export default feature;
