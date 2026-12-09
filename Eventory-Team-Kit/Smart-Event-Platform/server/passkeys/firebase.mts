import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { PasskeyError, type PasskeyIdentity } from './service.mts';

export function firebaseIdentity(projectId: string, databaseURL: string, emulator: boolean): PasskeyIdentity {
  const adminApp = initializeApp({
    projectId,
    databaseURL,
    ...(!emulator ? { credential: applicationDefault() } : {}),
    ...(process.env.PASSKEY_SIGNING_SERVICE_ACCOUNT && !emulator
      ? { serviceAccountId: process.env.PASSKEY_SIGNING_SERVICE_ACCOUNT } : {}),
  }, 'eventory-passkeys');
  const auth = getAuth(adminApp);
  const db = getDatabase(adminApp);
  const inactive = () => new PasskeyError(403, 'inactive', 'This account can’t sign in. Check its approval status or contact Eventory.');

  return {
    async verifySession(token) {
      try {
        const claims = await auth.verifyIdToken(token, true);
        return { uid: claims.uid, authTime: claims.auth_time, email: claims.email };
      } catch {
        throw new PasskeyError(401, 'sign-in-required', 'Your session could not be verified. Log in again.');
      }
    },
    async assertActive(uid, enrollmentTime) {
      const user = await auth.getUser(uid).catch((error) => {
        if (error?.code === 'auth/user-not-found') throw inactive();
        throw error;
      });
      if (user.disabled) throw inactive();
      if (enrollmentTime !== undefined && Date.parse(user.tokensValidAfterTime ?? '') > enrollmentTime * 1000) {
        throw new PasskeyError(403, 'reset-required', 'This passkey was enrolled before an account reset. Log in another way and replace it.');
      }
      const [accountSnapshot, adminSnapshot] = await Promise.all([
        db.ref(`users/${uid}`).get(),
        db.ref(`admins/${uid}`).get(),
      ]);
      const account = accountSnapshot.val();
      const isAdmin = adminSnapshot.val() === true;
      if (account?.status !== 'active' && !(account === null && isAdmin)) throw inactive();
    },
    createToken: (uid) => auth.createCustomToken(uid),
  };
}
