/**
 * Return decimal kronor without grouping, or null for malformed amounts.
 * The caller applies its own business limit before converting to öre.
 * @param {string} value
 * @returns {string | null}
 */
export function normalizeKronor(value) {
  const text = value.trim();
  if (!/^(?:[0-9]+|[0-9]{1,3}(?:[ \u00a0\u202f][0-9]{3})+)(?:[,.][0-9]{1,2})?$/.test(text)) return null;
  return text.replace(/[ \u00a0\u202f]/g, '').replace(',', '.');
}
