import { describe, expect, it } from 'vitest';
import { DEFAULT_MESSAGE, MAX_MESSAGE, MAX_TO, cardText, limit, wrapText } from '../../src/domain/text';

describe('祝福文字(FR-009)', () => {
  it('字數上限：收件人 12、祝福語 40,中文與表情符號都算 1 字', () => {
    expect(MAX_TO).toBe(12);
    expect(MAX_MESSAGE).toBe(40);
    expect(limit('一二三四五六七八九十一二三四', 12)).toBe('一二三四五六七八九十一二');
    expect(limit('🎄🎅⛄', 2)).toBe('🎄🎅');
  });

  it('留白用預設祝福語，沒有收件人就不顯示「給」', () => {
    expect(cardText('', '  ')).toEqual({ to: '', message: DEFAULT_MESSAGE });
    expect(cardText(' 小明 ', '天天開心')).toEqual({ to: '給 小明:', message: '天天開心' });
  });

  it('太長的字串會被截斷', () => {
    expect(Array.from(cardText('', 'a'.repeat(60)).message).length).toBe(40);
  });
});

describe('wrapText(自動換行)', () => {
  const measure = (s: string) => Array.from(s).length * 10; // 每字 10px

  it('依寬度切行，中文逐字切', () => {
    expect(wrapText('一二三四五六七', 30, measure)).toEqual(['一二三', '四五六', '七']);
  });
  it('英文盡量在空白處斷行', () => {
    expect(wrapText('Merry Christmas to you', 100, measure)).toEqual(['Merry', 'Christmas', 'to you']);
  });
  it('使用者的換行會保留', () => {
    expect(wrapText('第一行\n第二行', 100, measure)).toEqual(['第一行', '第二行']);
  });
});
