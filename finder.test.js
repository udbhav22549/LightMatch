import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { candidates, original, fit, parseOpening, readShortlist } from "./src/catalog.js";
import {
  compareExample, cutoutExample, outputExample, requirementsExample, validateWorkspace, sampleFor, explicitOpening, suggestedOpening, unsupportedModel,
} from "./src/contract.js";
import { decision, defaults, canSave, settingsFor, validSettings, sameSettings } from "./src/requirements.js";
import { replacementApi } from "./vite.config.js";

const [philips, sero] = candidates;

test("150 mm conflict, one-tap trade-off and 155 mm reversal", () => {
  const {rows, adjustable} = decision(150, defaults);
  assert.deepEqual(rows.map(r => r.failed), [["output"], ["opening"]]);
  assert.equal(adjustable.required, 12);
  assert.equal(canSave(philips, 150, {...defaults,tolerance:11}), false);
  assert.equal(canSave(philips, 150, {...defaults,tolerance:12}), true);
  assert.equal(canSave(sero, 150, defaults), false);
  assert.equal(canSave(sero, 155, defaults), true);
  assert.equal(canSave(philips, 155, {...defaults,tolerance:12}), false);
});

test("pending measurement never counts as meeting an opening constraint", () => {
  const pending = decision(null, defaults);
  assert.ok(pending.rows.every(r => r.pending && !r.qualifies));
  assert.match(pending.title, /measured opening/);
  assert.equal(pending.adjustable, undefined);
  assert.equal(canSave(philips, null, defaults), false);
});

test("changing priorities preserves the physical fit guard", () => {
  const colour = {selected:["colour"],tolerance:10};
  const power = {selected:["power"],tolerance:10};
  assert.ok(decision(150, colour).rows.every(r => r.qualifies));
  assert.deepEqual(decision(150, power).rows.map(r => r.qualifies), [true,false]);
  assert.equal(canSave(sero, 150, colour), false);
  assert.ok(decision(150, {...colour,selected:[]}).rows.every(r => !r.qualifies));
  const ip = {...colour, selected:["ip","output"]};
  const result = decision(155, ip);
  assert.equal(result.adjustable, undefined);
  assert.match(result.note, /IP20.*IP44/);
  assert.equal(canSave(sero, 155, ip), false);
});

test("all combinations of controls agree with the independent catalogue checks", () => {
  const keys = ["opening","colour","output","power","ip"];
  for (let mask=0;mask<32;mask++) for (const opening of [null,150,152.5,155]) {
    for (const tolerance of [0,4,5,10,11,12,100]) {
      const selected = keys.filter((_,i) => mask & (1<<i));
      const settings = {selected,tolerance};
      const result = decision(opening, settings);
      result.rows.forEach((row,i) => {
        const facts = [opening === [150,155][i],true,tolerance >= [12,5][i],i===0,false];
        const passes = selected.filter(key => facts[keys.indexOf(key)]).length;
        assert.equal(row.passed,passes);
        assert.equal(row.qualifies, selected.length>0 && passes === selected.length);
        assert.equal(canSave(row.product, opening, settings), facts[0] && passes === selected.length);
      });
    }
  }
});

test("selected priorities and thresholds are validated when restoring a snapshot", () => {
  assert.ok(validSettings(defaults));
  for (const selected of [["opening","opening"],["fake"],["constructor"],"power",null]) {
    assert.equal(validSettings({...defaults,selected}),false);
  }
  for (const tolerance of [101,-1,12.5,"10"]) assert.equal(validSettings({...defaults,tolerance}),false);
  assert.ok(sameSettings(defaults, {...defaults,selected:[...defaults.selected].reverse()}));
  assert.ok(!sameSettings(defaults, {...defaults,tolerance:15}));
});

