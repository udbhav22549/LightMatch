import React, { useContext, useState } from "react";
import {
  ArrowUpRight, Bookmark, Box, Check, ChevronRight, CircleDashed, CircleEqual,
  Info, Ruler, ShieldCheck, Sun, Zap
} from "lucide-react";
import { category, candidates, fit, original, parseOpening } from "./catalog.js";
import { canSave, sameSettings } from "./requirements.js";

export const AppState = React.createContext(null);
const products = [original, ...candidates];
const number = new Intl.NumberFormat("en-IN");
const outputChange = (product) => Math.round((product.lumens / original.lumens - 1) * 100);
const changeText = (p) => Math.abs(outputChange(p)) + "% " + (outputChange(p) < 0 ? "lower" : "higher");

export function Fixture({ product }) {
  return <div role="img" aria-label={product.brand + " downlight illustration"} className="fixture"
    style={{ backgroundPositionX: (products.indexOf(product) * 50) + "%" }} />;
}

// Only the diagram uses physical proportions. Keep the same scale in all three columns.
export function Plan({ product, opening, scale }) {
  const radius = product.cutout * scale / 2;
  return <svg className="plan" role="img" viewBox="-100 -100 200 200"
    aria-label={product.brand + " cutout " + product.cutout + " mm" +
      (product.trim ? ", trim " + product.trim + " mm" : "") + (opening ? ", measured " + opening + " mm" : "")}>
    {product.trim && <circle className="trim" r={product.trim * scale / 2}/>}
    <circle className="required" r={radius} />
    {opening && opening !== product.cutout && <circle className="measured" r={opening * scale / 2} />}
    <path className="cross" d="M-8 0h16M0 -8v16" />
    <path className="diameter" d={`M${-radius} 0H${radius} M${-radius + 7} -4l-7 4 7 4 M${radius - 7} -4l7 4 -7 4`} />
  </svg>;
}

export function ProductDetails({ product }) {
  return <>
    <div className="detail-art"><Fixture product={product} /></div>
    <h2 id="dialog-title">{product.brand} {product.name}</h2>
    <p>{product.model}{product.id !== product.model && " · " + product.id}</p>
    <dl className="detail-specs">
      <div><dt>Cutout diameter</dt><dd>Ø{product.cutout} mm</dd></div>
      <div><dt>Outer trim</dt><dd>{product.trim ? "Ø" + product.trim + " mm" : "Unconfirmed"}</dd></div>
      {product.height && <div><dt>Height</dt><dd>{product.height} mm</dd></div>}
      <div><dt>Rated output</dt><dd>{number.format(product.lumens)} lm</dd></div>
      <div><dt>Power</dt><dd>{product.watts} W</dd></div>
      <div><dt>Colour temperature</dt><dd>{product.kelvin} K</dd></div>
      <div><dt>Ingress rating</dt><dd>{product.ip}</dd></div>
    </dl>
    {product !== original && <p>Rated light output is {changeText(product)} than {original.brand}. Check whether the lower IP rating suits the location.</p>}
    {product.familyCutout && <p>The DN296B family lists a 150 mm opening. The shared drawing includes two sizes. Confirm the cutout for order code {product.id} before buying.</p>}
    <h3>Sources</h3>
    {product.sources.map(([label, url]) => <a key={url} href={url} target="_blank" rel="noreferrer">{label} <ArrowUpRight /></a>)}
  </>;
}

