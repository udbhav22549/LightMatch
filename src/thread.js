import { maxTurns, nextInputs, settingsForProgram } from "./conversation.js";
import { usageFor } from "./contract.js";
import { parseOpening } from "./catalog.js";
import {roomInputs,requestedRoomType} from "./room.js";

export function emptyState() {
  return { workspace:"", rawOpening:"", suggestion:null, usage:usageFor(""),
    settings:null, unchecked:[], view:null };
}

// The transcript can be longer than the context sent to the model.
// A greeting after a comparison leaves the comparison available for follow-ups.
export function prepareTurn(turns, prompt, id, sourceId) {
  const complete = turns.filter(t => t.status === "complete");
  const source = complete.find(t => t.id === sourceId && !t.guidance)
    ?? complete.findLast(t => !t.guidance) ?? complete.at(-1) ?? emptyState();
  const last=complete.at(-1);
  const inputs = nextInputs(prompt, source);
  const {room,invalid}=roomInputs(prompt,source.room);
  const {settings, unchecked, workspace, view} = source;
  const history = complete.slice(-maxTurns).map(t => t.prompt);
  const context = {
    history, workspace, view, unchecked, usage:inputs.usage,
    lastQuestionUI:last?.guidance && last!==source ? last.workspace : undefined,
    settings:settings && {...settings, tolerance:inputs.tolerance},
  };
  const pending = {id, prompt, status:"pending", workspace:""};
  function reply(program, status="complete") {
    if (!program) return pending;
    const next = settingsForProgram(program, prompt, settings, inputs.tolerance, unchecked);
    const preview=program.preview;
    // An explicit room or an edited selection takes precedence over guesses on follow-ups.
    const roomState=preview ? {...room,
      type:requestedRoomType(prompt) ?? source.room?.type ?? (preview.type==="current"?room.type:preview.type),
      view:preview.view==="current"?room.view:preview.view} : source.room;
    return {
      id, prompt, status, workspace:program.workspace, guidance:program.guidance,
      source:program.source ?? program.workspace, model:program.model, local:!program.source,
      ...inputs,room:roomState,roomErrors:preview?invalid:[],
      usage:preview && room.count!=null ? {...inputs.usage,count:String(room.count)} : inputs.usage,
      settings:next, unchecked:unchecked.filter(k=>!next?.selected.includes(k)), view:null,
    };
  }
  return {pending, reply, context, cutoutMm:parseOpening(inputs.rawOpening)};
}

export function updateTurn(turns, id, patch) {
  return turns.map(turn => turn.id === id ? {...turn,...patch} : turn);
}

