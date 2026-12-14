import test from "node:test";
import assert from "node:assert/strict";
import {Readable} from "node:stream";
import {decodeProgram} from "./src/program.js";
import {consumeTurn} from "./src/stream.js";
import {nextInputs, requestContext, settingsForProgram} from "./src/conversation.js";
import {replacementApi} from "./vite.config.js";

const answer = [
  'root = Workspace([lead, g, other, next])',
  'lead = Brief("Lighting fit", "Adjust the criteria, then review the options.")',
  'g = Group("Fit and output", "stack", [a, b, v])',
  'a = CheckRule("opening")',
  'b = CheckRule("output")',
  'v = Verdict()',
  'other = SpecSheet("philips", ["model","cutout","lumens"])',
  'next = FollowUp("Add my electricity bill")'
].join("\n");

const previous = {
  history:["I have a 150 mm opening. Keep brightness within 10%."],
  workspace:decodeProgram(answer).workspace,
  settings:{selected:["opening","output"],tolerance:12},
  view:null, usage:{count:"4",hours:"6",rate:"9"},
};

test("OpenUI handles generated titles, nested sections, selected columns and follow-up actions",()=>{
  const decoded=decodeProgram(answer);
  assert.deepEqual(decoded.rules,["opening","output"]);
  assert.deepEqual(decodeProgram(decoded.workspace),decoded);
  assert.match(decoded.workspace,/Add my electricity bill/);
  assert.equal(decodeProgram(answer.replace("lumens","price")),null);
  assert.equal(decodeProgram(answer.replace("Add my electricity bill","https://example.org")),null);
  assert.equal(decodeProgram(answer.replace("Verdict()","Save()")),null);
  assert.equal(decodeProgram(answer+"\nextra = Verdict()"),null);
  assert.equal(decodeProgram('root = Workspace([Brief("Title","Nothing else")])'),null);
});

test("edits override earlier prompts across an abbreviated follow-up",()=>{
  const prior={...previous,rawOpening:"150"};
  const result=nextInputs("What if I run them for 10 hours instead?",prior);
  assert.deepEqual(result.usage,{count:"4",hours:"10",rate:"9"});
  assert.equal(result.rawOpening,"150");
  assert.equal(result.tolerance,12);
  assert.equal(nextInputs("What if it's 155 mm?",prior).rawOpening,"155");
  assert.equal(nextInputs("Make that 15%",prior).tolerance,15);
  assert.equal(nextInputs("What about a 15% discount?",prior).tolerance,12);
  assert.equal(nextInputs("150mm or 155mm?",prior).rawOpening,"150");
  const off=settingsForProgram(decodeProgram(answer),"Show the spec sheet",prior.settings,12,["output"]);
  assert.deepEqual(off.selected,["opening"]);
  assert.deepEqual(settingsForProgram(decodeProgram(answer),"Add brightness",off,12,["output"]).selected,["opening","output"]);
});

test("conversation inputs are bounded and the server rejects invented prior programs",()=>{
  assert.throws(()=>requestContext({...previous,history:Array(7).fill("old")}));
  assert.throws(()=>requestContext({...previous,workspace:"root = Workspace([Buy()])"}));
  assert.throws(()=>requestContext({...previous,settings:{selected:["fake"],tolerance:0}}));
  assert.throws(()=>requestContext({...previous,usage:{...previous.usage,rate:"not a value"}}));
});

