import {Bookmark, Check, ChevronRight, Info, MoveRight} from "lucide-react";
import {selectedLabels, rowSummary} from "./summary.js";
import React, { useContext } from "react";
import { AppState, CutoutView, Fixture } from "./comparison.jsx";
import { original, candidates } from "./catalog.js";
import { canSave, criteria, sameSettings } from "./requirements.js";


export function RuleView({props:{rule}}) {
  const {settings,setSettings,report,sizeAtTop} = useContext(AppState);
  const active = settings.selected.includes(rule);
  const toggle = () => setSettings({...settings,selected:active ?
    settings.selected.filter(k=>k!==rule) : [...settings.selected,rule]});
  const refs = {colour:original.kelvin+" K",ip:original.ip,power:original.watts+" W",output:original.lumens+" lm"};
  return <section className="tool rule-card">
    {rule==="opening" && !sizeAtTop && <CutoutView inline/>}
    <div className="rule-grid">
      <div>
        <label><input type="checkbox" checked={active} onChange={toggle}/> {criteria[rule]}</label>
        {refs[rule] && <p>{original.brand} · {refs[rule]}</p>}
        {rule==="output" && active && <label className="range">±{settings.tolerance}%
          <input aria-label="Brightness tolerance" type="range" min="0" max="100" value={settings.tolerance}
            onChange={e=>setSettings({...settings,tolerance:Number(e.target.value)})}/></label>}
      </div>
      {report.rows.map(({product,checks})=>{
        const {pass,value}=checks[rule];
        return <div key={product.id}><p>{product.brand}</p>
          <strong className={!active || pass===null ? "" : pass ? "good" : "miss"}>
          {active && (pass===null?"? ":pass?"✓ ":"× ")}{value}</strong></div>;
      })}
    </div>
    {rule==="opening" && <p>* Confirm the exact Philips model’s cutout before ordering.</p>}
  </section>;
}

export function VerdictView(){
  const {report,settings,setSettings,opening,save,saved,openDialog,sizeAtTop,showCheck} = useContext(AppState);
  const {title,adjustable,rows}=report;
  const matches=rows.filter(r=>r.qualifies && canSave(r.product,opening,settings));
  const item=matches.length===1 ? matches[0].product : null;
  const stored=item && saved?.candidateId===item.id && saved.opening===opening && sameSettings(saved.requirements,settings);
  const selected=selectedLabels(settings,opening);
  if (sizeAtTop && !opening) return null;
  return <section className="decision">
    <div className="decision-head" role="status">
      <span className="eyebrow">{selected.length?selected.join("  ·  "):"Replacement check"}</span>
      <h2>{title}</h2>
    </div>
    <div className="options-grid">
      {rows.map(row=>{
        const p=row.product;
        const pass=row.qualifies && !row.pending;
        return <button className={"candidate"+(pass?" chosen":"")} key={p.id} onClick={()=>openDialog(p)} aria-label={"View "+p.brand+" details. "+rowSummary(row,settings,opening)}>
          <Fixture product={p}/>
          <span><strong>{pass && <Check/>}{p.brand}</strong>
            <small>{rowSummary(row,settings,opening)}</small>
          </span>
          <ChevronRight/>
        </button>;
      })}
    </div>
    <div className="decide-action">
      <p><Info/> <span>{rows.some(r=>r.product.familyCutout && r.checks.opening.pass) && "* Confirm the Philips cutout for this model. "}Both alternatives are IP20, below Wipro’s IP44. Check site requirements.</span></p>
      {adjustable && <button className="primary" onClick={()=>setSettings({...settings,tolerance:adjustable.required})}>
        Allow ±{adjustable.required}% for {adjustable.product.brand} <MoveRight/></button>}
      {!opening && !sizeAtTop && !adjustable && rows.some(r=>r.qualifies) &&
        <button className="primary" onClick={showCheck}>Check ceiling opening <MoveRight/></button>}
      {item && <button className="primary" onClick={()=>stored ? openDialog("saved") : save(item)}>
        <Bookmark/>{stored ? "View shortlist" : "Shortlist "+item.brand}</button>}
    </div>
  </section>;
}

const products=[original,...candidates];
function Bars({values,unit,low=false}){
  const max=Math.max(...values,1);
  return [...products].sort((a,b)=>(low?1:-1)*(values[products.indexOf(a)]-values[products.indexOf(b)])).map(p=>{
    const value=values[products.indexOf(p)];
    return <div className="metric-line" key={p.id}>
      <span>{p.brand}</span><div><div style={{width:value/max*100+"%"}}/></div>
      <b>{unit==="\u20b9" ? value.toLocaleString("en-IN",{style:"currency",currency:"INR"}) : value.toLocaleString("en-IN",{maximumFractionDigits:2})+" "+unit}</b>
    </div>;
  });
}

export function RankingView({props:{metric}}){
  const [title,unit]=({lumens:["Rated brightness","lm"],watts:["Power draw","W"],efficiency:["Light per watt","lm/W"]})[metric];
  return <section className="tool"><h2>{title}</h2>
    <Bars values={products.map(p=>metric==="efficiency"?p.lumens/p.watts:p[metric])} unit={unit} low={metric==="watts"}/>
  </section>;
}

export function EnergyView(){
  const {usage,setUsage:set}=useContext(AppState);
  const fields=[["count","Lights",1,10000],["hours","Hours / day",0,24],["rate","₹ / kWh",0,1000]];
  const valid=fields.every(([k,,min,max])=>usage[k]!=="" && +usage[k]>=min && +usage[k]<=max) && Number.isInteger(+usage.count);
  const costs=products.map(p=>p.watts*usage.count*usage.hours*usage.rate*30/1000);
  return <section className="tool cost"><h2>Monthly electricity cost</h2>
    <p>30 days · Adjust the assumptions to match your usage.</p>
    <div className="usage">{fields.map(([key,label,min,max])=><label key={key}>{label}
      <input type="number" min={min} max={max} step={key==="count"?1:"any"} value={usage[key]}
        onChange={e=>set({...usage,[key]:e.target.value})}/></label>)}</div>
    {valid ? <><Bars values={costs} unit="₹" low/>
      <p>{candidates.map((p,i)=>p.brand+" saves ₹"+(costs[0]-costs[i+1]).toFixed(2)).join(" · ")} per month vs {original.brand}. Excludes purchase costs.</p></> : <p>Check the quantity, daily hours (0–24) and electricity rate.</p>}
  </section>;
}
