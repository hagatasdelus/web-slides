export const TELOP_SPEED_PX_PER_S = 180;

export const telopSpeed = (rate: number): number => TELOP_SPEED_PX_PER_S * rate;

export const telopDurationSeconds = (distancePx: number, speedPxPerS: number): number =>
  distancePx <= 0 || speedPxPerS <= 0 ? 0 : distancePx / speedPxPerS;

export function parseTelopScript(data: unknown): Record<string, string> | undefined {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return undefined;
  }

  return Object.fromEntries(
    Object.entries(data as Record<string, unknown>).filter((entry): entry is [string, string] => {
      return typeof entry[1] === "string" && /^[1-9][0-9]*$/.test(entry[0]);
    }),
  );
}
