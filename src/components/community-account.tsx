'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Credentials } from './accounts';
export { WardOptions } from './accounts';
export function CommunityAccount({ ward, login, close, complete }: {
  ward: string; login: boolean; close: () => void; complete: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=modal.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={modal} className="dialog community-dialog" aria-label="The Lugarian account" onCancel={close}>
    <div className="dialog-inner">
      <div className="split"><h2>The Lugarian</h2><button type="button" className="icon-button" aria-label="Close" onClick={close}><X/></button></div>
      <Credentials registration={!login} ward={ward} complete={complete}/>
    </div>
  </dialog>;
}
