export interface OutlineItem {
  id: string;
  title: string;
  description: string;
}

export interface OutlineDocument {
  items: OutlineItem[];
}

export interface PositionedOutlineItem extends OutlineItem {
  position: number;
}

export function withPositions(items: OutlineItem[]): PositionedOutlineItem[] {
  return items.map((item, index) => ({ ...item, position: index + 1 }));
}

export function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
