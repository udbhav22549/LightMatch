import {original, candidates, fit} from "./catalog.js";
import {canSave, criteria, validSettings} from "./requirements.js";

export function outputDelta(p){
  const difference=(p.lumens-original.lumens)*100/original.lumens;
  return difference===0?"Same rated brightness":Math.abs(difference).toFixed(1)+"% "+(difference<0?"less":"more")+" light";
}
export function fitCaption(p,opening){
  const result=fit(p,opening);
  if(result.kind==="unknown") return "Opening unmeasured";
  if(result.kind==="match") return "Same opening"+(p.familyCutout?"*":"");
  return "Cutout "+result.label;
}
export function selectedLabels(settings,opening) {
  return (settings?.selected??[]).map(k=>k==="opening"?(opening?"Ø"+opening+" mm":"Opening unknown"):
    k==="output"?"Brightness ±"+settings.tolerance+"%":criteria[k]);
}
export function electricianNote(record) {
  const p=candidates.find(item=>item.id===record?.candidateId);
  if(!p || (record.requirements != null && !validSettings(record.requirements)) || !canSave(p,record.opening,record.requirements)) return "";
  const summary=selectedLabels(record.requirements,record.opening);
  return [
    "LightMatch · Downlight to verify",
    "Existing light — "+original.brand+" "+original.name+" "+original.model,
    "Ceiling opening to verify — Ø"+record.opening+" mm",
    "Candidate — "+p.brand+" "+p.name+" · "+p.model,
    p.id!==p.model && "Order code — "+p.id,
    "Listed cutout — Ø"+p.cutout+" mm"+(p.familyCutout?" (family size, confirm exact order code)":""),
    p.watts+" W · "+p.lumens+" lm · "+p.kelvin+" K · "+p.ip,
    outputDelta(p)+" than the original "+original.lumens+" lm light.",
    summary.length>0 && "Selected checks — "+summary.join(" · "),
    "Important — "+p.ip+" instead of "+original.ip+". Confirm the required ingress protection, exact cutout, mounting clearance and electrical suitability before purchase.",
    "Product reference — "+p.sources[0][1],
  ].filter(Boolean).join("\n");
}
export function rowSummary(row,settings,opening){
  const {product:p,failed}=row;
  if(!settings.selected.length) return fitCaption(p,opening);
  if(failed.length) return failed.map(key=>key==="opening"?fitCaption(p,opening):key==="output"?outputDelta(p):key==="power"?p.watts+" W, no reduction":key==="ip"?p.ip+" instead of "+original.ip:p.kelvin+" K").join(" · ");
  if(row.pending)return "Measure the opening";
  const gap=fit(p,opening);
  if(!settings.selected.includes("opening") && gap.kind!=="match")return fitCaption(p,opening);
  return [fitCaption(p,opening),outputDelta(p)].join(" · ");
}

