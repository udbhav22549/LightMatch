// Rated-light comparisons are independent of mounting geometry.
export function lightingChecks(original, product, settings) {
  const delta = product.lumens - original.lumens;
  const percentage = Math.abs(delta) * 100 / original.lumens;
  const required = Math.ceil(percentage);
  const checks = {
    colour: { pass: product.kelvin === original.kelvin, value: product.kelvin + " K", reason: "has a different colour temperature" },
    output: {
      // Compare unrounded fractions so 11.76% fails an 11% limit.
      pass: Math.abs(delta) * 100 <= original.lumens * settings.tolerance,
      value: (delta < 0 ? "−" : delta > 0 ? "+" : "") + percentage.toFixed(1) + "%",
      reason: "has " + percentage.toFixed(1) + "% " + (delta < 0 ? "less" : "more") + " rated output",
    },
    power: {
      pass: product.watts < original.watts, value: product.watts + " W",
      reason: product.watts === original.watts ? "uses the same power as " + original.brand : "uses more power than " + original.brand,
    },
    ip: { pass: product.ip === original.ip, value: product.ip, reason: "is rated " + product.ip + " instead of " + original.ip },
  };
  return { checks, required };
}
