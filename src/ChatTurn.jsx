import React from "react";
import { Renderer } from "@openuidev/react-lang";
import { Sparkles, RotateCcw, CodeXml, ChevronDown } from "lucide-react";
import { library } from "./library.jsx";
import { AppState } from "./comparison.jsx";
import { parseOpening } from "./catalog.js";
import { cutoutExample, requirementsExample, isIntroduction } from "./contract.js";
import { defaults, decision } from "./requirements.js";

function Answer({turn, busy, patch, ask, save, saved, openDialog}) {
  const {prompt, workspace, settings, rawOpening, usage, view, suggestion, unchecked} = turn;
  const opening=parseOpening(rawOpening);
  const editing=workspace.includes("CustomerRequirements(") || workspace.includes("CheckRule(");
  const report=settings && (editing || settings.selected.length) ? decision(opening,settings) : null;
  const show = next => patch(turn.id, {workspace:next,view:null,expandedEditor:next===requirementsExample,
    settings: next === requirementsExample ? settings ?? defaults : settings});
  function setSettings(next) {
    const disabled = new Set([...unchecked,...(settings?.selected ?? [])]);
    patch(turn.id, {settings:next, unchecked:[...disabled].filter(k=>!next?.selected.includes(k))});
  }
  const state = {
    room:turn.room, roomErrors:turn.roomErrors,
    setRoom:(room,errors=[])=>patch(turn.id,{room,roomErrors:errors,usage:room.count==null?usage:{...usage,count:String(room.count)}}),
    busy, expandedEditor:turn.expandedEditor, streaming:turn.status==="pending", request:prompt, settings, rawOpening, opening, usage, view, suggestion, saved,
    editing, report, checking:workspace.includes("CutoutCheck(") || workspace.includes("OpeningInput("), setSettings, openDialog,
    setUsage:value=>patch(turn.id,{usage:value}),
    setRawOpening:value=>patch(turn.id,{rawOpening:value}),
    setView:value=>patch(turn.id,{view:value}),
    save:product=>save(product,opening,settings),
    ask:question=>ask(question,turn.id),
    showCheck:()=>show(cutoutExample),editRules:()=>show(requirementsExample),
  };
  const streaming=turn.status==="pending";
  return <AppState.Provider value={state}>
    <div className="canvas" inert={streaming} aria-busy={streaming}>
      <Renderer library={library} response={workspace} isStreaming={streaming}/>
    </div>
  </AppState.Provider>;
}

function Source({turn}) {
  const local=turn.local;
  return <details className="source">
    <summary><CodeXml/>{local ? "View local layout" : "View OpenUI code"}<ChevronDown/></summary>
    <div>
      <p>{local ? "Local OpenUI layout · No model call" : "OpenUI Gateway · "+turn.model}</p>
      <pre tabIndex={0}><code>{turn.source}</code></pre>
      <small>Original OpenUI Lang for this reply. Control edits and calculated values live in the app.</small>
    </div>
  </details>;
}


export default function ChatTurn({turn, busy, inspect, live, ...actions}) {
  const waiting=turn.status==="pending";
  return <section className="exchange" aria-label="Conversation turn">
    <div className="sent"><span className="sr-only">You</span>{turn.prompt}</div>
    <div className={"reply" + (turn.guidance || (waiting && isIntroduction(turn.prompt)) ? " greeting" : "")}>
      <div className="speaker"><span><Sparkles aria-hidden="true"/></span>LightMatch{turn.status==="complete" && turn.local && <small>{turn.prompt==="Review saved comparison" ? "Saved comparison" : "Sample layout"}</small>}{waiting && <small>Comparing…</small>}</div>
      {turn.workspace ? <Answer turn={turn} busy={busy} {...actions}/> : waiting ?
        <div className="typing" role="status"><span className="sr-only">LightMatch is responding</span><i/><i/><i/></div> :
        <div className="interrupted">
          <p role="status">{turn.error || "Response stopped."}</p>
          {turn.reason==="promotion_blocked" ?
            <small>Your earlier controls still work. You can continue locally while the free limit is active.</small> :
            <button disabled={busy} onClick={()=>actions.ask(turn.prompt)}><RotateCcw/>Try again</button>}
          {live && turn.canSample && <button disabled={busy} onClick={()=>actions.ask(turn.prompt,undefined,true)}>Continue with sample layouts</button>}
        </div>}
      {inspect && turn.status==="complete" && turn.source && <Source turn={turn}/>}
    </div>
  </section>;
}