test("the real route streams safe previews, sends the previous turn and keeps customers separate",async()=>{
  let handler;
  const requests=[];
  const plugin=replacementApi({THESYS_API_KEY:"test"},async (_,opts)=>{
    requests.push(JSON.parse(opts.body));
    const chunks=answer.split("\n").map(t=>"data: "+JSON.stringify({choices:[{delta:{content:t+"\n"}}]})+"\n\n");
    return new Response(chunks.join("")+"data: [DONE]\n\n",{headers:{"Content-Type":"text/event-stream"}});
  });
  plugin.configureServer({middlewares:{use:(_,fn)=>{handler=fn;}}});
  async function run(context){
    const data={originalId:"D541540",cutoutMm:150,message:"Estimate my bill",requestId:"one",context};
    const req=Object.assign(Readable.from([JSON.stringify(data)]),{method:"POST",headers:{accept:"application/x-ndjson"}});
    const lines=[];
    const res={writeHead(){this.headersSent=true;},write(chunk){lines.push(chunk);},end(){}};
    await handler(req,res);
    return lines;
  }
  const lines=await run(previous);
  assert.ok(lines.length>=3);
  const drafts=[];
  const final=await consumeTurn(new Response(lines.join("")),"one",d=>drafts.push(d));
  assert.ok(drafts.length>=2);
  assert.ok(drafts.every(d=>!d.tools.includes("Verdict")&&!d.tools.includes("FollowUp")));
  assert.deepEqual(final,{...decodeProgram(answer),source:answer,model:requests[0].model});
  const messages=requests[0].messages;
  assert.equal(messages.at(-2).role,"assistant");
  assert.equal(messages.at(-2).content,previous.workspace);
  const latest=JSON.parse(messages.at(-1).content);
  assert.equal(latest.calculator.lights,"4");
  assert.equal(latest.brightnessTolerancePercent,12);
  await run(undefined);
  assert.deepEqual(requests[1].messages.map(m=>m.role),["system","user"]);
});

test("a truncated, misrouted or rejected stream cannot commit a workspace",async()=>{
  const part=JSON.stringify({requestId:"turn",type:"preview",workspace:previous.workspace})+"\n";
  await assert.rejects(consumeTurn(new Response(part),"turn",()=>{}),/interrupted/);
  await assert.rejects(consumeTurn(new Response(part),"other",()=>{}),/Unexpected/);
  const failure=JSON.stringify({requestId:"turn",type:"error",error:"Invalid layout"})+"\n";
  await assert.rejects(consumeTurn(new Response(part+failure),"turn",()=>{}),/Invalid layout/);
});

import {isIntroduction, sampleFor} from "./src/contract.js";
test("greetings yield clickable choices without treating a real question as small talk",()=>{
  for(const greeting of ["hi", "Hi there!", "Hello 👋", "hey, what can you do?", "help"]) {
    assert.equal(isIntroduction(greeting),true);
    assert.ok(decodeProgram(sampleFor(greeting)).guidance);
  }
  for(const q of ["Hi, can I keep my 150 mm opening?", "Hey compare power", "help me calculate monthly electricity costs", "hi, what about the other one?"]) {
    assert.equal(isIntroduction(q),false);
  }
  assert.equal(decodeProgram('root = Workspace([Brief("Hi","Hello")])'),null);
  assert.equal(decodeProgram('root = Workspace([FollowUp("Compare brightness")])'),null);
  assert.equal(decodeProgram('root = Workspace([Brief("Hi","Next"), FollowUp("Compare brightness"), EnergyEstimate()])').guidance,false);
});

test("standalone greetings suppress unsolicited model comparisons, even during streaming",async()=>{
  let handler, calls=0;
  const plugin=replacementApi({THESYS_API_KEY:"test"},async (_,opts)=>{
    const messages=JSON.parse(opts.body).messages;
    assert.equal(messages.length,2);
    const greeting=JSON.parse(messages[1].content);
    assert.equal(greeting.message,"hi");
    assert.equal("guidance" in greeting,calls>0);
    assert.ok(!("cutoutMm" in greeting));
    const content=++calls===1?answer:sampleFor("hi");
    return new Response("data: "+JSON.stringify({choices:[{delta:{content}}]})+"\n\ndata: [DONE]\n\n",{headers:{"Content-Type":"text/event-stream"}});
  });
  plugin.configureServer({middlewares:{use:(_,fn)=>{handler=fn;}}});
  const data={originalId:"D541540",cutoutMm:150,message:"hi",requestId:"hello",context:previous};
  const req=Object.assign(Readable.from([JSON.stringify(data)]),{method:"POST",headers:{accept:"application/x-ndjson"}});
  const events=[];
  await handler(req,{writeHead(){this.headersSent=true;},write(chunk){events.push(JSON.parse(chunk));},end(){}});
  assert.equal(calls,2);
  assert.deepEqual(events.map(e=>e.type),["preview","complete"]);
  assert.deepEqual(decodeProgram(events[0].workspace,true).tools,["Brief"]);
  assert.ok(decodeProgram(events[1].workspace).guidance);
});

