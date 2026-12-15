import React from "react";
import {Ruler, ScanLine, ArrowUpRight, Box} from "lucide-react";
import {original} from "./catalog.js";

export const examples=[
  {label:"How many lights?",icon:Box,text:"How many downlights do I need for my room?"},
  {label:"Check my ceiling size",icon:Ruler,text:"What will fit in my ceiling opening? I need help measuring it."},
  {label:"Try a 150 mm example",icon:ScanLine,text:"Keep my 150 mm ceiling opening and stay within 10% of Wipro’s brightness. Which replacement works?"},
];

function LightDrawing(){
  const ribs=Array.from({length:27},(_,i)=>(i-13)/13);
  return <svg className="luminaire" viewBox="0 0 400 197" aria-hidden="true">
    <defs>
      <linearGradient id="metal"><stop stopColor="#a5b9af"/><stop offset=".24" stopColor="#fffffa"/><stop offset=".47" stopColor="#f6f5e8"/><stop offset="1" stopColor="#98ada4"/></linearGradient>
      <linearGradient id="beam" x2="0" y2="1"><stop stopColor="#ffc45a" stopOpacity=".65"/><stop offset="1" stopColor="#ffedbf" stopOpacity="0"/></linearGradient>
      <radialGradient id="glow"><stop stopColor="#fffef3"/><stop offset=".75" stopColor="#fff3ce"/><stop offset="1" stopColor="#f6ce79"/></radialGradient>
    </defs>
    <g fill="none" stroke="#718d82" strokeWidth=".8" opacity=".56">
      <ellipse cx="200" cy="105" rx="144" ry="44" strokeDasharray="3 5"/>
      <path d="M18 105h364M200 6v38M110 24v110M290 24v110" strokeDasharray="3 4"/>
      <path d="M110 33h180m-185 5 10-10m170 10 10-10M51 100l10 10m278-10 10 10"/>
      {[-1,1].map(k=><g key={k} transform={"translate(200 105) scale("+k+" 1)"}>
        {Array.from({length:11},(_,i)=><path key={i} d={"M"+(116+i*5)+" -"+(i%5?3:6)+"v"+(i%5?6:12)}/>)}
      </g>)}
    </g>
    <path fill="url(#beam)" d="M116 119H284L351 197H49Z"/>
    <g stroke="#204d42" strokeLinejoin="round" strokeWidth="1.4">
      {[-1,1].map(k=><g key={k} transform={"translate(200 0) scale("+k+" 1)"}>
        <path fill="#e2e9df" d="M60 78l28-10 37-25 4 4-35 34-21 11Z"/>
        <path fill="#fff6d7" d="M93 73l33-31 9 4-37 35Z"/>
        <path fill="none" d="M98 78l30-28m-42 27 8 8m-13-6 8 8"/>
        <circle cx="83" cy="79" r="6" fill="#5a7b70"/><circle cx="83" cy="79" r="2.6" fill="#fff"/>
      </g>)}
      <path d="M146 53q54-18 108 0v40H146Z" fill="url(#metal)"/>
      <path d="M134 59q66-24 132 0l8 43H126Z" fill="url(#metal)"/>
      {ribs.map(t=><path key={t} strokeWidth="1" opacity=".78" d={"M"+(200+t*65)+" "+(48+t*t*12)+"l"+t*5+" 39"}/>)}
      <path d="M124 91q76-28 152 0l3 18H121Z" fill="url(#metal)"/>
      <path d="M94 109C94 73 306 73 306 109v8C306 155 94 155 94 117Z" fill="url(#metal)"/>
      <ellipse cx="200" cy="117" rx="106" ry="28" fill="#fffdf4"/>
      <ellipse cx="200" cy="117" rx="91" ry="22" fill="url(#metal)" />
      <ellipse cx="200" cy="118" rx="85" ry="19" fill="url(#glow)" stroke="#af9356"/>
    </g>
    <g stroke="#d89f40" strokeWidth="1.35" strokeLinecap="round">
      {[-3,-2,-1,0,1,2,3].map(i=><path key={i} d={"M"+(200+i*19)+" "+(155-i*i*.55)+"l"+(i*2.3)+" "+(i%2?11:18)}/>)}
    </g>
  </svg>;
}

export default function Welcome({ask,ready,inspect}){
  return <div className="welcome">
    <div className="welcome-inner">
      <LightDrawing/>
      <h1>Which light will <em>fit?</em></h1>
      <p>Replacing a {original.brand} {original.model} downlight? Check the ceiling opening, brightness and running costs before you buy.</p>
      <div className="examples">
        {examples.map(({icon:Icon,label,text})=><button key={label} disabled={!ready} onClick={()=>ask(text)}>
          <Icon/>{label}<ArrowUpRight/>
        </button>)}
      </div>
      <button className="reference" onClick={()=>inspect(original)}>View original light <ArrowUpRight/></button>
    </div>
  </div>;
}

