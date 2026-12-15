import Welcome from "./Welcome.jsx";
import Shortlist from "./Shortlist.jsx";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import ChatTurn from "./ChatTurn.jsx";
import { Bookmark, Info, ArrowUp, Square, SquarePen, X } from "lucide-react";
import { emptyState, prepareTurn, updateTurn } from "./thread.js";
import { candidates, original, readShortlist, storageKey } from "./catalog.js";
import { cutoutExample, requirementsExample, sampleFor, unsupported, unsupportedModel } from "./contract.js";
import { ProductDetails } from "./comparison.jsx";
import { canSave, validSettings } from "./requirements.js";
import { decodeProgram } from "./program.js";
import { consumeTurn } from "./stream.js";
import "./style.css";
import "./requirements.css";
import "./workspace.css";
import "./chat.css";
import "./finish.css";


let sequence=0;
const newId=()=>crypto.randomUUID?.() ?? "local-"+(++sequence);

function Dialog({ current, close, saved, restore, live, inspect, setInspect }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  const product = candidates.find(p => p.id === saved?.candidateId);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}
    onClick={event => { if (event.target === ref.current) close(); }}>
    <div className="dialog-body">
      <button className="close" aria-label="Close" onClick={close}><X/></button>
      {current === "about" ? <>
        <h2 id="dialog-title">About LightMatch</h2>
        <label className="inspector-option"><input type="checkbox" checked={inspect} onChange={e=>setInspect(e.target.checked)}/>Show OpenUI code under replies</label>
        <p>LightMatch compares replacement lighting. This demo covers round downlights for the {original.brand} {original.name} {original.model}. Start with the existing opening, then compare light output or power.</p>
        <p>{live ? "Sending a message shares the latest question, up to six previous questions, your current layout, settings and measurements to OpenUI Gateway. Use demo data only. Free models may use prompts for training." : "Demo mode uses local sample layouts. Live generation needs a server-side OpenUI Gateway key."}</p>
        <p>Follow-up questions add replies here. New chat clears the conversation and keeps your shortlist. You can edit the resulting controls directly. Changing a checkbox, slider or measurement uses no model calls.</p>
        <p>If a light matches your opening and selected checks, shortlist it to create a note for your electrician. Saving replaces the previous note on this device.</p>
        <p>The renders are illustrative. Open each fixture for exact model details and sources.</p>
      </> : current === "saved" ? <>
        {product ? <Shortlist product={product} saved={saved} restore={restore}/> : <h2 id="dialog-title">No saved lights</h2>}
      </> : <ProductDetails product={current}/>}
    </div>
  </dialog>;
}

// Keep keystrokes local so earlier OpenUI replies stay idle while typing.
function Composer({promptField,busy,error,setError,live,ask,stop,samples}) {
  const [message,setMessage]=useState("");
  return <footer className="chat-footer">
      <form className="composer" onReset={()=>setMessage("")} onSubmit={event=>{event.preventDefault();if(!busy)ask(message);}}>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="search">
          <textarea ref={promptField} aria-label="Message LightMatch" placeholder="Ask about fit, brightness or cost…"
            value={message} rows={1} maxLength={500}
            onChange={event=>{setMessage(event.target.value);if(error)setError("");}}
            onKeyDown={event=>{
              if (event.key==="Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (!busy) event.currentTarget.form.requestSubmit();
              }
            }}/>
          {busy ? <button key="stop" className="primary" type="button" aria-label="Stop generating" title="Stop generating" onClick={stop}>
            <Square fill="currentColor"/>
          </button> : <button key="send" className="primary" type="submit" aria-label="Send message" title="Send message"
            disabled={!message.trim() || live===null}><ArrowUp/></button>}
        </div>
        <p className="scope">{samples ? "Sample mode until New chat" : live===false ? "Sample layouts" : "Powered by OpenUI"} · {original.brand} {original.model} and two alternatives</p>
      </form>
    </footer>;
}

