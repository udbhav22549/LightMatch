import { lightingChecks } from "./lighting.js";
import { candidates, fit, original } from "./catalog.js";

export const criteria = {
  opening: "No ceiling changes",
  colour: "Same light colour",
  output: "Similar brightness",
  power: "Lower power",
  ip: "Same IP rating",
};
export const defaults = { selected: ["opening", "colour", "output"], tolerance: 10 };

export function validSelection(keys) {
  return Array.isArray(keys) && new Set(keys).size === keys.length &&
    keys.every(key => typeof key === "string" && Object.hasOwn(criteria, key));
}

export function validSettings(value) {
  return validSelection(value?.selected) && Number.isInteger(value.tolerance)
    && value.tolerance >= 0 && value.tolerance <= 100;
}

export function sameSettings(a, b) {
  if (!a || !b) return !a && !b;
  return a.tolerance === b.tolerance && a.selected.length === b.selected.length &&
    a.selected.every(key => b.selected.includes(key));
}

// A layout may suggest which controls matter. Only an explicit percentage in
// the user's text or their slider input can change the actual threshold.
export function settingsFor(workspace, prompt, previous) {
  const preset = workspace.match(/CustomerRequirements\("([a-z+]+)"\)/)?.[1];
  if (!preset) return previous;
  const selected = preset === "current" ? previous.selected : preset.split("+");
  const values = [...prompt.matchAll(/(?:^|[^\d.,+-])(\d{1,3})\s*(?:%|percent\b)/gi)];
  const proposed = values.length === 1 ? Number(values[0][1]) : null;
  const tolerance = selected.includes("output") && proposed !== null && proposed <= 100
    && /bright|light output|lumens?|dimmer/i.test(prompt) ? proposed : previous.tolerance;
  return { selected, tolerance };
}

export function evaluate(product, opening, settings) {
  const size = fit(product, opening);
  const { checks: light, required } = lightingChecks(original, product, settings);
  const checks = {
    ...light,
    opening: {
      pass: size.kind === "unknown" ? null : size.kind === "match",
      value: size.kind === "different" ? size.label : "Ø" + product.cutout + " mm" + (product.familyCutout ? "*" : ""),
      reason: "needs a " + size.label + " opening",
    },
  };
  const failed = settings.selected.filter(key => checks[key].pass === false);
  const pending = settings.selected.some(key => checks[key].pass === null);
  const passed = settings.selected.filter(key => checks[key].pass === true).length;
  const qualifies = settings.selected.length > 0 && !pending && !failed.length;
  return { product, checks, passed, failed, pending, qualifies, required };
}

export function decision(opening, settings) {
  const rows = candidates.map(p => evaluate(p, opening, settings));
  const winners = rows.filter(row => row.qualifies);
  const adjustable = rows.filter(row => !row.pending && row.failed.length === 1 && row.failed[0] === "output" && row.required <= 100)
    .sort((a, b) => a.required - b.required)[0];
  const explanation = rows.filter(row => row.failed.length)
    .map(row => row.product.brand + " " + row.failed.map(key => row.checks[key].reason).join(" and ") + ".").join(" ");
  if (!settings.selected.length) return { rows, title: "Choose a requirement", note: "Select what matters to compare the two alternatives." };
  if (rows.every(r => r.failed.includes("ip"))) {
    return { rows, title: "Neither matches " + original.brand + "’s IP rating", note: "Both alternatives are IP20. Look for an IP44 model if that rating is required." };
  }
  if (rows.some(r => r.pending && !r.failed.length)) {
    return { rows, title: "Enter the measured opening", note: "The " + original.brand + " catalogue lists Ø" + original.cutout + " mm. Your actual ceiling opening may differ. " + explanation };
  }
  if (!winners.length) return { rows, title: "Neither meets all requirements", note: explanation, adjustable };
  const title = winners.length === 2 ? "Both meet the selected requirements" :
    winners[0].product.brand + " meets the selected requirements";
  const notes = winners.map(({product,checks}) => {
    const details = [];
    if (!settings.selected.includes("opening") && !checks.opening.pass)
      details.push(opening == null ? "opening unverified" : checks.opening.reason);
    if (product.familyCutout) details.push("confirm the exact model’s " + product.cutout + " mm cutout");
    if (!settings.selected.includes("output")) details.push(checks.output.reason);
    return details.length ? product.brand + " — " + details.join(", ") + "." : "";
  });
  return { rows, title, note: [explanation, ...notes].filter(Boolean).join(" ") };
}

export function canSave(product, opening, settings) {
  return fit(product, opening).kind === "match" &&
    (!settings?.selected.length || evaluate(product, opening, settings).qualifies);
}

