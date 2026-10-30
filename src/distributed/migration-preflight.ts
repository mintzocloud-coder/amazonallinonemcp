/**
 * A non-resume migration must start with an empty tenant-state destination.
 * Existing usage rows alone are enough to make a target nonempty: merging
 * them silently can change free-tier accounting even when no sellers/plans
 * have been imported yet.
 */
export function assertEmptyMigrationTarget(
  counts: { sellerFamilies: number; clientPlans: number; usageRows: number },
  resume: boolean
): void {
  for (const count of Object.values(counts)) {
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new Error('Invalid migration target state counts');
    }
  }
  if (!resume && Object.values(counts).some(count => count > 0)) {
    throw new Error(
      'Target tenant state is nonempty; aborting. Inspect before MIGRATION_RESUME=YES.'
    );
  }
}
