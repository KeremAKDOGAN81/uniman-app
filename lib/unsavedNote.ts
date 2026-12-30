import type { UnsavedNote } from '@/lib/types';

/** Yazmaya ara verilince saklanır; her harfte yazmak gereksiz. */
const PAUSE = 600;

type Storage = {
  keep: (note: UnsavedNote) => Promise<void>;
  drop: (itemId: number | null) => Promise<void>;
};

/**
 * Bir not formunun yarım kalanını saklar. `restored`: form, saklanmış yarım notla açıldı.
 * Hiç değişiklik yapılmayan form saklananlara dokunmaz.
 */
export function createNoteKeeper(itemId: number | null, restored: boolean, { keep, drop }: Storage) {
  let latest: UnsavedNote | null = null;
  let isKept = restored;
  let isSaving = false;
  let isDone = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const write = () => {
    if (isSaving || isDone) return;
    if (latest) {
      isKept = true;
      void keep(latest);
    } else if (isKept) {
      isKept = false;
      void drop(itemId);
    }
  };

  return {
    /** `note`, formda değişiklik yoksa null. */
    change(note: UnsavedNote | null): void {
      latest = note;
      clearTimeout(timer);
      timer = setTimeout(write, PAUSE);
    },
    /** Beklemeden saklar. */
    flush(): void {
      clearTimeout(timer);
      write();
    },
    /** Notu yazan iş, saklananı da siler; o sırada ve sonrasında saklanmaz. Yazılamazsa saklama sürer. */
    async save(work: () => Promise<void>): Promise<void> {
      isSaving = true;
      try {
        await work();
        isDone = true;
      } finally {
        isSaving = false;
        clearTimeout(timer);
        timer = setTimeout(write, PAUSE);
      }
    },
    /** Vazgeçildi; bundan sonra gelen değişiklik de saklanmaz. */
    finish(): void {
      latest = null;
      clearTimeout(timer);
      write();
      isDone = true;
    },
  };
}
