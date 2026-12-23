/** A count with the right noun: "1 class", "3 classes", "2 people" (NF-FE-06). */
export function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
