/** True for a phone held sideways; tablets and desktop windows are taller than this. */
export function isPhoneLandscape({ width, height }: { width: number; height: number }) {
  return width > height && height < 500;
}
