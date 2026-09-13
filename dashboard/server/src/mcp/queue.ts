/**
 * Minimal async queue bridging callback events (SDK stream `.on('text')`) into
 * an async iterator, so the ask generator can forward deltas the moment they
 * arrive instead of buffering them until the turn completes.
 */
export class AsyncQueue<T> {
  private items: T[] = [];
  private closed = false;
  private waiter: (() => void) | null = null;

  push(item: T): void {
    if (this.closed) return;
    this.items.push(item);
    this.wake();
  }

  close(): void {
    this.closed = true;
    this.wake();
  }

  private wake(): void {
    const waiter = this.waiter;
    this.waiter = null;
    waiter?.();
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    for (;;) {
      while (this.items.length > 0) {
        yield this.items.shift()!;
      }
      if (this.closed) return;
      await new Promise<void>((resolve) => {
        this.waiter = resolve;
      });
    }
  }
}
