import {maxProgram} from "./program.js";
// Gateway can report a quota refusal inside a successful HTTP stream.
export class GatewayLimit extends Error {
  constructor(error) {
    super(error.message || "OpenUI reached a request limit. Check the Gateway limits.");
    this.type=error.type || "rate_limit";
  }
}
function validateEvent(event) {
  const error=event?.error;
  if (!error) return;
  if (String(error.code)==="429" || ["promotion_blocked","limit_exceeded","insufficient_balance","org_blocked"].includes(error.type)) throw new GatewayLimit(error);
  throw new Error("OpenUI rejected the request.");
}

// A preview is read-only. Only a complete stream can commit.
export async function readLayout(response, preview) {
  if (!response.headers?.get("content-type")?.includes("text/event-stream")) {
    const data=await response.json();
    validateEvent(data);
    return data.choices?.[0]?.message?.content;
  }
  let buffer = "", content = "", complete = false;
  for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
    buffer += part;
    if (buffer.length > 65536) return null;
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return content;
      const event = JSON.parse(data);
      validateEvent(event);
      const choice = event.choices?.[0];
      if (choice?.finish_reason === "stop") complete = true;
      content += choice?.delta?.content ?? "";
      if (content.length > maxProgram) return null;
      if (choice?.delta?.content) preview?.(content);
    }
  }
  return complete ? content : null;
}
