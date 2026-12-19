// A cached update can describe an earlier score, so matching the current
// digits alone would leave stale scores in the ticker.
const score = /(?:,\s*)?\b(?:(?:(?:by|with) (?:a |the )?score of|at|by|(?:final |current )?score:|final:)\s*)?\d{1,3}\s*(?:[-–—]|\bto\b)\s*\d{1,3}\b/gi;
const statAfter = /^\s*(?:runs?|records?|spurt|rally|streak|shooting|from|on (?:threes|shots)|(?:advantage|edge) in|in (?:rebounds|shots|points)|rebounding|rebound|turnover|count|split|stretch)\b/i;
const statBefore = /\b(?:(?:improved?|fall|fell|drops?|dropped|rose|moves?|moved) to|shot|shooting|went|from (?:three|deep|the field) \()\s*$/i;

export function formatTicker(summary: string, preview: boolean) {
  const plain = summary.replace(/(\*{1,2}|_{1,2})([^*_]+?)\1/g, '$2').trim();
  if (preview) return plain;

  return plain
    .replace(score, (pair, index: number) => {
      const before = plain.slice(0, index);
      const after = plain.slice(index + pair.length);
      return statBefore.test(before) || statAfter.test(after) ? pair : '';
    })
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([,.!?;])/g, '$1')
    .replace(/,\s*([,.!?;])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.!?;:–—-]+/, '')
    .trim();
}
