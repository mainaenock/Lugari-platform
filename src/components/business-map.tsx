'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export type Pin = {lat:number;lng:number};

export default function BusinessMap({pin,select}:{pin?:Pin;select?:(point:Pin)=>void}){
  const container=useRef<HTMLDivElement>(null);
  const map=useRef<L.Map|null>(null);
  useEffect(()=>{
    const view=L.map(container.current!,{scrollWheelZoom:false}).setView([0.64,34.87],11);
    map.current=view;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(view);
    if(select)view.on('click',event=>{
      const {lat,lng}=event.latlng.wrap();
      select({lat:+lat.toFixed(6),lng:+lng.toFixed(6)});
    });
    const observer=new ResizeObserver(()=>view.invalidateSize());
    observer.observe(container.current!);
    return ()=>{observer.disconnect();view.remove();map.current=null;};
  },[select]);
  useEffect(()=>{
    const view=map.current;
    if(!view || !pin)return;
    view.setView(pin,Math.max(view.getZoom(),16));
    const dot=L.circleMarker(pin,{radius:10,color:'white',weight:3,fillColor:'#006549',fillOpacity:1}).addTo(view);
    return ()=>{dot.remove();};
  },[pin,select]);
  return <div className="business-map" ref={container} aria-label="Business location map"/>;
}
