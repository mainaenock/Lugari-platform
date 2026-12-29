'use client';


import { Smile, X } from 'lucide-react';
import { useSimulation } from '@/services/local';
import { useText } from '@/services/community';

const reactions = {
  laugh: 'Laughing', love: 'Love', party: 'Celebrating', cool: 'Cool',
  wow: 'Surprised', wink: 'Winking', sad: 'Sad', think: 'Thinking',
};
const icons = [
  '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😎 🤩 🥳 😋 😜 🤗 🤭 🤠 🤔 🤫 😳 🙄 😮 😲 🥺 😢 😭 😡 🤯 😴 🤒',
  '👍 👍🏿 👍🏾 👎 👋 👋🏿 🙌 🙌🏾 👏 👏🏿 🙏 🙏🏾 💪 💪🏿 🤝 👌 ✌️ 🤞 🤟 🤟🏿 ❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💔 💕 💯 🎉 🥇 ✨ 🔥',
  '🌻 🌽 🌱 🌾 🥑 🍌 🍅 🥭 🥕 🥛 ☕ 🍲 🐄 🐐 🐓 🐝 🌍 🌞 🌧️ 🌈 ⚽ 🏃🏾 🏆 🎶 🏠 🏫 🚜 🚲 🏍️ 🚌 📢 📍 ✅ ❌ ⚠️ 💡',
].join(' ').split(' ');

export type Reaction = keyof typeof reactions;
const choices = Object.keys(reactions) as Reaction[];

// Use a readable marker so older clients, moderation and saved drafts remain text-only.
export function splitReaction(body:string) {
  const gif=choices.find(key=>body==='[GIF: '+key+']'||body.startsWith('[GIF: '+key+']\n'));
  return {gif,text:gif?body.slice(body.indexOf(']')+1).replace(/^\n/,''):body};
}
export function withReaction(text:string,gif?:Reaction) {
  return gif?'[GIF: '+gif+']'+(text?'\n'+text:''):text;
}

export function ReactionImage({gif,still=false}:{gif:Reaction;still?:boolean}){
  const t=useText();
  const {saver}=useSimulation().preferences;
  const poster='/chat/'+gif+'.webp';
  return <picture>
    <source media="(prefers-reduced-motion: reduce)" srcSet={poster}/>
    <img loading="lazy" width="180" height="180" alt={t(reactions[gif])+' GIF'}
      src={still||saver?poster:'/chat/'+gif+'.gif'}/>
  </picture>;
}

export function MediaPicker({insert,choose,close,tab,setTab,disabled}:{
  insert:(value:string)=>void;choose:(gif:Reaction)=>void;close:()=>void;
  tab:'emoji'|'gif';setTab:(value:'emoji'|'gif')=>void;disabled:boolean;
}){
  const t=useText();

  return <div className="chat-picker" role="group" aria-label={t('Emoji and GIFs')}>
    <div className="chat-picker-tabs">
      <button type="button" aria-pressed={tab==='emoji'} onClick={()=>setTab('emoji')}><Smile size={17}/>Emoji</button>
      <button type="button" aria-pressed={tab==='gif'} onClick={()=>setTab('gif')}>GIFs</button>
      <button type="button" aria-label={t('Close')} onClick={close}><X size={18}/></button>
    </div>
    {tab==='emoji'?<div className="chat-emojis">
      {icons.map(icon=><button key={icon} type="button" disabled={disabled}
        onMouseDown={event=>event.preventDefault()} onClick={()=>insert(icon)}>{icon}</button>)}
    </div>:<div className="chat-gifs">
      {choices.map(gif=><button type="button" disabled={disabled} key={gif} onClick={()=>choose(gif)}>
        <ReactionImage gif={gif} still/>
      </button>)}
    </div>}
  </div>;
}
