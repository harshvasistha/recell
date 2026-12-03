import { useEffect, useState } from 'react';
import { onIdTokenChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';

// Only a server-managed UID allowlist grants access. Never trust profile roles or localStorage.
export function useAdminAccess() {
  const [state, setState] = useState<{ready: boolean; user: User | null; admin: boolean}>({ready: false, user: null, admin: false});
  useEffect(() => {
    let generation = 0;
    let stopAccess = () => {};
    const stopAuth = onIdTokenChanged(auth, user => {
      const current = ++generation;
      stopAccess();
      setState({ready: !user, user, admin: false});
      if (!user) return;
      stopAccess = onSnapshot(doc(db, 'private', 'adminAccess'), {includeMetadataChanges: true}, snapshot => {
        if (current !== generation) return;
        const uids = snapshot.data()?.uids;
        setState({ready: true, user, admin: !snapshot.metadata.fromCache && Array.isArray(uids) && uids.length > 0 && uids.length <= 2 && uids.includes(user.uid)});
      }, () => { if (current === generation) setState({ready: true, user, admin: false}); });
    });
    return () => { generation++; stopAuth(); stopAccess(); };
  }, []);
  return state;
}
