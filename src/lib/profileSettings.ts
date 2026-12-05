import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import app, { auth, db } from './firebase';
import type { UserProfile } from './dbService';

export type ProfileEdits = Pick<UserProfile, 'name' | 'email' | 'address' | 'pincode' | 'photoURL'>;
export async function updateOwnProfile(edits: ProfileEdits): Promise<UserProfile> {
  const account = auth.currentUser;
  if (!account) throw new Error('Sign in before editing your profile.');
  const name = edits.name.trim();
  const email = (edits.email || '').trim().toLowerCase();
  const address = (edits.address || '').trim();
  const pincode = (edits.pincode || '').trim();
  if (!name || name.length > 100) throw new Error('Enter a name of 1–100 characters.');
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) throw new Error('Enter a valid email address.');
  if (pincode && !/^[1-9]\d{5}$/.test(pincode)) throw new Error('Enter a valid 6-digit pincode.');
  if (address.length > 500) throw new Error('Keep your address under 500 characters.');
  const target = doc(db, 'users', account.uid);
  const existing = await getDoc(target);
  const current = existing.exists() ? existing.data() as UserProfile : {uid: account.uid, name, phone: account.phoneNumber || (/^\+91\d{10}$/.test(account.uid) ? account.uid : ''), role: 'customer' as const};
  const changes = {name, email, address, pincode, ...(edits.photoURL !== undefined ? {photoURL: edits.photoURL} : {})};
  if (auth.currentUser?.uid !== account.uid) throw new Error('Your account changed. Please try again.');
  await setDoc(target, {...(existing.exists() ? {} : current), ...changes, updatedAt: new Date().toISOString()}, {merge:true});
  return {...current, ...changes};
}

export async function uploadOwnPhoto(file: File): Promise<{url: string; remove: () => Promise<void>}> {
  const account = auth.currentUser;
  if (!account) throw new Error('Sign in before uploading a photo.');
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Choose a JPEG, PNG or WebP photo under 5 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) { bitmap.close(); throw new Error('Image processing is unavailable.'); }
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  const blob = await new Promise<Blob>((resolve,reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not process photo.')), 'image/jpeg', .85));
  if (auth.currentUser?.uid !== account.uid) throw new Error('Your account changed. Please try again.');
  const target = ref(getStorage(app), `profile-photos/${account.uid}/${crypto.randomUUID()}.jpg`);
  await uploadBytes(target, blob, {contentType:'image/jpeg'});
  return {url: await getDownloadURL(target), remove: () => deleteObject(target)};
}

export function accountSettingsError(error: unknown): string {
  const code = (error as {code?:string})?.code;
  if (code === 'auth/requires-recent-login') return 'For security, sign out and sign in again, then retry this change.';
  if (code === 'auth/email-already-in-use' || code === 'auth/credential-already-in-use') return 'That email belongs to another account. Use a different email or contact support; accounts are not merged automatically.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') return 'Your current password is incorrect.';
  if (code === 'auth/operation-not-allowed') return 'This sign-in option is disabled. Please contact support.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait before trying again.';
  if (code === 'auth/weak-password' || code === 'auth/password-does-not-meet-requirements') return 'Choose a stronger password that meets the account password policy.';
  return error instanceof Error ? error.message : 'Could not save this change. Please try again.';
}