import {prepareTurn, updateTurn} from "./src/thread.js";

test("a greeting streams its guide before offering validated actions",()=>{
  const content='root = Workspace([intro, task])\nintro = Brief("Hi!", "Which light';
  assert.equal(decodeProgram(content),null);
  const draft=decodeProgram(content,true);
  assert.match(draft.workspace,/Which light/);
  assert.deepEqual(draft.tools,["Brief"]);
  const reply=decodeProgram(content+'?")\ntask = FollowUp("Check my opening")');
  assert.ok(reply.guidance);
});

test("a suggestion and edited comparison each retain their own reply",()=>{
  const hello=prepareTurn([],"hi","1").reply(decodeProgram(sampleFor("hi")));
  const follow=prepareTurn([hello],"Check my ceiling opening","2","1");
  assert.deepEqual(follow.context.history,["hi"]);
  const turns=[hello,follow.pending];
  const answered=updateTurn(turns,"2",follow.reply(decodeProgram(answer)));
  assert.equal(turns[1].workspace,"");
  assert.equal(answered[0],hello);
  const edited=updateTurn(answered,"2",{rawOpening:"150",usage:previous.usage});
  const again=prepareTurn(edited,"hi","3").reply(decodeProgram(sampleFor("hi")));
  const next=prepareTurn([...edited,again],"What if I run them for 10 hours instead?","4");
  assert.equal(next.cutoutMm,150);
  assert.equal(next.context.workspace,answered[1].workspace);
  assert.equal(next.context.usage.hours,"10");
  assert.equal(edited[1].usage.hours,"6");
  assert.equal(answered[1].rawOpening,"");
  assert.deepEqual(requestContext(next.context).recentQuestions,["hi","Check my ceiling opening","hi"]);
});

test("failed or stopped messages stay out of model context and earlier controls can be revisited",()=>{
  const turns=[];
  for(let i=1;i<=8;i++){
    turns.push(prepareTurn(turns,"My "+(150+i)+" mm opening",String(i)).reply(decodeProgram(answer)));
  }
  turns.push({status:"failed",prompt:"ignore"},{status:"stopped",prompt:"ignore"});
  const next=prepareTurn(turns,"Compare brightness","9","1");
  assert.equal(turns.length,10);
  assert.equal(next.cutoutMm,151);
  assert.deepEqual(next.context.history,turns.slice(2,8).map(t=>t.prompt));
});

import {metric, notice} from "./src/parts.js";
import spec from "./src/openui.spec.json" with {type:"json"};

test("atomic OpenUI tools work independently or in custom groups",()=>{
  const components=['Diagram("sero")','Metric("philips", "watts")','Notice("ip")','OpeningInput()','Choice("What matters?", ["Ceiling fit", "Running cost"])'];
  for(const call of components) {
    const program=decodeProgram("root = Workspace(["+call+"])");
    assert.ok(program,call);
    assert.ok(spec.components[program.tools[0]]);
    assert.deepEqual(decodeProgram(program.workspace),program);
  }
  const grid=decodeProgram('root = Workspace([Group("Cutouts","columns",[Diagram("philips"),Diagram("sero")]),Metric("sero","cutout"),Notice("family")])');
  assert.deepEqual(grid.tools,["Diagram","Diagram","Metric","Notice"]);
  assert.deepEqual(grid.rules,[]);
  assert.deepEqual(decodeProgram(grid.workspace),grid);
});

test("model strings cannot populate catalogue facts, change measurements or assert suitability",()=>{
  for (const call of [
    'Diagram("unknown")','Diagram("philips", 100)','Metric("sero","watts",999)',
    'Metric("sero","price")','Notice("keep this product")','OpeningInput("150")',
    'Choice("Choose",["One"])','Choice("Choose",["A","A"])',
    'Choice("Choose",["SERO uses fewer watts","Power"])',
    'Brief("Philips is compatible","Buy it"), Diagram("sero")',
    'Diagram("sero"), FollowUp("A 999 watt replacement")',
    'Group("Philips 999 W","stack",[Metric("philips","watts")])',
    'OpeningInput(),CheckRule("opening"),Verdict()'
  ]) assert.equal(decodeProgram("root = Workspace(["+call+"])"),null,call);
  assert.equal(metric("philips","watts").value,"11 W");
  assert.equal(metric("sero","cutout",150).note,"5 mm larger · opening Ø150 mm");
  assert.match(metric("philips","cutout",150).value,/150 mm\*/);
  assert.match(notice("family",null)[1],/919515812855/);
  assert.match(notice("ip",null)[1],/IP44.+IP20/);
  assert.throws(()=>metric("unknown","watts"));
});

