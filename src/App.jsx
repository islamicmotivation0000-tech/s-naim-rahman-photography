import React, { useEffect, useMemo, useState } from "react";
import { supabase, isConfigured } from "./supabase";
import { Camera, Heart, MessageCircle, Upload, Compass, User, LogOut, Moon, Sun, Bell, ShieldAlert, ImagePlus, X, Send, LockKeyhole, Globe, Menu } from "lucide-react";

const demoPhotos = [
  { id:"demo1", caption:"Evening light, quiet streets.", image_url:"https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1000", profiles:{username:"naim_photography"}, likes_count:24, comments_count:3 },
  { id:"demo2", caption:"A little pause between moments.", image_url:"https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1000", profiles:{username:"framebyframe"}, likes_count:18, comments_count:2 },
  { id:"demo3", caption:"Chasing natural light.", image_url:"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1000", profiles:{username:"street.frames"}, likes_count:31, comments_count:5 }
];

export default function App() {
  const [session,setSession] = useState(null);
  const [profile,setProfile] = useState(null);
  const [photos,setPhotos] = useState(demoPhotos);
  const [tab,setTab] = useState("home");
  const [dark,setDark] = useState(true);
  const [authOpen,setAuthOpen] = useState(false);
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [username,setUsername] = useState("");
  const [caption,setCaption] = useState("");
  const [file,setFile] = useState(null);
  const [commentsFor,setCommentsFor] = useState(null);
  const [comments,setComments] = useState([]);
  const [commentText,setCommentText] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [myLikes,setMyLikes] = useState([]);
  const [showMenu,setShowMenu] = useState(false);

  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({data}) => setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isConfigured || !session?.user) { setProfile(null); return; }
    loadProfile();
  }, [session]);

  useEffect(() => { loadPhotos(); }, [session]);

  async function loadProfile() {
    const {data} = await supabase.from("profiles").select("*").eq("id",session.user.id).maybeSingle();
    if (data) setProfile(data);
    else {
      const fallback = {id:session.user.id, username:session.user.email?.split("@")[0] || "member", is_private:false};
      const {data:created} = await supabase.from("profiles").upsert(fallback).select().single();
      setProfile(created || fallback);
    }
  }

  async function loadPhotos() {
    if (!isConfigured) { setPhotos(demoPhotos); return; }
    const {data,error} = await supabase.from("photos").select("id,caption,image_url,created_at,user_id,profiles(username),likes(count),comments(count)").eq("status","approved").order("created_at",{ascending:false}).limit(60);
    if (!error && data) setPhotos(data.map(p=>({...p,likes_count:p.likes?.[0]?.count||0,comments_count:p.comments?.[0]?.count||0})));
  }

  async function signIn(e) {
    e.preventDefault(); setBusy(true); setNotice("");
    const {error} = await supabase.auth.signInWithPassword({email,password});
    setBusy(false); setNotice(error?.message || "Signed in.");
  }
  async function signUp(e) {
    e.preventDefault(); setBusy(true); setNotice("");
    const {data,error} = await supabase.auth.signUp({email,password,options:{data:{username}}});
    if (!error && data.user) {
      await supabase.from("profiles").upsert({id:data.user.id,username:username || email.split("@")[0],is_private:false});
    }
    setBusy(false); setNotice(error?.message || "Account created. Check your email if confirmation is enabled.");
  }
  async function signOut() { await supabase.auth.signOut(); setProfile(null); setSession(null); }
  async function uploadPhoto(e) {
    e.preventDefault();
    if (!session) { setAuthOpen(true); return; }
    if (!file) { setNotice("Choose a photo first."); return; }
    setBusy(true); setNotice("");
    const ext = file.name.split(".").pop();
    const path = `${session.user.id}/${crypto.randomUUID()}.${ext}`;
    const {error:uploadError} = await supabase.storage.from("photos").upload(path,file,{upsert:false,contentType:file.type});
    if (uploadError) { setNotice(uploadError.message); setBusy(false); return; }
    const {data:{publicUrl}} = supabase.storage.from("photos").getPublicUrl(path);
    const {error} = await supabase.from("photos").insert({user_id:session.user.id,caption,image_url:publicUrl,status:"pending"});
    setBusy(false);
    if (error) setNotice(error.message);
    else { setNotice("Photo submitted for moderation. It will appear after approval."); setCaption(""); setFile(null); loadPhotos(); }
  }
  async function toggleLike(photo) {
    if (!session) { setAuthOpen(true); return; }
    if (photo.id.startsWith("demo")) { setNotice("Connect your account to like community photos."); return; }
    const liked = myLikes.includes(photo.id);
    if (liked) await supabase.from("likes").delete().eq("photo_id",photo.id).eq("user_id",session.user.id);
    else await supabase.from("likes").insert({photo_id:photo.id,user_id:session.user.id});
    setMyLikes(old=>liked?old.filter(x=>x!==photo.id):[...old,photo.id]); loadPhotos();
  }
  async function openComments(photo) {
    setCommentsFor(photo); setComments([]);
    if (isConfigured && !photo.id.startsWith("demo")) {
      const {data} = await supabase.from("comments").select("id,body,created_at,profiles(username)").eq("photo_id",photo.id).order("created_at");
      setComments(data||[]);
    }
  }
  async function addComment(e) {
    e.preventDefault();
    if (!session) { setAuthOpen(true); return; }
    if (!commentText.trim() || !commentsFor || commentsFor.id.startsWith("demo")) return;
    const {error} = await supabase.from("comments").insert({photo_id:commentsFor.id,user_id:session.user.id,body:commentText.trim()});
    if (error) setNotice(error.message); else { setCommentText(""); openComments(commentsFor); loadPhotos(); }
  }
  async function reportPhoto(photo) {
    if (!session) { setAuthOpen(true); return; }
    const reason = window.prompt("Why are you reporting this photo? (e.g. adult content, harassment, spam)");
    if (!reason) return;
    const {error} = await supabase.from("reports").insert({reporter_id:session.user.id,photo_id:photo.id,reason});
    setNotice(error?.message || "Report submitted for moderator review.");
  }
  async function savePrivacy(value) {
    if (!session) return setAuthOpen(true);
    const {error} = await supabase.from("profiles").update({is_private:value}).eq("id",session.user.id);
    if (error) setNotice(error.message); else { setProfile({...profile,is_private:value}); setNotice("Privacy setting updated."); }
  }

  const title = tab==="home"?"Community feed":tab==="explore"?"Explore photography":tab==="upload"?"Share a photo":tab==="gallery"?"My portfolio":tab==="profile"?"Your profile":"Notifications";
  return <div className={dark?"app dark":"app light"}>
    <header className="topbar">
      <button className="brand" onClick={()=>setTab("home")}><span className="brand-mark"><Camera size={19}/></span><span><b>S NAIM RAHMAN</b><small>PHOTOGRAPHY COMMUNITY</small></span></button>
      <div className="top-actions">
        <button className="icon-btn" aria-label="Toggle theme" onClick={()=>setDark(!dark)}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>
        <button className="icon-btn" onClick={()=>setTab("notifications")} aria-label="Notifications"><Bell size={19}/></button>
        {session?<button className="avatar" onClick={()=>setTab("profile")}>{(profile?.username||"U").slice(0,1).toUpperCase()}</button>:<button className="login-btn" onClick={()=>setAuthOpen(true)}>Log in</button>}
      </div>
    </header>
    <div className="layout">
      <aside className="sidebar">
        <div className="side-profile"><div className="profile-art">SNR</div><b>S Naim Rahman</b><span>Photographer & Creator</span></div>
        <nav>
          <Nav active={tab==="home"} icon={<Camera/>} label="Home" onClick={()=>setTab("home")}/>
          <Nav active={tab==="explore"} icon={<Compass/>} label="Explore" onClick={()=>setTab("explore")}/>
          <Nav active={tab==="upload"} icon={<Upload/>} label="Upload photo" onClick={()=>setTab("upload")}/>
          <Nav active={tab==="gallery"} icon={<ImagePlus/>} label="My portfolio" onClick={()=>setTab("gallery")}/>
          <Nav active={tab==="notifications"} icon={<Bell/>} label="Notifications" onClick={()=>setTab("notifications")}/>
          <Nav active={tab==="profile"} icon={<User/>} label="Profile & privacy" onClick={()=>setTab("profile")}/>
        </nav>
        <div className="sidebar-bottom"><div className="safety"><ShieldAlert size={18}/><span><b>Community safety</b><small>Report harmful content for review.</small></span></div>{session&&<button className="logout" onClick={signOut}><LogOut size={16}/> Sign out</button>}</div>
      </aside>
      <main className="main">
        <div className="page-heading"><div><span className="eyebrow">CAPTURE · SHARE · CONNECT</span><h1>{title}</h1><p>Discover moments, share your perspective, and connect through photography.</p></div>{session&&<span className="online-pill">● Signed in</span>}</div>
        {notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice("")}><X size={15}/></button></div>}
        {!isConfigured&&<div className="setup-banner"><b>Preview mode</b><span>Demo gallery is visible. Add your Supabase keys to enable real accounts, uploads and community features.</span></div>}
        {(tab==="home"||tab==="explore"||tab==="gallery")&&<><div className="feature-banner"><div><span className="eyebrow">FEATURED CREATOR</span><h2>Every frame tells<br/>a different story.</h2><p>Photography by S Naim Rahman</p><button className="outline-btn" onClick={()=>setTab("upload")}>Share your work <Upload size={15}/></button></div><div className="feature-image"></div></div>
          <div className="section-title"><div><h2>{tab==="gallery"?"Your photography":"Recent photography"}</h2><p>Community moments worth seeing</p></div><span className="muted">{photos.length} photos</span></div>
          <div className="photo-grid">{photos.map(photo=><article className="photo-card" key={photo.id}><div className="photo-wrap"><img src={photo.image_url} alt={photo.caption||"Community photograph"}/><button className="report" title="Report photo" onClick={()=>reportPhoto(photo)}><ShieldAlert size={16}/></button></div><div className="photo-info"><div className="creator"><div className="mini-avatar">{(photo.profiles?.username||"U").slice(0,1).toUpperCase()}</div><b>@{photo.profiles?.username||"photographer"}</b></div><p>{photo.caption||"Untitled photograph"}</p><div className="photo-actions"><button onClick={()=>toggleLike(photo)} className={myLikes.includes(photo.id)?"liked":""}><Heart size={17}/> {photo.likes_count||0}</button><button onClick={()=>openComments(photo)}><MessageCircle size={17}/> {photo.comments_count||0}</button><span>PHOTO</span></div></div></article>)}</div>
        </>}
        {tab==="upload"&&<section className="panel upload-panel"><div className="panel-icon"><Upload/></div><h2>Share your best frame</h2><p>Upload a photo you captured. All community uploads enter moderation review before appearing publicly.</p><form onSubmit={uploadPhoto}><label className="file-drop"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]||null)}/><ImagePlus size={30}/><b>{file?file.name:"Choose a photo"}</b><span>JPG, PNG or WebP · Max 10 MB recommended</span></label><label className="field-label">Caption</label><textarea value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Tell the story behind this frame..." maxLength={500}/><button className="primary-btn" disabled={busy}>{busy?"Uploading…":"Submit photo for review"} <Upload size={16}/></button></form><small className="fine-print">Do not upload intimate, sexual, exploitative, hateful or non-consensual images. Reports are reviewed by moderators; automatic detection can make mistakes.</small></section>}
        {tab==="profile"&&<section className="panel profile-panel"><div className="large-avatar">{(profile?.username||"S").slice(0,1).toUpperCase()}</div><h2>{profile?.username||"S Naim Rahman"}</h2><p>{session?.user?.email||"Your public creator profile"}</p><div className="privacy-row"><div><b>Private profile</b><small>When enabled, only approved followers can see your posts (follower approval needs to be enabled in a later release).</small></div><button className={profile?.is_private?"switch on":"switch"} onClick={()=>savePrivacy(!profile?.is_private)} aria-label="Toggle private profile"><span/></button></div><div className="privacy-row"><div><b>Account</b><small>{session?"You are signed in.":"Sign in to manage your profile and upload photos."}</small></div>{session?<button className="outline-btn" onClick={signOut}>Sign out</button>:<button className="outline-btn" onClick={()=>setAuthOpen(true)}>Log in</button>}</div></section>}
        {tab==="notifications"&&<section className="panel empty-state"><Bell size={34}/><h2>You're all caught up</h2><p>New likes, comments and community updates will appear here once notifications are connected.</p></section>}
      </main>
      <aside className="rightbar"><div className="right-card"><span className="eyebrow">ABOUT THE HUB</span><h3>Made for people who see the world differently.</h3><p>A public space to share photography, discover creators and appreciate every perspective.</p></div><div className="right-card rules"><h3><ShieldAlert size={17}/> Community guidelines</h3><ul><li>Share only photos you own or have permission to post.</li><li>No adult, intimate, abusive or illegal content.</li><li>Respect privacy and consent.</li><li>Use report tools for harmful content.</li></ul></div><div className="copyright">© 2026 S Naim Rahman<br/>Photography Community</div></aside>
    </div>
    <nav className="mobile-nav"><Nav active={tab==="home"} icon={<Camera/>} label="Home" onClick={()=>setTab("home")}/><Nav active={tab==="explore"} icon={<Compass/>} label="Explore" onClick={()=>setTab("explore")}/><Nav active={tab==="upload"} icon={<Upload/>} label="Upload" onClick={()=>setTab("upload")}/><Nav active={tab==="profile"} icon={<User/>} label="Profile" onClick={()=>setTab("profile")}/></nav>
    {authOpen&&<div className="modal-backdrop" onClick={()=>setAuthOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setAuthOpen(false)}><X/></button><span className="eyebrow">JOIN THE COMMUNITY</span><h2>Welcome to SNR</h2><p>Create an account or log in to share your photography.</p><form onSubmit={signIn}><label className="field-label">Email</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/><label className="field-label">Password</label><input type="password" minLength="6" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/><label className="field-label">Username (for new account)</label><input value={username} onChange={e=>setUsername(e.target.value)} placeholder="yourname"/><div className="modal-buttons"><button className="primary-btn" disabled={busy}>Log in</button><button type="button" className="outline-btn" disabled={busy} onClick={signUp}>Create account</button></div></form><small className="fine-print">By joining, you agree to follow the community guidelines.</small></div></div>}
    {commentsFor&&<div className="modal-backdrop" onClick={()=>setCommentsFor(null)}><div className="modal comments-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setCommentsFor(null)}><X/></button><h2>Comments</h2>{comments.length?comments.map(c=><div className="comment" key={c.id}><b>@{c.profiles?.username||"member"}</b><p>{c.body}</p></div>):<p className="muted">No comments yet. Be the first to start a conversation.</p>}<form className="comment-form" onSubmit={addComment}><input value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Write a comment…"/><button className="primary-btn"><Send size={16}/></button></form></div></div>}
  </div>;
}
function Nav({active,icon,label,onClick}){return <button className={active?"nav-item active":"nav-item"} onClick={onClick}>{React.cloneElement(icon,{size:18})}<span>{label}</span></button>}