function Product({ product, diagram, scale, showSpecs }) {
  const { opening, openDialog, save, saved, settings, report } = useContext(AppState);
  const isOriginal = product === original;
  const result = fit(product, opening);
  const reference = fit(product, opening ?? original.cutout);
  const match = !isOriginal && canSave(product, opening, settings);
  const stored = saved?.candidateId === product.id && saved.opening === opening && sameSettings(saved.requirements, settings);
  const row = settings?.selected.length ? report.rows.find(item => item.product === product) : null;
  const status = row ? (row.qualifies ? "match" : row.failed.length ? "different" : "unknown") : reference.kind;
  const caption = isOriginal ? "Original" : row ? row.passed + " of " + settings.selected.length + " met" :
    opening === null && reference.kind === "match" ? "Same cutout" : reference.label;
  return <article className={"product " + (isOriginal ? "original" : status)}>
    <div className="stage">
      <span className="badge">{!isOriginal && (row ? (row.qualifies ? <Check/> : <Info/>) : reference.kind === "match" ?
        (match ? <Check/> : <CircleEqual/>) : <Ruler/>)}{caption}</span>
      <button className="art" onClick={() => openDialog(product)} aria-label={"View " + product.brand + " fixture and specifications"}>
        {diagram ? <Plan product={product} scale={scale} opening={opening} /> : <Fixture product={product}/>}
      </button>
      <div className="size">
        <div className="dimension" style={{ "--rule": (product.cutout / original.cutout * 78) + "%", "--cap": product.cutout * 1.5 + "px" }}>
          <i/><strong>Ø{product.cutout} mm{product.familyCutout && <sup>*</sup>}</strong><i/>
        </div>
        <span>Cutout{row && result.kind === "different" && " · " + result.label}</span>
      </div>
    </div>
    <div className="identity">
      <h2>{product.brand}</h2>
      <p>{product.name}</p>
    </div>
    {showSpecs && <dl className="specs">
      <div><dt><Sun/>Output</dt><dd>{number.format(product.lumens)} lm</dd></div>
      <div><dt><Zap/>Power</dt><dd>{product.watts} W</dd></div>
      <div><dt><CircleDashed/>Colour</dt><dd>{product.kelvin} K</dd></div>
      <div><dt><ShieldCheck/>IP rating</dt><dd>{product.ip}</dd></div>
    </dl>}
    <button className="spec-link" onClick={() => openDialog(product)}>Details<span> &amp; sources</span><ChevronRight/></button>
    {match && <button className="save" onClick={() => stored ? openDialog("saved") : save(product)}
      aria-label={stored ? "View saved " + product.brand : "Save " + product.brand + " to shortlist"}>
      {stored ? <Check/> : <Bookmark/>}{stored ? "Saved" : "Save"}{!stored && <span> to shortlist</span>}
    </button>}
  </article>;
}

export function ComparisonView({ props }) {
  const uid=React.useId();
  const { opening, view, setView, showCheck, checking, report, editing, settings, setSettings, editRules } = useContext(AppState);
  const [showSpecs,setShowSpecs]=useState(false);
  const diagram = (view ?? props.view) === "cutouts";
  const ordered = report ? candidates : [...candidates].sort((a, b) =>
    Number(fit(b, opening).kind === "match") - Number(fit(a, opening).kind === "match"));
  const scale = 184 / Math.max(...products.map(p => p.trim ?? p.cutout), opening ?? 0);
  return <section aria-labelledby={uid+"-comparison-title"} className="comparison">
    {report && !editing && <div className="applied">
      <div><strong>{settings.selected.length} selected</strong><p role="status">{report.title}</p></div>
      <button onClick={editRules}>Edit requirements</button>
      <button onClick={() => setSettings(null)}>Clear</button>
    </div>}
    <div className="heading">
      <h1 id={uid+"-comparison-title"}>{category}</h1>
      <button className="text-link" onClick={() => setView(diagram ? "fixtures" : "cutouts")}>
        {diagram ? <><Box/>Show fixtures</> : <><CircleDashed/>Show dimensions</>}
      </button>
    </div>
    <div className="baseline">
      {opening === null ? <span>Demo · {original.brand} {original.model} as reference. Site fit unverified.</span> :
        <span>Cutouts compared with your <strong>Ø{opening} mm</strong> opening.</span>}
      {!checking && !editing && <button className="text-link" onClick={showCheck}>{opening ? "Edit size" : "Check fit"}<ChevronRight/></button>}
    </div>
    <div className={"products" + (diagram ? " diagram" : "")}>
      {[original, ...ordered].map(p => <Product key={p.id} product={p} showSpecs={showSpecs} diagram={diagram} scale={scale} />)}
    </div>
    <button className="spec-toggle" aria-expanded={showSpecs} onClick={()=>setShowSpecs(!showSpecs)}>{showSpecs ? "Hide specifications" : "Compare specifications"}</button>
    {diagram ? <div className="legend">
      <span>Required cutout</span><span>Known outer trim</span>
      {opening && <span>Measured opening when different</span>}
    </div> : <p className="illustration-note">Illustrations are approximate.</p>}
    <div className="notes"><Info/><div>
      <p>Both alternatives are IP20. Wipro is IP44. Check site requirements.</p>
      <p>* Confirm the Philips family cutout for your exact model.</p>
    </div></div>
  </section>;
}

