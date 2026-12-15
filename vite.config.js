import {responseScope, welcomeSystem, welcomeRetrySystem} from "./src/generation.js";
import {requestContext} from "./src/conversation.js";
import {decodeProgram,programSource} from "./src/program.js";
import { GatewayLimit, readLayout } from "./src/gateway.js";
import { defineConfig, loadEnv } from "vite";
import { decisionChecks, isIntroduction, unsupportedModel, unsupported } from "./src/contract.js";
import { original } from "./src/catalog.js";

export function replacementApi(env, request = fetch) {
  function mount(server) {
    server.middlewares.use("/api/replacement-ui", async (req, res) => {
      const streaming = req.headers?.accept === "application/x-ndjson";
      let lastPreview="";
      const push = event => {
        if (res.destroyed) return;
        if (!res.headersSent) res.writeHead(200, {"Content-Type":"application/x-ndjson; charset=utf-8","Cache-Control":"no-store, no-transform","X-Accel-Buffering":"no"});
        res.write(JSON.stringify({requestId:input.requestId,...event}) + "\n");
      };
      const preview = content => {
        if (!streaming) return;
        const draft = decodeProgram(content,true);
        if (intro && (draft?.tools.length!==1 || draft.tools[0]!=="Brief")) return;
        if (draft && scope.accept(draft) && draft.workspace!==lastPreview) {
          lastPreview=draft.workspace;
          push({type:"preview",workspace:lastPreview});
        }
      };
      const send = (status, body) => {
        if (res.destroyed) return;
        if (streaming && (res.headersSent || body.workspace)) {
          push({type:body.error ? "error" : "complete",...body});
          return res.end();
        }
        res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(JSON.stringify(body));
      };
      const key = env.THESYS_API_KEY?.trim();
      if (req.method === "GET") return send(200, { live: Boolean(key) });
      if (req.method !== "POST") return send(405, { error: "Use POST." });
      let input, context;
      try {
        req.setEncoding("utf8");
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 16000) return send(413, { error: "Request too large." });
        }
        input = JSON.parse(body);
        context = requestContext(input.context);
        if (typeof input?.requestId !== "string" || !input.requestId.trim() || input.requestId.length > 100
            || typeof input.message !== "string" || !input.message.trim() || input.message.length > 500
            || input.originalId !== original.id || (input.cutoutMm !== null
              && (!Number.isFinite(input.cutoutMm) || input.cutoutMm <= 0))) throw new Error();
      } catch {
        return send(400, { error: "Enter a request for Wipro D541540." });
      }
      if (unsupportedModel(input.message)) return send(400, { error: unsupported });
      const intro = isIntroduction(input.message);
      const answeringOpening = input.cutoutMm !== null && context.currentWorkspace?.includes("OpeningInput(");
      const required=decisionChecks(input.message,input.cutoutMm,context.activeRules,answeringOpening);
      const scope=responseScope(input.message,required,context.currentWorkspace?.includes("RoomPreview("));
      if (!key) return send(503, { error: "Live generation is unavailable. Reload to try the demo." });
      try {
        const model = env.THESYS_MODEL || "google/gemini-3.5-flash-free";
        const stopped = new AbortController();
        res.once?.("close",()=>stopped.abort());
        const signal = AbortSignal.any([AbortSignal.timeout(30_000),stopped.signal]);
        const hasCalculator = context.currentWorkspace?.includes("EnergyEstimate(") ||
          context.calculator && (context.calculator.lights!=="1" || context.calculator.hoursPerDay!=="8" || context.calculator.rupeesPerKWh!=="8");
        const generate = async (retry = false) => {
          const response = await request("https://api.thesys.dev/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              stream: true,
              model,
              messages: [
                {role:"system",content:intro ? (retry ? welcomeRetrySystem : welcomeSystem) : scope.system},
                ...(!intro && context.currentWorkspace ? [
                  {role:"user",content:JSON.stringify({recentQuestions:context.recentQuestions})},
                  {role:"assistant",content:context.currentWorkspace},
                ] : []),
                {role:"user",content:intro ? JSON.stringify({
                  message:input.message,
                  responseGoal:"Welcome the customer and ask what task to start with in one short Choice. Only supported topics are checking a ceiling opening, comparing brightness, and estimating electricity cost. Give each option as a short request. No extra introduction, product details, numbers, or promises.",
                  ...(retry && {guidance:"Use only Choice. Skip the welcome text. Ask a short neutral question with two topic buttons."}),
                }) : JSON.stringify({
                  originalId:input.originalId, cutoutMm:input.cutoutMm,
                  lastQuestionUI:context.lastQuestionUI, activeRules:context.activeRules, unchecked:context.unchecked, currentView:context.currentView,
                  brightnessTolerancePercent:context.activeRules?.includes("output") ? context.brightnessTolerancePercent : undefined,
                  calculator:hasCalculator ? context.calculator : undefined,
                  ...(answeringOpening && {measurementReceived:"The user supplied the requested ceiling diameter in mm. Use it to resolve their earlier fit question."}),
                  ...(retry && {guidance:"Previous layout rejected. Simplify. No nested groups. Omit Brief and FollowUp. Use only schema tools and literal arguments. For missing information just ask via Choice or OpeningInput. Pair rules with one Verdict."}),
                  message:input.message,
                  responseGoal:scope.goal ?? "Show only what the latest request needs. Use explicit constraints, never add assumed preferences. A diagram already labels its product, size and difference. No extra panels for a sketches-only request.",
                })},
              ],
            }),
            signal,
          });
          if ([401, 403].includes(response.status)) return send(502, { error: "OpenUI denied access. Check the server key and model permissions." });
          if (response.status === 429) {
            const data=await response.json().catch(()=>null);
            throw new GatewayLimit(data?.error ?? {});
          }
          if (!response.ok) return send(502, { error: "OpenUI could not complete this request. Check the selected model." });
          const content = await readLayout(response, preview);
          const program = decodeProgram(content);
          const workspace = program && scope.accept(program) && (!intro || program.guidance) ? program.workspace : null;
          if (workspace) return send(200, { workspace, requestId: input.requestId,
            ...(streaming && {source:programSource(content),model}) });
          if (!retry && model === "google/gemini-3.5-flash-free" && typeof content === "string" && content.trim() && !res.destroyed) {
            if (lastPreview) { push({type:"reset"}); lastPreview=""; }
            return generate(true);
          }
          return send(502, { error: "OpenUI returned an unsupported layout. Try again or rephrase the question." });
        };
        await generate();
      } catch (error) {
        if (error instanceof GatewayLimit) return send(429,{error:error.message,reason:error.type});
        return send(502, { error: "Could not reach OpenUI. Retry or rephrase the question." });
      }
    });
  }
  return { name: "replacement-api", configureServer: mount, configurePreviewServer: mount };
}

export default defineConfig(({ mode }) => ({
  plugins: [replacementApi({ ...loadEnv(mode, process.cwd(), "THESYS_"), ...process.env })],
  server: { host: "127.0.0.1" },
  build: { rollupOptions: { output: { manualChunks: { openui: ["@openuidev/react-lang","@openuidev/lang-core"] } } } },
  preview: { host: "127.0.0.1" },
}));
