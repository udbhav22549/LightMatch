// Split the generated tree for display only. Keep the original nodes and the
// model's ordering within each group for the inspector and subsequent turns.
const sections = {
  RoomPreview:"room",
  CheckRule:"checks", Verdict:"checks", CustomerRequirements:"requirements",
  Diagram:"drawings", Metric:"metrics", SpecSheet:"specs",
  EnergyEstimate:"costs", Ranking:"ratings", LightOutput:"ratings",
  ReplacementComparison:"fixtures", OpeningInput:"opening", CutoutCheck:"opening",
  Choice:"choice", Notice:"notice", Brief:"brief", FollowUp:"suggestions",
};
const names = {
  room:"Room lighting",
  checks:"Adjust checks", requirements:"Edit requirements", drawings:"Cutout drawings",
  metrics:"Measurements", specs:"Product details", costs:"Electricity cost",
  ratings:"Compare ratings", fixtures:"Compare lights", opening:"Ceiling size",
  choice:"Choose a priority", notice:"More information", suggestions:"More questions",
};
const kind = node => sections[node.typeName];
const children = node => node.props?.items;
const flatten = nodes => nodes.flatMap(node=>children(node) ? flatten(children(node)) : [node]);

function project(nodes,keep) {
  return nodes.flatMap(node=>{
    if (!children(node)) return keep.has(node) ? [node] : [];
    const items=project(children(node),keep);
    return items.length ? [{...node,props:{...node.props,items}}] : [];
  });
}

export function focusReply(nodes) {
  const all=flatten(nodes);
  const first=all.find(n=>!["suggestions","notice","brief"].includes(kind(n)));
  const decision=all.find(n=>n.typeName==="Verdict");
  const lead=all.find(n=>n.typeName==="OpeningInput") ??
    (decision && ["ReplacementComparison","Diagram","SpecSheet","Metric"].includes(first?.typeName) ? decision : first) ?? all.find(n=>kind(n)==="notice") ?? all[0];
  const main=lead && kind(lead);
  const visible=new Set(), hidden=new Map();
  // Preserve mixed pairs requested side by side. For a stack within a column,
  // keep its leading visual next to the other columns and tuck the rest away.
  const compact=n=>["metrics","drawings","specs"].includes(kind(n));
  const columns=nodes.find(n=>n.typeName==="Columns" && flatten([n]).includes(lead));
  const row=columns && compact(lead) ? children(columns).map(n=>flatten([n])[0]).filter(compact).slice(0,3) : [];
  const hasInput=all.some(n=>kind(n)==="opening");
  const hasCosts=all.some(n=>kind(n)==="costs");
  const hasVerdict=all.some(n=>n.typeName==="Verdict");
  const simple=main==="brief" || main==="choice" || main==="opening";
  let cards=0,actions=0;
  for(const node of all) {
    const key=kind(node);
    // The room tool collects its own measurements, including missing units.
    if(main==="room" && (key==="suggestions" || key==="choice"))continue;
    // A second copy of the same measurement guide or cost disclaimer adds no information.
    if (key==="notice" && ((node.props.topic==="opening" && hasInput) ||
        (node.props.topic==="usage" && hasCosts))) continue;
    if (key==="brief" && main==="choice") { visible.add(node); continue; }
    if (key==="notice" && ["family","ip"].includes(node.props.topic)) {
      visible.add(node);
      continue;
    }
    if (key==="suggestions" && ++actions <= (main==="brief" ? 3 : simple ? 0 : 1)) {
      visible.add(node);
      continue;
    }
    const show=row.length ? row.includes(node) : key===main && (main==="checks" ?
      node.typeName==="Verdict" : compact(node) ? ++cards<=3 : node===lead);
    if (show) {
      visible.add(node);
      continue;
    }
    if (key==="brief") continue;
    if (!hidden.has(key)) hidden.set(key,new Set());
    hidden.get(key).add(node);
  }
  const details=[];
  for(const [key,set] of hidden) {
    if(key==="checks" && !hasVerdict) continue; // streaming checks are incomplete
    const title=key==="checks" && main!=="checks" ? "See fit and trade-offs" :
      key===main && key!=="checks" ? "More "+(names[key]??"details").toLowerCase() : names[key];
    details.push({key,title,nodes:project(nodes,set)});
  }
  return {main,primary:project(nodes,visible),details,pending:main==="checks" && !hasVerdict};
}