test("demo and model layouts can present editable priorities without injecting measurements", async () => {
  assert.equal(sampleFor("Show my requirements and trade-offs"),requirementsExample);
  const query = "Keep the opening, match the colour and stay within 15% brightness";
  const workspace = validateWorkspace(sampleFor(query));
  assert.deepEqual(settingsFor(workspace, query, defaults), {...defaults,tolerance:15});
  assert.deepEqual(settingsFor(requirementsExample, "Compare options", defaults), defaults);
  assert.deepEqual(settingsFor(sampleFor("lower power and same IP rating"), "", defaults).selected, ["power","ip"]);
  assert.equal(settingsFor(workspace, "15.5% brightness", defaults).tolerance,10);
  const combined = 'root = Workspace([CustomerRequirements("opening+output"), LightOutput(), ReplacementComparison("cutouts")])';
  assert.equal((await post({...body,message:query}, combined)).response.workspace,combined);
  for (const invalid of ["opening+opening","output+500","ip+cost","current+colour",""]) {
    assert.equal(validateWorkspace(requirementsExample.replace("current", invalid)),null);
  }
  assert.equal(validateWorkspace(requirementsExample.replace("ReplacementComparison", "CutoutCheck(),ReplacementComparison")),null);
});

test("only the nominal diameter matches, and the change is in diameter", () => {
  assert.equal(fit(philips, 150).kind, "match");
  assert.equal(fit(sero, 150).label, "5 mm larger");
  assert.equal(fit(philips, 155).label, "5 mm smaller");
  assert.equal(fit(sero, 155).kind, "match");
  assert.equal(fit(philips, 150.00000001).label, "0.00000001 mm smaller");
  assert.equal(fit(sero, 154.5).label, "0.5 mm larger");
  assert.ok(candidates.every(p => fit(p, original.trim).kind === "different"));
});

test("blank, invalid or missing measurements cannot match", () => {
  for (const value of ["", " ", "-5", "0", "1e2", "150 mm", "150.2.1", "150.", "0000000000150", undefined]) {
    assert.equal(parseOpening(value), null);
    assert.equal(fit(sero, parseOpening(value)).kind, "unknown");
  }
  assert.equal(parseOpening(" 150.00 "), 150);
  assert.equal(fit({}, 150).kind, "unknown");
});

test("saved snapshot must still describe a known matching pair", () => {
  const saved = { version: 1, originalId: original.id, candidateId: philips.id, opening: 150 };
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let value = JSON.stringify(saved);
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => value } });
  try {
    assert.deepEqual(readShortlist(), saved);
    for (const invalid of [{opening:155}, {candidateId:"fake"}, {originalId:"bad"}, {version:0}]) {
      value = JSON.stringify({...saved, ...invalid});
      assert.equal(readShortlist(), null);
    }
    value = "malformed";
    assert.equal(readShortlist(), null);
  } finally {
    if (prior) Object.defineProperty(globalThis, "localStorage", prior);
    else delete globalThis.localStorage;
  }
});

test("unsupported original codes are rejected while follow-ups remain usable", () => {
  for (const q of ["Recommend a bulb", "Compare LED battens", "Replace Wipro D123456", "Replace X-345", "Wipro D 123456", "Replace Philips DN296B"]) {
    assert.equal(unsupportedModel(q), true);
  }
  for (const q of ["Wipro D541540 15W 4000K", "D-541540", "Wipro 150 mm opening", "Check 155mm", "Compare 3D views"]) {
    assert.equal(unsupportedModel(q), false);
  }
});

test("a stated opening survives a request to compare differences", () => {
  assert.equal(explicitOpening("Keep my 150 mm opening. Show the difference in size."), "150");
  assert.equal(explicitOpening("Compare my 150 mm opening and show the difference"), "150");
  assert.equal(explicitOpening("My cutout is Ø150.5 mm. Which uses less power?"), "150.5");
  for (const text of ["My hole is 5 mm larger", "Increase the opening by 5 mm", "150 mm or 155 mm opening", "My trim is 174 mm"]) {
    assert.equal(explicitOpening(text), null);
  }
});

