export type VerticalModeInput = {
  smartphone: boolean;
  portrait: boolean;
};

export function verticalMode({ smartphone, portrait }: VerticalModeInput): boolean {
  return smartphone && portrait;
}
