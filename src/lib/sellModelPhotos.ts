import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { SEED_DEVICE_MODELS } from '../data/initialData';
import { db } from './firebase';

export function useSellModelPhotos() {
  const [photos, setPhotos] = useState<Record<string, string>>({});
  useEffect(() => onSnapshot(collection(db, 'sell_model_images'), snapshot => {
    const next: Record<string, string> = {};
    snapshot.forEach(doc => { if (typeof doc.data().imageUrl === 'string') next[doc.id] = doc.data().imageUrl; });
    setPhotos(next);
  }, () => setPhotos({})), []);
  return SEED_DEVICE_MODELS.map(model => ({...model, imageUrl: photos[model.id] || model.imageUrl}));
}