test("size suggestions use a single explicit value in mm and exclude trim", () => {
  assert.equal(suggestedOpening("My opening is Ø150.5 mm"), "150.5");
  for (const q of ["150mm or 155 mm", "174 mm trim", "Wipro D541540", "15 cm", "-150 mm", "height 40mm"]) {
    assert.equal(suggestedOpening(q), null);
  }
});

test("offline cues can compose the same registered panels as live requests", () => {
  assert.equal(sampleFor("compare Wipro D541540"), compareExample);
  assert.equal(sampleFor("Can I reuse my existing ceiling opening?"), cutoutExample);
  assert.equal(sampleFor("which is brighter?"), outputExample);
  const both = sampleFor("check the hole and brightness");
  assert.match(both, /CutoutCheck.*LightOutput/);
  assert.equal(validateWorkspace(both), both);
  assert.equal(sampleFor("weather"), null);
});

test("only one comparison and unique, known optional tools can render", () => {
  assert.equal(validateWorkspace(' root=Workspace( [ ReplacementComparison( "fixtures" ) ] ) '), compareExample);
  for (const panels of ["", "Unknown()", "LightOutput()", 'ReplacementComparison("fake")',
    'ReplacementComparison("cutouts"), CutoutCheck(), CutoutCheck()',
    'ReplacementComparison("cutouts"), ReplacementComparison("fixtures")',
    'ReplacementComparison("fixtures"), SaveCandidate("bad")']) {
    assert.equal(validateWorkspace("root = Workspace([" + panels + "])"), null);
  }
  assert.equal(validateWorkspace(compareExample + " extra"), null);
});

const body = {requestId: "test", originalId: original.id, message: "Can I reuse the opening?", cutoutMm: null};
async function post(payload, completion, key = "test-only") {
  let handler, status, response;
  const plugin = replacementApi({THESYS_API_KEY: key}, async () => ({
    ok: true, json: async () => ({choices:[{message:{content:typeof completion === "function" ? completion() : completion}}]}),
  }));
  plugin.configureServer({middlewares: {use: (_, fn) => { handler = fn; }}});
  const req = Readable.from([JSON.stringify(payload)]);
  req.method = "POST";
  await handler(req, { writeHead(code) { status = code; }, end(data) { response = JSON.parse(data); } });
  return {status, response};
}

test("mocked server accepts valid model output and rejects malformed results", async () => {
  assert.deepEqual(await post(body, cutoutExample), {status: 200, response: {requestId:"test", workspace:cutoutExample}});
  assert.equal((await post(body, "Only use Philips")).status, 502);
  assert.equal((await post(body, compareExample, "")).status, 503);
  for (const change of [{message:"Replace Wipro D999999"}, {originalId:"D000"}, {cutoutMm:0}, {message:"x".repeat(501)}]) {
    assert.equal((await post({...body, ...change}, compareExample)).status, 400);
  }
});


import { lightingChecks } from "./src/lighting.js";
import { readLayout } from "./src/gateway.js";

test("a bulb comparison needs no ceiling dimensions", () => {
  const bulb = {brand:"A", watts:9, kelvin:3000, lumens:800, ip:"IP20"};
  const {checks} = lightingChecks(bulb, {...bulb,watts:8,lumens:750}, defaults);
  assert.equal(checks.power.pass, true);
  assert.equal(checks.output.pass, true);
  assert.equal("opening" in checks, false);
});

test("OpenUI stream resolves named components and rejects unused or incomplete data", async () => {
  const lang = 'root = Workspace([a, b])\na = CutoutCheck()\nb = ReplacementComparison("cutouts")';
  const event = content => 'data: ' + JSON.stringify({choices:[{delta:{content}}]}) + '\n\n';
  const stream = text => new Response(text,{headers:{"Content-Type":"text/event-stream"}});
  const data = event(lang.slice(0,15)) + event(lang.slice(15));
  assert.equal(validateWorkspace(await readLayout(stream(data + 'data: [DONE]\n\n'))),cutoutExample);
  assert.equal(await readLayout(stream(data)),null);
  assert.equal(validateWorkspace(lang + '\nx = LightOutput()'),null);
  assert.equal(validateWorkspace(lang.replace("CutoutCheck()", "BuyNow()")),null);
});

