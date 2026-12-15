import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  MessageCircle, Users, Hash, Settings, LogOut, Search, Plus, Send,
  Paperclip, Smile, MoreHorizontal, Phone, Video, Bell, Menu, X,
  UserCircle, CheckCheck, Image, FileText, Trash2, ArrowLeft
} from "lucide-react";
import api from "./api";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
const initials = name => (name || "?").split(" ").map(x => x[0]).slice(0,2).join("").toUpperCase();
const time = value => value ? new Date(value).toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" }) : "";
const dateLabel = value => new Date(value).toLocaleDateString([], { day:"numeric", month:"short" });

function Auth({ onAuth }) {
  const [mode,setMode]=useState("login"), [form,setForm]=useState({name:"",username:"",email:"",password:""}), [error,setError]=useState(""), [busy,setBusy]=useState(false);
  const change=e=>setForm({...form,[e.target.name]:e.target.value});
  async function submit(e){
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const {data}=await api.post(`/auth/${mode}`,form);
      localStorage.setItem("mconnect_token",data.token); onAuth(data.user);
    } catch(err){setError(err.response?.data?.message || "Unable to connect. Check that the server is running.");}
    finally{setBusy(false);}
  }
  return <main className="auth-page"><div className="auth-card">
    <Brand/><div className="auth-copy"><h1>{mode==="login"?"Welcome back":"Create your account"}</h1><p>{mode==="login"?"Sign in to continue your conversations.":"Join MConnect and start connecting."}</p></div>
    <form onSubmit={submit} className="auth-form">
      {mode==="register" && <><label>Full name<input name="name" value={form.name} onChange={change} placeholder="Your name" required/></label><label>Username<input name="username" value={form.username} onChange={change} placeholder="Choose a username" required minLength="3"/></label></>}
      <label>Email address<input type="email" name="email" value={form.email} onChange={change} placeholder="you@example.com" required/></label>
      <label>Password<input type="password" name="password" value={form.password} onChange={change} placeholder="At least 8 characters" required minLength="8"/></label>
      {error&&<div className="error">{error}</div>}
      <button className="primary full" disabled={busy}>{busy?"Please wait…":mode==="login"?"Sign in":"Create account"}</button>
    </form>
    <p className="switch-auth">{mode==="login"?"New to MConnect?":"Already have an account?"} <button onClick={()=>{setMode(mode==="login"?"register":"login");setError("");}}>{mode==="login"?"Create an account":"Sign in"}</button></p>
  </div></main>
}
function Brand(){return <div className="brand"><div className="brand-mark"><MessageCircle size={25}/><span>M</span></div><div><strong><span>M</span>Connect</strong><small>Chat · Connect · Belong</small></div></div>}
function Avatar({user,size="md"}){return <div className={`avatar ${size} ${user?.isOnline?"online":""}`}>{user?.avatar?<img src={user.avatar} alt=""/>:initials(user?.name||user?.username)}</div>}