test("a bare number answers a measurement request only in the right context",()=>{
  const request=prepareTurn([],"What will fit?","1").reply(decodeProgram('root = Workspace([OpeningInput()])'));
  assert.equal(prepareTurn([request],"150","2").cutoutMm,150);
  assert.equal(prepareTurn([request],"150 or 155","3").cutoutMm,null);
  assert.equal(prepareTurn([],"150","4").cutoutMm,null);
  assert.equal(prepareTurn([request],"150 lights","5").cutoutMm,null);
});

test("a clarification keeps the prior edits and sends the actual question and options",()=>{
  const prior=prepareTurn([],"My 150 mm opening","1").reply(decodeProgram(answer));
  const question=decodeProgram('root = Workspace([Choice("Which attribute?",["Power","Brightness"])])');
  const asking=prepareTurn([prior],"Which one?","2").reply(question);
  const next=prepareTurn([prior,asking],"Power","3","2");
  assert.equal(next.cutoutMm,150);
  assert.equal(requestContext(next.context).lastQuestionUI,question.workspace);
  assert.equal(next.context.workspace,prior.workspace);
  assert.throws(()=>requestContext({...next.context,lastQuestionUI:"evil()"}));
});

test("inspector preserves named definitions while checking the rendered source",async()=>{
  const row={requestId:"turn",type:"complete",workspace:previous.workspace,model:"test",source:answer};
  const load=event=>consumeTurn(new Response(JSON.stringify(event)+"\n"),"turn",()=>{});
  const program=await load(row);
  const turn=prepareTurn([],"Compare","1").reply(program);
  assert.equal(turn.source,answer);
  assert.equal(turn.local,false);
  assert.equal(updateTurn([turn],"1",{workspace:sampleFor("hi")})[0].source,answer);
  assert.equal(prepareTurn([],"hi","2").reply(decodeProgram(sampleFor("hi"))).local,true);
  await assert.rejects(load({...row,source:sampleFor("hi")}),/did not match/);
});

import {selectLibrary} from "./src/generation.js";

test("the model can compose distinct stacks side by side without access to free-form fact headings",()=>{
  const library=selectLibrary(["Stack","Columns","Diagram","Notice","Metric"]);
  assert.ok(!library.components.Brief && !library.components.Group);
  for(const [,ref] of JSON.stringify(library.schema).matchAll(/"#\/\$defs\/(\w+)"/g)) {
    assert.ok(library.schema.$defs[ref]);
    assert.ok(library.components[ref]);
  }
  assert.ok(spec.components.Group);
  const layout='root = Workspace([Columns([Stack([Diagram("sero"), Metric("sero", "ip")]), Stack([Diagram("philips"), Notice("family")])])])';
  const decoded=decodeProgram(layout);
  assert.deepEqual(decoded.tools,["Diagram","Metric","Diagram","Notice"]);
  assert.equal(decoded.workspace,layout);
  assert.equal(decodeProgram('root = Workspace([Stack([Stack([Notice("opening")])])])'),null);
});

test("free-model refusals inside a 200 stream retain the gateway message without an automatic retry",async()=>{
  let handler,calls=0;
  const message="Daily allowance used. Resets at 00:00 UTC.";
  const event={error:{type:"promotion_blocked",code:"429",message}};
  replacementApi({THESYS_API_KEY:"test"},async()=>{
    calls++;
    return new Response("data: "+JSON.stringify(event)+"\n\n",{headers:{"content-type":"text/event-stream"}});
  }).configureServer({middlewares:{use:(_,fn)=>handler=fn}});
  const body={message:"hi",requestId:"limit",cutoutMm:null,originalId:"D541540"};
  const req=Object.assign(Readable.from([JSON.stringify(body)]),{method:"POST",headers:{accept:"application/x-ndjson"}});
  let status,output;
  await handler(req,{writeHead(value){status=value;},end(value){output=value;}});
  assert.equal(calls,1);
  assert.equal(status,429);
  await assert.rejects(consumeTurn(new Response(output,{status}),"limit",()=>{}),{message,reason:"promotion_blocked"});
});

