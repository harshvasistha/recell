import React, { useEffect, useState } from 'react';
import { EmailAuthProvider, isSignInWithEmailLink, linkWithCredential, sendSignInLinkToEmail, reauthenticateWithCredential, sendPasswordResetEmail, updatePassword, verifyBeforeUpdateEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import type { UserProfile } from '../lib/dbService';
import { accountSettingsError, updateOwnProfile, uploadOwnPhoto } from '../lib/profileSettings';

type ProfileView = {name:string; phone:string; role:string; email?:string; address?:string; pincode?:string; photoURL?:string};
export function ProfileSettings({user, onSaved}: {user:ProfileView; onSaved:(profile:UserProfile)=>void}) {
  const [form,setForm] = useState({name:user.name,email:user.email || '',address:user.address || '',pincode:user.pincode || ''});
  const [loginEmail,setLoginEmail] = useState(auth.currentUser?.email || '');
  const [currentPassword,setCurrentPassword] = useState('');
  const [password,setPassword] = useState('');
  const [confirm,setConfirm] = useState('');
  const [busy,setBusy] = useState('');
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const [,refresh] = useState(0);
  const [linkUrl,setLinkUrl] = useState(() => new URLSearchParams(window.location.search).get('linkAccountEmail') === '1' && isSignInWithEmailLink(auth,window.location.href) ? window.location.href : '');
  useEffect(() => setForm({name:user.name,email:user.email || '',address:user.address || '',pincode:user.pincode || ''}), [user.name,user.email,user.address,user.pincode]);
  async function run(kind:string, action:()=>Promise<void>) {
    setBusy(kind); setError(''); setMessage('');
    try { await action(); } catch(e) {setError(accountSettingsError(e));} finally {setBusy('');}
  }
  const input = 'w-full border border-stone-200 rounded-xl px-3 py-2.5 bg-stone-50 text-sm mt-1';
  const button = 'bg-orange-700 hover:bg-orange-800 text-white px-4 py-2.5 rounded-xl font-semibold text-sm disabled:opacity-50';
  return <section className="bg-white rounded-3xl border border-stone-200 shadow-sm p-5 sm:p-8 space-y-7">
    <div><h2 className="text-xl font-bold">Edit profile & account settings</h2><p className="text-sm text-stone-500 mt-1">Manage your details, photo and sign-in security.</p></div>
    {error && <p role="alert" className="text-red-700 bg-red-50 rounded-xl p-3">{error}</p>}
    {message && <p role="status" className="text-emerald-800 bg-emerald-50 rounded-xl p-3">{message}</p>}
    <div className="flex flex-wrap items-center gap-4">
      {user.photoURL ? <img src={user.photoURL} alt="Your profile" className="w-20 h-20 rounded-full object-cover" referrerPolicy="no-referrer" /> : <div className="w-20 h-20 rounded-full bg-orange-100 text-orange-800 grid place-items-center text-2xl font-bold">{user.name.charAt(0)}</div>}
      <label className="text-sm font-semibold">Upload profile photo<input className="block mt-2 text-xs max-w-full" aria-label="Upload profile photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={!!busy} onChange={e => {
        const file=e.target.files?.[0]; e.target.value=''; if (!file) return;
        void run('photo', async()=> {
          const uid=auth.currentUser?.uid;
          const photo=await uploadOwnPhoto(file);
          try {
            if (auth.currentUser?.uid !== uid) throw new Error('Your account changed. Please try again.');
            const saved=await updateOwnProfile({...user,photoURL:photo.url}); onSaved(saved); setMessage('Profile photo saved.');
          } catch(e) { await photo.remove().catch(()=>{}); throw e; }
        });
      }} /><span className="text-xs font-normal text-stone-500">JPEG, PNG or WebP, up to 5 MB.</span></label>
      {user.photoURL && <button className="text-sm text-red-700" disabled={!!busy} onClick={()=>void run('photo',async()=>{onSaved(await updateOwnProfile({...user,photoURL:''}));setMessage('Profile photo removed.');})}>Remove photo</button>}
      {busy==='photo' && <span role="status">Saving photo…</span>}
    </div>
    <form className="space-y-4" onSubmit={e=>{e.preventDefault();void run('profile',async()=>{onSaved(await updateOwnProfile(form));setMessage('Profile details saved.');});}}>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="text-sm font-semibold">Full name<input className={input} required maxLength={100} autoComplete="name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label className="text-sm font-semibold">Contact email<input className={input} type="email" maxLength={254} autoComplete="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
        <label className="text-sm font-semibold">Mobile number<input className={input} value={user.phone || 'Not provided'} readOnly/><span className="text-xs font-normal text-stone-500">Your login mobile cannot be changed through profile editing.</span></label>
        <label className="text-sm font-semibold">Pincode<input className={input} inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} autoComplete="postal-code" value={form.pincode} onChange={e=>setForm({...form,pincode:e.target.value})}/></label>
      </div>
      <label className="block text-sm font-semibold">Address<textarea className={input} maxLength={500} autoComplete="street-address" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
      <p className="text-xs text-stone-500">Contact email is for your profile. To add or change your sign-in email, verify it below.</p>
      <button className={button} disabled={!!busy}>{busy==='profile'?'Saving…':'Save profile'}</button>
    </form>
    <form className="border-t pt-6 space-y-3" onSubmit={e=>{e.preventDefault();void run('email',async()=>{
      const account=auth.currentUser; if(!account) throw new Error('Sign in again to continue.');
      if (!account.email) {
        await sendSignInLinkToEmail(auth,loginEmail.trim(),{url:`${window.location.origin}/profile?linkAccountEmail=1`,handleCodeInApp:true});
        localStorage.setItem('recellPendingProfileEmail',JSON.stringify({uid:account.uid,email:loginEmail.trim()}));
        setMessage('Email link sent. Open it in this browser while signed into this account, then click Complete email linking. Your account stays the same.');
      } else {
        await verifyBeforeUpdateEmail(account,loginEmail.trim(),{url:`${window.location.origin}/profile`});
        setMessage('Verification email sent. Open the verification link, then return here and click Refresh verification. Your sign-in email changes only after verification.');
      }
    });}}>
      <h3 className="font-bold">Sign-in email</h3>
      <p className="text-sm text-stone-600">{auth.currentUser?.email || 'No sign-in email linked'} {auth.currentUser?.email ? (auth.currentUser.emailVerified?'· Verified':'· Not verified'):''}</p>
      <label className="block text-sm font-semibold">Add or change sign-in email<input className={input} type="email" required value={loginEmail} onChange={e=>setLoginEmail(e.target.value)}/></label>
      <p className="text-xs text-stone-500">This keeps your existing account and admin permissions. An email already used by a separate account cannot be linked here.</p>
      {linkUrl && <button type="button" className={button} disabled={!!busy} onClick={()=>void run('link',async()=>{
        const account=auth.currentUser;
        let pending:{uid?:string;email?:string}={};
        try {pending=JSON.parse(localStorage.getItem('recellPendingProfileEmail') || '{}');} catch {}
        if(!account || pending.uid!==account.uid || !pending.email) throw new Error('Open the link in the same browser and sign into the account that requested it. Otherwise send a fresh verification email here.');
        await linkWithCredential(account,EmailAuthProvider.credentialWithLink(pending.email,linkUrl));
        await account.reload();await account.getIdToken(true);setLoginEmail(account.email || '');refresh(v=>v+1);
        localStorage.removeItem('recellPendingProfileEmail');setLinkUrl('');window.history.replaceState(null,'','/profile');
        setMessage('Email linked and verified. Your existing account and permissions are unchanged. You can now set a password.');
      })}>Complete email linking</button>}
      <div className="flex flex-wrap gap-3"><button className={button} disabled={!!busy}>{busy==='email'?'Sending…':'Send verification email'}</button>
        <button type="button" className="border rounded-xl px-4 py-2 text-sm disabled:opacity-50" disabled={!!busy} onClick={()=>void run('refresh',async()=>{
          const account=auth.currentUser; if(!account) throw new Error('Sign in again to continue.');
          await account.reload(); await account.getIdToken(true); refresh(v=>v+1);setLoginEmail(account.email || '');
          setMessage(account.emailVerified?'Your sign-in email is verified. You can now set a password.':'Email is not yet verified. Open the link in your inbox first.');
        })}>Refresh verification</button></div>
    </form>
    <form className="border-t pt-6 space-y-3" onSubmit={e=>{e.preventDefault();void run('password',async()=>{
      const account=auth.currentUser;
      if(!account?.email || !account.emailVerified) throw new Error('Verify your sign-in email before setting a password.');
      if(password.length<8) throw new Error('Use a password with at least 8 characters.');
      if(password!==confirm) throw new Error('The new passwords do not match.');
      if(currentPassword) await reauthenticateWithCredential(account,EmailAuthProvider.credential(account.email,currentPassword));
      await updatePassword(account,password);setPassword('');setConfirm('');setCurrentPassword('');setMessage('Password saved. You can sign in with your verified email and password.');
    });}}>
      <h3 className="font-bold">Set or change password</h3>
      <p className="text-sm text-stone-600">Phone OTP accounts do not have a password initially. Verify a sign-in email above to add one. For sensitive changes, you may need to sign out and sign in again first.</p>
      <div className="grid sm:grid-cols-3 gap-4">
        <label className="text-sm font-semibold">Current password (if set)<input className={input} type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label>
        <label className="text-sm font-semibold">New password<input className={input} type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
        <label className="text-sm font-semibold">Confirm new password<input className={input} type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
      </div>
      <div className="flex flex-wrap gap-3"><button className={button} disabled={!!busy || !auth.currentUser?.emailVerified}>{busy==='password'?'Saving…':'Save password'}</button>
        <button type="button" className="text-sm text-orange-800 underline disabled:opacity-50" disabled={!!busy || !auth.currentUser?.emailVerified} onClick={()=>void run('reset',async()=>{const email=auth.currentUser?.email;if(!email)throw new Error('Add a verified sign-in email first.');await sendPasswordResetEmail(auth,email,{url:`${window.location.origin}/profile`});setMessage('Password reset email sent to your sign-in email.');})}>Send password reset email</button></div>
    </form>
  </section>;
}
