import WorkspaceView from "./WorkspaceView.jsx";
import RoomView from "./RoomView.jsx";
import {roomTypes} from "./room.js";
import {DiagramView, MetricView, NoticeView, OpeningInputView, ChoiceView} from "./Parts.jsx";
import {brands, fields, notices} from "./parts.js";
import { BriefView, GroupView, FollowUpView, SheetView } from "./Generated.jsx";
import { RuleView, VerdictView, EnergyView, RankingView } from "./Answers.jsx";
import React from "react";
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod/v4";
import { ComparisonView, CutoutView, LightOutputView } from "./comparison.jsx";
import { RequirementsView } from "./RequirementsView.jsx";

const ReplacementComparison = defineComponent({
  name: "ReplacementComparison", description: "Full three-product catalogue with all specs, dimensions and actions. For sketches alone use Diagram.",
  props: z.object({ view: z.enum(["fixtures", "cutouts"]) }), component: ComparisonView,
});
const CutoutCheck = defineComponent({
  name: "CutoutCheck", description: "Check an existing ceiling opening.",
  props: z.object({}), component: CutoutView,
});
const LightOutput = defineComponent({
  name: "LightOutput", description: "Compare rated light output and power.",
  props: z.object({}), component: LightOutputView,
});
const CustomerRequirements = defineComponent({
  name: "CustomerRequirements", description: "Evaluate customer priorities against both alternatives.",
  props: z.object({ preset: z.string() }), component: RequirementsView,
});
const CheckRule = defineComponent({
  name: "CheckRule", description: "One editable constraint. Opening includes a measurement input. Include one Verdict for all CheckRule items together.",
  props: z.object({ rule: z.enum(["opening","colour","output","power","ip"]) }), component: RuleView,
});
const Verdict = defineComponent({
  name: "Verdict", description: "Only with CheckRule. Calculates trade-offs from all active checks.",
  props: z.object({}), component: VerdictView,
});
const EnergyEstimate = defineComponent({
  name: "EnergyEstimate", description: "Interactive electricity cost and savings calculator.",
  props: z.object({}), component: EnergyView,
});
const Ranking = defineComponent({
  name: "Ranking", description: "Rank all lights on a single metric.",
  props: z.object({ metric: z.enum(["lumens","watts","efficiency"]) }), component: RankingView,
});
const Brief = defineComponent({
  name: "Brief", description: "The title and one short contextual explanation or clarifying question for this turn.",
  props: z.object({title:z.string(),guide:z.string()}), component: BriefView,
});
const SpecSheet = defineComponent({
  name: "SpecSheet", description: "One real product. Choose just the relevant specification fields in the desired order.",
  props: z.object({brand:z.enum(brands), fields:z.array(z.enum(fields))}),
  component: SheetView,
});
const FollowUp = defineComponent({
  name: "FollowUp", description: "A concise question the customer can click to revise this workspace.",
  props: z.object({question:z.string()}), component: FollowUpView,
});
const Diagram = defineComponent({
  name:"Diagram", description:"Just one scaled cutout drawing, with measured opening overlaid if known. Use columns for multiple drawings.",
  props:z.object({brand:z.enum(brands)}),component:DiagramView,
});
const Metric = defineComponent({
  name:"Metric", description:"A single catalogue measurement or identifier with a computed difference where relevant.",
  props:z.object({brand:z.enum(brands), field:z.enum(fields)}), component:MetricView,
});
const Notice = defineComponent({
  name:"Notice", description:"Sourced caveat about ingress protection, family size, measured opening, catalogue coverage, price and stock availability or energy assumptions.",
  props:z.object({topic:z.enum(notices)}), component:NoticeView,
});
const OpeningInput = defineComponent({
  name:"OpeningInput", description:"Ask for a missing ceiling diameter with an editable measurement and submit control. Works alone.",
  props:z.object({}), component:OpeningInputView,
});
const Choice = defineComponent({
  name:"Choice", description:"Ask one relevant clarifying question. Give two to four distinct first-person answers that can be sent verbatim. Works alone.",
  props:z.object({question:z.string(),options:z.array(z.string())}), component:ChoiceView,
});
const RoomPreview = defineComponent({
  name:"RoomPreview", description:"Interactive lighting sketch. View is scene (3D), plan (overhead) or current. Select bedroom for a bed and nightstands, living for a sofa, empty for other spaces, current for follow-ups. The app applies user dimensions and asks for missing units.",
  props:z.object({view:z.enum(["scene","plan","current"]),roomType:z.enum([...roomTypes,"current"]).optional()}),component:RoomView,
});
const tools = [Diagram, Metric, Notice, OpeningInput, Choice, CheckRule, Verdict, EnergyEstimate, RoomPreview, Ranking, SpecSheet, ReplacementComparison, CutoutCheck, LightOutput, CustomerRequirements];
const Group = defineComponent({
  name:"Group", description:"A titled region. Use columns to juxtapose compact cards or stack for full-width content.",
  props:z.object({title:z.string(), layout:z.enum(["stack","columns"]), items:z.array(z.union(tools.map(t=>t.ref)))}),
  component:GroupView,
});
const Stack = defineComponent({
  name:"Stack", description:"A vertical set of related tools. Can form a single column within Columns.",
  props:z.object({items:z.array(z.union(tools.map(t=>t.ref)))}),
  component:({props,renderNode})=><div className="group-body stack">{renderNode(props.items)}</div>,
});
const Columns = defineComponent({
  name:"Columns", description:"Put independent tools or stacks side by side, in the order requested.",
  props:z.object({items:z.array(z.union([Stack,...tools].map(t=>t.ref)))}),
  component:({props,renderNode})=><div className="group-body columns">{renderNode(props.items)}</div>,
});
const panels = [Brief, Group, Stack, Columns, FollowUp, ...tools];
const Workspace = defineComponent({
  name: "Workspace", description: "Arrange the components that answer this turn.",
  props: z.object({ children: z.array(z.union(panels.map(panel => panel.ref))) }),
  component: WorkspaceView,
});
export const library = createLibrary({ root: "Workspace", components: [Workspace, ...panels] });

