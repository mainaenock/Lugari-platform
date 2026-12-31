'use client';

import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from 'lucide-react';
import type { Project, PublicationBlock, Resource } from '@/lib/types';
import { tenant } from '@/lib/tenant';
import { resourceUrl } from '@/services/catalog';
import { articleBlocks, usePublications } from '@/services/publications';
import { uploadPhoto } from '@/services/upload-photo';
import { LocalImage } from './preferences';

type Kind = 'news' | 'projects';
const statuses = ['Proposed','Planned','Procurement','In progress','Completed','Delayed','Suspended','Ready for handover','Reported activity'];
const trustLabels = ['Editorial','Official source','Source reported','Community report','Corrected','Archived','Under review','Sponsored','Demo data'];
const failMessage = (error:unknown) => error instanceof Error ? error.message : 'Check your connection and try again.';

export default function Publisher({kind}:{kind:Kind}) {
  const {catalog,status} = usePublications(true,'',true);
  const [query,setQuery] = useState('');
  const [edit,setEdit] = useState<Resource>();
  const [published,setPublished] = useState<Resource>();
  const name = kind === 'news' ? 'story' : 'project';
  function start(item:Resource) {
    setPublished(undefined);
    setEdit(item);
    window.scrollTo(0,0);
  }
  if (edit) return <Editor item={edit} cancel={()=>setEdit(undefined)} done={record=>{
    setPublished(record);
    setEdit(undefined);
    setQuery('');
    window.dispatchEvent(new Event('published'));
    window.scrollTo(0,0);
  }}/>;
  if (status !== 'ready' && !published) return <p role="status">{status === 'loading' ? 'Loading records…' : 'Unable to load current records. Reload before editing.'}</p>;
  const items = catalog.list(kind).filter(item => item.title.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="publisher flow">
    {published && <p className="notice" role="status">Published successfully. <a className="text-link" href={resourceUrl(published)} target="_blank" rel="noopener">View published {name}</a></p>}
    <div className="split">
      <label className="field">Find by title<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <button className="btn" onClick={()=>start({
        kind,slug:'post-' + crypto.randomUUID(),title:'',summary:'',category:'',trust:'Editorial',
        date:new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Nairobi'}),source:{name:'The Lugarian'},
      })}><Plus size={18}/>New {name}</button>
    </div>
    {!items.length && <p>No matching records.</p>}
    {items.map(item=><div className="publication-row" key={item.slug}>
      <div><strong>{item.title}</strong><p className="muted">{[item.category,item.date,item.status].filter(Boolean).join(' · ')}</p></div>
      <button className="quiet-button" aria-label={'Edit ' + item.title} onClick={()=>start(item)}>Edit</button>
    </div>)}
  </div>;
}

function Editor({item,cancel,done}:{item:Resource;cancel:()=>void;done:(item:Resource)=>void}) {
  const project = item.kind === 'projects' ? item as Project : undefined;
  const [blocks,setBlocks] = useState(()=>articleBlocks(item));
  const [busy,setBusy] = useState('');
  const [error,setError] = useState('');
  function replace(index:number,block:PublicationBlock) {
    setBlocks(blocks.map((old,i)=>i===index ? block : old));
  }
  function move(index:number,step:number) {
    const copy = [...blocks];
    const [block] = copy.splice(index,1);
    copy.splice(index+step,0,block);
    setBlocks(copy);
  }
  async function addPhotos(files:File[]) {
    setError('');
    try {
      for (const [index,file] of files.entries()) {
        setBusy('Uploading photo ' + (index+1) + ' of ' + files.length + '…');
        const src = await uploadPhoto(file);
        setBlocks(previous=>[...previous,{photo:{src,alt:''}}]);
      }
    } catch (err) { setError(failMessage(err)); }
    finally { setBusy(''); }
  }
  async function publish(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key:string) => String(form.get(key) ?? '').trim() || undefined;
    const number = (key:string) => text(key) ? Number(text(key)) : undefined;
    const record = {
      kind:item.kind,slug:item.slug,title:text('title')!,summary:text('summary')!,category:text('category')!,
      ward:text('ward'),date:text('date'),trust:text('trust') as Resource['trust'],keywords:item.keywords,
      source:{name:text('source')!,url:text('url')},blocks,
      ...(project && {status:text('status'),location:text('location'),organization:text('organization'),
        progress:number('progress'),funding:text('funding'),financialYear:text('financialYear'),
        price:number('price'),estimatedCost:number('estimatedCost'),spent:number('spent')}),
    };
    setError('');
    setBusy('Publishing…');
    try {
      const response = await fetch('/api/community?publish=1',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'publish-record',item:record,revision:item.revision ?? 0}),
      });
      if (response.status === 413) throw new Error('This article is too long. Shorten the text and try again.');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      done({...record,revision:result.revision});
    } catch (err) { setError(failMessage(err)); setBusy(''); }
  }
  return <form className="publisher" onSubmit={publish}>
    <fieldset className="flow" disabled={!!busy}>
      <div className="split"><h2>{item.title ? 'Edit' : 'New'} {project ? 'project' : 'story'}</h2><button className="text-link" type="button" onClick={cancel}>Cancel</button></div>
      <label className="field">Title<input name="title" defaultValue={item.title} required maxLength={300}/></label>
      <label className="field">Summary<textarea name="summary" defaultValue={item.summary} required maxLength={3000}/></label>
      <div className="grid two">
        <label className="field">Category<input name="category" defaultValue={item.category} required maxLength={300}/></label>
        <label className="field">Ward<select name="ward" defaultValue={item.ward}><option value="">All wards</option>{tenant.wards.map(w=><option key={w.slug} value={w.slug}>{w.name}</option>)}</select></label>
        <label className="field">Source name<input name="source" required defaultValue={item.source.name}/></label>
        <label className="field">Source link<input name="url" type="url" placeholder="https://" defaultValue={item.source.url}/></label>
        <label className="field">Attribution<select name="trust" defaultValue={item.trust}>{trustLabels.map(label=><option key={label}>{label}</option>)}</select></label>
        <label className="field">Publication date<input name="date" type={item.date && item.date.length<10 ? 'text':'date'} defaultValue={item.date}/></label>
      </div>
      {project && <div className="grid two">
        <label className="field">Project status<select name="status" defaultValue={project.status}>{statuses.map(status=><option key={status}>{status}</option>)}</select></label>
        <label className="field">Progress (%)<input name="progress" type="number" min="0" max="100" defaultValue={project.progress}/></label>
        {(['location','organization','funding','financialYear','price','estimatedCost','spent'] as const).map((key,i)=>
          <label className="field" key={key}>{['Location','Implementing institution','Funding source','Financial year','Budget (KSh)','Estimated cost (KSh)','Spent (KSh)'][i]}
            <input name={key} type={i>=4?'number':'text'} min="0" step="any" defaultValue={project[key]}/>
          </label>)}
      </div>}
      {project && <p className="small muted">Changing progress replaces the displayed percentage. Previous project manager updates stay in the history.</p>}
      <h2>Article body</h2>
      <p className="muted">Add paragraphs and photos in reading order. Use the arrows to move them. The first photo also appears in listings.</p>
      {blocks.map((block,i)=><div className="publication-block flow-tight" key={i}>
        <div className="split"><strong>{i+1}. {'photo' in block ? 'Photo' : 'Text'}</strong>
          <div className="button-row">
            <button type="button" aria-label="Move up" disabled={!i} onClick={()=>move(i,-1)}><ArrowUp size={18}/></button>
            <button type="button" aria-label="Move down" disabled={i===blocks.length-1} onClick={()=>move(i,1)}><ArrowDown size={18}/></button>
            <button type="button" aria-label="Remove block" onClick={()=>setBlocks(blocks.filter((_,j)=>i!==j))}><Trash2 size={18}/></button>
          </div>
        </div>
        {'photo' in block ? <>
          <LocalImage media={block.photo} mode="gallery"/>
          <label className="field">Photo description<input required maxLength={300} value={block.photo.alt} onChange={e=>replace(i,{photo:{...block.photo,alt:e.target.value}})}/></label>
          <label className="field">Caption or credit<input maxLength={600} value={block.photo.caption ?? ''} onChange={e=>replace(i,{photo:{...block.photo,caption:e.target.value}})}/></label>
        </> : <>
          <label className="field">Heading (optional)<input maxLength={300} value={block.heading} onChange={e=>replace(i,{...block,heading:e.target.value})}/></label>
          <label className="field">Paragraph<textarea required maxLength={10000} value={block.text} onChange={e=>replace(i,{...block,text:e.target.value})}/></label>
        </>}
      </div>)}
      <div className="button-row">
        <button type="button" className="quiet-button" onClick={()=>setBlocks([...blocks,{heading:'',text:''}])}><Plus size={17}/>Add text</button>
        <label className="quiet-button photo-picker"><ImagePlus size={17}/>Add photos<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>{
          void addPhotos(Array.from(e.target.files ?? [])); e.target.value='';
        }}/></label>
      </div>
      <p className="small muted">Uploaded photos have public links. Publishing makes this record visible immediately.</p>
      <button className="btn" type="submit">{item.title ? 'Publish changes' : 'Publish now'}</button>
    </fieldset>
    {busy && <p role="status">{busy}</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </form>;
}
