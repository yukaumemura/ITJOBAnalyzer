// Shared, deterministic sample metadata. No applicant or member data is consulted.
export function mix(seed) {
  seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d)
  seed = Math.imul(seed ^ (seed >>> 15), 0x846ca68b)
  return (seed ^ (seed >>> 16)) >>> 0
}
export const byId=j=>Number(j.id.slice(1))
