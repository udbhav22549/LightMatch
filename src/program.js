import { createParser } from "@openuidev/lang-core";
import spec from "./openui.spec.json" with { type:"json" };
import { validSelection } from "./requirements.js";

import {brands, fields, notices} from "./parts.js";
import {roomTypes} from "./room.js";
const parser = createParser(spec.schema, spec.root);
const quote = JSON.stringify;
export const maxProgram = 4000;

// Gateway may frame the program in a content block and/or a code fence.
export function programSource(value, draft=false) {
  let text = value.trim();
  if (text.startsWith("]]>openui:content?thesys=true")) {
    if (!draft && !text.endsWith("]]>openui:end")) return null;
    text = text.replace(/^\]\]>openui:content\?thesys=true\s*/, "").replace(/\]\]>openui:end$/, "").trim();
  }
  if (text.startsWith("```openui-lang")) {
    if (!draft && !text.endsWith("```")) return null;
    text = text.replace(/^```openui-lang\s*/, "").replace(/```$/, "").trim();
  }
  return text;
}

function check(ok) { if (!ok) throw new Error("Invalid OpenUI component"); }
function copy(str, max) {
  check(typeof str==="string" && str.trim() && str.length<=max && !/[<>\x00-\x1f]|https?:\/\//i.test(str));
  // Free text is for navigation and questions. Facts must be catalogue keys.
  check(!/[\p{N}₹%°Ø]|\b(?:approved|guaranteed|compatible|verified|safe|qualified|meets|passed|failed|cheapest|recommended|waterproof|dimmable|brighter than|dimmer than|more efficient than|uses less|is brighter|is dimmer|is better|millimetres?|millimeters?|volts?|amps?)\b/iu.test(str));
  check(!/\b(?:wipro|philips|sero|fixture|light|model|alternative|product|it)\s+(?:is|has|uses|fits|can fit|requires|supports|draws|produces|offers|matches|needs|delivers)\b|\b(?:ensures?|perfect|seamless)\b/i.test(str));
  return quote(str.trim());
}

// Resolve references with the SDK. Re-emit only literal, typed calls. The
// browser never evaluates arbitrary expressions, URLs, bindings or actions.
export function decodeProgram(value, draft=false) {
  if (typeof value!=="string" || value.length>maxProgram) return null;
  try {
    const text = programSource(value,draft);
    if (!text || !/^root\s*=\s*Workspace\s*\(/.test(text)) return null;
    const syntax = text.replace(/"(?:[^"\\]|\\.)*"/g, '""');
    if (/[^\w\s=(),\[\]"]/.test(syntax) || (!draft && !text.endsWith(")"))) return null;
    const defs = [...syntax.matchAll(/^\s*(\w+)\s*=/gm)].map(m=>m[1]);
    if (defs.length>32 || new Set(defs).size!==defs.length || (syntax.match(/\(/g)?.length ?? 0)>32) return null;
    const {root,meta} = parser.parse(text);
    if (!root || root.typeName!=="Workspace") return null;
    if (!draft && (meta.incomplete || meta.errors.length || meta.unresolved.length || meta.orphaned.length || defs.length!==meta.statementCount)) return null;
    const seen=new Set(), rules=[], tools=[];
    let followups=0;
    let preview;
    function serialize(node, inside=null) {
      if (!node || (draft && ((node.partial && node.typeName!=="Brief") || node.typeName==="Verdict" || node.typeName==="FollowUp"))) return null;
      const {typeName:name,props:p}=node;
      check(!node.hasDynamicProps && p);
      if (name==="Columns" || name==="Stack") {
        check(!inside || (inside==="Columns" && name==="Stack"));
        const items=p.items.map(child=>serialize(child,name)).filter(Boolean);
        if (!items.length && draft) return null;
        check(items.length);
        return name+"(["+items.join(", ")+"])";
      }
      if (name==="Group") {
        check(!inside && ["columns","stack"].includes(p.layout));
        const items=p.items.map(child=>serialize(child,true)).filter(Boolean);
        if (!items.length && draft) return null;
        check(items.length>0);
        return "Group("+copy(p.title,90)+", "+quote(p.layout)+", ["+items.join(", ")+"])";
      }
      let key=name, args="";
      switch(name) {
        case "Brief":
          check(!inside);
          args=copy(p.title,110)+", "+copy(p.guide,320);
          break;
        case "FollowUp":
          check(!inside && ++followups<=3);
          args=copy(p.question,180);
          key+=args;
          break;
        case "Choice":
          check(Array.isArray(p.options) && p.options.length>=2 && p.options.length<=4);
          {
            const options=p.options.map(option=>copy(option,120));
            check(new Set(options.map(s=>s.toLowerCase())).size===options.length);
            args=copy(p.question,160)+", ["+options.join(", ")+"]";
          }
          break;
        case "RoomPreview":
          check(["scene","plan","current"].includes(p.view));
          args=quote(p.view);
          if(p.roomType!==undefined) {
            check([...roomTypes,"current"].includes(p.roomType));
            args+=", "+quote(p.roomType);
          }
          preview={view:p.view,type:p.roomType??"current"};
          break;
        case "Diagram":
          check(brands.includes(p.brand));
          args=quote(p.brand);
          key+=p.brand;
          break;
        case "Metric":
          check(brands.includes(p.brand) && fields.includes(p.field));
          args=quote(p.brand)+", "+quote(p.field);
          key+=args;
          break;
        case "Notice":
          check(notices.includes(p.topic));
          args=quote(p.topic);
          key+=p.topic;
          break;
        case "OpeningInput": break;
        case "SpecSheet":
          check(brands.includes(p.brand) && Array.isArray(p.fields) &&
            p.fields.length && p.fields.every(k=>fields.includes(k)) && new Set(p.fields).size===p.fields.length);
          args=quote(p.brand)+", "+quote(p.fields);
          key+=p.brand;
          break;
        case "CheckRule":
          check(validSelection([p.rule]));
          rules.push(p.rule);
          args=quote(p.rule);
          key+=args;
          break;
        case "Ranking":
          check(["lumens","watts","efficiency"].includes(p.metric));
          args=quote(p.metric);
          key+=args;
          break;
        case "ReplacementComparison":
          check(["fixtures","cutouts"].includes(p.view));
          args=quote(p.view);
          break;
        case "CustomerRequirements":
          check(p.preset==="current" || validSelection(p.preset.split("+")));
          args=quote(p.preset);
          break;
        case "EnergyEstimate": case "Verdict": case "CutoutCheck": case "LightOutput": break;
        default: throw new Error("Unknown panel");
      }
      check(!seen.has(key));
      seen.add(key);
      tools.push(name);
      return name+"("+args+")";
    }
    const nodes=root.props.children.map(n=>serialize(n)).filter(Boolean);
    if (!nodes.length || tools.length>18) return null;
    if (seen.has("CustomerRequirements") && seen.has("CutoutCheck")) return null;
    if (rules.length && (seen.has("CutoutCheck") || seen.has("CustomerRequirements"))) return null;
    if (seen.has("OpeningInput") && (rules.includes("opening") || seen.has("CutoutCheck") || seen.has("CustomerRequirements"))) return null;
    const guidance = tools.every(name=>["Brief","Choice","FollowUp"].includes(name)) &&
      (seen.has("Choice") || (seen.has("Brief") && followups>0));
    if (!draft && !guidance && (!!rules.length!==seen.has("Verdict") ||
      !tools.some(n=>["CheckRule","Ranking","EnergyEstimate","RoomPreview","ReplacementComparison","SpecSheet","Diagram","Notice","OpeningInput","Metric"].includes(n)))) return null;
    return {workspace:"root = Workspace(["+nodes.join(", ")+"])",rules,tools,guidance,...(preview&&{preview})};
  } catch { return null; }
}

export const validateWorkspace = value => decodeProgram(value)?.workspace ?? null;

