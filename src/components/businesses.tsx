'use client';

import { useState, useEffect, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { MapPin, Phone, Clock, Mail, Store, ChevronDown, ArrowRight } from 'lucide-react';
import { tenant, wardName } from '@/lib/tenant';
import { send, useText } from '@/services/community';
import { uploadPhoto } from '@/services/upload-photo';
import { LocalImage } from './preferences';
import Link from './link';
import type { Pin } from './business-map';

const MapView=dynamic(()=>import('./business-map'),{ssr:false});
export type Ad = {
  id:number; title:string; body:string; ward:string; category:string; status:string; resident:number;
  phone?:string; email?:string; address?:string; hours?:string; lat?:number; lng?:number;
  photos?:string[]; revision:number; published:boolean; needsVerification:boolean;
};
const point=(ad?:Ad):Pin|undefined=>ad?.lat!=null && ad.lng!=null?{lat:ad.lat,lng:ad.lng}:undefined;
const path=(id:number)=>'/businesses/?id='+id;
const errorText=(error:unknown)=>error instanceof Error?error.message:'Please try again.';

export function BusinessEditor({ads,phone,ward,review}:{review:boolean;ads:Ad[];phone:string;ward:string}){
  const t=useText();
  const [selected,select]=useState<number>();
  const [message,setMessage]=useState('');
  useEffect(()=>{
    function edit(event:Event){
      select((event as CustomEvent<number>).detail);
      setMessage('');
      const editor=document.querySelector<HTMLDetailsElement>('#business-editor');
      if(editor){editor.open=true;editor.scrollIntoView({block:'start'});}
    }
    window.addEventListener('edit-business',edit);
    return ()=>window.removeEventListener('edit-business',edit);
  },[]);
  const current=ads.find(ad=>ad.id===(selected??ads[0]?.id));
  return <details className="profile-fold" id="business-editor" style={{scrollMarginTop:96}}>
    <summary><Store size={19}/>{t('My business')}<ChevronDown size={18}/></summary>
    <div className="flow">
      {ads.length>0 && <label className="field">Edit business profile
        <select value={current?.id||0} onChange={e=>{select(Number(e.target.value));setMessage('');}}>
          {ads.map(a=><option key={a.id} value={a.id}>{a.title} · {a.status}</option>)}
          <option value={0}>+ Add another business</option>
        </select>
      </label>}
      {current?.published && <Link className="text-link" href={path(current.id)}>View public profile</Link>}
      {message && <p role="status">{message}</p>}
      <BusinessForm review={review} key={(current?.id||0)+'-'+(current?.revision||0)} ad={current} phone={phone} ward={ward}
        saved={(id,status)=>{select(id);setMessage(status==='Pending'?'Submitted for review.':status==='Phone pending'?'Business published. Your phone number is awaiting verification.':'Business published.');window.dispatchEvent(new Event('account-change'));}}/>
    </div>
  </details>;
}

function BusinessForm({ad,phone,ward,saved,review}:{review:boolean;ad?:Ad;phone:string;ward:string;saved:(id:number,status:string)=>void}){
  const t=useText();
  const [pin,setPin]=useState<Pin|undefined>(()=>point(ad));
  const [map,showMap]=useState(false);
  const [photos,setPhotos]=useState(ad?.photos||[]);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [locationError,setLocationError]=useState('');
  function locate(){
    setLocationError('');
    showMap(true);
    const fail=()=>{setBusy('');setLocationError('Location unavailable. Tap the map to place your pin.');};
    if(!navigator.geolocation)return fail();
    setBusy('Locating…');
    navigator.geolocation.getCurrentPosition(({coords})=>{
      setPin({lat:+coords.latitude.toFixed(6),lng:+coords.longitude.toFixed(6)});
      setBusy('');
    },fail,{timeout:12000,enableHighAccuracy:true});
  }
  async function add(files:File[]){
    if(files.length+photos.length>6)return setError('Choose up to six photos.');
    setBusy('Uploading…');setError('');
    try{
      for(const file of files){
        const src=await uploadPhoto(file,true);
        setPhotos(list=>[...list,src]);
      }
    }catch(e){setError(errorText(e));}finally{setBusy('');}
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const values=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;
    setBusy('Saving…');setError('');
    try{
      const result=await send({...values,...pin,photos:photos.join(','),id:ad?.id||0,revision:ad?.revision||0,
        action:'advertise',category:'businesses'}) as {id:number;status:string};
      saved(result.id,result.status);
    }catch(e){setError(errorText(e));}finally{setBusy('');}
  }
  return <form className="flow business" aria-label={t('My business')} onSubmit={submit}>
    <label className="field">{t('Your business')}<input name="title" required maxLength={100} defaultValue={ad?.title}/></label>
    <label className="field">{t('Business details')}<textarea name="body" required maxLength={1200} defaultValue={ad?.body} placeholder="Tell customers what you offer."/></label>
    <label className="field">Opening hours (optional)<input name="hours" maxLength={150} defaultValue={ad?.hours} placeholder="Mon–Sat, 8 am to 6 pm"/></label>
    <h3>Public contact</h3>
    <p>{review?'Customers will see these details after approval.':'Your profile will appear immediately.'} New or changed phone numbers must be verified before they appear. Changing it here leaves your sign-in number unchanged.</p>
    <label className="field">Business phone<input name="phone" type="tel" required defaultValue={ad?.phone||phone}/></label>
    <label className="field">Business email (optional)<input name="email" type="email" maxLength={254} defaultValue={ad?.email}/></label>
    <h3>Where to find you</h3>
    <label className="field">{t('Ward')}<select name="ward" required defaultValue={ad?.ward||ward}>
      <option value="">Choose ward</option>{tenant.wards.map(w=><option key={w.slug} value={w.slug}>{w.name}</option>)}
    </select></label>
    <label className="field">Address or landmark (optional)<input name="address" maxLength={200} defaultValue={ad?.address}/></label>
    <div className="button-row">
      <button type="button" className="quiet-button" onClick={()=>showMap(!map)}>{map?'Hide map':'Choose on map'}</button>
      <button type="button" className="quiet-button" disabled={!!busy} onClick={locate}>Use my location</button>
    </div>
    {locationError && <p role="alert">{locationError}</p>}
    {map && <><p>Tap to place or move the public pin. Only share your business location.</p><MapView pin={pin} select={setPin}/></>}
    {pin && <div className="split"><small>{pin.lat}, {pin.lng}</small><button className="text-link" type="button" onClick={()=>setPin(undefined)}>Remove pin</button></div>}
    <h3>Business photos</h3>
    <p>Choose up to six public photos. The first one is your profile picture.</p>
    <div className="business-photos">{photos.map((src,i)=><div className="flow-tight" key={src}>
      <LocalImage media={{src,alt:'Business photo '+(i+1)}}/>
      {i===0?<strong>Profile picture</strong>:<button type="button" className="text-link" onClick={()=>setPhotos([src,...photos.filter(p=>p!==src)])}>Make profile picture</button>}
      <button type="button" className="quiet-button" onClick={()=>setPhotos(photos.filter(p=>p!==src))}>Remove</button>
    </div>)}</div>
    <label className="field">Add photos<input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={!!busy||photos.length>=6}
      onChange={e=>{void add(Array.from(e.target.files||[]));e.target.value='';}}/></label>
    {review && ad?.published && <p>Your last approved profile stays public until these changes are approved.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <button className="btn" disabled={!!busy}>{busy||t(review?'Submit for review':ad?'Publish changes':'Publish business')}</button>
  </form>;
}

export function BusinessDetails({ad}:{ad:Ad}){
  const pin=point(ad);
  return <div className="business flow">
    {ad.photos?.[0] && <LocalImage mode="lead" media={{src:ad.photos[0],alt:ad.title}}/>}
    <div className="button-row">
      {ad.phone && <a className="btn" href={'tel:'+ad.phone}><Phone size={16}/>{ad.phone}</a>}
      {ad.email && <a className="text-link" href={'mailto:'+ad.email}><Mail size={16}/> {ad.email}</a>}
    </div>
    <p className="business-body">{ad.body}</p>
    {ad.hours && <p><Clock size={16}/> {ad.hours}</p>}
    <p><MapPin size={16}/> {[ad.address,wardName(ad.ward)+' ward'].filter(Boolean).join(' · ')}</p>
    {pin && <><MapView pin={pin}/><a className="text-link" href={'https://www.google.com/maps/dir/?api=1&destination='+pin.lat+','+pin.lng} target="_blank" rel="noopener noreferrer">Get directions ↗</a></>}
    <div className="business-photos">{ad.photos?.slice(1).map((src,i)=><a key={src} href={src+'-960.webp'} target="_blank" rel="noopener noreferrer">
      <LocalImage mode="gallery" media={{src,alt:ad.title+' · photo '+(i+2)}}/>
    </a>)}</div>
  </div>;
}

export function BusinessDirectory(){
  const id=useSearchParams().get('id')||'';
  return <BusinessResults key={id} id={id}/>;
}

function BusinessResults({id}:{id:string}){
  const [ads,setAds]=useState<Ad[]>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    fetch('/api/community?view=adverts&category=businesses&id='+encodeURIComponent(id),{cache:'no-store'})
      .then(async r=>{if(!r.ok)throw Error();const data=await r.json();if(active)setAds(data.ads);})
      .catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[id]);
  if(failed)return <p role="alert">Unable to load businesses. Please try again.</p>;
  if(!ads)return <p role="status">Loading businesses…</p>;
  if(id){
    const ad=ads.find(item=>String(item.id)===id);
    return <article className="business narrow flow">
      <Link className="text-link" href="/businesses/">← All businesses</Link>
      {ad?<><h2>{ad.title}</h2><BusinessDetails ad={ad}/></>:<p>Business unavailable.</p>}
    </article>;
  }
  return <section className="flow">
    {!ads.length && <h2>No listings published yet</h2>}
    <div className="grid two">{ads.map(ad=><article className="panel business flow-tight" key={ad.id}>
      <Link className="flow-tight" href={path(ad.id)}>
        {ad.photos?.[0] && <LocalImage media={{src:ad.photos[0],alt:ad.title}}/>}
        <span className="eyebrow">{wardName(ad.ward)} ward</span>
        <h2>{ad.title}</h2><p className="business-preview">{ad.body}</p>
        <span className="text-link">View profile <ArrowRight size={15}/></span>
      </Link>
      {ad.phone && <a className="text-link" href={'tel:'+ad.phone}><Phone size={16}/> {ad.phone}</a>}
    </article>)}</div>
    <Link className="text-link" href="/account/">Advertise your business</Link>
  </section>;
}
