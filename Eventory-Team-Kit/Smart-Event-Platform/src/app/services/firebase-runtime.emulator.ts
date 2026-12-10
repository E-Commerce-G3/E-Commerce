import { type FirebaseApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase } from 'firebase/database';

const projectId = 'demo-eventory-passkeys';
const namespace = projectId + '-default-rtdb';
const databaseOrigin = 'http://127.0.0.1:9292';

export const eventoryApp = () => initializeApp({
  apiKey: 'demo-key',
  projectId,
  databaseURL: databaseOrigin + '?ns=' + namespace,
});
export const eventoryAuth = (app: FirebaseApp) => {
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9291', { disableWarnings: true });
  return auth;
};
export const eventoryDatabase = (app: FirebaseApp) => {
  const database = getDatabase(app);
  connectDatabaseEmulator(database, '127.0.0.1', 9292);
  return database;
};
export const accountUrl = (collection: 'users' | 'admins', uid: string) =>
  new URL(`${collection}/${encodeURIComponent(uid)}.json?ns=${namespace}`, databaseOrigin + '/');
