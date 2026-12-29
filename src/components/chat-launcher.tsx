'use client';

import {useCallback,useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import {MessagesSquare} from 'lucide-react';
import {type Entry,type Member,useText} from '@/services/community';
import {useSimulation} from '@/services/local';
import Link from './link';
import './chats.css';

type Preview=Pick<Entry,'id'|'ward'|'name'|'mine'|'created'|'body'|'kind'>;
type Inbox={latest:Preview[];me:Member|null};
const key=(id?:number)=>'lugari-read:v1:'+(id||'guest');
function read(id?:number):Record<string,number>{
  try{return JSON.parse(localStorage.getItem(key(id))||'{}');}catch{return {};}
}
function mark(rows:Preview[],id?:number){
  const seen=read(id);
  seen['*']=1;
  for(const row of rows) seen[row.ward]=Math.max(seen[row.ward]||0,row.id);
  try{localStorage.setItem(key(id),JSON.stringify(seen));}catch{}
  return seen;
}

export function useInbox(chat:boolean){
  const saver=useSimulation().preferences.saver;
  const [inbox,setInbox]=useState<Inbox>();
  const [seen,setSeen]=useState<Record<string,number>>({});
  useEffect(()=>{
    const controller=new AbortController();
    let pending=false;
    async function refresh(){
      if(document.hidden||!navigator.onLine||pending)return;
      pending=true;
      try{
        const response=await fetch('/api/community?view=inbox',{cache:'no-store',signal:controller.signal});
        if(!response.ok)return;
        const data:Inbox=await response.json();
        if(!data.latest||controller.signal.aborted)return;
        const id=data.me?.id;
        // Establish a baseline on first visit, without labelling old messages new.
        const initial=read(id);
        setSeen(mark(Object.keys(initial).length?data.latest.filter(row=>row.mine):data.latest,id));
        setInbox(data);
      }catch{/* Keep the last successful preview when offline. */}
      finally{pending=false;}
    }
    refresh();
    const timer=setInterval(refresh,(chat?8000:45000)*(saver?3:1));
    const events=['online','focus','account-change','chat-update'];
    events.forEach(event=>window.addEventListener(event,refresh));
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      clearInterval(timer);controller.abort();
      events.forEach(event=>window.removeEventListener(event,refresh));
      document.removeEventListener('visibilitychange',refresh);
    };
  },[chat,saver]);
  const opened=useCallback((ward:string,through:number)=>{
    if(!inbox||document.hidden)return;
    setSeen(mark(inbox.latest.filter(row=>(!ward||row.ward===ward||(!row.ward&&row.kind==='notice'))&&row.id<=through),inbox.me?.id));
  },[inbox]);
  const latest=inbox?.latest??[];
  const unread=latest.filter(row=>!row.mine&&row.id>(seen[row.ward]||0));
  return {latest,unread,opened,me:inbox?.me};
}

export function ChatLauncher(){
  const path=usePathname();
  if(/^\/(community(\/groups)?\/?$|superadmin|admin|sign-in|register)/.test(path))return null;
  return <FloatingChat/>;
}
function FloatingChat(){
  const {unread,me}=useInbox(false);
  const [footerVisible,setFooterVisible]=useState(false);
  useEffect(()=>{
    const footer=document.querySelector('.footer-links');
    if(!footer||!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(([entry])=>setFooterVisible(entry.isIntersecting));
    observer.observe(footer);
    return ()=>observer.disconnect();
  },[]);
  const t=useText();
  const alerts=unread.filter(row=>!me||!row.ward||me.groups.includes(row.ward));
  const target=alerts.length===1&&alerts[0].ward?'?ward='+alerts[0].ward:'';
  if(footerVisible)return null;
  return <Link className="chat-launch" href={'/community/'+target} aria-label={t('Open chats')+(alerts.length?' · '+t('New messages'):'')}>
    <MessagesSquare size={25}/><span aria-live="polite">{alerts.length>0&&<><b>{alerts.length}</b><em>{t('New messages')}</em></>}</span>
  </Link>;
}
