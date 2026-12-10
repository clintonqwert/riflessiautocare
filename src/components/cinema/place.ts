/**
 * Where a reader is, in terms that survive the page changing shape: which block
 * of the page they are in, and how far into it.
 *
 * Page pixels do not survive. Turning a phone makes every act a different
 * height, so the same scroll position lands somewhere else entirely.
 */
export interface Place {
  /** Index into the blocks the place was found in. */
  block: number;
  /**
   * How far the top of the screen is past the top of the block. Inside it, a
   * share of the block's height; before it, a (negative) share of the screen's.
   */
  into: number;
}

/** A block's position relative to the top of the screen, px. */
export interface BlockBox {
  top: number;
  height: number;
}

/**
 * How far down the screen the visitor is taken to be reading, as a share of it.
 * Below the very top, so a block with only its last line showing is not the one.
 */
const READING_LINE = 0.25;

export function findPlace(blocks: readonly BlockBox[], screen: number): Place | null {
  const line = screen * READING_LINE;
  const block = blocks.findIndex(({ top, height }) => top + height > line);
  if (block < 0) return null;
  const { top, height } = blocks[block];
  return { block, into: -top / (top > 0 ? screen : height) };
}

/** Where the top of the place's block belongs now, px from the top of the screen. */
export function placeTop({ into }: Place, height: number, screen: number): number {
  return -into * (into < 0 ? screen : height);
}
