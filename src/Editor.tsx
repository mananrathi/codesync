import {useEffect,useRef,useState} from 'react'
import * as monaco from 'monaco-editor'
import Worker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import {MonacoBinding} from 'y-monaco'
import {connect} from './collaboration/provider'
self.MonacoEnvironment={getWorker:()=>new Worker()}
export type Room={room_id:string;code:string;role:string}

export default function Editor({room,name,leave}:{room:Room;name:string;leave:()=>void}){
  const el=useRef<HTMLDivElement>(null)
  const [status,setStatus]=useState('Connecting')
  const [css,setCss]=useState('')
  useEffect(()=>{
    const edit=room.role!=='viewer'
    const p=connect(room.room_id,edit,setStatus)
    const editor=monaco.editor.create(el.current!,{theme:'vs-dark',language:'python',automaticLayout:true,readOnly:!edit,minimap:{enabled:false}})
    const binding=new MonacoBinding(p.doc.getText('main'),editor.getModel()!,new Set([editor]),p.awareness)
    const hue=p.doc.clientID%360
    p.awareness.setLocalStateField('user',{name,hue})
    p.awareness.on('change',()=>setCss([...p.awareness.getStates()].map(([id,s])=>{
      const h=Number(s.user?.hue)||0, label=JSON.stringify(String(s.user?.name??'').replace(/[<>]/g,''))
      return `.yRemoteSelection-${id}{background:hsl(${h} 80% 60%/.3)}.yRemoteSelectionHead-${id}{position:relative;border-left:2px solid hsl(${h} 80% 65%)}.yRemoteSelectionHead-${id}::after{content:${label};position:absolute;top:-1.2em;font-size:11px;background:hsl(${h} 70% 35%);color:#fff;padding:0 4px;white-space:nowrap}`
    }).join('')))
    return ()=>{binding.destroy();p.destroy();editor.dispose()}
  },[room,name])
  return <main className="work">
    <style>{css}</style>
    <header><b>CodeSync</b><span>Room code <code>{room.code}</code></span>
      <button onClick={()=>navigator.clipboard.writeText(`${location.origin}${location.pathname}#/join/${room.code}`)}>Copy invite link</button>
      <span role="status">{status}</span><button onClick={leave}>Close</button></header>
    <div ref={el} className="editor"/>
  </main>
}
