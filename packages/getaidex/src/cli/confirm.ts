/** Pure answer parsing. Default is NO: only an explicit "y"/"yes" (any casing, trimmed) is a yes. */
export function parseConfirmation(input: string): boolean {
  const normalized = input.trim().toLowerCase();
  return normalized === 'y' || normalized === 'yes';
}
