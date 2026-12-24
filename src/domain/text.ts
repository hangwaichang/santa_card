// 祝福文字(FR-009)

export const MAX_TO = 12;
export const MAX_MESSAGE = 40;
export const DEFAULT_MESSAGE = '聖誕快樂，新年快樂!';
export const HEADLINE = 'Merry Christmas!';

/** 依「字」(含表情符號)截斷 */
export function limit(s: string, max: number): string {
  return Array.from(s).slice(0, max).join('');
}

export interface CardText {
  /** 例「給 小明:」;沒有收件人時為空字串 */
  to: string;
  message: string;
}

export function cardText(to: string, message: string): CardText {
  const t = limit(to.trim(), MAX_TO);
  const m = limit(message.trim(), MAX_MESSAGE);
  return { to: t ? `給 ${t}:` : '', message: m || DEFAULT_MESSAGE };
}

/** 依寬度切行：英文盡量在空白處斷，中文逐字斷；保留使用者的換行 */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    // 把字串切成「英文單字(含後面的空白)」或「單一字元」
    const tokens = para.match(/[A-Za-z0-9'’!?.,-]+\s*|\s+|./gu) ?? [];
    let line = '';
    for (const tok of tokens) {
      const next = line + tok;
      if (measure(next.trimEnd()) <= maxWidth || line === '') {
        line = next;
        // 單一單字就超寬：逐字切
        while (measure(line.trimEnd()) > maxWidth && Array.from(line.trimEnd()).length > 1) {
          const chars = Array.from(line);
          let i = chars.length - 1;
          while (i > 1 && measure(chars.slice(0, i).join('')) > maxWidth) i--;
          out.push(chars.slice(0, i).join(''));
          line = chars.slice(i).join('');
        }
      } else {
        out.push(line.trimEnd());
        line = tok.trimStart();
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}
