import {decodeProgram} from "./program.js";

// A failed stream must never replace the last accepted workspace.
function failure(data) {
  const error=new Error(data?.error || "The request failed. Please retry.");
  error.reason=data?.reason;
  return error;
}

export async function consumeTurn(response, requestId, onDraft) {
  if (!response.ok) {
    const result = await response.json().catch(()=>null);
    throw failure(result);
  }
  let buffer="";
  for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
    buffer+=part;
    const lines=buffer.split("\n");
    buffer=lines.pop();
    if (buffer.length>24000) throw new Error("Response too large.");
    for (const line of lines) {
      if (!line.trim()) continue;
      const event=JSON.parse(line);
      if (event.requestId!==requestId) throw new Error("Unexpected response.");
      if (event.type==="error") throw failure(event);
      if (event.type==="reset") { onDraft(null); continue; }
      if (event.type==="preview") {
        const draft=decodeProgram(event.workspace,true);
        if (draft) onDraft(draft);
      }
      if (event.type==="complete") {
        const program=decodeProgram(event.workspace);
        if (!program) throw new Error("The generated layout was invalid. Try again.");
        if (event.source!==undefined) {
          if (decodeProgram(event.source)?.workspace!==program.workspace) throw new Error("The OpenUI source did not match the response.");
          return {...program,source:event.source,model:event.model};
        }
        return program;
      }
    }
  }
  throw new Error("The response was interrupted. Please retry.");
}

