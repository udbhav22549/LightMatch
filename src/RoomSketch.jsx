import React, {useId} from "react";
import {beamDiameter,layoutLights,roomNames} from "./room.js";
import {lookup} from "./parts.js";

// Orthographic projection. Coordinates are metres from the back corner,
// z upwards. All faces, beam cross sections and dimension lines share P.
export default function RoomSketch({room,yaw,on,cones}) {
  const id="r"+useId().replace(/[^a-zA-Z0-9]/g,"");
  const url=k=>"url(#"+id+k+")";
  const {width:w,depth:d,height:h}=room, plan=room.view==="plan";
  const bedroom=room.type==="bedroom", empty=room.type==="empty";
  const b=Math.min(1,w/3.15,d/2.6,h/2.4), mid=w/2;
  const lights=layoutLights(room), radius=beamDiameter(room)/2;
  // Soften overlapping guides without changing the fixture layout or floor glow.
  const guideOpacity=Math.min(1,Math.sqrt(12/lights.length));
  const turn=plan?0:yaw*Math.PI/180;
  const c=Math.cos(turn),s=Math.sin(turn), j=plan?1:.445, k=Math.sqrt(1-j*j);
  const scale=Math.min(640/(c*w+s*d),437/((s*w+c*d)*j+k*h));
  const P=(x,y,z=0)=>[360+scale*(c*(x-w/2)-s*(y-d/2)),265+scale*(j*(s*(x-w/2)+c*(y-d/2))-k*(z-h/2))];
  const floor=(z=0)=>"matrix("+[scale*c,scale*s*j,-scale*s,scale*c*j,...P(0,0,z)].join(" ")+")";
  const points=ps=>ps.map(p=>P(...p).join(",")).join(" ");
  const edge="#c0ddd3", gold="#ffda91", ink="#112a2a";
  const power=on?lookup(room.brand).lumens/1360:0;
  const strength=power*Math.min(1.04,Math.pow(1.25/radius,1.48));
  const line=(a,b,stroke=edge,opacity=.45,dash=null,weight=1)=>
    <polyline points={points([a,b])} fill="none" stroke={stroke} strokeOpacity={opacity} strokeWidth={weight} strokeDasharray={dash}/>;
  function face(ps,color,alpha=1,outline=.36) {
    return <polygon points={points(ps)} fill={color} fillOpacity={alpha} stroke={edge} strokeOpacity={outline} strokeWidth="1" strokeLinejoin="round"/>;
  }
  function block(x,y,z,a,b,t,color,contrast=.42) {
    const X=x+a,Y=y+b,Z=z+t;
    return <g>
      {!plan && <>
        {face([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],color)}
        {face([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],ink,contrast,.16)}
        {face([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],color)}
        {face([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],ink,contrast+.19,.18)}
      </>}
      {face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],color)}
    </g>;
  }
  const u=Math.min(1,w/4.4,d/3.35,h/2.45);
  const sofaX=w*.52-1.25*u, sofaY=.17*u;
  const cx=w*.52,cy=d*.56;
  const seq=n=>Array.from({length:n},(_,i)=>i);
  function nightstand(side) {
    const x=mid+side*1.226*b,y=.45*b;
    return <g key={side}>
      {block(x-.21*b,y-.209*b,.06*b,.42*b,.418*b,.43*b,on?"#a27c55":"#675c4e")}
      {block(x-.23*b,y-.223*b,.49*b,.46*b,.446*b,.055*b,on?"#dfbd82":"#877964")}
      {!plan&&line([x-.067*b,y+.212*b,.36*b],[x+.067*b,y+.212*b,.36*b],gold,.87,null,2)}
      <g transform={floor(.55*b)}><circle cx={x} cy={y} r={.105*b} fill="#304749" stroke="#c79b6f" strokeWidth=".012"/></g>
      {!plan&&line([x,y,.55*b],[x,y,.853*b],"#dfa869",1,null,2.5)}
      <ellipse cx={P(x,y,.94*b)[0]} cy={P(x,y,.94*b)[1]} rx={scale*.135*b} ry={scale*.135*b} fill={on?"#eadabb":"#79908d"} stroke="#bdad92"/>
    </g>;
  }
  const label=(a,b,txt,dx,dy)=>{
    const A=P(...a),B=P(...b),x=(A[0]+B[0])/2+dx,y=(A[1]+B[1])/2+dy;
    const angle=Math.atan2(B[1]-A[1],B[0]-A[0])*180/Math.PI;
    return <g transform={"translate("+x+" "+y+") rotate("+(angle>90?angle-180:angle)+")"}>
      <text textAnchor="middle" dy="5" fill="#cee0d9" fontSize="17" fontWeight="500" letterSpacing=".45">{txt} m</text>
    </g>;
  };
  return <svg className="lm-scene" viewBox="0 0 720 540" role="img"
    aria-label={roomNames[room.type]+", "+room.count+" "+lookup(room.brand).brand+" lights, "+w+" by "+d+" metres. "+(on?"Illustrative light spread with "+room.angle+" degree beams.":"Lights off.")}>
    <defs>
      <radialGradient id={id+"pool"}>
        <stop stopColor="#fffad8" stopOpacity=".92"/><stop offset=".26" stopColor="#ffe3a1" stopOpacity=".68"/>
        <stop offset=".54" stopColor="#ffcd7e" stopOpacity=".29"/><stop offset=".81" stopColor="#ffbd68" stopOpacity=".07"/>
        <stop offset="1" stopColor="#ffc983" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={id+"beam"} x2="0" y2="1">
        <stop stopColor="#fff8d5" stopOpacity=".62"/><stop offset=".32" stopColor="#ffeabb" stopOpacity=".16"/>
        <stop offset=".78" stopColor="#ffdf90" stopOpacity=".07"/><stop offset="1" stopColor="#ffd888" stopOpacity=".02"/>
      </linearGradient>
      <linearGradient id={id+"wall"} x2=".25" y2="1">
        <stop stopColor="#223c3e"/><stop offset="1" stopColor={on?"#54615b":"#2c4345"}/>
      </linearGradient>
      <clipPath id={id+"surface"}><rect width={w} height={d}/></clipPath>
      <clipPath id={id+"quilt"}><rect x={mid-.866*b} y={.84*b} width={1.732*b} height={1.39*b}/></clipPath>
      <clipPath id={id+"room"}><polygon points={points([[0,0,h],[w,0,h],[w,0],[w,d],[0,d],[0,d,h]])}/></clipPath>
    </defs>
    {!plan && <>
      {face([[0,0],[w,0],[w,0,h],[0,0,h]],url("wall"))}
      {face([[0,0],[0,d],[0,d,h],[0,0,h]],"#29464a")}
      {line([0,0,.11],[w,0,.11])}{line([0,0,.11],[0,d,.11])}
      {/* Recessed window, mullions and sill */}
      {[0,1,2].map(i=>{
        const y=d*(.235+.19*i),Y=y+d*.178;
        return <g key={i}>
          {face([[0,y,h*.32],[0,Y,h*.32],[0,Y,h*.84],[0,y,h*.84]],"#19353c",1,.65)}
          {line([0,y,h*.69],[0,Y,h*.69])}
          {line([0,y+.02,h*.5],[0,Y-.02,h*.64],"#80c9c6",.15)}
          {line([0,y+.02,h*.45],[0,Y-.02,h*.59],"#80c9c6",.15)}
        </g>;
      })}
      {block(0,d*.209,h*.30,.13*u,d*.608,.052*u,"#78938a")}
      {/* Framed mountain prints */}
      {!empty && [0,1].map(i=>{
        const x=cx+(-.77+.82*i)*u,Z=h*.52;
        return <g key={i}>
          {block(x,0,Z,.71*u,.048*u,.91*u,"#d1b88f",.1)}
          {face([[x+.06*u,.05,Z+.065*u],[x+.65*u,.05,Z+.065*u],[x+.65*u,.05,Z+.84*u],[x+.06*u,.05,Z+.84*u]],i?"#779187":"#426668")}
          <circle cx={P(x+.44*u,.05,Z+.62*u)[0]} cy={P(x+.44*u,.05,Z+.62*u)[1]} r={scale*.092*u} fill={i?"#ffdc9e":"#d1a376"}/>
          {face([[x+.06*u,.05,Z+.07*u],[x+.06*u,.05,Z+.23*u],[x+.3*u,.05,Z+.48*u],[x+.65*u,.05,Z+.21*u],[x+.65*u,.05,Z+.07*u]],"#1c3e3f",.87,.2)}
        </g>;
      })}
      {block(0,0,-.105,w,d,.105,"#364847")}
    </>}
    <g transform={floor()} clipPath={url("surface")}>
      <rect width={w} height={d} fill={on?"#484e47":"#273c3e"}/>
      {seq(Math.ceil(d/.21)).map(i=><g key={i} stroke="#c9d4ba" strokeWidth=".008" opacity=".22">
        <path d={"M0 "+i*.21+"h"+w}/>
        {seq(Math.ceil(w/1.6)).map(m=><path key={m} d={"M"+(m*1.6+.51*(i%3))+" "+i*.21+"v.21"}/>)}
      </g>)}
      {!empty && <g transform={bedroom?"translate("+mid+" "+1.59*b+") scale("+b+")":"translate("+cx+" "+cy+") scale("+u+")"}>
        <rect x="-1.48" y="-.92" width="2.96" height="1.84" rx=".055" fill={on?"#686850":"#354749"} stroke="#d2ba8d" strokeWidth=".016"/>
        {[0,1].map(i=><rect key={i} x={-1.42+i*.04} y={-.86+i*.04} width={2.84-i*.08} height={1.72-i*.08} fill="none" stroke="#d7ceac" opacity=".65" strokeWidth=".009"/>)}
        {seq(38).map(i=><path key={i} d={"M-1.54 "+(-.9+i*.048)+"h.06m2.96 0h.06"} stroke="#cbc5a8" strokeWidth=".012" opacity=".65"/>)}
      </g>}
      {on && lights.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={radius*1.74} opacity={Math.min(.94,.84*strength)} fill={url("pool")}/>)}
      {bedroom && !plan && <rect x={mid-.94*b} y={.1*b} width={1.94*b} height={2.25*b} rx={.12*b} fill="#071d20" opacity=".62"/>}
      {!plan && !bedroom && !empty && <g fill="#051d21" opacity=".65">
        <rect x={sofaX-.05*u} y={sofaY} width={2.65*u} height={1.04*u} rx={.1*u}/>
        <ellipse cx={cx+.05*u} cy={cy+.06*u} rx={.72*u} ry={.39*u}/>
      </g>}
    </g>
    {face([[0,0],[w,0],[w,d],[0,d]],"none",0,.7)}
    {bedroom && <g aria-label="Double bed with two bedside tables">
      {/* Local coordinates for a sample double bed, centred on the back wall. */}
      {block(mid-.95*b,.026*b,.11*b,1.9*b,.135*b,1.06*b,on?"#aa7850":"#544d49",.19)}
      {!plan && seq(15).map(i=><g key={i}>
        {line([mid+(.117*i-.82)*b,.163*b,.5*b],[mid+(.117*i-.82)*b,.163*b,1.145*b],"#47342c",.55,null,2)}
      </g>)}
      {nightstand(-1)}
      {block(mid-.9*b,.15*b,.1*b,1.8*b,2.11*b,.26*b,on?"#aa784b":"#584f47")}
      {block(mid-.86*b,.17*b,.36*b,1.72*b,2.052*b,.225*b,on?"#f6e2bc":"#74868a",.17)}
      {[-1,1].map(side=><g key={side}>
        {block(mid+(.408*side-.364)*b,.26*b,.585*b,.728*b,.45*b,.128*b,on?"#fff1d2":"#8e9da0",.15)}
        <g transform={floor(.715*b)}>
          <rect x={mid+(.408*side-.36)*b} y={.263*b} width={.72*b} height={.44*b} rx={.095*b} fill={on?"#fff2d6":"#85989b"} stroke="#c9bba1" strokeWidth=".013"/>
        </g>
      </g>)}
      {block(mid-.865*b,.84*b,.48*b,1.73*b,1.39*b,.165*b,on?"#58817c":"#325058",.24)}
      <g transform={floor(.646*b)} clipPath={url("quilt")}>
        {seq(9).map(i=><path key={i} d={"M"+(mid+(i-4)*.182*b)+" "+.85*b+"v"+1.37*b} stroke="#b4d7cf" opacity=".44" strokeWidth=".009"/>)}
        {on&&lights.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={radius*1.74*(h-.646*b)/h} opacity={Math.min(.63,.55*strength)} fill={url("pool")}/>)}
      </g>
      {block(mid-.88*b,.77*b,.607*b,1.76*b,.245*b,.083*b,on?"#c2d7c6":"#668082",.23)}
      {block(mid-.883*b,1.68*b,.51*b,1.766*b,.377*b,.155*b,on?"#d2995f":"#80654f",.25)}
      {[1.716,1.747,1.98,2.011].map(t=><g key={t}>{line([mid-.88*b,t*b,.666*b],[mid+.88*b,t*b,.666*b],"#fcdfaf",.8)}</g>)}
      {nightstand(1)}
    </g>}
    {!plan && !bedroom && !empty && <>
      {/* Living room */}
      {block(sofaX,sofaY,.1*u,2.5*u,.91*u,.24*u,on?"#828571":"#435559")}
      {block(sofaX,sofaY,.34*u,2.5*u,.22*u,.54*u,on?"#c2b596":"#607373")}
      {seq(3).map(i=><g key={i}>
        {block(sofaX+(.196+.71*i)*u,sofaY+.245*u,.34*u,.69*u,.645*u,.143*u,on?"#e1cba4":"#758585")}
        {block(sofaX+(.196+.71*i)*u,sofaY+.222*u,.49*u,.69*u,.155*u,.407*u,on?"#d3c4a6":"#5d7274",.17)}
      </g>)}
      {[0,2.31].map(t=><g key={t}>{block(sofaX+t*u,sofaY,.32*u,.19*u,.92*u,.32*u,on?"#b4a98c":"#596c6c")}</g>)}
      {[0,1].map(i=><g key={i}>{block(sofaX+(.28+i*1.55)*u,sofaY+.405*u,.484*u,.365*u,.155*u,.31*u,i?"#396965":on?"#c68245":"#795940",.19)}</g>)}
      {/* Ceramic planter and tapered leaves */}
      <g transform={"translate("+P(w-.44*u,.57*u,.43*u).join(" ")+") scale("+scale*u+")"}>
        <path d="M-.21 0L-.15 .36Q0 .44 .15 .36L.21 0Z" fill="#a69574" stroke="#e9dec5" strokeWidth=".01"/>
        <ellipse rx=".21" ry=".085" fill="#263b37" stroke="#f4daa6" strokeWidth=".014"/>
        {seq(9).map(i=><path key={i} transform={"rotate("+(i*12-48)+") scale("+(.86-.13*(i%3))+")"} d="M0 0Q-.05 -.51 0 -.75Q-.205 -.93 .03 -1.17Q.21 -.9 0 -.75" fill={i%2?"#4b886e":"#27675a"} stroke="#9abd91" strokeWidth=".009"/>)}
      </g>
      {[-.43,.43].map(i=><g key={i}>{block(cx+i*u,cy-.185*u,0,.06*u,.37*u,.37*u,"#293836")}</g>)}
      {block(cx-.63*u,cy-.3*u,.37*u,1.26*u,.6*u,.075*u,on?"#c09059":"#705b4b")}
      {block(cx-.4*u,cy-.12*u,.445*u,.35*u,.25*u,.04*u,"#335655")}
      {block(cx-.37*u,cy-.11*u,.485*u,.31*u,.2*u,.027*u,"#d8c5a3")}
      <g transform={floor(.451*u)}><circle cx={cx+.3*u} cy={cy} r={.122*u} fill="#e3d9ba" stroke="#eeddbc" strokeWidth=".018"/></g>
    </>}
    {!plan && <>
      {line([0,d],[0,d,h],edge,.49,"4 5")}{line([w,0],[w,0,h],edge,.52)}
      {line([0,d,h],[w,d,h],edge,.47,"5 5")}{line([w,d,h],[w,0,h],edge,.47,"5 5")}
      {line([w,d],[w,d,h],edge,.26,"4 6")}
    </>}
    {on && (plan||cones) && <g transform={floor()} clipPath={url("surface")}>
      {lights.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={radius} fill="none" stroke={gold} strokeOpacity={(plan?.95:.6)*guideOpacity}
        strokeDasharray=".046 .044" strokeWidth={1.45/scale}/>)}
    </g>}
    {lights.map(([x,y],i)=>{
      const [X,Y]=P(x,y,h),[,bottom]=P(x,y),R=radius*scale;
      const r=Math.max(6,.105*scale);
      return <g key={i}>
        {on && !plan && cones && <g clipPath={url("room")} opacity={guideOpacity}>
          {[1,.66,.36].map((f,n)=><path key={n} d={"M"+(X-r*.58)+" "+Y+" L"+(X-R*f)+" "+bottom+" Q"+X+" "+(bottom+R*j*f)+" "+(X+R*f)+" "+bottom+" L"+(X+r*.58)+" "+Y+"Z"}
            fill={url("beam")} opacity={n===0?.63:.28}/>)}
          {[-1,1].map(a=><path key={a} d={"M"+X+" "+Y+"L"+(X+a*R)+" "+bottom} stroke={gold} strokeOpacity=".3" strokeWidth=".96"/>)}
        </g>}
        {on && <circle cx={X} cy={Y} r={r*3.8} fill={url("pool")} opacity=".63"/>}
        <ellipse cx={X} cy={Y-2} rx={r*1.22} ry={r*j} stroke="#cde2db" fill="#395455"/>
        <ellipse cx={X} cy={Y} rx={r*1.24} ry={r*j} stroke="#a5b3a7" fill="#efedda"/>
        <ellipse cx={X} cy={Y+1} rx={r} ry={r*j*.86} stroke={on?gold:ink} fill={on?"#fffee3":"#556365"}/>
      </g>;
    })}
    {label([0,d],[w,d],w,-16*s,25)}
    {label([w,d],[w,0],d,24*c,plan?0:24*s)}
    {!plan && label([w,0,h],[w,0],h,22,0)}
  </svg>;
}
