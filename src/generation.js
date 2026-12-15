import {generateSystemPrompt} from "@openuidev/lang-core";
import spec from "./openui.spec.json" with {type:"json"};
import {products} from "./parts.js";
import {roomRequest} from "./room.js";

// Project the exported component library for each conversation mode. In a product
// reply, titles and factual sentences belong to typed tools. The gateway gets no
// free-form product narrative or legacy demo panels.
export function selectLibrary(names) {
  const allowed=new Set(["Workspace",...names]);
  const library=structuredClone(spec);
  const {schema,components}=library;
  for (const name of Object.keys(components)) {
    if(!allowed.has(name)) {
      delete components[name];
      delete schema.properties[name];
      delete schema.$defs[name];
      continue;
    }
    for(const [key,prop] of Object.entries(schema.$defs[name].properties)) {
      const refs=prop.items?.anyOf;
      if(!refs) continue;
      const selected=refs.filter(ref=>allowed.has(ref.$ref.split("/").at(-1)));
      prop.items.anyOf=selected;
      components[name].signature=name+"("+key+": ("+selected.map(r=>r.$ref.split("/").at(-1)).join(" | ")+")[])";
    }
  }
  schema.required=schema.required.filter(name=>allowed.has(name));
  return library;
}

const common = `You are LightMatch, a replacement lighting assistant. Answer using OpenUI Lang, Workspace first, with literal arguments. Write named children in display order to stream. For someone using this for the first time, lead with the one decision or question that matters now. Put comparable items together. Stop once the request is answered. Avoid extra panels, repeated measurements and unsolicited next steps. Numbers, product claims, suitability and installation advice never belong in generated labels, questions or buttons. Actions send their text as the next request.`;
const catalogue=products.map(({brand,model,ip,watts,lumens,kelvin,cutout})=>({brand:brand.toLowerCase(),model,ip,watts,lumens,kelvin,cutout}));

function prompt(names,instructions) {
  return generateSystemPrompt({cloud:true,library:selectLibrary(names),promptOptions:{preamble:common+"\n"+instructions}});
}

export const welcomeSystem=prompt(["Choice","Brief","FollowUp"],
  "This is a greeting. Find out which task the customer wants to do, before collecting details. Greet them in a short question. Offer two or three clickable tasks in their own words, using Choice or Brief with FollowUp. Relevant tasks include checking an opening, comparing brightness, and estimating running costs. Never ask for values or offer ranges here. Omit all digits, sizes, model codes, product descriptions, claims, and words like perfect, safe, or compatible.");

export const welcomeRetrySystem=prompt(["Choice"],
  "Return a single Choice in Workspace. Ask which task they want help with. Give two short actions related to lighting comparison. No digits, measurements, promises, or product names.");
  
const taskTools=["Stack","Columns","Choice","FollowUp","Diagram","Metric","Notice","OpeningInput","CheckRule","Verdict","EnergyEstimate","RoomPreview","Ranking","SpecSheet","ReplacementComparison"];
export const system=prompt(taskTools,
  `Resolve short replies using lastQuestionUI, recent requests and the prior interface. Current measurements and edited controls supersede older values. Retain relevant values without repeating a screen. "Only" or "just" overrides earlier display requests. In that case include exactly what was requested, no other checks, extras or suggestions.
If a detail blocks the decision, ask first and wait. Use Choice for unclear priorities. When personal fit matters and cutoutMm is null, ask with OpeningInput alone. Never substitute the catalogue size. Published dimensions and drawings require no measurement.
Lead with the newly requested tool. Secondary tools are collapsed by default. Keep labels short and offer at most one next action. Choose individual tools for focused requests. Drawings alone use one Diagram per requested brand. Use Columns to compare items side by side. For a decision about customer constraints, pair the relevant CheckRule tools with one Verdict. If asked for replacements with constraints, lead with those checks and Verdict. Omit a full catalogue unless requested. Include only requested or previously selected criteria. Calculator values are editable assumptions. Prices and stock are unavailable. No unrelated panels or unsolicited checks. Showing the same value twice adds no information. FollowUp is optional.
Use RoomPreview for light spread or quantity estimates, including how many lights a room needs. It collects missing dimensions and computes counts per brand. Never invent a count, brightness, or room size. Use Diagram only for cutout dimensions.
Wipro is the original light. The other products are alternatives. Catalogue for tool selection only: ${JSON.stringify(catalogue)}`);



// A narrow request restricts the available tools, never the generated tree.
// Mixed requests still get the full library, including drawings and metrics.
const drawings=prompt(["Diagram","Columns","Stack"],
  "The customer asked exclusively for cutout sketches. Use the requested brands in order. Use the earlier comparison for unspecified brands. Wipro is the reference, Philips and SERO are the alternatives.");
export function responseScope(message, required=[],previousRoom=false) {
  const text=message.toLowerCase();
  if (!required.length && roomRequest(text,previousRoom))return {
    system,goal:"Show one RoomPreview first. Specify the requested roomType (bedroom, living or empty) and view (scene for 3D, plan for overhead). Use current for each unchanged setting on follow-ups. RoomPreview collects missing dimensions or units and estimates the quantity for each model. Skip FollowUp, Choice and OpeningInput. Add other components only if requested.",
    accept:p=>p.tools[0]==="RoomPreview",
  };
  const drawingsOnly=/\b(?:only|just)\b/.test(text) &&
    /\b(?:drawings?|diagrams?|sketch(?:es)?)\b/.test(text) &&
    !text.replace(/\b(?:please|only|just|show|draw|give|me|the|a|an|cutouts?|cut|outs?|opening|drawings?|diagrams?|sketch(?:es)?|now|again|scaled|to|scale|side|by|for|of|my|these|those|all|both|three|two|alternatives?|lights?|fixtures?|wipro|philips|sero|and|first|then|next|left|right|on)\b/g,"").replace(/[\s.,!?-]/g,"");
  if (required.length && !drawingsOnly) {
    return {
      system,
      // The layout, ordering, diagrams and follow-ups still belong to the model.
      goal:"This is a fit decision. Lead with one CheckRule for each required check: "+required.join(", ")+". Include one Verdict. Keep the existing constraints, and do not add unrequested checks. No catalogue is needed.",
      accept:p=>p.tools.includes("Verdict") && required.every(key=>p.rules.includes(key)),
    };
  }
  return drawingsOnly ?
    {system:drawings,accept:p=>p.tools.every(t=>t==="Diagram")} :
    {system,accept:()=>true};
}