// Opening a disclosure near the bottom must reveal its contents without
// jumping the entire thread or following subsequent slider edits.
function revealDetails(event) {
  const panel=event.target;
  if (panel.tagName!=="DETAILS" || !panel.open) return;
  const pane=event.currentTarget;
  requestAnimationFrame(()=>{
    if (!panel.isConnected || !panel.open) return;
    const rect=panel.getBoundingClientRect();
    const bounds=pane.getBoundingClientRect();
    const shift=Math.min(rect.top-bounds.top-10,rect.bottom-bounds.bottom+12);
    if (shift>0) pane.scrollTop+=shift;
  });
}

function App() {
  const [turns,setTurns]=useState([]);
  const [inspect,setInspect]=useState(false);
  const [saved,setSaved]=useState(() => {
    const record=readShortlist();
    if (record?.requirements && (!validSettings(record.requirements) ||
        !canSave(candidates.find(p => p.id===record.candidateId),record.opening,record.requirements))) return null;
    return record;
  });
  const [connected,setLive]=useState(null);
  const [samples,setSamples]=useState(false);
  const live=connected && !samples;
  const [error,setError]=useState("");
  const [announcement,announce]=useState("");
  const [dialog,openDialog]=useState(null);
  const controller=useRef(null);
  const promptField=useRef(null);
  const log=useRef(null);
  const following=useRef(true);
  const editedTurn=useRef(null);
  const latest=turns.at(-1);
  const busy=latest?.status==="pending";
  const generated=live && turns.some(t=>t.status==="complete" && !t.local);

  useEffect(()=>{
    if (import.meta.env.MODE==="sample" || location.protocol==="file:") {setLive(false);return;}
    fetch("/api/replacement-ui").then(result=>result.json())
      .then(({live})=>setLive(live===true)).catch(()=>setLive(false));
    return ()=>controller.current?.abort();
  },[]);

  // Follow incoming content until a tall answer fills the viewport. Keep the
  // question in view and never fight someone scrolling back through the chat.
  useLayoutEffect(()=>{
    const pane=log.current;
    const last=pane.lastElementChild;
    if (!latest || !last || !following.current) return;
    pane.scrollTop=Math.min(pane.scrollHeight-pane.clientHeight, Math.max(0,last.offsetTop-18));
  },[latest?.id,latest?.status,latest?.workspace]);

  function stop() {
    const active=controller.current;
    if (!active) return;
    active.abort();
    announce("Response stopped.");
    controller.current=null;
    setTurns(old=>updateTurn(old,active.id,{status:"stopped", workspace:""}));
    promptField.current?.focus();
  }

  function startOver() {
    controller.current?.abort();
    controller.current=null;
    editedTurn.current=null;
    following.current=true;
    setSamples(false);
    setTurns([]);
    promptField.current?.form.reset();
    setError("");
    announce("New chat started.");
    promptField.current?.focus();
  }

  function save(product,opening,settings) {
    if (!canSave(product,opening,settings)) return;
    const record={
      version:1, originalId:original.id, candidateId:product.id, opening, requirements:settings,
      savedAt:new Date().toISOString(), sources:product.sources.map(([,url])=>url),
    };
    try {
      localStorage.setItem(storageKey,JSON.stringify(record));
      setSaved(record);
      openDialog("saved");
      announce(product.brand+" saved for a "+opening+" mm opening.");
    } catch {
      setError("The browser could not save the shortlist.");
    }
  }

  function patch(id,changes) {
    editedTurn.current=id;
    setTurns(old=>updateTurn(old,id,changes));
  }

  function restore() {
    if (busy || !saved) return;
    const restored={...emptyState(),id:newId(),prompt:"Review saved comparison",
      status:"complete",local:true,source:saved.requirements ? requirementsExample : cutoutExample,rawOpening:String(saved.opening),settings:saved.requirements ?? null,
      workspace:saved.requirements ? requirementsExample : cutoutExample};
    editedTurn.current=null;
    following.current=true;
    setTurns(old=>[...old,restored]);
    openDialog(null);
  }

  async function ask(text,sourceId,localRequest=false) {
    const prompt=text.trim();
    if (!prompt || controller.current || live===null) return;
    const useGateway=live && !localRequest;
    if(localRequest) setSamples(true);
    const id=newId();
    const {pending,reply,context,cutoutMm}=prepareTurn(turns,prompt,id,sourceId ?? editedTurn.current);
    const sample=()=>sampleFor(prompt,cutoutMm,context.settings?.selected,context.workspace.includes("OpeningInput("),context.workspace.includes("RoomPreview("));
    const active=new AbortController();
    active.id=id;
    controller.current=active;
    following.current=true;
    setError("");
    promptField.current?.form.reset();
    setTurns(old=>[...old,pending]);
    promptField.current?.focus({preventScroll:true});
    announce("LightMatch is responding.");
    function commit(turn) {
      if (controller.current===active) setTurns(old=>updateTurn(old,id,turn));
    }
    try {
      if (unsupportedModel(prompt)) throw new Error(unsupported);
      let program;
      if (useGateway) {
        const result=await fetch("/api/replacement-ui",{
          method:"POST",
          headers:{"Content-Type":"application/json",Accept:"application/x-ndjson"},
          body:JSON.stringify({requestId:id,message:prompt,originalId:original.id,cutoutMm,context}),
          signal:active.signal,
        });
        program=await consumeTurn(result,id,preview=>commit(reply(preview,"pending")));
      } else {
        program=decodeProgram(sample());
        if (!program) throw new Error("Try comparing Wipro D541540, checking the opening or comparing light output.");
      }
      if (controller.current!==active) return;
      commit(reply(program));
      if (!program.guidance) editedTurn.current=null;
      announce(program.guidance ? "Choose a suggestion or type your own question." :
        useGateway ? "Live OpenUI response ready." : "Demo comparison ready.");
    } catch (failure) {
      if (controller.current===active) {
        commit({status:"failed",workspace:"",reason:failure.reason,
          canSample:useGateway && !unsupportedModel(prompt) && !!sample(),
          error:failure.message || "Request failed."});
        announce("");
      }
    } finally {
      if (controller.current===active) controller.current=null;
    }
  }


  return <div className={turns.length ? "chat" : "chat fresh"}>
    <header><div className="wrap nav">
      <div className="brand">
        <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
          <rect width="36" height="36" rx="10" fill="#10594c"/>
          <path fill="#fff" d="M10 15v-3.5Q10 9 12.5 9h11Q26 9 26 11.5V15zM7 16.5h22v1a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/>
          <path d="M12 22l-2 4m8-4v5m6-5 2 4" stroke="#c7f2b8" strokeWidth="2" strokeLinecap="round"/>
        </svg>
        LightMatch
      </div>
      <button className="mode" title="About LightMatch and code inspector" disabled={live === null} onClick={() => openDialog("about")}>
        {live && latest?.reason==="promotion_blocked" ? "Free limit reached" : generated ? "OpenUI live" : live === null ? "Connecting…" : live ? "How it works" : "Sample mode"}<Info/>
      </button>
      {saved && <button className="shortlist" disabled={busy} onClick={() => openDialog("saved")} aria-label={"Shortlist, " + (saved ? "1 saved" : "empty")}>
        <Bookmark/><span>Shortlist</span>{saved && <b>1</b>}
      </button>}
      {!!turns.length && <button className="new-chat" title="New chat" aria-label="New chat" onClick={startOver}><SquarePen/><span>New chat</span></button>}
    </div></header>
    <main className="conversation" onToggleCapture={revealDetails} ref={log} role="log" aria-label="Conversation with LightMatch" aria-live="off"
      onWheel={event=>{if(event.deltaY<0) following.current=false;}}
      onTouchStart={()=>{following.current=false;}}
      onScroll={event=>{
        const pane=event.currentTarget;
        if (pane.scrollHeight-pane.scrollTop-pane.clientHeight<12) following.current=true;
      }}>
        {!turns.length && <Welcome ask={ask} ready={live!==null} inspect={openDialog}/>}
      {turns.map(turn=><ChatTurn inspect={inspect} key={turn.id} turn={turn} patch={patch} busy={busy} live={live}
        ask={ask} saved={saved} save={save} openDialog={openDialog}/>)}
    </main>
    <Composer promptField={promptField} busy={busy} error={error} samples={samples} setError={setError} live={live} ask={ask} stop={stop}/>
    <span className="sr-only" role="status">{announcement}</span>
    {dialog && <Dialog inspect={inspect} setInspect={setInspect} current={dialog} close={()=>openDialog(null)} saved={saved} live={live} restore={restore}/>}
  </div>;
}

createRoot(document.getElementById("root")).render(<App />);
