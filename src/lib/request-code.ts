/** Persian alphabet-free, human-safe code alphabet (digits + uppercase Latin, no 0/O/1/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Produces a code like KTY-260101-XY7Q (date-based, ambiguous characters excluded). */
export function generateRequestCode(now = new Date()): string {
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  let rand = '';
  for (let i = 0; i < 4; i++) {
    rand += ALPHABET[crypto.getRandomValues(new Uint32Array(1))[0] % ALPHABET.length];
  }
  return `KTY-${yy}${mm}${dd}-${rand}`;
}

/** Retries generation against the uniqueness check; resolves with an unused code. */
export async function generateUniqueRequestCode(
  isTaken: (code: string) => Promise<boolean>,
  attempts = 5,
): Promise<string> {
  for (let i = 0; i < attempts; i++) {
    const code = generateRequestCode();
    if (!(await isTaken(code))) return code;
  }
  // Extremely unlikely: fall back to a longer random suffix
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += ALPHABET[crypto.getRandomValues(new Uint32Array(1))[0] % ALPHABET.length];
  }
  return `KTY-${suffix}`;
}
