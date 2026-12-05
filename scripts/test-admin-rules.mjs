import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, query, where } from 'firebase/firestore';
import { ref, uploadBytes, getMetadata, deleteObject } from 'firebase/storage';
const env = await initializeTestEnvironment({projectId: 'demo-recell-admin', firestore: {rules: readFileSync('firestore.rules', 'utf8')}, storage: {rules: readFileSync('storage.rules', 'utf8')}});
let checks = 0;
const yes = async p => { await assertSucceeds(p); checks++; };
const no = async p => { await assertFails(p); checks++; };
try {
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'private/adminAccess'), {uids: ['owner', 'client']});
    await setDoc(doc(db, 'system/catalog'), {products: []});
    for (const c of ['orders','sell_requests','repair_bookings','returns','warranty_claims']) {
      await setDoc(doc(db, c, 'one'), {ownerUid: 'alice', paymentStatus: 'Pending Token'});
      await setDoc(doc(db, c, 'legacy'), {customerPhone: 'private'});
    }
    await setDoc(doc(db, 'users/alice'), {uid: 'alice', role: 'customer'});
  });
  const anon = env.unauthenticatedContext();
  const alice = env.authenticatedContext('alice');
  const bob = env.authenticatedContext('bob', {admin: true, email: 'admin@recell.in', email_verified: true});
  const owner = env.authenticatedContext('owner');
  const client = env.authenticatedContext('client');
  for (const ctx of [anon, alice, bob]) {
    await no(getDoc(doc(ctx.firestore(), 'private/adminAccess')));
    await no(setDoc(doc(ctx.firestore(), 'private/adminAccess'), {uids: [ctx === anon ? 'attacker' : 'bob']}));
    await no(setDoc(doc(ctx.firestore(), 'system/catalog'), {products: []}));
    await no(setDoc(doc(ctx.firestore(), 'sell_model_images/model'), {imageUrl:'https://firebasestorage.googleapis.com/photo'}));
    await no(uploadBytes(ref(ctx.storage(), 'sell-models/model/attack.jpg'), new Uint8Array([1]), {contentType:'image/jpeg'}));
  }
  for (const ctx of [owner, client]) {
    await yes(getDoc(doc(ctx.firestore(), 'private/adminAccess')));
    await yes(setDoc(doc(ctx.firestore(), 'system/catalog'), {products: []}));
    await yes(setDoc(doc(ctx.firestore(), 'sell_model_images/model'), {imageUrl:'https://firebasestorage.googleapis.com/photo'}));
    await yes(uploadBytes(ref(ctx.storage(), `sell-models/model/${ctx === owner ? 'owner' : 'client'}.jpg`), new Uint8Array([1]), {contentType:'image/jpeg'}));
    await no(setDoc(doc(ctx.firestore(), 'private/adminAccess'), {uids:['bob']}));
  }
  for (const c of ['orders','sell_requests','repair_bookings','returns','warranty_claims']) {
    await no(getDocs(collection(anon.firestore(),c)));
    await no(getDocs(collection(alice.firestore(),c)));
    await no(getDoc(doc(bob.firestore(),c,'one')));
    await no(getDoc(doc(alice.firestore(),c,'legacy')));
    await yes(getDoc(doc(alice.firestore(),c,'one')));
    await yes(getDocs(query(collection(alice.firestore(),c),where('ownerUid','==','alice'))));
    await yes(getDocs(collection(owner.firestore(),c)));
    await no(updateDoc(doc(alice.firestore(),c,'one'), {paymentStatus:'Paid'}));
  }
  await no(getDoc(doc(bob.firestore(),'users/alice')));
  await no(updateDoc(doc(bob.firestore(),'users/alice'),{name:'attacker'}));
  await yes(getDoc(doc(alice.firestore(),'users/alice')));
  await no(updateDoc(doc(alice.firestore(),'users/alice'),{role:'admin'}));
  await yes(setDoc(doc(bob.firestore(),'users/bob'),{uid:'bob',role:'customer'}));
  await no(setDoc(doc(alice.firestore(),'sell_requests/forged'),{ownerUid:'bob'}));
  await yes(setDoc(doc(alice.firestore(),'sell_requests/new'),{ownerUid:'alice'}));
  await no(setDoc(doc(alice.firestore(),'orders/paid'),{ownerUid:'alice',paymentMethod:'Cash on Delivery',paymentStatus:'Paid'}));
  await yes(setDoc(doc(alice.firestore(),'orders/cod'),{ownerUid:'alice',paymentMethod:'Cash on Delivery',paymentStatus:'Pending Token',orderStatus:'Confirmed'}));
  await yes(getDoc(doc(anon.firestore(),'system/catalog')));
  await yes(getDoc(doc(anon.firestore(),'sell_model_images/model')));
  await no(uploadBytes(ref(owner.storage(),'sell-models/model/script.jpg'),new Uint8Array([1]),{contentType:'text/html'}));
  // Profile updates and photo storage never grant privileges or cross accounts.
  await yes(updateDoc(doc(alice.firestore(),'users/alice'),{name:'Updated',email:'owner@example.test',pincode:'250101',address:'Example address'}));
  await no(getDoc(doc(alice.firestore(),'private/adminAccess')));
  await no(setDoc(doc(alice.firestore(),'system/catalog'),{products:[]}));
  const photo='profile-photos/alice/avatar.jpg';
  await no(uploadBytes(ref(anon.storage(),photo),new Uint8Array([1]),{contentType:'image/jpeg'}));
  await no(uploadBytes(ref(bob.storage(),photo),new Uint8Array([1]),{contentType:'image/jpeg'}));
  await yes(uploadBytes(ref(alice.storage(),photo),new Uint8Array([1]),{contentType:'image/jpeg'}));
  await yes(getMetadata(ref(alice.storage(),photo)));
  await no(getMetadata(ref(bob.storage(),photo)));
  await no(deleteObject(ref(bob.storage(),photo)));
  await no(uploadBytes(ref(alice.storage(),'profile-photos/alice/bad.jpg'),new Uint8Array([1]),{contentType:'text/html'}));
  await no(uploadBytes(ref(alice.storage(),'profile-photos/alice/large.jpg'),new Uint8Array(5*1024*1024),{contentType:'image/jpeg'}));
  await yes(deleteObject(ref(alice.storage(),photo)));
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(),'private/adminAccess'),{uids:['owner','client','third']}));
  await no(getDocs(collection(owner.firestore(),'orders')));
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(),'private/adminAccess'),{uids:['client']}));
  await no(getDocs(collection(owner.firestore(),'orders')));
  await yes(getDocs(collection(client.firestore(),'orders')));
  console.log(`Passed ${checks} admin, ownership and image permission checks.`);
} finally { await env.cleanup(); }
