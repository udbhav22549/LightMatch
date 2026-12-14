import { requestedChecks, dimensionOnly, inMillimetres, explicitOpening, suggestedOpening, usageFor } from "./contract.js";
import { defaults, settingsFor, validSettings, validSelection } from "./requirements.js";
import { validateWorkspace } from "./program.js";

export const maxTurns=6;
export function nextInputs(text, previous) {
  const {usage,settings,rawOpening,workspace}=previous;
  text=inMillimetres(text);
  const size=suggestedOpening(text);
  const continuation = workspace && (rawOpening || workspace.includes('CheckRule("opening")') || workspace.includes('CutoutCheck('));
  const measurement=workspace.includes("OpeningInput(") && !rawOpening
    ? text.trim().match(/^(?:it(?:'s| is)\s+)?(\d+(?:\.\d+)?)(?:\s*mm)?[.!]?$/i)?.[1] : null;
  const diameter=measurement || explicitOpening(text) || (continuation && size && dimensionOnly.test(text.trim()) ? size : null);
  const prior=settings ?? {...defaults,selected:[]};
  const amount = text.match(/(?:^|[^\d.,+-])(\d{1,3})\s*(?:%|percent\b)/i);
  const followTolerance=prior.selected.includes("output") && amount && Number(amount[1])<=100 &&
    !/power|watt|electric|cost|discount|energy|price/i.test(text) &&
    (text.match(/%|percent\b/gi)??[]).length===1;
  const tolerance=followTolerance ? Number(amount[1]) : settingsFor('CustomerRequirements("output")',text,prior).tolerance;
  return {rawOpening:diameter || rawOpening, suggestion:diameter ? null : size,
    usage:usageFor(text,usage), tolerance};
}

export function settingsForProgram(program, text, prior, tolerance, unchecked=[]) {
  if (program.tools.includes("OpeningInput")) {
    // An unanswered size question may already specify a brightness or IP constraint.
    const checks=requestedChecks(text,prior?.selected);
    if (checks.length>1) return {selected:checks,tolerance};
  }
  if (program.rules.length) {
    // A model may repeat controls from the previous screen. An explicit
    // deselection stays in force until the customer asks about that rule.
    const mentions={
      opening:/opening|cut[ -]?out|hole|fit|ceiling|mm\b/i,
      colour:/colou?r|kelvin|\d\s*k\b/i,
      output:/brightness|output|lumens?|dimmer|%/i,
      power:/power|watt|electricity/i,
      ip:/\bip(?:\d+)?\b|ingress/i,
    };
    const selected=program.rules.filter(k=>!unchecked.includes(k) || mentions[k].test(text));
    return {selected,tolerance};
  }
  if (program.tools.includes("CustomerRequirements")) {
    return settingsFor(program.workspace,text,{...(prior ?? defaults),tolerance});
  }
  return prior ? {...prior,tolerance} : null;
}

// Accept only data from this app. Keep the gateway stateless and history tab-local.
export function requestContext(context) {
  if (!context) return {};
  const {history,workspace,settings,usage,view,unchecked=[]}=context;
  if (!validSelection(unchecked) || !Array.isArray(history) || history.length>maxTurns ||
      history.some(q=>typeof q!=="string" || q.length>500) ||
      (settings!==null && !validSettings(settings)) ||
      ![null,"cutouts","fixtures"].includes(view) ||
      !usage || !["count","hours","rate"].every(k=>typeof usage[k]==="string" && /^\d{0,8}(?:\.\d{0,8})?$/.test(usage[k]))) {
    throw new Error("Invalid conversation state");
  }
  const lastQuestionUI=context.lastQuestionUI===undefined ? undefined : validateWorkspace(context.lastQuestionUI);
  if (lastQuestionUI===null) throw new Error("Invalid clarification");
  const current=workspace ? validateWorkspace(workspace) : "";
  if (current===null) throw new Error("Invalid previous workspace");
  return {recentQuestions:history, lastQuestionUI, currentWorkspace:current, currentView:view,
    unchecked, activeRules:settings?.selected ?? [], brightnessTolerancePercent:settings?.tolerance ?? defaults.tolerance,
    calculator:{lights:usage.count,hoursPerDay:usage.hours,rupeesPerKWh:usage.rate}};
}

