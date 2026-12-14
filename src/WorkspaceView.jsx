import React, {useContext} from "react";
import {ChevronDown} from "lucide-react";
import {AppState, CutoutView} from "./comparison.jsx";
import {focusReply} from "./focus.js";

export default function WorkspaceView({props,renderNode}) {
  const {main,primary,details,pending}=focusReply(props.children);
  const app=useContext(AppState);
  const {settings,opening,streaming}=app;
  const [startUnknown]=React.useState(opening===null);
  const askSize=main==="checks" && settings?.selected.includes("opening") && startUnknown;
  const controls=details.find(d=>d.key==="checks");
  const more=details.filter(d=>d!==controls || main!=="checks");
  if(pending && streaming) return <div className="typing" role="status">
    <span className="sr-only">Comparing your requirements</span><i/><i/><i/>
  </div>;
  return <AppState.Provider value={{...app,sizeAtTop:askSize}}>
    <div className={"workspace focus-"+main}>
    {askSize && <div className="tool opening-question"><CutoutView inline/></div>}
    <div className="answer-lead">{renderNode(primary)}</div>
    {main==="checks" && controls && <details className="reveal checks">
      <summary>Adjust checks<ChevronDown/></summary>
      <div className="reveal-body">{renderNode(controls.nodes)}
        <button className="text-link all-rules" onClick={app.editRules}>Edit all requirements</button>
      </div>
    </details>}
    {!!more.length && <details className="reveal extras">
      <summary>{more.length===1 ? more[0].title : "See more details"}<ChevronDown/></summary>
      {more.map(d=>more.length===1 ?
        <div key={d.key} className="reveal-body">{renderNode(d.nodes)}</div> :
        <details key={d.key} className="reveal nested">
          <summary>{d.title}<ChevronDown/></summary>
          <div className="reveal-body">{renderNode(d.nodes)}</div>
        </details>)}
    </details>}
    </div>
  </AppState.Provider>;
}

