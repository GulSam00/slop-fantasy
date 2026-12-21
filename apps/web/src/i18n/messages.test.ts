import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import ko from '../../messages/ko.json';
import { routing, type Locale } from './routing';

/**
 * 로케일 메시지 누락 검사 (CLAUDE.md: 새 메시지는 모든 로케일에 함께 추가한다).
 *
 * 키만 비교하면 "{year}년"처럼 자리표시자를 빠뜨린 번역을 잡지 못한다.
 * 그래서 키마다 ICU 자리표시자 이름 집합도 비교한다.
 */

interface MessageTree {
  readonly [key: string]: string | MessageTree;
}

const catalogs: Record<Locale, MessageTree> = { en, ko };

function flatten(tree: MessageTree, prefix = ''): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    if (typeof value === 'string') {
      result.set(path, value);
    } else {
      for (const [childPath, childValue] of flatten(value, path)) result.set(childPath, childValue);
    }
  }
  return result;
}

/** ICU 메시지의 최상위 인자 이름: "{year}", "{count, plural, ...}"의 year, count */
function placeholders(message: string): string[] {
  const names = new Set<string>();
  for (const match of message.matchAll(/\{\s*([A-Za-z_][\w]*)\s*[,}]/g)) {
    const name = match[1];
    if (name !== undefined) names.add(name);
  }
  return [...names].sort();
}

const reference = flatten(catalogs[routing.defaultLocale]);

describe.each(routing.locales.filter((locale) => locale !== routing.defaultLocale))(
  '%s 메시지',
  (locale) => {
    const target = flatten(catalogs[locale]);

    it('기준 로케일과 키 집합이 같다', () => {
      expect([...target.keys()].sort()).toEqual([...reference.keys()].sort());
    });

    it('키마다 자리표시자가 같다', () => {
      for (const [key, message] of reference) {
        const translated = target.get(key);
        if (translated === undefined) continue; // 키 누락은 위 테스트가 보고한다
        expect({ key, placeholders: placeholders(translated) }).toEqual({
          key,
          placeholders: placeholders(message),
        });
      }
    });

    it('빈 문자열 번역이 없다', () => {
      const empty = [...target].filter(([, message]) => message.trim() === '').map(([key]) => key);
      expect(empty).toEqual([]);
    });
  },
);
