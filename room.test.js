import test from "node:test";
import assert from "node:assert/strict";
import {roomInputs,initialRoom,layoutLights,beamDiameter,roomRequest,quantityFor,updateRoom,brightnessPresets} from "./src/room.js";
import {prepareTurn} from "./src/thread.js";
import {decodeProgram} from "./src/program.js";
import {responseScope} from "./src/generation.js";
import {sampleFor,unsupportedModel} from "./src/contract.js";
import {requestContext} from "./src/conversation.js";
import {focusReply} from "./src/focus.js";

const program=view=>decodeProgram('root = Workspace([RoomPreview("'+view+'")])');
test("only typed views accepted, duplicate rooms and invented outputs rejected",()=>{
  for(const view of ["current","scene","plan"])assert.ok(program(view));
  assert.equal(program("300 lux"),null);
  assert.equal(decodeProgram('root = Workspace([RoomPreview("scene"),RoomPreview("plan")])'),null);
  assert.equal(decodeProgram('root = Workspace([RoomPreview("plan",500)])'),null);
  assert.ok(decodeProgram('root = Workspace([room])\nroom = RoomPreview("plan")',true));
});
test("sketch and cutout intents stay distinct",()=>{
  const q="Show how 4 Wipro downlights spread light in a 4.8 × 3.6 m room in 3D.";
  assert.ok(responseScope(q).accept(program("scene")));
  assert.equal(responseScope(q).accept(decodeProgram('root = Workspace([Diagram("wipro")])')),false);
  assert.equal(roomRequest("Only show the cutout sketches now.",true),false);
  assert.match(sampleFor(q),/RoomPreview/);
  assert.match(sampleFor("Only show the cutout sketches now."),/Diagram/);
});
test("room measurements accept common units without weakening unknown product checks",()=>{
  const q="Sketch my 12x10ft living room, 9 ft ceiling, 6 Philips downlights, 36 degree beam.";
  assert.equal(unsupportedModel(q),false);
  assert.deepEqual(roomInputs(q),{room:{...initialRoom,width:3.66,depth:3.05,height:2.74,count:6,angle:36,brand:"philips"},invalid:[]});
  assert.equal(unsupportedModel("Draw a 3D room with 4m x 5m and 3 lights"),false);
  assert.equal(unsupportedModel("Show Wipro X123 in my 4x5m living room"),true);
  assert.deepEqual(roomInputs("101 lights in a 22 x 3 m room, 179°").invalid.sort(),["angle","count","width"]);
});
test("beam intersections scale with height and angle, fixtures remain inside the room",()=>{
  assert.ok(Math.abs(beamDiameter({height:2.5,angle:90})-5)<1e-8);
  for(const width of [2,4.8,10])for(const count of Array.from({length:12},(_,i)=>i+1)){
    const lights=layoutLights({...initialRoom,width,count});
    assert.equal(lights.length,count);
    assert.equal(new Set(lights.map(String)).size,count);
    for(const [x,y] of lights)assert.ok(x>0&&x<width&&y>0&&y<initialRoom.depth);
  }
});
test("follow-ups keep edited dimensions and propagate fixture count to the energy tool",()=>{
  const one=prepareTurn([],"Draw a 3D room with 3 lights, 4 x 5 m",1).reply(program("scene"));
  one.room.angle=72;
  const two=prepareTurn([one],"Try six lights",2).reply(program("current"));
  assert.equal(one.room.count,3);
  assert.deepEqual(two.room,{...one.room,count:6});
  const next=prepareTurn([one,two],"What does that cost in electricity?",3);
  assert.equal(requestContext(next.context).calculator.lights,"6");
  assert.equal(next.cutoutMm,null);
});
test("bedroom preview retains its type, edited size and chosen fixture through follow-ups",()=>{
  const q="Preview my bedroom, 12x10x9ft with four Philips downlights";
  assert.equal(unsupportedModel(q),false);
  const scene=decodeProgram('root = Workspace([RoomPreview("scene", "bedroom")])');
  assert.ok(responseScope(q).accept(scene));
  assert.equal(decodeProgram('root = Workspace([RoomPreview("scene", "arbitrary")])'),null);
  const one=prepareTurn([],q,1).reply(scene);
  assert.deepEqual(one.room,{...initialRoom,type:"bedroom",width:3.66,depth:3.05,height:2.74,brand:"philips"});
  one.room.depth=3.5;
  const two=prepareTurn([one],"Try six lights in plan view",2).reply(program("plan"));
  assert.deepEqual(two.room,{...one.room,view:"plan",count:6});
  const next=prepareTurn([one,two],"Now a living room",3).reply(program("current"));
  assert.equal(next.room.type,"living");
  assert.equal(two.room.type,"bedroom");
});
test("a missing unit triggers clarification, including for compact measurements",()=>{
  const q="Preview my bedroom 12x10 with 9 ft ceiling";
  const result=prepareTurn([],q,1).reply(decodeProgram(sampleFor(q)));
  assert.deepEqual(result.room.unscaled,["12","10"]);
  assert.equal(result.room.height,2.74);
  const {room}=roomInputs("ft",result.room);
  assert.deepEqual(room,{...initialRoom,type:"bedroom",width:3.66,depth:3.05,height:2.74,auto:true,count:3});
  assert.equal(roomInputs("3.5m by 4m bedroom").room.depth,4);
  assert.equal(roomInputs("My kitchen, 4 by 5 metres").room.type,"empty");
  assert.equal(roomRequest("What is the electricity cost in my bedroom?",true),false);
});
test("living room defaults to ambient lighting and preserves explicit targets across brand changes",()=>{
  const q="How many Wipro lights for a 30x32 feet living room?";
  const {room}=roomInputs(q);
  assert.equal(room.target,150);
  assert.equal(room.count,21);
  assert.equal(updateRoom(room,{target:brightnessPresets.Soft}).count,14);
  const bright=updateRoom(room,{target:brightnessPresets.Bright});
  assert.equal(bright.count,41);
  assert.deepEqual(roomInputs(q+" 300 lux").room,bright);
  assert.equal(roomInputs("Philips",bright).room.count,47);
  assert.equal(roomInputs("Philips",room).room.count,24);
  assert.equal(roomInputs("SERO",room).room.count,20);
  assert.equal(roomInputs("125 lux",room).room.count,18);
});
test("quantity uses catalogue output for the same target and recalculates when brand or area changes",()=>{
  const q="How many lights do I need for a 12 x 10 ft bedroom at 300 lux?";
  const {room}=roomInputs(q);
  assert.deepEqual(["wipro","philips","sero"].map(b=>quantityFor(room,b).count),[6,6,5]);
  const changed=updateRoom(room,{brand:"sero"});
  assert.equal(changed.count,5);
  assert.equal(updateRoom(changed,{width:5,depth:4}).count,9);
  assert.equal(updateRoom(changed,{target:150}).count,3);
  assert.equal(updateRoom(changed,{height:4,angle:65}).count,5);
  assert.equal(quantityFor({...room,width:4,depth:2.4},"philips").count,5);
  assert.equal(quantityFor({...room,width:4,depth:2.41},"philips").count,6);
});
test("missing, ambiguous and unsupported sizes or targets never yield invented counts",()=>{
  const q="How many lights do I need?";
  assert.ok(roomRequest(q));
  assert.equal(roomRequest("How many watts does a Wipro light use?"),false);
  const pending=prepareTurn([],q,1).reply(decodeProgram(sampleFor(q)));
  assert.equal(pending.room.count,null);
  assert.equal(roomInputs("12x10",pending.room).room.count,null);
  assert.equal(roomInputs("15 x 4 m",pending.room).room.count,null);
  assert.equal(roomInputs("4 x 4 m at 550 lux",pending.room).room.count,null);
  assert.equal(roomInputs("10 x 10 m at 500lux, Philips",pending.room).room.count,87);
  assert.equal(unsupportedModel("200lx"),false);
});
test("follow-up questions and explicit counts override Auto without desynchronising cost",()=>{
  const turns=[];
  function ask(text){
    const answer=prepareTurn(turns,text,turns.length+1).reply(decodeProgram(sampleFor(text,null,[],false,turns.length>0)));
    turns.push(answer);
    return answer;
  }
  assert.equal(ask("How many lights do I need?").room.count,null);
  assert.equal(ask("12x10 ft bedroom at 300 lux").room.count,6);
  assert.equal(ask("What about SERO?").room.count,5);
  assert.equal(ask("Try four lights").room.auto,false);
  assert.equal(ask("Philips").room.count,4);
  assert.equal(ask("Auto").room.count,6);
  assert.equal(ask("150 lux").room.count,3);
  const next=prepareTurn(turns,"Monthly electricity cost?",8);
  assert.equal(requestContext(next.context).calculator.lights,"3");
});
test("the room form asks for dimensions only once and keeps the other requested tools",()=>{
  const nodes=["RoomPreview","FollowUp","Choice","EnergyEstimate"].map(typeName=>({typeName,props:{}}));
  const result=focusReply(nodes);
  assert.deepEqual(result.primary,[nodes[0]]);
  assert.deepEqual(result.details.map(d=>d.key),["costs"]);
  assert.equal(roomInputs("How many 11W lights for 4x3 m?").room.brand,"philips");
});
