/** Alttan açılan sayfanın açılış sırası ve kapanınca yapılacak işler. */
export function createSheetTurns() {
  let current = 0;
  let isClosed = true;
  let waiting: (() => void)[] = [];
  return {
    /** Yeni açılışın numarası. */
    open(): number {
      isClosed = false;
      return ++current;
    },
    /**
     * `after`, ekranda sayfa kalmayınca çalışır; kayıt sürerken sayfa kapatıldıysa hemen.
     * Sayfa başka bir kayıt için yeniden açıldıysa `false` döner, o kapatılmamalıdır.
     */
    close(turn: number, after?: () => void): boolean {
      if (after && isClosed) after();
      else if (after) waiting.push(after);
      return turn === current;
    },
    /** Sayfa ekrandan tamamen kalktı. */
    closed(): void {
      isClosed = true;
      const ready = waiting;
      waiting = [];
      ready.forEach((run) => run());
    },
  };
}
