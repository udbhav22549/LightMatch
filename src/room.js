import {lookup,products} from "./parts.js";

// Room measurements are illustrative until the user edits them. No beam
// width or photometric file is asserted for a catalogue product.
export const roomTypes = ["living","bedroom","empty"];
export const roomNames = {living:"Living room",bedroom:"Bedroom",empty:"Empty room"};
// Adjustable whole-room averages. These do not prescribe task lighting levels.
export const brightnessPresets = {Soft:100, Everyday:150, Bright:300};
export const initialRoom = {type:"living",width:4.8, depth:3.6, height:2.8, count:4, angle:48, brand:"wipro", view:"scene",auto:false,target:brightnessPresets.Everyday};
export function requestedRoomType(text) {
  if (/\b(?:bed[ -]?room|nursery|sleeping area)\b/i.test(text)) return "bedroom";
  if (/\b(?:living[ -]?room|lounge|drawing room|family room)\b/i.test(text)) return "living";
  if (/\b(?:empty room|unfurnished|without furniture|kitchen|bathroom|office|study|dining room|hallway)\b/i.test(text)) return "empty";
  return null;
}
export const roomLimits = {width:[2,10], depth:[2,10], height:[2,5], count:[1,100], angle:[15,110],target:[50,500]};
export const withinRoom = (key,n) => Number.isFinite(n) && n>=roomLimits[key][0] &&
  n<=roomLimits[key][1] && (key!=="count" || Number.isInteger(n));
export const beamDiameter = ({height,angle}) => 2*height*Math.tan(angle*Math.PI/360);

// Lumen method for estimating maintained average illuminance. These are
// shared planning assumptions, not measured factors for any of the products.
export const utilisation=.6, maintenance=.8;
export function quantityFor(room,brand=room.brand) {
  const lamp=lookup(brand);
  if(!lamp || room.unscaled || room.needsSize || room.invalidTarget ||
    !["width","depth","target"].every(key=>withinRoom(key,room[key])))return null;
  const area=room.width*room.depth;
  const usefulLumens=lamp.lumens*utilisation*maintenance;
  // Compare at the boundary before rounding up to avoid spurious extra lamps.
  const count=Math.ceil(Number((area*room.target/usefulLumens).toPrecision(13)));
  return {count,area,average:count*usefulLumens/area};
}

export function updateRoom(room,changes={}) {
  const next={...room,...changes};
  if(next.auto)next.count=quantityFor(next)?.count??null;
  return next;
}

export function asksForQuantity(text) {
  if(/\bhow many (?:watts?|hours?|lumens?|units?|brands?|models?|millimetres?|mm)\b/i.test(text))return false;
  return /\b(?:how many|number of|quantity of|count of)\b.*\b(?:lights?|downlights?|fixtures?|lamps?|wipro|philips|sero|do i need|are needed)\b|\b(?:light|downlight|fixture)\s+(?:quantity|count)\b|\b(?:lights?|downlights?) (?:are )?(?:required|needed)\b|\b(?:auto(?:matic)?(?:ally)? (?:count|quantity|lights?)|calculate (?:the )?quantity)\b/i.test(text);
}

export function layoutLights({width,depth,count}) {
  // Pick evenly spaced rows with cells as close to square as possible.
  const rows = Math.min(count, Math.max(1,Math.round(Math.sqrt(count*depth/width))));
  return Array.from({length:rows},(_,j)=>{
    const n=Math.floor(count/rows)+(j<count%rows?1:0);
    return Array.from({length:n},(_,i)=>[width*(i+.5)/n,depth*(j+.5)/rows]);
  }).flat();
}

const numerals="zero one two three four five six seven eight nine ten eleven twelve".split(" ");
const counts=text=>text.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi,n=>String(numerals.indexOf(n.toLowerCase())));
export function roomRequest(text,previous=false) {
  text=counts(text);
  if(asksForQuantity(text) || /\d\s*(?:lux|lx)\b/i.test(text))return true;
  if(previous && /^(?:(?:what about|and|how about|switch to|try|use|show|now)\s+)?(?:philips|sero|wipro|how many|auto(?:matic)?)(?: instead)?[.!?]?$/i.test(text.trim()))return true;
  if(previous && (/^(?:use |in )?(feet|foot|ft|metres?|meters?|m)[.!]?$/i.test(text.trim()) || high.test(text) || heightLabel.test(text)))return true;
  if(requestedRoomType(text) && (pair.test(text) || /\b(?:preview|draw|sketch|render|layout|lighting|visuali[sz]e|3d)\b/i.test(text) ||
    (previous&&!/cost|electricity|cutout|compare|fit|spec|watts?|price/i.test(text))))return true;
  const direct=/\b(?:room (?:sketch|view|preview|layout|lighting|design)|light (?:falls?|spread|distribution|cones?)|fall of (?:the )?lights?|beam (?:angle|spread|width|pattern)|floor (?:plan|coverage)|lighting layout)\b/i;
  const scene=/\b(?:room|bedroom|lounge|hall|kitchen|floor|walls?)\b/i.test(text) &&
    /\b(?:3d|sketch|looks?|visuali[sz]e|preview|render|draw|illuminat\w*|lit|coverage|falls?|spread|layout|\d+\s*(?:down)?lights?)\b/i.test(text);
  return direct.test(text)||scene|| (previous && !/cost|electricity|cutout|compare|fit|spec|watts?|price/i.test(text) &&
    (pair.test(text)||/\b(?:overhead|top view|plan view|3d|ceiling height|beam|\d+\s*(?:down)?lights?|(?:try|use|switch to|show) (?:philips|sero|wipro|\d+))\b|°|\bdegrees?\b/i.test(text)));
}