export function CutoutView({ inline = false }) {
  const uid=React.useId();
  const { rawOpening, setRawOpening, opening, suggestion } = useContext(AppState);
  const invalid = rawOpening.length > 0 && parseOpening(rawOpening) === null;
  const match = candidates.find(candidate => fit(candidate, opening).kind === "match");
  return <section className={inline ? "measure embedded" : "tool measure"} aria-labelledby={uid+"-measure-title"}>
    <svg className="guide" viewBox="0 0 80 80" role="img" aria-label="Measure the inner opening across its centre">
      <circle cx="40" cy="40" r="36" className="trim" />
      <circle cx="40" cy="40" r="26" className="required" />
      <path className="diameter" d="M14 40h52 M19 37l-5 3 5 3 M61 37l5 3 -5 3"/>
    </svg>
    <div className="guide-copy">
      <h2 id={uid+"-measure-title"}><label htmlFor={uid+"-opening"}>Ceiling opening</label></h2>
      <p id={uid+"-measure-help"}>Measure the hole across its centre. Exclude the outer trim.</p>
    </div>
    <div className="measurement">
      <input id={uid+"-opening"} value={rawOpening} onChange={event => setRawOpening(event.target.value)}
        inputMode="decimal" placeholder="e.g. 150" autoComplete="off" aria-label="Opening diameter in millimetres"
        aria-invalid={invalid} aria-describedby={invalid ? uid+"-measure-help "+uid+"-measure-error" : uid+"-measure-help"} />
      <span>mm</span>
    </div>
    {suggestion && Number(suggestion) !== opening && <button className="text-link suggestion"
      onClick={() => setRawOpening(suggestion)}>Use {suggestion} mm from your question <ChevronRight/></button>}
    {invalid && <p id={uid+"-measure-error"} className="error" role="alert">Enter a positive number in mm, up to 12 characters.</p>}
    {!inline && opening !== null && <div className="result" role="status">
      {match ? <><Check/><strong>{match.brand}{match.familyCutout ? " family" : ""} cutout matches Ø{opening} mm.</strong>
        <span>Rated output is {changeText(match)} than {original.brand}.</span></> :
        <><Info/>Neither alternative lists a {opening} mm cutout.</>}
    </div>}
  </section>;
}

export function LightOutputView() {
  const uid=React.useId();
  const [power, setPower] = useState(false);
  const metric = power ? "watts" : "lumens";
  const max = Math.max(...products.map(p => p[metric]));
  return <section className="tool output" aria-labelledby={uid+"-output-title"}>
    <div className="heading"><h2 id={uid+"-output-title"}>{power ? "Power draw" : "Rated light output"}</h2>
      <div className="switch" role="group" aria-label="Compare ratings">
        <button aria-pressed={!power} onClick={() => setPower(false)}>Lumens</button>
        <button aria-pressed={power} onClick={() => setPower(true)}>Watts</button>
      </div>
    </div>
    {products.map(p => <div className="bar-row" key={p.id}>
      <span>{p.brand}</span>
      <div><i style={{ width: (p[metric] / max * 100) + "%" }} /></div>
      <b>{number.format(p[metric])} {power ? "W" : "lm"}</b>
    </div>)}
    <p>{power ? "Philips uses 4 W less than Wipro. SERO draws the same power." :
      "Compared with Wipro, Philips is " + changeText(candidates[0]) + " and SERO is " + changeText(candidates[1]) + " in rated output."}</p>
  </section>;
}
