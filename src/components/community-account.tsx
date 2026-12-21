'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { tenant } from '@/lib/tenant';
import { send, useText } from '@/services/community';

export function WardOptions() {
  return tenant.wards.map(ward => <option key={ward.slug} value={ward.slug}>{ward.name}</option>);
}

export function CommunityAccount({ ward, login, close, complete }: {
  ward: string; login: boolean; close: () => void; complete: () => void;
}) {
  const t = useText();
  const modal = useRef<HTMLDialogElement>(null);
  const [returning, setReturning] = useState(login);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError('');
    try {
      const result = await send({ action: returning ? 'login' : 'register', ...fields });
      if (result.code) setCode(result.code);
      else complete();
    } catch (err) {
      setError(err instanceof Error && !(err instanceof TypeError) ? err.message : 'Could not connect. Try again.');
    } finally { setBusy(false); }
  }
  return <dialog className="dialog community-dialog" ref={modal} aria-labelledby="account-title"
    onCancel={event => { event.preventDefault(); if (!busy) { if (code) complete(); else close(); } }}>
    <div className="dialog-inner">
      <div className="split">
        <h2 id="account-title">{t(code ? 'Keep your private code' : returning ? 'Community sign-in' : 'Join the community')}</h2>
        {!code && <button disabled={busy} className="icon-button" aria-label={t('Close')} onClick={close}><X /></button>}
      </div>
      {code ? <>
        <p>{t('Save this code to sign in again. Anyone with the code can use your account. It is shown only once.')}</p>
        <code className="resident-code" dir="ltr">{code}</code>
        <button className="quiet-button" onClick={async () => {
          try { await navigator.clipboard.writeText(code); setCopied(true); }
          catch { setError('Select and copy the code above.'); }
        }}>{copied ? <Check /> : <Copy size={19} />}{t(copied ? 'Copied' : 'Copy code')}</button>
        <button className="btn" onClick={complete}>{t('Continue')}</button>
      </> : <form className="flow" onSubmit={submit}>
        {returning ? <>
          <p>{t('Use the private code you saved when joining, or your staff code.')}</p>
          <label className="field">{t('Private code')}<input name="code" type="password" required autoComplete="current-password" maxLength={200} /></label>
        </> : <>
          <p>{t('Your name appears next to public messages. You can read without joining.')}</p>
          <label className="field">{t('Public name')}<input name="name" required minLength={2} maxLength={50} autoComplete="nickname" /></label>
          <label className="field">{t('Join a ward group')}<select name="ward" defaultValue={ward} required>
            <option value="">{t('Choose ward')}</option><WardOptions />
          </select></label>
          <label className="check"><input type="checkbox" required />{t('I will be respectful, avoid spam and keep private details out of posts.')}</label>
        </>}
        <div className="flow-tight">
          <button className="btn" disabled={busy}>{t(returning ? 'Sign in' : 'Create account')}</button>
          <button className="text-link" type="button" disabled={busy} onClick={() => { setReturning(!returning); setError(''); }}>
            {t(returning ? 'Create a community account' : 'I already have a code')}
          </button>
        </div>
      </form>}
      {error && <p className="error" role="alert">{t(error)}</p>}
    </div>
  </dialog>;
}
