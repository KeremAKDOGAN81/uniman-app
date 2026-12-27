/** Alttan açılan sayfanın açılış sırası ve kapanınca yapılacak işler. */
export function createSheetTurns() {
  let current = 0;
  let isClosed = true;
  let edited = false;
  let saving = 0;
  let waiting: (() => void)[] = [];
  return {
    /** Yeni açılışın numarası. */
    open(): number {
      isClosed = false;
      edited = false;
      return ++current;
    },
    /** Formda bir şey değişti; sorulmadan kapatılırsa kaybolur. */
    markEdited(): void {
      edited = true;
    },
    isEdited: () => edited,
    /** Kayıt sürerken sayfadan çıkılmaz; kayıt bitince sayfayı form kapatır. */
    async whileSaving<T>(work: () => Promise<T>): Promise<T> {
      saving++;
      try {
        return await work();
      } finally {
        saving--;
      }
    },
    isSaving: () => saving > 0,
    /**
     * `after`, ekranda sayfa kalmayınca çalışır; kayıt sürerken sayfa kapatıldıysa hemen.
     * Sayfa başka bir kayıt için yeniden açıldıysa `false` döner, o kapatılmamalıdır.
     */
    close(turn: number, after?: () => void): boolean {
      if (after && isClosed) after();
      else if (after) waiting.push(after);
      if (turn !== current) return false;
      edited = false;
      return true;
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
