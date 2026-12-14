import React, {useContext} from "react";
import {ArrowUpRight, ArrowRight, Info} from "lucide-react";
import {AppState, CutoutView, Plan} from "./comparison.jsx";
import {products, lookup, labels, metric, notice} from "./parts.js";

export function DiagramView({props:{brand}}) {
  const {opening,openDialog}=useContext(AppState);
  const product=lookup(brand);
  const scale=184/Math.max(...products.map(p=>p.trim??p.cutout),opening??0);
  const {value,note}=metric(brand,"cutout",opening);
  return <article className="tool sketch">
    <button onClick={()=>openDialog(product)} aria-label={"View "+product.brand+" sources"}>
      {product.brand}<ArrowUpRight/>
    </button>
    <Plan product={product} opening={opening} scale={scale}/>
    <strong>{value}</strong>
    <p>{note}</p>
    {product.trim && <small>Outer trim Ø{product.trim} mm</small>}
    {product.familyCutout && <small>* Family size. Verify exact model.</small>}
  </article>;
}

export function MetricView({props:{brand,field}}) {
  const {opening,openDialog}=useContext(AppState);
  const p=lookup(brand);
  const {value,note}=metric(brand,field,opening);
  return <article className="tool single-metric">
    <button onClick={()=>openDialog(p)}>{p.brand} · {labels[field]} <ArrowUpRight/></button>
    <strong>{value}</strong><p>{note}</p>
    {field==="cutout" && p.familyCutout && <small>* Family size. Verify exact model.</small>}
  </article>;
}

export function NoticeView({props:{topic}}) {
  const {opening}=useContext(AppState);
  const [title,body]=notice(topic,opening);
  return <aside className="fact-note"><Info/><div><strong>{title}</strong><p>{body}</p></div></aside>;
}

export function OpeningInputView() {
  const {opening,ask,busy}=useContext(AppState);
  return <form className="tool opening-question" onSubmit={e=>{
    e.preventDefault();
    if(opening && !busy) ask("My ceiling opening is "+opening+" mm. Check the fit.");
  }}>
    <CutoutView inline/>
    <button className="primary" disabled={!opening || busy}>Check fit <ArrowRight/></button>
  </form>;
}

export function ChoiceView({props:{question,options}}) {
  const {ask,busy}=useContext(AppState);
  return <section className="choice" aria-label="Clarifying question">
    <p>{question}</p>
    {options.map(option=><button key={option} type="button" disabled={busy} className="follow-up"
      onClick={()=>ask(option)}>{option}<ArrowUpRight/></button>)}
  </section>;
}

