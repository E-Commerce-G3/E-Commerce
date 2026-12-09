import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

type Ceremony = 'enroll' | 'login';
type Challenge = { challenge: string; uid: string | null };
export type StoredCredential = {
  id: string;
  uid: string;
  publicKey: Uint8Array;
  counter: number;
  revision: number;
  createdAt: number;
};

const CHALLENGE_TTL = 180_000;
export const MAX_PASSKEYS = 10;

export class PasskeyStore {
  private readonly db: DatabaseSync;

  constructor(path: string, scope: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS credentials (
        id TEXT PRIMARY KEY, uid TEXT NOT NULL, publicKey BLOB NOT NULL,
        counter INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 0, createdAt INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX IF NOT EXISTS credentials_uid ON credentials(uid);
      CREATE TABLE IF NOT EXISTS challenges (
        id TEXT PRIMARY KEY, kind TEXT NOT NULL, uid TEXT, challenge TEXT NOT NULL, expires INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX IF NOT EXISTS challenges_expires ON challenges(expires);
      CREATE TABLE IF NOT EXISTS scope (slot INTEGER PRIMARY KEY CHECK (slot = 1), value TEXT NOT NULL) STRICT;
    `);
    this.db.prepare('INSERT OR IGNORE INTO scope VALUES (1, ?)').run(scope);
    if (this.db.prepare('SELECT value FROM scope WHERE slot = 1').get()?.value !== scope) {
      this.db.close();
      throw new Error('The passkey database belongs to a different Firebase project or WebAuthn site.');
    }
  }

  issue(kind: Ceremony, uid: string | null, challenge: string, now = Date.now()): string | null {
    if ((this.db.prepare('SELECT count(*) AS total FROM challenges WHERE expires > ?').get(now)?.total as number) >= 1000) {
      return null;
    }
    this.db.prepare('DELETE FROM challenges WHERE expires <= ?').run(now);
    const id = randomBytes(32).toString('base64url');
    this.db.prepare('INSERT INTO challenges VALUES (?, ?, ?, ?, ?)').run(
      this.digest(id), kind, uid, challenge, now + CHALLENGE_TTL,
    );
    return id;
  }

  consume(id: string, kind: Ceremony, uid: string | null, now = Date.now()): Challenge | undefined {
    return this.db.prepare(`
      DELETE FROM challenges WHERE id = ? AND kind = ? AND uid IS ? AND expires > ?
      RETURNING challenge, uid
    `).get(this.digest(id), kind, uid, now) as Challenge | undefined;
  }

  list(uid: string): { id: string; createdAt: number }[] {
    return this.db.prepare('SELECT id, createdAt FROM credentials WHERE uid = ? ORDER BY createdAt')
      .all(uid) as { id: string; createdAt: number }[];
  }

  get(id: string): StoredCredential | undefined {
    return this.db.prepare('SELECT * FROM credentials WHERE id = ?').get(id) as StoredCredential | undefined;
  }

  enroll(uid: string, credential: { id: string; publicKey: Uint8Array; counter: number }): boolean {
    const result = this.db.prepare(`
      INSERT OR IGNORE INTO credentials (id, uid, publicKey, counter, createdAt)
      SELECT ?, ?, ?, ?, ? WHERE (SELECT count(*) FROM credentials WHERE uid = ?) < ?
    `).run(credential.id, uid, credential.publicKey, credential.counter, Date.now(), uid, MAX_PASSKEYS);
    return result.changes === 1;
  }

  advance(credential: StoredCredential, counter: number): boolean {
    return this.db.prepare(`
      UPDATE credentials SET counter = ?, revision = revision + 1 WHERE id = ? AND uid = ? AND revision = ?
    `).run(counter, credential.id, credential.uid, credential.revision).changes === 1;
  }

  remove(uid: string, id: string): boolean {
    return this.db.prepare('DELETE FROM credentials WHERE id = ? AND uid = ?').run(id, uid).changes === 1;
  }

  close(): void {
    this.db.close();
  }

  private digest(id: string): string {
    return createHash('sha256').update(id).digest('hex');
  }
}