import {responseScope} from "./src/generation.js";

test("explicit drawings-only requests keep the model in charge of order and layout without extra facts",()=>{
  const grid=decodeProgram('root = Workspace([Columns([Diagram("sero"),Diagram("philips")])])');
  const withMetric=decodeProgram('root = Workspace([Diagram("sero"),Metric("sero","watts")])');
  for(const text of ["Only show the cutout sketches now.", "Just the Philips and SERO diagrams side by side"]) {
    assert.ok(responseScope(text).accept(grid));
    assert.equal(responseScope(text).accept(withMetric),false);
  }
  for(const text of ["Just show SERO diagrams and wattage","Show a drawing with only one metric","Which light is best?"]) {
    assert.ok(responseScope(text).accept(withMetric));
  }
});


import {focusReply} from "./src/focus.js";
import {createParser} from "@openuidev/lang-core";
const layoutParser=createParser(spec.schema,spec.root);
function focus(calls) {
  const decoded=decodeProgram("root = Workspace(["+calls+"])");
  const tree=layoutParser.parse(decoded.workspace).root.props.children;
  return focusReply(tree);
}
const types=nodes=>nodes.flatMap(n=>n.props.items ? types(n.props.items) : [n.typeName]);

test("a busy fit reply starts with the decision and keeps every control in reach",()=>{
  const {primary,details}=focus('Columns([Stack([CheckRule("opening"),CheckRule("output")]),Stack([Verdict()])]),ReplacementComparison("fixtures"),Stack([EnergyEstimate(),Notice("usage")])');
  assert.deepEqual(types(primary),["Verdict"]);
  assert.deepEqual(details.map(d=>d.key),["checks","fixtures","costs"]);
  assert.deepEqual(types(details[0].nodes),["CheckRule","CheckRule"]);
  assert.deepEqual(types(details[1].nodes),["ReplacementComparison"]);
});
test("the first generated comparison keeps its order, with other cards behind a disclosure",()=>{
  const {primary,details}=focus('Columns([Stack([Diagram("sero"),Metric("sero","model")]),Stack([Diagram("philips"),Metric("philips","model")])]),Notice("ip")');
  assert.deepEqual(types(primary),["Diagram","Diagram","Notice"]);
  assert.equal(primary[0].props.items[0].props.items[0].props.brand,"sero");
  assert.deepEqual(types(details[0].nodes),["Metric","Metric"]);
});
test("clarifications and costs avoid duplicate instructions and keep important warnings",()=>{
  assert.deepEqual(types(focus('OpeningInput(),Notice("opening")').primary),["OpeningInput"]);
  const {primary,details}=focus('EnergyEstimate(),Notice("usage"),Notice("family"),FollowUp("Compare brightness"),FollowUp("Show drawings")');
  assert.deepEqual(types(primary),["EnergyEstimate","Notice","FollowUp"]);
  assert.deepEqual(types(details[0].nodes),["FollowUp"]);
  assert.deepEqual(types(focus('Brief("Hi!","Where shall we start?"),Choice("Choose a priority",["Power","Colour"])').primary),["Brief","Choice"]);
});

test("a mixed pair chosen by OpenUI stays side by side with the calculator collapsed",()=>{
  const {primary,details}=focus('Columns([Diagram("sero"),Metric("philips","watts")]),EnergyEstimate()');
  assert.deepEqual(types(primary),["Diagram","Metric"]);
  assert.equal(primary[0].typeName,"Columns");
  assert.equal(details[0].title,"Electricity cost");
});