export default function App(){
  const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[conversations,setConversations]=useState([]),[active,setActive]=useState(null),[messages,setMessages]=useState([]),[users,setUsers]=useState([]),[query,setQuery]=useState(""),[text,setText]=useState(""),[socket,setSocket]=useState(null),[typing,setTyping]=useState({}),[tab,setTab]=useState("chats"),[showProfile,setShowProfile]=useState(true),[mobileNav,setMobileNav]=useState(false),[toast,setToast]=useState("");
  const bottomRef=useRef(null), typingTimer=useRef(null), activeRef=useRef(null);
  useEffect(()=>{activeRef.current=active;},[active]);
  useEffect(()=>{api.get("/auth/me").then(r=>setUser(r.data.user)).catch(()=>localStorage.removeItem("mconnect_token")).finally(()=>setLoading(false));},[]);
  useEffect(()=>{
    if(!user)return;
    const s=io(SOCKET_URL,{auth:{token:localStorage.getItem("mconnect_token")}});
    setSocket(s);
    s.on("message:new",m=>{setMessages(old=>String(activeRef.current?._id)===String(m.conversation)?([...old.filter(x=>x._id!==m._id),m]):old);setConversations(old=>old.map(c=>String(c._id)===String(m.conversation)?{...c,lastMessage:m,updatedAt:m.createdAt}:c).sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)));});
    s.on("presence:update",p=>{setUsers(old=>old.map(u=>String(u._id)===String(p.userId)?{...u,isOnline:p.isOnline,lastSeen:p.lastSeen}:u));setConversations(old=>old.map(c=>({...c,members:c.members.map(u=>String(u._id)===String(p.userId)?{...u,isOnline:p.isOnline,lastSeen:p.lastSeen}:u)})));});
    s.on("typing:update",p=>setTyping(old=>({...old,[p.userId]:p.isTyping})));
    s.on("message:read:update",()=>{});
    return()=>s.disconnect();
  },[user]);
  useEffect(()=>{if(user)loadConversations();},[user]);
  useEffect(()=>{if(active){loadMessages(active._id);socket?.emit("conversation:join",active._id);socket?.emit("message:read",active._id);}},[active?._id,socket]);
  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:"smooth"});},[messages,typing]);
  async function loadConversations(){try{const {data}=await api.get("/conversations");setConversations(data.conversations);if(!active&&data.conversations.length)setActive(data.conversations[0]);}catch(e){notify("Could not load conversations");}}
  async function loadMessages(id){try{const {data}=await api.get(`/conversations/${id}/messages`);setMessages(data.messages);}catch{setMessages([]);}}
  function notify(msg){setToast(msg);setTimeout(()=>setToast(""),2600);}
  async function searchUsers(value){setQuery(value);if(!value.trim()){setUsers([]);return;}try{const {data}=await api.get(`/users?q=${encodeURIComponent(value)}`);setUsers(data.users);}catch{}}
  async function startDirect(u){try{const {data}=await api.post(`/conversations/direct/${u._id}`);await loadConversations();setActive(data.conversation);setTab("chats");setQuery("");setUsers([]);setMobileNav(false);}catch{notify("Could not open conversation");}}
  async function createChannel(){const name=prompt("Give your channel a name");if(!name?.trim())return;try{const {data}=await api.post("/conversations/channels",{name});await loadConversations();setActive(data.conversation);setTab("channels");notify("Channel created");}catch{notify("Could not create channel");}}
  async function sendMessage(e){e.preventDefault();const value=text.trim();if(!value||!active)return;setText("");socket?.emit("message:send",{conversationId:active._id,text:value},result=>{if(!result?.ok)notify(result?.error||"Message failed to send");});socket?.emit("typing:stop",active._id);}
  function handleTyping(value){setText(value);if(!active||!socket)return;socket.emit("typing:start",active._id);clearTimeout(typingTimer.current);typingTimer.current=setTimeout(()=>socket.emit("typing:stop",active._id),1000);}
  async function logout(){socket?.disconnect();localStorage.removeItem("mconnect_token");setUser(null);setConversations([]);setActive(null);}
  const activeMembers=active?.members||[];
  const other=active?.type==="direct"?activeMembers.find(m=>String(m._id)!==String(user?._id)):null;
  const filtered=useMemo(()=>conversations.filter(c=>tab==="channels"?c.type==="channel":c.type==="direct"),[conversations,tab]);
  const visibleMessages=useMemo(()=>messages.filter(m=>!query||m.text?.toLowerCase().includes(query.toLowerCase())),[messages,query]);
  if(loading)return <div className="loading-screen"><Brand/><p>Getting things ready…</p></div>;
  if(!user)return <Auth onAuth={setUser}/>;
  return <div className="app-shell">
    <header className="topbar"><button className="icon-btn mobile-only" onClick={()=>setMobileNav(!mobileNav)}><Menu/></button><Brand/><div className="global-search"><Search size={18}/><input placeholder="Search people, channels and messages…" value={query} onChange={e=>searchUsers(e.target.value)}/>{query&&<button onClick={()=>{setQuery("");setUsers([]);}}><X size={16}/></button>}</div><div className="top-actions"><button className="icon-btn" title="Notifications"><Bell/></button><div className="user-chip"><Avatar user={user}/><span>{user.name}</span><button className="icon-btn small" onClick={()=>setShowProfile(!showProfile)}><MoreHorizontal size={18}/></button></div></div></header>
    <div className="workspace">
      <aside className={`left-nav ${mobileNav?"open":""}`}>
        <nav><button className={tab==="chats"?"nav-item selected":"nav-item"} onClick={()=>{setTab("chats");setMobileNav(false);}}><MessageCircle/>Chats</button><button className={tab==="channels"?"nav-item selected":"nav-item"} onClick={()=>{setTab("channels");setMobileNav(false);}}><Hash/>Channels</button><button className={tab==="contacts"?"nav-item selected":"nav-item"} onClick={()=>{setTab("contacts");setMobileNav(false);}}><Users/>Find people</button><button className="nav-item" onClick={()=>setShowProfile(!showProfile)}><UserCircle/>My profile</button><button className="nav-item" onClick={()=>notify("Settings are coming in a future update")}><Settings/>Settings</button></nav>
        <div className="nav-promo"><div className="promo-icon">✦</div><strong>Stay connected</strong><p>Good conversations start here.</p></div>
        <button className="nav-item logout" onClick={logout}><LogOut/>Sign out</button>
      </aside>
      <aside className="conversation-list">
        <div className="list-heading"><div><h2>{tab==="channels"?"Channels":tab==="contacts"?"People":"Messages"}</h2><p>{tab==="channels"?"Your communities":tab==="contacts"?"Find someone to chat with":"Your recent conversations"}</p></div>{tab==="channels"&&<button className="round-add" onClick={createChannel}><Plus/></button>}</div>
        {users.length>0&&<div className="search-results"><p className="eyebrow">PEOPLE</p>{users.map(u=><button className="person-row" key={u._id} onClick={()=>startDirect(u)}><Avatar user={u}/><span><b>{u.name}</b><small>@{u.username}</small></span><Plus size={17}/></button>)}</div>}
        {tab==="contacts"&&<div className="empty-state"><Users size={30}/><p>Search for a name or username above to find people.</p></div>}
        {tab!=="contacts"&&<div className="conversation-items">{filtered.map(c=>{const person=c.type==="direct"?c.members.find(m=>String(m._id)!==String(user._id)):null;const title=c.type==="channel"?c.name:(person?.name||"Direct chat");const selected=active&&String(active._id)===String(c._id);return <button key={c._id} className={`conversation-row ${selected?"active":""}`} onClick={()=>{setActive(c);setMobileNav(false);}}><div className="conversation-avatar">{c.type==="channel"?<Hash/>:<Avatar user={person}/>}</div><div className="conversation-info"><div className="conversation-title"><b>{title}</b><time>{time(c.lastMessage?.createdAt||c.updatedAt)}</time></div><p>{c.lastMessage?.text||c.description||"Start a conversation"}</p></div>{c.lastMessage&&<span className="unread-dot"/>}</button>})}
          {!filtered.length&&<div className="empty-state"><MessageCircle size={30}/><p>{tab==="channels"?"No channels yet. Create one to get started.":"No conversations yet. Search for someone to start chatting."}</p></div>}
        </div>}
      </aside>
      <main className="chat-panel">
        {active?<><div className="chat-header"><div className="chat-person">{active.type==="channel"?<div className="channel-avatar"><Hash/></div>:<Avatar user={other}/>}<div><h3>{active.type==="channel"?active.name:other?.name||"Conversation"}</h3><p>{active.type==="channel"?`${active.members.length} members`:other?.isOnline?"Online":other?`Last seen ${time(other.lastSeen)}`:"Direct message"}</p></div></div><div className="chat-tools"><button className="icon-btn" onClick={()=>notify("Voice calling is not enabled yet")}><Phone/></button><button className="icon-btn" onClick={()=>notify("Video calling is not enabled yet")}><Video/></button><button className="icon-btn" onClick={()=>setShowProfile(!showProfile)}><MoreHorizontal/></button></div></div>
          <div className="message-area">{visibleMessages.map((m,i)=>{const mine=String(m.sender?._id)===String(user._id);const previous=visibleMessages[i-1];const showDate=!previous||new Date(previous.createdAt).toDateString()!==new Date(m.createdAt).toDateString();return <div key={m._id}>{showDate&&<div className="date-divider"><span>{dateLabel(m.createdAt)}</span></div>}<div className={`message-row ${mine?"mine":""}`}>{!mine&&<Avatar user={m.sender} size="sm"/>}<div className="message-content">{!mine&&active.type==="channel"&&<small className="sender-name">{m.sender?.name}</small>}<div className="bubble">{m.text}</div><div className="message-meta">{time(m.createdAt)} {mine&&<CheckCheck size={13}/>}</div></div>{mine&&<button className="delete-message" title="Delete message" onClick={async()=>{if(confirm("Delete this message?")){try{await api.delete(`/conversations/messages/${m._id}`);setMessages(old=>old.map(x=>x._id===m._id?{...x,deleted:true,text:"This message was deleted"}:x));}catch{notify("Could not delete message");}}}}><Trash2 size={13}/></button>}</div></div>})}
            {Object.entries(typing).some(([id,v])=>v&&id!==String(user._id))&&<div className="typing-indicator"><span></span><span></span><span></span> Someone is typing…</div>}<div ref={bottomRef}/></div>
          <form className="composer" onSubmit={sendMessage}><button type="button" className="icon-btn attach" title="Attachments are planned"><Paperclip/></button><input value={text} onChange={e=>handleTyping(e.target.value)} placeholder="Write a message…" maxLength="5000"/><button type="button" className="icon-btn" onClick={()=>notify("Emoji picker can be added next")}><Smile/></button><button className="send-btn" disabled={!text.trim()}><Send size={19}/></button></form>
        </>:<div className="welcome-panel"><div className="welcome-illustration"><MessageCircle size={54}/></div><h2>Your conversations, all in one place.</h2><p>Choose a chat from the list or find someone new to start a conversation.</p><button className="primary" onClick={()=>{setTab("contacts");}}>Find people</button></div>}
      </main>
      {showProfile&&<aside className="details-panel"><div className="details-top"><span>DETAILS</span><button className="icon-btn" onClick={()=>setShowProfile(false)}><X size={18}/></button></div>{active?<><div className="profile-summary">{active.type==="channel"?<div className="big-channel"><Hash/></div>:<Avatar user={other} size="xl"/>}<h3>{active.type==="channel"?active.name:other?.name||"Conversation"}</h3><p>{active.type==="channel"?"MConnect channel":other?.isOnline?"● Online":`@${other?.username||""}`}</p>{active.type==="channel"&&<p className="profile-bio">{active.description||"A place to connect and share ideas."}</p>}</div><div className="details-section"><h4>Conversation</h4><div className="detail-line"><Users size={17}/><span>{active.members.length} {active.members.length===1?"member":"members"}</span></div><div className="detail-line"><MessageCircle size={17}/><span>{active.type==="channel"?"Group channel":"Direct message"}</span></div></div><div className="details-section"><h4>Members</h4>{active.members.map(m=><div className="member-row" key={m._id}><Avatar user={m} size="sm"/><span>{m.name}{String(m._id)===String(user._id)?" (You)":""}</span><i className={m.isOnline?"online-dot":""}/></div>)}</div></>:<div className="profile-summary"><Avatar user={user} size="xl"/><h3>{user.name}</h3><p>@{user.username}</p><p className="profile-bio">{user.bio||"Welcome to MConnect."}</p><button className="outline-btn" onClick={()=>notify("Profile editing is coming next")}>Edit profile</button></div>}</aside>}
    </div>{toast&&<div className="toast">{toast}</div>}
  </div>;
}
