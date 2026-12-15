import React,{useContext,useState,useRef} from "react";
import {Box,Grid2x2,Lightbulb,RotateCcw,Minus,Plus,MoveHorizontal,ChevronDown} from "lucide-react";
import {AppState} from "./comparison.jsx";
import {products,lookup} from "./parts.js";
import {initialRoom,roomLimits,beamDiameter,roomInputs,roomTypes,roomNames,quantityFor,updateRoom,utilisation,maintenance,brightnessPresets} from "./room.js";
import RoomSketch from "./RoomSketch.jsx";
import "./room.css";

function Adjust({label,field,value,change,unit}) {
  const [min,max]=roomLimits[field];
  return <label className="lm-adjust"><span>{label}<b>{value}{unit}</b></span>
    <input aria-label={label} type="range" value={value} min={min} max={max} step={field==="angle"||field==="target"?1:.01} onChange={e=>change({[field]:+e.target.value})}/>
  </label>;
}
function SizeForm({room,select,invalid}) {
  const [message,setMessage]=useState(invalid?"These dimensions are outside the supported range.":"");
  function submit(event) {
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const size=Number(data.get("width"))+" × "+Number(data.get("depth"))+" "+data.get("unit");
    const next=roomInputs(size,{...room,type:data.get("type")});
    if(next.room.needsSize||next.invalid.length) setMessage("Each side must measure 2–10 metres (about 6.6–32.8 ft).");
    else select(next);
  }
  return <form className="lm-units lm-size-form" onSubmit={submit}>
    <h2>How big is your room?</h2>
    <p>Compare the number of lights needed for the same brightness.</p>
    <div>
      <label>Room<select name="type" defaultValue={room.type}>{roomTypes.map(t=><option key={t} value={t}>{roomNames[t]}</option>)}</select></label>
      <label>Width<input name="width" type="number" inputMode="decimal" min=".01" step=".01" required placeholder="12"/></label>
      <label>Length<input name="depth" type="number" inputMode="decimal" min=".01" step=".01" required placeholder="10"/></label>
      <label>Unit<select name="unit"><option value="ft">Feet</option><option value="m">Metres</option></select></label>
      <button>Estimate lights</button>
    </div>
    {message && <p role="alert">{message}</p>}
  </form>;
}
export default function RoomView() {
  const {room=initialRoom,roomErrors=[],setRoom}=useContext(AppState);
  const [yaw,setYaw]=useState(35),[on,setOn]=useState(true),[cones,setCones]=useState(true);
  const drag=useRef(null), start=useRef(room);
  const plan=room.view==="plan", lamp=lookup(room.brand);
  const change=patch=>setRoom(updateRoom(room,patch));
  const select=next=>{start.current=next.room;setRoom(next.room,next.invalid);};
  const turn=angle=>setYaw(Math.max(8,Math.min(82,angle)));
  const reset=()=>{setRoom(start.current);setOn(true);setCones(true);setYaw(35);};
  if(room.requestedWatts!==undefined && room.requestedWatts!==lamp.watts){
    return <section className="lm-units"><h2>Which catalogue light?</h2>
      <p>{lamp.brand} is {lamp.watts} W. You asked for {room.requestedWatts} W. Choose a catalogue model to estimate using its rated light output.</p>
      <div>{products.map(p=><button key={p.id} onClick={()=>select({room:updateRoom(room,{brand:p.brand.toLowerCase(),requestedWatts:undefined}),invalid:roomErrors})}>
        {p.brand} {p.watts} W</button>)}</div>
    </section>;
  }
  if(room.unscaled){
    function selectUnit(unit){
      select(roomInputs(unit,room));
    }
    return <section className="lm-units">
      <h2>Are those feet or metres?</h2>
      <p>{roomNames[room.type]} · {room.unscaled.join(" × ")}</p>
      <div><button onClick={()=>selectUnit("ft")}>Feet</button><button onClick={()=>selectUnit("m")}>Metres</button></div>
    </section>;
  }
  if(room.invalidTarget)return <section className="lm-units"><h2>Choose a brightness target</h2>
    <p>Enter a target from 50 to 500 lux in chat, or choose one below.</p>
    <div>{Object.entries(brightnessPresets).map(([name,n])=><button key={n} onClick={()=>select(roomInputs(n+" lux",room))}>{name} · {n} lux</button>)}</div>
  </section>;
  if(room.needsSize && (room.auto || roomErrors.some(k=>k==="width"||k==="depth")))return <SizeForm room={room} select={select} invalid={roomErrors.length>0}/>;
  const estimate=quantityFor(room);
  return <section className="lm-room" aria-label="Room lighting preview">
    <div className="lm-stage">
      <div className="lm-bar">
        <div className="lm-segment">
          <button aria-pressed={!plan} onClick={()=>change({view:"scene"})}><Box/>3D</button>
          <button aria-pressed={plan} onClick={()=>change({view:"plan"})}><Grid2x2/>Plan</button>
        </div>
        <button className="lm-power" aria-pressed={on} aria-label="Lights" onClick={()=>setOn(!on)}><Lightbulb/>{on?"On":"Off"}</button>
      </div>
      <div className="lm-model" role={plan?"img":"slider"} tabIndex={plan?undefined:0}
        aria-label={plan?"Floor plan of the lighting layout":"Rotate the room"} aria-valuemin={plan?undefined:8}
        aria-valuemax={plan?undefined:82} aria-valuenow={plan?undefined:Math.round(yaw)}
        onKeyDown={e=>{
          if(!plan&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){
            e.preventDefault();turn(yaw+(/Left|Down/.test(e.key)?-5:5));
          }
        }}
        onPointerDown={e=>{if(!plan){drag.current={x:e.clientX,yaw};e.currentTarget.setPointerCapture(e.pointerId);}}}
        onPointerMove={e=>{if(drag.current&&!plan)turn(drag.current.yaw+(e.clientX-drag.current.x)*.35);}}
        onLostPointerCapture={()=>{drag.current=null;}}>
        <RoomSketch room={room} yaw={yaw} on={on} cones={cones}/>
      </div>
      <div className="lm-caption">{plan ? (on?"Dashed rings show the beam width at floor level":"Lights off") :
        <><span><MoveHorizontal/> Drag to rotate</span><button aria-pressed={cones} disabled={!on} onClick={()=>setCones(!cones)}>{cones?"Hide":"Show"} beams</button></>}</div>
    </div>
    <div className="lm-controls">
      <div className="lm-title"><label className="lm-type">
        <select aria-label="Room type" value={room.type} onChange={e=>change({type:e.target.value})}>
          {roomTypes.map(t=><option key={t} value={t}>{roomNames[t]}</option>)}
        </select><ChevronDown/>
      </label><button title="Reset preview" aria-label="Reset preview" onClick={reset}><RotateCcw/></button></div>
      <div className="lm-count" aria-live="polite"><span><strong>{room.count}</strong> {room.count===1?"light":"lights"}</span>
        <div><button aria-label="Remove a light" disabled={room.count<=1} onClick={()=>change({auto:false,count:room.count-1})}><Minus/></button>
        <button className="lm-auto" aria-pressed={room.auto} onClick={()=>change({auto:true})}>Auto</button>
        <button aria-label="Add a light" disabled={room.count>=roomLimits.count[1]} onClick={()=>change({auto:false,count:room.count+1})}><Plus/></button></div></div>
      <div className="lm-output">{lamp.brand} · {lamp.watts} W · {lamp.lumens.toLocaleString("en-IN")} lm each</div>
      <div className="lm-products" role="group" aria-label="Select a brand">{products.map(p=>{
        const brand=p.brand.toLowerCase(),n=quantityFor(room,brand)?.count;
        return <button key={p.id} aria-label={p.brand} aria-pressed={p===lamp} onClick={()=>change({brand})}>
          {p.brand}{room.auto&&<b>{n} {n===1?"light":"lights"}</b>}</button>;
      })}</div>
      {room.auto ? <div className="lm-brightness">
        <Adjust label="Target brightness" field="target" value={room.target} unit=" lux" change={change}/>
        <div role="group" aria-label="Brightness presets">
          {Object.entries(brightnessPresets).map(([name,target])=>
            <button key={name} aria-pressed={room.target===target} title={target+" lux"} onClick={()=>change({target})}>{name}</button>)}
        </div>
      </div> :
        <div className="lm-output">Manual count · Select Auto to estimate.</div>}
      <details className="lm-dims">
        <summary>{room.needsSize?"Example size":"Room size"} <ChevronDown/><span>{room.width} × {room.depth} × {room.height} m</span></summary>
        {["width","depth","height"].map((key,i)=><Adjust key={key} label={["Width","Depth","Ceiling height"][i]} field={key} value={room[key]} unit=" m" change={change}/>)}
      </details>
      <Adjust label="Assumed beam angle" field="angle" value={room.angle} unit="°" change={change}/>
      {!!roomErrors.length && <p role="status">Outside preview range for {roomErrors.map(k=>k+" ("+roomLimits[k].join("–")+")").join(", ")}. Using the displayed values.</p>}
      <output className="lm-result" aria-live="polite">{on?<><strong>Ø {beamDiameter(room).toFixed(2)} m</strong> per beam at floor level</>:"Lights switched off"}</output>
    </div>
    {room.auto && estimate ? <details className="lm-foot lm-method">
      <summary>Estimate for downlights alone · How we calculate it <ChevronDown/></summary>
      <p>Soft (100 lux) and Everyday (150 lux) are starting points for ambient light. Bright (300 lux) lights the whole room more intensely. A separate reading lamp can brighten just one spot.</p>
      <p>Lux measures the light reaching a surface. For an average of {room.target} lux over {estimate.area.toFixed(2)} m², we divide the target times the area by each light’s usable lumens and round up.</p>
      <p>{lamp.brand} · {lamp.lumens} lm × {utilisation} utilisation × {maintenance} maintenance → {estimate.count} lights, about {Math.round(estimate.average)} lux on average.</p>
      <p>We assume the same light utilisation and maintenance for every brand. Ceiling height and beam angle affect the sketch only. Actual brightness and uniformity depend on placement, optics and finishes. Check the opening separately.</p>
    </details> : <p className="lm-foot">Illustrative layout. All models use the same assumed beam angle. Actual spread and brightness depend on the fixture optics and room finishes.</p>}
  </section>;
}
