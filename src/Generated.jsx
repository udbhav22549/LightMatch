import { labels, metric } from "./parts.js";
import React, {useContext} from "react";
import {ArrowUpRight, ChevronRight} from "lucide-react";
import { AppState, Fixture } from "./comparison.jsx";
import { original, candidates, fit } from "./catalog.js";
import { canSave, sameSettings } from "./requirements.js";

// Generated labels and directions must stay meaningful as values change.
function stableCopy(text) {
  return !/\d|₹|%|\b(?:verified|compatible|approved|guaranteed|safe|qualified|best|meets|passed|failed|cheapest|recommended)\b/i.test(text);
}

export function BriefView({props}) {
  return <div className="brief"><h1>{stableCopy(props.title) ? props.title : "Lighting comparison"}</h1>{stableCopy(props.guide) && <p>{props.guide}</p>}</div>;
}

export function GroupView({props, renderNode}) {
  return <section className="generated-group">
    {stableCopy(props.title) && <h2>{props.title}</h2>}
    <div className={"group-body " + props.layout}>{renderNode(props.items)}</div>
  </section>;
}

export function FollowUpView({props}) {
  const {ask,busy} = useContext(AppState);
  return <button type="button" disabled={busy} className="follow-up" onClick={()=>ask(props.question)}>{props.question}<ArrowUpRight/></button>;
}

export function SheetView({props}) {
  const {openDialog,opening,settings,save,saved} = useContext(AppState);
  const p = [original,...candidates].find(item => item.brand.toLowerCase()===props.brand);
  const stored = saved?.candidateId===p.id && saved.opening===opening && sameSettings(saved.requirements,settings);
  return <article className="tool sheet">
    <div className="sheet-head">
      <button onClick={()=>openDialog(p)} aria-label={"Inspect "+p.brand}><Fixture product={p}/></button>
      <div><h3>{p.brand}</h3><p>{p.name}</p></div>
    </div>
    <dl>{props.fields.map(key=><div key={key}><dt>{labels[key]}</dt><dd>{metric(props.brand,key).value}</dd></div>)}</dl>
    {opening && props.fields.includes("cutout") && <p>{fit(p,opening).label} · Ø{opening} mm opening</p>}
    {p.familyCutout && props.fields.includes("cutout") && <p>* Family size. Confirm the order code.</p>}
    <div className="sheet-actions">
      <button className="text-link" onClick={()=>openDialog(p)}>Specs &amp; sources <ChevronRight/></button>
      {p!==original && canSave(p,opening,settings) &&
        <button className="primary" onClick={()=>stored ? openDialog("saved") : save(p)}>{stored ? "Saved" : "Shortlist"}</button>}
    </div>
  </article>;
}
