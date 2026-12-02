export type Money = number;

interface Base {
  id: string;
  rating: number;
}

export interface Product extends Base {
  name: string;
  price: Money;
  stock?: number | null;
}

export declare function percent(value: number): number;
export function label(value: number): string {
  return String(value);
}
