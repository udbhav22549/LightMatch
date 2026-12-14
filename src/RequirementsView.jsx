import React, { useContext } from "react";
import { Check, CircleHelp, Info, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { AppState, CutoutView } from "./comparison.jsx";
import { criteria, defaults } from "./requirements.js";
import { VerdictView } from "./Answers.jsx";
import { original } from "./catalog.js";


const descriptions = {
  opening: "Measured diameter",
  colour: original.kelvin + " K",
  output: "Rated lumens vs " + original.brand,
  power: "Under " + original.watts + " W",
  ip: original.ip,
};

export function RequirementsView() {
  const uid=React.useId();
  const { settings, setSettings, report, opening, expandedEditor } = useContext(AppState);
  const { selected, tolerance } = settings;
  const { rows } = report;
  const [needsSize]=React.useState(opening===null);
  const toggle = (key) => setSettings({
    ...settings, selected: selected.includes(key) ? selected.filter(k => k !== key) : [...selected, key],
  });
  const setLimit = n => setSettings({ ...settings, tolerance: n });
  return <div className="inline-rules">
    {needsSize && <CutoutView inline/>}
    <VerdictView/>
    <details className="reveal" open={expandedEditor || undefined}>
    <summary>Edit requirements</summary>
    <section className="tool rules" aria-labelledby={uid+"-rules-heading"}>
    <div className="heading">
      <h2 id={uid+"-rules-heading"}><SlidersHorizontal/>Customer requirements</h2>
      <button className="reset" onClick={() => setSettings(defaults)}><RotateCcw/>Reset</button>
    </div>
    {!needsSize && <CutoutView inline/>}
    <table>
      <thead><tr><th scope="col">Requirements</th>
        {rows.map(({product,passed}) => <th key={product.id} scope="col">{product.brand}
          {selected.length > 0 && <span className="count">{passed}/{selected.length}</span>}
        </th>)}
      </tr></thead>
      <tbody>{Object.entries(criteria).map(([key, label]) => {
        const enabled = selected.includes(key);
        return <tr key={key} className={enabled ? "selected" : ""}>
          <th scope="row">
            <label>
              <input type="checkbox" checked={enabled} onChange={() => toggle(key)} aria-label={label}/>
              <span>{label}<small>{descriptions[key]}</small></span>
            </label>
            {key === "output" && enabled && <div className="limit">
              <input type="range" aria-label="Maximum light output difference" min="0" max="100" step="1"
                value={tolerance} onChange={e => setLimit(Number(e.target.value))} aria-valuetext={tolerance + " percent"}/>
              <span>±{tolerance}%</span>
            </div>}
          </th>
          {rows.map(({product,checks}) => {
            const { pass, value } = checks[key];
            const state = !enabled ? "off" : pass === null ? "pending" : pass ? "pass" : "fail";
            const Icon = pass === null ? CircleHelp : pass ? Check : X;
            return <td key={product.id} className={state}>
              <div>{enabled && <Icon aria-hidden="true"/>}
                <span className="sr-only">{{off:"Not selected", pending:"Measure first", pass:"Meets requirement", fail:"Does not meet requirement"}[state]} </span>
                <span>{value}</span>
              </div>
            </td>;
          })}
        </tr>;
      })}</tbody>
    </table>
    <p className="conditions"><Info/>* Philips uses a family cutout. Both alternatives are IP20. Confirm site requirements before purchase.</p>
  </section></details></div>;
}
