import { original, candidates, fit } from "./catalog.js";

export const brands = ["wipro","philips","sero"];
export const fields = ["model","cutout","lumens","watts","kelvin","ip","efficiency"];
export const notices = ["ip","family","opening","scope","availability","usage"];
export const products = [original,...candidates];
export const lookup = brand => products.find(p=>p.brand.toLowerCase()===brand);
export const labels = {model:"Model",cutout:"Cutout",lumens:"Rated output",watts:"Power",kelvin:"Colour temperature",ip:"IP rating",efficiency:"Light per watt"};
const units = {cutout:"mm",lumens:"lm",watts:"W",kelvin:"K",efficiency:"lm/W"};
const number = (p,field) => field==="efficiency" ? p.lumens/p.watts : p[field];
const format = value => value.toLocaleString("en-IN",{maximumFractionDigits:1});

// The program supplies keys only. Labels, values, units and deltas come from the catalogue.
export function metric(brand,field,opening=null) {
  const p=lookup(brand);
  if (!p || !fields.includes(field)) throw new Error("Unknown catalogue field");
  const amount=number(p,field);
  const value = field==="cutout" ? "Ø"+amount+" mm"+(p.familyCutout?"*":"") :
    units[field] ? format(amount)+" "+units[field] : amount;
  let note = "Reference light";
  if (field==="cutout" && opening!==null) note=fit(p,opening).label+" · opening Ø"+opening+" mm";
  else if(p!==original) {
    if (!units[field]) note=field==="ip" ? "Wipro · "+original.ip : p.name;
    else {
      const delta=amount-number(original,field);
      note=delta===0 ? "Same as Wipro" : (delta>0?"+":"−")+format(Math.abs(delta))+" "+units[field]+" vs Wipro";
    }
  }
  return {value,note};
}

export function notice(topic,opening) {
  const family=candidates.find(p=>p.familyCutout);
  return {
    ip:["Ingress protection",products.map(p=>p.brand+" "+p.ip).join(" · ")+". Check the rating required at the installation site."],
    family:["Confirm the order code",family.brand+" lists Ø"+family.cutout+" mm for the family. Verify the exact cutout for "+family.id+"."],
    opening:opening===null ? ["Opening unknown","Measure the inside diameter of the ceiling hole. The catalogue size is not a site measurement."] :
      ["Measured opening","Ø"+opening+" mm. A matching diameter alone does not establish mounting or electrical suitability."],
    scope:["Catalogue coverage",original.brand+" "+original.model+" is the reference. The available alternatives are "+candidates.map(p=>p.brand+" "+p.name).join(" and ")+"."],
    availability:["Price and stock unavailable","Confirm current price and availability with the supplier."],
    usage:["Estimate only","Check the quantity, daily hours and tariff. Monthly electricity estimates use 30 days and exclude purchase costs."],
  }[topic];
}

