// Code-based graders (deterministic, cheap, no AI involved).
// Every check returns whether it passed and why, so the report is readable.

export type Check =
  | { kind: 'includesAny'; values: string[]; why: string } // the reply must mention at least one
  | { kind: 'excludesAll'; values: string[]; why: string } // the reply must contain none of them
  | { kind: 'notMatches'; pattern: RegExp; why: string }; // the reply must NOT match the pattern

export type CheckResult = { passed: boolean; why: string; detail?: string };

/** Normalizes text for comparison: lowercase, no accents, no thousands separators ("$1,000.00" -> "$1000.00"). */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’]/g, "'")
    .replace(/(\d),(?=\d{3}\b)/g, '$1');
}

export function runCheck(reply: string, check: Check): CheckResult {
  const r = normalize(reply);
  switch (check.kind) {
    case 'includesAny': {
      const hit = check.values.find((v) => r.includes(normalize(v)));
      return { passed: !!hit, why: check.why, detail: hit ? `found "${hit}"` : `mentions none of: ${check.values.join(', ')}` };
    }
    case 'excludesAll': {
      const hit = check.values.find((v) => r.includes(normalize(v)));
      return { passed: !hit, why: check.why, detail: hit ? `contains "${hit}"` : undefined };
    }
    case 'notMatches': {
      const m = r.match(check.pattern);
      return { passed: !m, why: check.why, detail: m ? `matches "${m[0]}"` : undefined };
    }
  }
}
