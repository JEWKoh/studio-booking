import { count } from './plural';

describe('NF-FE-06 plurals', () => {
  it.each([
    [0, 'class', 'classes', '0 classes'],
    [1, 'class', 'classes', '1 class'],
    [3, 'class', 'classes', '3 classes'],
    [1, 'person', 'people', '1 person'],
    [2, 'person', 'people', '2 people'],
    [1, 'seat', 'seats', '1 seat'],
  ])('T-FE-012: %s %s is written "%s"', (n: number, one: string, many: string, expected: string) => {
    expect(count(n, one, many)).toBe(expected);
  });
});