test("Gateway content envelope accepts only a complete, known OpenUI layout", () => {
  const envelope = ']]>openui:content?thesys=true\n```openui-lang\nroot = Workspace([a,b])\na = CutoutCheck()\nb = ReplacementComparison("cutouts")\n```\n]]>openui:end';
  assert.equal(validateWorkspace(envelope), cutoutExample);
  assert.equal(validateWorkspace("Buy this " + envelope), null);
  assert.equal(validateWorkspace(envelope.replace("CutoutCheck()", "Unknown()")), null);
  assert.equal(validateWorkspace(envelope.replace("]]>openui:end", "")), null);
});

import {usageFor} from "./src/contract.js";
test("custom responses combine independent rules, charts and energy inputs",()=>{
  for(const panels of ['CheckRule("ip"), Verdict()', 'Ranking("efficiency"), Ranking("lumens")','EnergyEstimate()', 'EnergyEstimate(), CheckRule("output"), Verdict()']){
    const lang='root = Workspace(['+panels+'])';
    assert.equal(validateWorkspace(lang),lang);
  }
  for(const panels of ['CheckRule("ip")','Verdict()', 'CheckRule("ip"), CheckRule("ip"), Verdict()', 'Ranking("price")','EnergyEstimate(), EnergyEstimate()']){
    assert.equal(validateWorkspace('root = Workspace(['+panels+'])'),null);
  }
  assert.deepEqual(usageFor("8 lights for 6 hours at ₹9 per kWh"),{count:"8",hours:"6",rate:"9"});
});

test("an invalid layout gets one retry on the free model, never an automatic sample", async () => {
  let calls = 0;
  const result = await post(body, () => ++calls === 1 ? "Invalid layout" : cutoutExample);
  assert.equal(calls, 2);
  assert.equal(result.response.workspace, cutoutExample);
  calls = 0;
  assert.equal((await post(body, () => { calls++; return "Invalid"; })).status, 502);
  assert.equal(calls, 2);
  calls = 0;
  assert.equal((await post(body, () => { calls++; return null; })).status, 502);
  assert.equal(calls, 1);
});

import {electricianNote, rowSummary} from "./src/summary.js";

test("electrician note checks the saved opening, selected rules and source details",()=>{
  const record={candidateId:philips.id,opening:150,requirements:{...defaults,tolerance:12}};
  const note=electricianNote(record);
  for(const fact of ["919515812855","family size","150 mm","IP44","IP20","11.8%","1200 lm",philips.sources[0][1]]) assert.ok(note.includes(fact),fact);
  assert.equal(electricianNote({...record,opening:155}),"");
  assert.equal(electricianNote({...record,requirements:defaults}),"");
  assert.equal(electricianNote({...record,requirements:{}}),"");
  assert.equal(electricianNote({...record,candidateId:"missing"}),"");
  const other=electricianNote({candidateId:sero.id,opening:155,requirements:defaults});
  assert.ok(other.includes(sero.model) && other.includes("155 mm") && !other.includes("family size"));
});

test("a compact decision explains both misses, including the size difference",()=>{
  const report=decision(150,defaults);
  assert.deepEqual(report.rows.map(row=>rowSummary(row,defaults,150)),["11.8% less light","Cutout 5 mm larger"]);
});

test("a fit decision retries a layout that leaves out an explicit rule",async()=>{
  let calls=0;
  const q={...body,message:"My opening is 150 mm. Keep brightness within 10%.",cutoutMm:150};
  const bad='root = Workspace([Diagram("philips")])';
  const good='root = Workspace([CheckRule("opening"), CheckRule("output"), Verdict()])';
  const result=await post(q,()=>++calls===1?bad:good);
  assert.equal(calls,2);
  assert.equal(result.response.workspace,good);
  assert.equal((await post(q,bad)).status,502);
});
