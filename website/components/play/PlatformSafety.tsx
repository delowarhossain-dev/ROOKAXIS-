"use client";
import { useEffect,useState } from 'react';
import { ShieldCheck,Flag,UserRoundX } from 'lucide-react';
import { platformApi } from '@/lib/platform';
import { usePreferences } from '../Preferences';

type Report={id:string;target_id:string;reason:string;detail:string;game_id:string|null;created_at:string};
export default function PlatformSafety({opponentId,gameId,role}:{opponentId?:string;gameId?:string;role?:string}){
  const {t}=usePreferences();const [open,setOpen]=useState(false),[reason,setReason]=useState('abuse'),[detail,setDetail]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[reports,setReports]=useState<Report[]>([]),[resolution,setResolution]=useState(''),[hours,setHours]=useState(0);
  const moderator=role==='admin'||role==='moderator';
  async function load(){try{const r=await platformApi<{items:Report[]}>('/api/v1/admin/reports');setReports(r.items);}catch(e){setMessage((e as Error).message);}}
  useEffect(()=>{if(moderator)void load();},[moderator]);
  async function act(fn:()=>Promise<unknown>,success:string){setBusy(true);setMessage('');try{await fn();setMessage(success);}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
  if(!opponentId&&!moderator)return null;
  return <section className="platform-safety">
    <button className="desk-button" aria-expanded={open} onClick={()=>setOpen(!open)}><ShieldCheck size={16}/>{t('Player safety','খেলোয়াড়ের সুরক্ষা')}</button>
    {open&&<div className="platform-safety-body">
      {opponentId&&<><h4>{t('A respectful playing hall','সম্মানজনক খেলার পরিবেশ')}</h4><p>{t('A report goes to human review. Reports do not automatically change ratings. Blocking prevents future pairing with this account.','Report মানুষ যাচাই করবেন। Report করলে স্বয়ংক্রিয়ভাবে rating বদলায় না। Block করলে এই account-এর সঙ্গে পরের pairing বন্ধ থাকবে।')}</p>
        <button className="desk-button" disabled={busy} onClick={()=>void act(()=>platformApi('/api/v1/blocks/'+encodeURIComponent(opponentId),{}),t('Player blocked for future games.','পরের খেলার জন্য খেলোয়াড় block করা হয়েছে।'))}><UserRoundX size={15}/>{t('Block player','খেলোয়াড় block করুন')}</button>
        <form onSubmit={e=>{e.preventDefault();void act(()=>platformApi('/api/v1/reports',{targetId:opponentId,gameId,reason,detail}),t('Report saved for a moderator.','Moderator-এর জন্য report সংরক্ষিত।'));}}>
          <label>{t('Reason','কারণ')}<select value={reason} onChange={e=>setReason(e.target.value)}><option value="abuse">{t('Abuse','অসদাচরণ')}</option><option value="cheating">{t('Suspected assistance','সাহায্য নেওয়ার সন্দেহ')}</option><option value="stalling">{t('Stalling','সময় নষ্ট করা')}</option><option value="other">{t('Other concern','অন্য সমস্যা')}</option></select></label>
          <label>{t('Details for the moderator','Moderator-এর জন্য বিস্তারিত')}<textarea rows={3} maxLength={2000} value={detail} onChange={e=>setDetail(e.target.value)}/></label>
          <button className="desk-button" disabled={busy}><Flag size={15}/>{t('Send report','Report পাঠান')}</button>
        </form></>}
      {moderator&&<div className="platform-moderation"><h4>{t('Moderation queue','Moderation তালিকা')}</h4><button className="desk-button" disabled={busy} onClick={()=>void load()}>{t('Refresh','আবার দেখুন')}</button>
        <label>{t('Resolution note','সিদ্ধান্তের কারণ')}<textarea value={resolution} onChange={e=>setResolution(e.target.value)} minLength={3} maxLength={2000}/></label><label>{t('Suspension hours (0 = none)','Suspension-এর ঘণ্টা (০ = নেই)')}<input type="number" min={0} max={8760} value={hours} onChange={e=>setHours(Number(e.target.value))}/></label>
        {reports.length?reports.map(r=><article key={r.id}><strong>{r.reason}</strong><small>{r.target_id} · {new Date(r.created_at).toLocaleDateString()}</small><p>{r.detail}</p><button className="desk-button" disabled={busy||resolution.trim().length<3} onClick={()=>void act(async()=>{await platformApi('/api/v1/admin/reports/'+r.id,{resolution,suspendHours:hours});await load();},t('Decision saved in the audit log.','সিদ্ধান্ত audit log-এ সংরক্ষিত।'))}>{t('Resolve report','Report-এর সিদ্ধান্ত দিন')}</button></article>):<p>{t('No open reports.','কোনো অমীমাংসিত report নেই।')}</p>}
      </div>}
    </div>}{message&&<p role="status">{message}</p>}
  </section>;
}
