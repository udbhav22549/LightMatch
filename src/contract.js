import { original, parseOpening } from "./catalog.js";
import {roomRequest,withoutRoomSize,requestedRoomType} from "./room.js";
export { validateWorkspace } from "./program.js";

export const compareExample = 'root = Workspace([ReplacementComparison("fixtures")])';
export const cutoutExample = 'root = Workspace([CutoutCheck(), ReplacementComparison("cutouts")])';
export const outputExample = 'root = Workspace([LightOutput(), ReplacementComparison("fixtures")])';
export const requirementsExample = 'root = Workspace([CustomerRequirements("current"), ReplacementComparison("fixtures")])';

export const unsupported = "This demo covers round downlights for Wipro D541540. Try “Compare Wipro D541540”.";

// Extract a single diameter. The UI checks context before applying it.
export function suggestedOpening(text) {
  if (/\b(trim|bezel|depth|height|outside|outer|width)\b/i.test(text)) return null;
  const sizes = [...text.matchAll(/(?:^|[\s(=Ø])(\d+(?:\.\d+)?)\s*mm\b/gi)];
  return sizes.length === 1 && parseOpening(sizes[0][1]) !== null ? sizes[0][1] : null;
}

// A question about a difference elsewhere in the prompt should not invalidate
// a clearly stated existing measurement. A relative change is not a diameter.
export function explicitOpening(text) {
  const diameter = suggestedOpening(text);
  if (!diameter) return null;
  const statement = text.toLowerCase().replace(/Ø?\d+(?:\.\d+)?\s*mm\b/, "@size");
  const clause = statement.split(/[.!?;\n]/).find(part => part.includes("@size")) ?? "";
  if (!/opening|hole|cut[ -]?out|ceiling/.test(clause)) return null;
  if (/@size\s+(larger|smaller|wider|narrower|more|less|bigger)/.test(clause)) return null;
  if (/\b(my|our|existing|current|measured)\s+@size\s+(ceiling\s+)?(opening|hole|cut[ -]?out)\b/.test(clause)) return diameter;
  return /larger|smaller|wider|narrower|bigger|difference|increase|decrease|enlarge|reduce|extra|less|more|change by|[+-]\s*@size/.test(clause)
    ? null : diameter;
}

// Avoid treating an unrecognised part number as the original. Allow units
// and the names of candidates being compared with the Wipro.
export function unsupportedModel(text) {
  if (/\b(?:bulbs?|tubes?|tube ?lights?|battens?|street ?lights?|flood ?lights?|strip ?lights?|switches|pendants?)\b/i.test(text)) return true;
  const normalized = text.toUpperCase().replace(/\bD[\s-]+(?=\d)/g, "D");
  const cleaned = withoutRoomSize(normalized)
    .replace(/\b\d+(?:\.\d+)?\s*(M|FT|FEET|MM|CM|W|K|LM|LX|LUX|INCH(?:ES)?|WATTS?|LUMENS?)\b/g, "")
    .replace(/\b(IP20|IP44|4000K|3D|2D)\b/g, "");
  const codes = cleaned.match(/\b(?:[A-Z]+-?\d+[A-Z\d-]*|\d+[A-Z]+|\d{5,})\b/g) ?? [];
  if (codes.some(code => ![original.id, "DN296B", "LED12S-4000", "919515812855", "15R"].includes(code))) return true;
  return !normalized.includes(original.id) &&
    (/\b(?:replace|replacement for|instead of)\s+(?:my\s+)?(?:philips|sero|dn296b|sivb)\b/i.test(text) ||
     /\b(?:sku|model|wipro)\s*[#:]?\s*\d{3,}\b/i.test(cleaned));
}

// Only stand-alone greetings and help requests. "Hi, compare these" is a task.
export function isIntroduction(text) {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const rest = words.replace(/^(?:hi+|hey+|hello+|hiya|hi there|howdy|namaste|good (?:morning|afternoon|evening))(?: (?:there|lightmatch))?(?: |$)/, "");
  return (!rest && !!words) || /^(?:help(?: me)?|can you help(?: me)?|what can you do|how (?:does this|do you) work|how do i (?:start|use this)|get started|how are you)$/.test(rest);
}

// Offline sample requests use local cues, never a model-generated measurement.
export function sampleFor(text, opening=null, active=[], askedForSize=false, priorRoom=false) {
  if(roomRequest(text,priorRoom))return 'root = Workspace([RoomPreview("current", "'+(requestedRoomType(text)??"current")+'")])';
  text=inMillimetres(text);
  if (isIntroduction(text)) return 'root = Workspace([Brief("Hi! What do you need help with?", "Choose a starting point or describe your current light."), FollowUp("Check my ceiling opening"), FollowUp("Compare brightness"), FollowUp("Estimate running costs")])';
  if (/need help measuring/i.test(text) || (!opening && /^(check my ceiling opening|what will fit in my ceiling\??)$/i.test(text))) return "root = Workspace([OpeningInput()])";
  if (/electricity|kwh|running cost/i.test(text)) return "root = Workspace([EnergyEstimate()])";
  if (/\b(?:price|prices|in stock|available|buy|purchase price)\b/i.test(text) && !/fit|replace|alternative/i.test(text)) return 'root = Workspace([Notice("availability")])';
  const checks=decisionChecks(text,opening,active,askedForSize);
  if (checks.length) return 'root = Workspace(['+checks.map(k=>'CheckRule("'+k+'")').join(', ')+', Verdict()])';
  const cutout = /cut[\s-]?out|diameter|fit|hole|openings?|reuse|re-use|ceiling|measur|dimension|\bsize\b|trim|drill|\d\s*mm\b/i.test(text);
  const output = /lumen|output|bright|dimm?er|light level|watt|power|energy/i.test(text);
  const diagram = /sketch|drawing|diagram|dimension|to scale/i.test(text);
  if (diagram && !output && !/requirements?|colour|rating/i.test(text)) {
    const brands = [...new Set(text.toLowerCase().match(/\b(?:wipro|philips|sero)\b/g) ?? [])];
    if (!brands.length) brands.push("wipro","philips","sero");
    const items=brands.map(brand=>'Diagram("'+brand+'")').join(", ");
    return "root = Workspace([" + (brands.length===1 ? items : "Columns(["+items+"])") + "])";
  }
  if (opening && (/^\d+(?:\.\d+)?[.!]?$/i.test(text) || (cutout && !output && /check the fit|what will fit|which .*fits?/i.test(text)))) {
    return 'root = Workspace([CheckRule("opening"), Verdict()])';
  }
  if (cutout && /(?:%|percent)/i.test(text) && /bright|lumen/i.test(text) && !/colour|color|\bip|power|watt/i.test(text)) {
    return 'root = Workspace([CheckRule("opening"), CheckRule("output"), Verdict()])';
  }
  const priority = /requirement|trade[\s-]?offs?|compromis|priorit|must have|preferences?|which one meets|recommend|best match/i.test(text);
  const rules = [
    [cutout, "opening"],
    [/colou?r|kelvin|4000\s*k/i.test(text), "colour"],
    [/lumen|output|bright|dimm?er|light level/i.test(text), "output"],
    [/lower power|less power|lower watt|fewer watt|efficien|save energy|use less|power saving/i.test(text), "power"],
    [/\bip\s*(rating|44|20)\b|ingress/i.test(text), "ip"],
  ].filter(([enabled]) => enabled).map(([, key]) => key);
  if (priority || rules.some(key => ["colour","power","ip"].includes(key)) ||
      (rules.includes("output") && /%|percent|within|similar|same/i.test(text)) ||
      (cutout && /no (?:ceiling|cutting|drilling)|without (?:changing|cutting|enlarging)/i.test(text))) {
    const initial = rules.length ? rules.join("+") : "current";
    const view = diagram ? "cutouts" : "fixtures";
    return 'root = Workspace([CustomerRequirements("' + initial + '"), ReplacementComparison("' + view + '")])';
  }
  if (!cutout && !output && !diagram && !/d[\s-]?541540|wipro|replace|alternativ|compare|specs|models|fixtures/i.test(text)) return null;
  const calls = [];
  if (cutout || diagram) calls.push("CutoutCheck()");
  if (output) calls.push("LightOutput()");
  calls.push(diagram || cutout ? 'ReplacementComparison("cutouts")' : 'ReplacementComparison("fixtures")');
  return "root = Workspace([" + calls.join(", ") + "])";
}


export function usageFor(text, previous = {}) {
  return {
    count: text.match(/\b(\d+)\s*(?:lights?|fixtures?|downlights?|lamps?)\b/i)?.[1] ?? previous.count ?? "1",
    hours: text.match(/\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i)?.[1] ?? previous.hours ?? "8",
    rate: text.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(?:(?:per|\/)\s*)?(?:units?|kwh)\b/i)?.[1] ?? text.match(/(?:rate|tariff)\s*(?:is|to|of)?\s*₹?\s*(\d+(?:\.\d+)?)/i)?.[1] ?? previous.rate ?? "8",
  };
}

// A size-only follow-up revises the earlier decision. It must not reset
// active requirements, or imply a fit from a drawing without a verdict.
export const dimensionOnly = /^(?:(?:what (?:about|if(?: it is| it's| I change it to)?)|make (?:it|that)|try|actually|it is|it's|use|instead)\s+)?Ø?\d+(?:\.\d+)?\s*mm(?: instead)?[?.!]?$/i;

export function inMillimetres(text) {
  return text.replace(/(^|[\s(=Ø])(\d+(?:\.\d+)?)\s*(cm\b|inch(?:es)?\b|["″])/gi, (all,prefix,n,unit)=>{
    const mm=Number(n)*(unit.toLowerCase()==="cm"?10:25.4);
    const value=String(Number(mm.toFixed(8)));
    return parseOpening(value)===null || n.split(".")[1]?.length>6 ? all : prefix+value+" mm";
  });
}

export function decisionChecks(text, opening, active=[], askedForSize=false) {
  return opening ? requestedChecks(text,active,askedForSize) : [];
}

export function requestedChecks(text,active=[],askedForSize=false) {
  const q=inMillimetres(text.trim());
  if (/\b(?:drawings?|sketch(?:es)?|diagrams?|show only|only show|just show|specs?|specifications?)\b/i.test(q)) return [];
  const changeSize=dimensionOnly.test(q) || (askedForSize && /^(?:it(?:'s| is) )?\d+(?:\.\d+)?[.!]?$/i.test(q));
  const changeTolerance=active.includes("output") &&
    /^(?:(?:what about|make (?:it|that)|allow|try|use)\s+)?\d+\s*(?:%|percent)(?: instead)?[?.!]?$/i.test(q);
  const fitRequest=/check (?:the )?fit|will (?:it|this|these|they) fit|what (?:will )?fits?|which .*fits?|without (?:cutting|enlarging)/i.test(q);
  const limit=/bright|lumens?|light output|dimmer/i.test(q) && /\d+\s*(?:%|percent)|similar|within|match/i.test(q);
  const stated=!!explicitOpening(q);
  const personal=stated && /\b(my|our|measured|existing)\b/i.test(q) && !/\b(cost|electricity|why|price|stock|how much|show|draw)\b/i.test(q);
  if (!changeSize && !changeTolerance && !fitRequest && !personal && !(stated && (limit || askedForSize))) return [];
  const wanted=new Set(/\bonly (?:the )?(?:fit|opening|cutout)\b/i.test(q) ? [] : active);
  if (!changeTolerance || fitRequest || stated) wanted.add("opening");
  if (limit) wanted.add("output");
  if (/same colo[u]?r|match (?:the )?colo[u]?r/i.test(q)) wanted.add("colour");
  if (/\bip\s*44\b|same ip|match (?:the )?ip/i.test(q)) wanted.add("ip");
  if (/lower (?:watt|power)|less power/i.test(q)) wanted.add("power");
  if (/\b(?:ignore|drop|remove|skip|forget|without checking)\b/i.test(q)) return [];
  return [...wanted];
}
