export type VerticalModeInput = {
  smartphone: boolean;
  portrait: boolean;
  horizontal: boolean;
};

export function verticalMode({ smartphone, portrait, horizontal }: VerticalModeInput): boolean {
  return smartphone && portrait && !horizontal;
}
