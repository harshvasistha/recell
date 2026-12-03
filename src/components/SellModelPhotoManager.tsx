import React, { useState } from 'react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import app, { db } from '../lib/firebase';
import { useSellModelPhotos } from '../lib/sellModelPhotos';

export function SellModelPhotoManager() {
  const models = useSellModelPhotos();
  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  async function upload(id: string, file: File) {
    setBusy(id); setMessage('');
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) throw new Error('Choose a JPEG, PNG or WebP image under 10 MB.');
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable.');
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not process image.')), 'image/jpeg', 0.9));
      const target = ref(getStorage(app), `sell-models/${id}/${crypto.randomUUID()}.jpg`);
      await uploadBytes(target, blob, {contentType: 'image/jpeg'});
      await setDoc(doc(db, 'sell_model_images', id), {imageUrl: await getDownloadURL(target)});
      setMessage('Photo saved. The Sell Your Phone model card now uses this image.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Upload failed. Please retry.'); }
    finally { setBusy(''); }
  }
  return <section className="bg-white rounded-3xl p-6 border border-stone-200">
    <h2 className="text-xl font-bold">Sell Model Photos</h2>
    <p className="my-2 text-stone-600">Upload a genuine photo for each model shown in Sell Your Phone. Each model has its own image.</p>
    <div className="flex flex-wrap gap-3 my-5">
      <input aria-label="Search sell models" className="border rounded-xl p-3" placeholder="Search phone models…" value={search} onChange={e => setSearch(e.target.value)} />
      <select aria-label="Filter brand" className="border rounded-xl p-3" value={brand} onChange={e => setBrand(e.target.value)}><option value="">All brands</option>{[...new Set(models.map(m => m.brand))].sort().map(b => <option key={b}>{b}</option>)}</select>
    </div>
    {message && <p role="status" className="my-4">{message}</p>}
    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {models.filter(m => (!brand || m.brand === brand) && `${m.brand} ${m.name} ${m.variant}`.toLowerCase().includes(search.toLowerCase())).map(m => <article key={m.id} className="border rounded-2xl p-4">
        <img src={m.imageUrl} alt={`${m.brand} ${m.name}`} className="w-full h-36 object-contain" loading="lazy" />
        <h3 className="font-bold mt-3">{m.brand} {m.name}</h3><p className="text-sm text-stone-500">{m.variant}</p>
        <label className="block mt-3 text-sm font-semibold">{busy === m.id ? 'Uploading…' : 'Upload model photo'}<input aria-label={`Upload photo for ${m.name}`} className="block w-full mt-2 text-xs" type="file" accept="image/jpeg,image/png,image/webp" disabled={!!busy} onChange={e => { const file = e.target.files?.[0]; if (file) void upload(m.id, file); e.target.value = ''; }} /></label>
        <button className="mt-3 text-xs text-red-700" disabled={!!busy} onClick={async () => { setBusy(m.id); try { await deleteDoc(doc(db, 'sell_model_images', m.id)); setMessage('Default model image restored.'); } catch { setMessage('Could not reset photo.'); } finally { setBusy(''); } }}>Restore default photo</button>
      </article>)}
    </div>
  </section>;
}
