/**
 * Measures the geolocator against the hand-labeled set — spec/features/005-geolocalizacion.
 *
 *   pnpm geo:eval            → summary and every disagreement
 *   pnpm geo:eval --all      → also the items it got right
 */
import { evaluate, formatReport, loadLabeled } from "../src/geo/eval/evaluate";
import { getGeolocator } from "../src/geo/geolocate";

const report = evaluate(loadLabeled(), getGeolocator());
console.log(formatReport(report, process.argv.includes("--all")));
process.exitCode = report.passes ? 0 : 1;
