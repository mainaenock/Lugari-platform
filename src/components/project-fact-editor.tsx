'use client';

import { useId, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Project, ProjectFact } from '@/lib/types';
import { projectFacts } from '@/lib/project-facts';

export function FactFields({rows,change}:{rows:ProjectFact[];change:(next:ProjectFact[])=>void}) {
  const list = useId();
  function update(index:number,patch:Partial<ProjectFact>) {
    change(rows.map((row,i)=>i===index ? {...row,...patch} : row));
  }
  return <div className="flow-tight fact-fields">
    <h3>Project details and funding</h3>
    <p className="small muted">Add only the details you want to publish. Choose a suggested title or type your own.</p>
    <datalist id={list}>
      {['Reference','Funding source','Implementing institution','Approved budget','Estimated cost','Recorded spending','Financial year','Contractor'].map(label=><option key={label} value={label}/>)}
    </datalist>
    {rows.map((row,i)=><div className="fact-inputs" key={i}>
      <label className="field">Detail title
        <input list={list} required maxLength={80} value={row.label} placeholder="Funding source" onChange={e=>update(i,{label:e.target.value})}/>
      </label>
      <label className="field">Value
        <input required maxLength={400} value={row.value} placeholder="Lugari NG-CDF" onChange={e=>update(i,{value:e.target.value})}/>
      </label>
      <button type="button" className="quiet-button" aria-label={'Remove detail ' + (i+1)} onClick={()=>change(rows.filter((_,j)=>i!==j))}><Trash2 size={17}/></button>
    </div>)}
    {rows.length<20 && <button type="button" className="quiet-button" onClick={()=>change([...rows,{label:'',value:''}])}><Plus size={17}/>Add detail</button>}
    {!!rows.length && <p className="small muted">For budget reports, use “Approved budget” and enter an amount in KSh, for example 500,000.</p>}
  </div>;
}

export function ManagerFacts({project}:{project:Project}) {
  const [draft,setDraft] = useState<{rows:ProjectFact[];revision:number}>();
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  async function publish(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/community?publish=1',{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'project-facts',project:project.slug,facts:draft.rows,revision:draft.revision}),
      });
      const result = await response.json();
      if (!response.ok) {setMessage(result.error);return;}
      setDraft(undefined);
      setMessage('Project details published.');
      window.dispatchEvent(new Event('published'));
    } catch {setMessage('Could not publish. Check your connection and try again.');}
    finally {setBusy(false);}
  }
  return <div className="flow-tight">
    {draft ? <form onSubmit={publish}>
      <fieldset disabled={busy} className="flow">
        <FactFields rows={draft.rows} change={rows=>setDraft({...draft,rows})}/>
        {!draft.rows.length && <p className="small muted">Publishing without rows hides this section on the public page.</p>}
        <div className="button-row">
          <button className="btn">Publish details</button>
          <button type="button" className="quiet-button" onClick={()=>{setDraft(undefined);setMessage('');}}>Cancel</button>
        </div>
      </fieldset>
    </form> : <button type="button" className="quiet-button" onClick={()=>{
      setMessage('');
      setDraft({rows:projectFacts(project),revision:project.revision ?? 0});
    }}>Edit project details and funding</button>}
    {message && <p role="status">{message}</p>}
  </div>;
}
