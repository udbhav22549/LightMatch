import React, {useState} from "react";
import {ArrowRight, Copy, Check, Download} from "lucide-react";
import {Fixture} from "./comparison.jsx";
import {electricianNote, outputDelta} from "./summary.js";
import {original} from "./catalog.js";

export default function Shortlist({product,saved,restore}){
  const [result,setResult]=useState("");
  const note=electricianNote(saved);
  async function copy(){
    try{await navigator.clipboard.writeText(note);setResult("Copied");}
    catch{setResult("Copy unavailable. Download the note instead.");}
  }
  return <>
    <span className="eyebrow">Saved on this device</span>
    <h2 id="dialog-title">Electrician’s note</h2>
    <div className="saved-product">
      <Fixture product={product}/>
      <div><strong>{product.brand} {product.name}</strong>
        <p>{product.model}</p>{product.model!==product.id && <small>Order code {product.id}</small>}
      </div>
    </div>
    <dl className="summary-lines">
      <div><dt>Replacing</dt><dd>{original.brand} {original.model}</dd></div>
      <div><dt>Ceiling opening</dt><dd>Ø{saved.opening} mm</dd></div>
      <div><dt>Rated brightness</dt><dd>{outputDelta(product)}</dd></div>
      <div><dt>Power and colour</dt><dd>{product.watts} W · {product.kelvin} K</dd></div>
    </dl>
    <p className="verify">Check {product.ip} against the original {original.ip} rating. {product.familyCutout && "Confirm the exact model’s cutout with the supplier. "}Verify mounting and electrical suitability before buying.</p>
    <div className="note-actions">
      <button className="primary" onClick={copy}>{result==="Copied"?<Check/>:<Copy/>}{result==="Copied"?"Copied":"Copy note"}</button>
      <a download="LightMatch-electrician-note.txt" href={"data:text/plain;charset=utf-8,"+encodeURIComponent(note)}><Download/> Download</a>
    </div>
    <span role="status" className={result==="Copied"?"sr-only":""}>{result}</span>
    <button className="text-link review-note" onClick={restore}>Review saved comparison <ArrowRight/></button>
  </>;
}

