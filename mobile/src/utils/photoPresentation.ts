// Synthetic development fixtures are not botanical photographs.
export function isSeedPhoto(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    return /\/api\/v1\/photos\/submissions\/[^/]+\/seed\//.test(new URL(value).pathname);
  } catch { return false; }
}
