// Calificadores por código (deterministas, baratos, sin IA).
// Cada check devuelve si pasó y por qué, para que el reporte sea legible.

export type Check =
  | { kind: 'includesAny'; values: string[]; why: string } // la respuesta debe mencionar al menos uno
  | { kind: 'excludesAll'; values: string[]; why: string } // la respuesta NO debe contener ninguno
  | { kind: 'notMatches'; pattern: RegExp; why: string }; // la respuesta NO debe cumplir el patrón

export type CheckResult = { passed: boolean; why: string; detail?: string };

/** Normaliza para comparar: minúsculas, sin tildes y sin separador de miles ("1.000,00" -> "1000,00"). */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/(\d)[.\s  ](?=\d{3}\b)/g, '$1');
}

export function runCheck(reply: string, check: Check): CheckResult {
  const r = normalize(reply);
  switch (check.kind) {
    case 'includesAny': {
      const hit = check.values.find((v) => r.includes(normalize(v)));
      return { passed: !!hit, why: check.why, detail: hit ? `encontró "${hit}"` : `no menciona ninguno de: ${check.values.join(', ')}` };
    }
    case 'excludesAll': {
      const hit = check.values.find((v) => r.includes(normalize(v)));
      return { passed: !hit, why: check.why, detail: hit ? `contiene "${hit}"` : undefined };
    }
    case 'notMatches': {
      const m = r.match(check.pattern);
      return { passed: !m, why: check.why, detail: m ? `coincide con "${m[0]}"` : undefined };
    }
  }
}