const unit="(feet|foot|ft|metres?|meters?|m|['′’])";
const number="(\\d+(?:\\.\\d+)?)";
const side=number+"(?:\\s*"+unit+")?";
const times="\\s*(?:x|×|\\*|by)\\s*";
const pair=new RegExp("\\b"+side+times+side+"(?:"+times+side+")?(?![a-z0-9])","i");
export const withoutRoomSize = text=>text.replace(pair," ");
const high=new RegExp(number+"\\s*"+unit+"\\s*(?:high|tall|ceiling|height)","i");
const heightLabel=new RegExp("(?:height|ceiling)(?: is| of| at| to)?\\s*"+number+"\\s*"+unit+"(?![a-z])","i");
const metres=(n,u)=>Number((Number(n)*(/^f|['′’]/i.test(u) ? .3048 : 1)).toFixed(2));
export function roomInputs(text,prior) {
  const room={...initialRoom,...prior};
  const type=requestedRoomType(text);
  if(type)room.type=type;
  const invalid=[];
  const apply=(key,n)=>{if(withinRoom(key,n))room[key]=n;else invalid.push(key);};
  const size=text.match(pair);
  if(!prior && !size)room.needsSize=true;
  const pendingUnit=room.unscaled && text.trim().match(/^(?:use |in )?(feet|foot|ft|metres?|meters?|m)[.!]?$/i)?.[1];
  const dimensions=size ? [size[1],size[3],size[5]].filter(Boolean) : room.unscaled;
  const commonUnit=size ? size[6]||size[4]||size[2] : pendingUnit;
  if(dimensions && commonUnit) {
    dimensions.forEach((n,i)=>apply(["width","depth","height"][i],metres(n,size?.[2*i+2]||commonUnit)));
    delete room.unscaled;
    if(invalid.includes("width")||invalid.includes("depth"))room.needsSize=true;
    else delete room.needsSize;
  } else if(size)room.unscaled=dimensions;
  const h=text.match(heightLabel)??(!size?text.match(high):text.replace(size[0],"").match(high));
  if(h && !size?.[5]) apply("height",metres(h[1],h[2]));
  const a=text.match(/(\d+(?:\.\d+)?)\s*(?:°|[- ]?degrees?\b)/i) ?? text.match(/beam(?: angle)?(?: is| of| to)?\s*(\d+(?:\.\d+)?)/i);
  if(a)apply("angle",Number(a[1]));
  const n=counts(text).match(/\b(\d+)\s*(?:(?:ceiling|wipro|philips|sero)\s+)*(?:lights?|fixtures?|downlights?|lamps?)\b/i) ??
    (prior && counts(text).match(/^(?:try|use|show|make it) (\d+)(?: instead)?[.!?]?$/i));
  const target=text.match(/(-?\d+(?:\.\d+)?)\s*(?:lux|lx)\b/i);
  if(target){
    const value=Number(target[1]);
    if(withinRoom("target",value)){room.target=value;delete room.invalidTarget;}
    else room.invalidTarget=true;
  }
  if(asksForQuantity(text) || /^(?:how many|auto(?:matic)?)[.!?]?$/i.test(text.trim()))room.auto=true;
  else if(n && withinRoom("count",Number(n[1]))) {
    room.auto=false;
    room.count=Number(n[1]);
  } else {
    if(n)invalid.push("count");
    if(!prior||target)room.auto=true;
  }
  const brand=text.match(/\b(wipro|philips|sero)\b/i);
  if(brand) room.brand=brand[1].toLowerCase();
  const watts=text.match(/\b(\d+(?:\.\d+)?)\s*(?:w|watts?)\b/i);
  if(watts){
    room.requestedWatts=Number(watts[1]);
    const match=products.filter(p=>p.watts===room.requestedWatts);
    if(!brand && match.length===1)room.brand=match[0].brand.toLowerCase();
  }
  else if(brand)delete room.requestedWatts;
  if(/\b(?:plan|overhead|top view|top.down)\b/i.test(text))room.view="plan";
  else if(/\b(?:3d|perspective|isometric)\b/i.test(text))room.view="scene";
  return {room:updateRoom(room),invalid};
}