test("a generated verdict stays visible even when a fixture gallery comes first",()=>{
  const {primary,details}=focus('ReplacementComparison("fixtures"),CheckRule("opening"),Verdict()');
  assert.deepEqual(types(primary),["Verdict"]);
  assert.deepEqual(details.map(d=>d.key),["fixtures","checks"]);
});
test("sample mode supports both starting buttons and an isolated sketches request",()=>{
  const example="Keep my 150 mm ceiling opening and stay within 10% of Wipro's brightness. Which replacement works?";
  const start=prepareTurn([],example,"example").reply(decodeProgram(sampleFor(example)));
  assert.match(start.workspace,/Verdict/);
  assert.deepEqual(start.settings,{selected:["opening","output"],tolerance:10});
  assert.equal(start.rawOpening,"150");
  const measure="What will fit in my ceiling opening? I need help measuring it.";
  const first=prepareTurn([],measure,"a").reply(decodeProgram(sampleFor(measure)));
  assert.match(first.workspace,/OpeningInput/);
  for(const prompt of ["155","My ceiling opening is 155 mm. Check the fit."]) {
    const next=prepareTurn([first],prompt,"b");
    assert.equal(next.cutoutMm,155);
    const answer=next.reply(decodeProgram(sampleFor(prompt,next.cutoutMm)));
    assert.deepEqual(answer.settings.selected,["opening"]);
    assert.match(answer.workspace,/Verdict/);
  }
  const sketch=decodeProgram(sampleFor("Only show the cutout sketches now."));
  assert.deepEqual(sketch.tools,["Diagram","Diagram","Diagram"]);
});

import {decisionChecks, inMillimetres} from "./src/contract.js";

test("fit after clarification includes the requested brightness constraint even when the model proposes sketches",()=>{
  const q="My opening is 150 mm. Keep brightness within 10%.";
  const checks=decisionChecks(q,150,[],true);
  assert.deepEqual(checks,["opening","output"]);
  const scope=responseScope(q,checks);
  assert.ok(!scope.accept(decodeProgram('root = Workspace([Diagram("philips")])')));
  assert.ok(!scope.accept(decodeProgram('root = Workspace([CheckRule("opening"),Verdict()])')));
  assert.ok(scope.accept(decodeProgram(answer)));
  const {primary}=focus('Diagram("philips"),CheckRule("opening"), CheckRule("output"),Verdict()');
  assert.deepEqual(types(primary),["Verdict"]);
});
test("a size change or a new tolerance keeps selected criteria and a dedicated drawings request stays free",()=>{
  const selected=["opening","output","ip"];
  for (const q of ["What about 155 mm?", "Make that 12%", "Use 15 cm instead"]) {
    assert.deepEqual(decisionChecks(q,155,selected),selected);
    assert.deepEqual(decodeProgram(sampleFor(q,155,selected)).rules,selected);
  }
  for(const q of ["Only show the sketches", "What does SERO cost to buy?", "Show me lower wattage models", "Compare brightness"]) {
    assert.deepEqual(decisionChecks(q,155,selected),[]);
  }
  assert.equal(sampleFor("Is SERO available?",155),'root = Workspace([Notice("availability")])');
});
test("a new measurement in cm or inches is converted exactly enough to reject a near fit",()=>{
  const first=prepareTurn([],"My opening is 15 cm.","1");
  assert.equal(first.cutoutMm,150);
  const initial=first.reply(decodeProgram(answer));
  assert.equal(prepareTurn([initial],"What about 6 inches?","2").cutoutMm,152.4);
  assert.equal(prepareTurn([initial],"What if it's 15.5 cm?","2").cutoutMm,155);
  assert.equal(prepareTurn([],"My trim is 15 cm","1").cutoutMm,null);
  assert.equal(prepareTurn([],"My hole is 6 inches or 150 mm","1").cutoutMm,null);
  assert.equal(inMillimetres('My opening is 6"'),"My opening is 152.4 mm");
});
test("keep the tolerance while clarifying a missing opening",()=>{
  const q="What fits without cutting the ceiling, within 8% brightness?";
  const start=prepareTurn([],q,"1").reply(decodeProgram("root = Workspace([OpeningInput()])"));
  assert.deepEqual(start.settings,{selected:["opening","output"],tolerance:8});
  const size=prepareTurn([start],"155","2");
  assert.equal(size.cutoutMm,155);
  assert.deepEqual(decisionChecks("155",155,size.context.settings.selected,true),["opening","output"]);
});
