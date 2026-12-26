import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {supabase} from './supabase'
import Editor,{Room} from './Editor'
import './style.css'

function App(){
  const [name,setName]=useState('')
  const [code,setCode]=useState(location.hash.split('/join/')[1]??'')
  const [room,setRoom]=useState<Room|null>(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function enter(create:boolean){
    setError('');setBusy(true)
    try{
      const {data:{session}}=await supabase.auth.getSession()
      if(!session){const r=await supabase.auth.signInAnonymously();if(r.error) throw r.error}
      const {data,error}=create?await supabase.rpc('create_room',{room_name:`${name.trim()}'s room`}):await supabase.rpc('join_room',{invite:code.trim()})
      if(error) throw error
      setRoom(data)
    }catch(e:any){setError(e.message)}
    setBusy(false)
  }
  if(room) return <Editor room={room} name={name.trim()} leave={()=>setRoom(null)}/>
  const ready=name.trim()&&!busy
  return <main className="home">
    <h1>Great code starts together.</h1>
    <p>Create a room, invite your friends and code together in real time. No installation required.</p>
    <label>Your name<input value={name} maxLength={30} onChange={e=>setName(e.target.value)}/></label>
    <button className="primary" disabled={!ready} onClick={()=>enter(true)}>Create a room</button>
    <label>Room code<input value={code} onChange={e=>setCode(e.target.value)}/></label>
    <button disabled={!ready||!code.trim()} onClick={()=>enter(false)}>Join a room</button>
    {error&&<p role="alert">{error}</p>}
    <small>Guest access is lost if you clear browser data. Created by Madhusudhan Rathi, Electrical and Computer Engineering, Shiv Nadar University.</small>
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
