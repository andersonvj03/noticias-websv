/**
 * Placeholder for scripts whose implementation belongs to a later feature.
 * Exits with code 1 so nobody mistakes a stub for a successful run.
 */
export function pending(script: string, feature: string): never {
  console.error(
    `✗ ${script} todavía no está implementado: llega con la feature ${feature} (ver spec/features/).`,
  );
  process.exit(1);
}
