// A cached update can describe an earlier score, so matching the current
// digits alone would leave stale scores in the ticker.
const score = /(?:,\s*)?\b(?:(?:(?:by|with) (?:a |the )?score of|at|by|(?:final |current )?score:|final:)\s*)?\d{1,3}\s*(?:[-–—]|\bto\b)\s*\d{1,3}\b/gi;
const statAfter = /^\s*(?:runs?|records?|spurt|rally|streak|shooting|from|on (?:threes|shots)|(?:advantage|edge) in|in (?:rebounds|shots|points)|rebounding|rebound|turnover|count|split|stretch)\b/i;
const statBefore = /\b(?:(?:improved?|fall|fell|drops?|dropped|rose|moves?|moved) to|shot|shooting|went|from (?:three|deep|the field) \()\s*$/i;

// Require a countdown cue for prose durations to preserve "in 12 minutes".
const clock = /\d{1,2}:[0-5]\d(?:\.\d+)?(?!\d|\s*(?:am|pm|ET)\b)/;
const countdown = /(?:left|remaining|to (?:go|play)|on the clock)/;
const duration = /(?:(?:just )?(?:over|under|about|nearly) )?(?:\d+(?:\.\d+)?|a|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?:minutes?(?: and \d+ seconds?)?|seconds?)/;
const period = /(?:in|of) (?:the )?(?:(?:first|second|third|fourth|1st|2nd|3rd|4th)(?: (?:quarter|period|half))?|[QPH][1-4]|OT|overtime|game|regulation|half|quarter|period)/;
const timeClause = new RegExp(
  String.raw`(?:,\s*)?\b(?:with |at |clock:\s*)?(?:${clock.source}(?: ${countdown.source})?|${duration.source} ${countdown.source})(?: ${period.source})?\b`,
  'gi',
);

export function formatTicker(summary: string, preview: boolean) {
  const plain = summary.replace(/(\*{1,2}|_{1,2})([^*_]+?)\1/g, '$2').trim();
  if (preview) return plain;

  return plain
    .replace(score, (pair, index: number) => {
      const before = plain.slice(0, index);
      const after = plain.slice(index + pair.length);
      return statBefore.test(before) || statAfter.test(after) ? pair : '';
    })
    .replace(timeClause, (clause, index: number, text: string) => {
      // Player minutes and possession times also use MM:SS.
      if (/^\d+:\d+$/.test(clause) && (
        /\b(?:in|played|logged|possession)\s+$/i.test(text.slice(0, index)) ||
        /^ of (?:action|play|ice time|possession)\b/i.test(text.slice(index + clause.length))
      )) return clause;
      return '';
    })
    .replace(/(^|[.!?]\s+)\s*,\s*([a-z])/g, (_, start, letter) => start + letter.toUpperCase())
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([,.!?;])/g, '$1')
    .replace(/,\s*([,.!?;])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.!?;:–—-]+/, '')
    .trim();
}
