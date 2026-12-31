'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, LockKeyhole, MapPin, Phone, UserRound } from 'lucide-react';
import { mobileNumber, validPublicName } from '@/lib/account-types';
import { tenant } from '@/lib/tenant';
import { useText, type Fields } from '@/services/community';

const steps = [
  {title:'What is your name?',icon:UserRound,hint:'Use your first name or a nickname. This is how you’ll appear in chats and comments.'},
  {title:'Which ward are you from?',icon:MapPin,hint:'Choose your ward to join its community group.'},
  {title:'What is your phone number?',icon:Phone,hint:'You’ll use this number to sign in. It stays private.'},
  {title:'Create your password',icon:LockKeyhole,hint:'Use at least 8 characters.'},
];

export function Registration({ward,busy,error,clearError,register,children}:{
  ward:string;busy:boolean;error:string;clearError:()=>void;register:(values:Fields)=>Promise<void>;children:ReactNode;
}) {
  const t=useText();
  const [step,setStep]=useState(0);
  const [name,setName]=useState('');
  const [home,setHome]=useState(ward);
  const [phone,setPhone]=useState('');
  const [password,setPassword]=useState('');
  const [visible,setVisible]=useState(false);
  const [warning,setWarning]=useState('');
  const form=useRef<HTMLFormElement>(null);
  const {title,icon:Icon,hint}=steps[step];
  const last=step===steps.length-1;
  function go(next:number) {
    clearError();
    setWarning('');
    setVisible(false);
    setStep(next);
    requestAnimationFrame(()=>form.current?.querySelector<HTMLElement>('input:checked, input:not([type=radio]), [role=radiogroup]')?.focus());
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (step===0 && !validPublicName(name.trim())) return setWarning('Choose another public name.');
    if (step===1 && !home) return setWarning('Choose a ward.');
    if (step===2 && !mobileNumber(phone)) return setWarning('Enter a valid Kenyan mobile number.');
    if (!last) return go(step+1);
    if (password.trim().length<8) return setWarning('Use at least 8 characters.');
    void register({name:name.trim(),ward:home,phone,password});
  }
  return <form ref={form} method="post" className="credentials signup" onSubmit={submit}
    onChange={()=>{ if (warning) setWarning(''); if (error) clearError(); }}>
    <div className="signup-steps" aria-hidden="true">
      {steps.map((s,i)=><span key={s.title} data-active={i<=step}/>)}
    </div>
    <div className="signup-step"><span><Icon size={22} aria-hidden="true"/></span>{t('Step')} {step+1} / {steps.length}</div>
    <div key={step} className="signup-question">
      <h2 id="signup-question" aria-live="polite">{t(title)}</h2>
      <p id="signup-hint" className="muted small">{t(hint)}</p>
      <fieldset disabled={busy} aria-labelledby="signup-question" aria-describedby="signup-hint">
        {step===0 && <input aria-label={t('What is your name?')} name="name" autoComplete="nickname" autoCapitalize="words"
          placeholder={t('Your name')} required maxLength={50} value={name} onChange={e=>setName(e.target.value)}/>}
        {step===1 && <div className="signup-wards" role="radiogroup" aria-labelledby="signup-question" tabIndex={-1}>
          {tenant.wards.map(w=><label key={w.slug}>
            <input type="radio" name="ward" value={w.slug} checked={home===w.slug} onChange={()=>setHome(w.slug)}/>
            {w.name}
          </label>)}
        </div>}
        {step===2 && <input aria-label={t('Phone number')} type="tel" name="phone" autoComplete="tel" inputMode="tel" placeholder="0712 345 678"
          required maxLength={24} value={phone} onChange={e=>setPhone(e.target.value)}/>}
        {last && <div className="signup-password">
          <input aria-label={t('Password')} type={visible?'text':'password'} name="password" autoComplete="new-password"
            placeholder={t('Password')} minLength={8} maxLength={72} required value={password} onChange={e=>setPassword(e.target.value)}/>
          <button type="button" className="icon-button" aria-label={t(visible?'Hide password':'Show password')} onClick={()=>setVisible(!visible)}>
            {visible?<EyeOff size={19}/>:<Eye size={19}/>}
          </button>
        </div>}
      </fieldset>
    </div>
    {(warning||error) && <p role="alert" className="small error">{t(warning||error)}</p>}
    <div className="signup-nav">
      {step>0 && <button type="button" className="quiet-button" disabled={busy} onClick={()=>go(step-1)}><ArrowLeft size={17}/>{t('Back')}</button>}
      <button type="submit" className="btn" disabled={busy}>
        {t(last?'Create account':'Next')}{last?<Check size={18}/>:<ArrowRight size={18}/>}
      </button>
    </div>
    <div className="signup-login">{children}</div>
  </form>;
}
