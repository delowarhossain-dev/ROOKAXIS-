"use client";
import { useEffect,useState } from 'react';
import { ArrowRight,LogOut,Mail,ShieldCheck,UserRound } from 'lucide-react';
import { platformApi,type PlatformSession } from '@/lib/platform';
import { usePreferences } from '../Preferences';

export default function PlatformAccount({session,refresh}:{session:PlatformSession|null;refresh:()=>Promise<void>}){
  const {t}=usePreferences();
  const [mode,setMode]=useState<'signin'|'signup'|'reset'|'password'>('signin'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState('');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[manage,setManage]=useState(false);
  useEffect(()=>{if(new URLSearchParams(location.search).has('token'))setMode('password');},[]);
  const perform=async(action:()=>Promise<unknown>)=>{setBusy(true);setError('');setMessage('');try{await action();await refresh();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
  const submit=()=>perform(async()=>{
    const callbackURL=location.origin+location.pathname+'?mode=online';
    if(mode==='signup'){await platformApi('/api/auth/sign-up/email',{name,email,password,callbackURL});setMessage(t('Check your email to verify your account. Local mail appears in Mailpit.','Account যাচাই করতে ইমেইল দেখুন। Local mail Mailpit-এ পাওয়া যাবে।'));}
    else if(mode==='reset'){await platformApi('/api/auth/request-password-reset',{email,redirectTo:callbackURL});setMessage(t('If this email has an account, a reset link has been sent.','এই ইমেইলে account থাকলে reset link পাঠানো হয়েছে।'));}
    else if(mode==='password'){await platformApi('/api/auth/reset-password',{newPassword:password,token:new URLSearchParams(location.search).get('token')});history.replaceState({},'',callbackURL);setMode('signin');setMessage(t('Password updated. Sign in to continue.','Password বদলেছে। এবার sign in করুন।'));}
    else await platformApi('/api/auth/sign-in/email',{email,password,callbackURL});
  });
  const registered=session&&!session.user.isAnonymous;
  return <section className="platform-account" aria-label={t('Your account','আপনার account')}>
    <div className="platform-account-title"><UserRound size={18}/><div><strong>{session?.user.name??t('Your place at the board','বোর্ডে আপনার জায়গা')}</strong><span>{registered?(session.user.emailVerified?t('Verified player','যাচাইকৃত player'):t('Email verification pending','ইমেইল যাচাই বাকি')):t('An account keeps your games and ratings together.','Account-এ আপনার খেলা ও rating একসঙ্গে থাকে।')}</span></div>{registered&&session.user.emailVerified&&<ShieldCheck size={18}/>}</div>
    {registered&&mode!=='password'?<>
      <div className="platform-rating-strip">{session.ratings.map(r=><div key={r.pool}><span>{r.pool}</span><strong>{Math.round(r.rating)}{r.games<10&&<small> ?</small>}</strong><small>{r.games} {t('games','খেলা')}</small></div>)}</div>
      <button className="desk-button" onClick={()=>setManage(!manage)} aria-expanded={manage}>{t('Manage account','Account পরিচালনা')}</button>
      {manage&&<div className="platform-account-manage">
        {!session.user.emailVerified&&<button className="desk-button" disabled={busy} onClick={()=>void perform(async()=>{await platformApi('/api/auth/send-verification-email',{email:session.user.email,callbackURL:location.href});setMessage(t('Verification email sent.','যাচাইয়ের ইমেইল পাঠানো হয়েছে।'));})}><Mail size={15}/>{t('Send verification email','যাচাইয়ের ইমেইল পাঠান')}</button>}
        <button className="desk-button" disabled={busy||!!session.activeGameId} onClick={()=>void perform(()=>platformApi('/api/auth/revoke-other-sessions',{}))}>{t('Sign out other devices','অন্য device থেকে sign out')}</button>
        <button className="desk-button" disabled={busy||!!session.activeGameId} onClick={()=>void perform(()=>platformApi('/api/auth/sign-out',{}))}><LogOut size={15}/>{t('Sign out','Sign out')}</button>
        <button className="desk-button" disabled={busy||!!session.activeGameId} onClick={()=>void perform(async()=>{await platformApi('/api/auth/delete-user',{callbackURL:location.origin+location.pathname+'?mode=online'});setMessage(t('Check your email to confirm account deletion.','Account মুছে ফেলা নিশ্চিত করতে ইমেইল দেখুন।'));})}>{t('Request account deletion','Account মুছে ফেলার অনুরোধ')}</button>
      </div>}
    </>:<>
      {mode==='password'?<p className="platform-note">{t('Choose a new password for the account in your reset email.','Reset ইমেইলের account-এর জন্য নতুন password দিন।')}</p>:<div className="platform-auth-tabs">{(['signin','signup','reset'] as const).map(v=><button key={v} aria-pressed={mode===v} onClick={()=>{setMode(v);setError('');setMessage('');}}>{v==='signin'?t('Sign in','Sign in'):v==='signup'?t('Join','যোগ দিন'):t('Reset','Reset')}</button>)}</div>}
      <form className="platform-auth-form" onSubmit={e=>{e.preventDefault();void submit();}}>
        {mode==='signup'&&<label>{t('Display name','আপনার নাম')}<input autoComplete="nickname" required minLength={2} maxLength={40} value={name} onChange={e=>setName(e.target.value)}/></label>}
        {mode!=='password'&&<label>{t('Email','ইমেইল')}<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>}
        {mode!=='reset'&&<label>{t('Password','Password')}<input type="password" autoComplete={mode==='signin'?'current-password':'new-password'} required minLength={mode==='signin'?1:10} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
        <button className="desk-button highlight" disabled={busy}>{busy?t('Working…','কাজ চলছে…'):mode==='signup'?t('Create account','Account তৈরি'):mode==='reset'?t('Send reset link','Reset link পাঠান'):mode==='password'?t('Save password','Password সংরক্ষণ'):t('Sign in','Sign in')}<ArrowRight size={16}/></button>
      </form>
      {!session&&<button className="desk-button" disabled={busy} onClick={()=>void perform(()=>platformApi('/api/auth/sign-in/anonymous',{}))}>{t('Continue as a guest','Guest হিসেবে খেলুন')}</button>}
      {session?.user.isAnonymous&&<p className="platform-note">{t('Guest games use this browser session. Create an account for a verified rated identity.','Guest খেলা এই browser session-এর সঙ্গে থাকে। Rated খেলার জন্য account তৈরি ও যাচাই করুন।')}</p>}
    </>}
    {message&&<p className="platform-notice" role="status">{message}</p>}{error&&<p className="platform-error" role="alert">{error}</p>}
  </section>;
}
