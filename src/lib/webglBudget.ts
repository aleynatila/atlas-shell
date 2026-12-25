/**
 * Browsers allow only about 16 WebGL contexts per page and drop the oldest one
 * past that, and each context holds GPU memory. Terminals therefore share a small
 * budget: the most recently shown ones keep WebGL, so switching between them stays
 * instant, and hidden ones beyond that give theirs up until shown again.
 */
export interface WebglOwner {
  isVisible: () => boolean;
  /** Dispose the WebGL renderer. Called at most once per `touch`. */
  release: () => void;
}

export const MAX_WEBGL_TERMINALS = 4;

/** Least recently shown first. */
const owners: WebglOwner[] = [];

/** `owner` was just shown with WebGL: mark it most recent and evict beyond the budget. */
export function touchWebgl(owner: WebglOwner) {
  dropWebgl(owner);
  owners.push(owner);
  while (owners.length > MAX_WEBGL_TERMINALS) {
    const i = owners.findIndex((o) => o !== owner && !o.isVisible());
    if (i < 0) return; // everything is on screen
    const [evicted] = owners.splice(i, 1);
    evicted!.release();
  }
}

/** `owner` no longer has a WebGL renderer. */
export function dropWebgl(owner: WebglOwner) {
  const i = owners.indexOf(owner);
  if (i >= 0) owners.splice(i, 1);
}
