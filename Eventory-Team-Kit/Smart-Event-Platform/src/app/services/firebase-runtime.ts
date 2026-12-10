import { type FirebaseApp, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import config from '../../../firebase/web-config.json';

export const eventoryApp = () => initializeApp(config);
export const eventoryAuth = (app: FirebaseApp) => getAuth(app);
export const eventoryDatabase = (app: FirebaseApp) => getDatabase(app);
export const accountUrl = (collection: 'users' | 'admins', uid: string) =>
  new URL(`${collection}/${encodeURIComponent(uid)}.json`, config.databaseURL + '/');
