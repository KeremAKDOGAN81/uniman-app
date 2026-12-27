import { useState } from 'react';
import { Share } from 'react-native';

import { SettingsRow } from '@/components/SettingsRow';
import { Sheet, useSaving, useSheet } from '@/components/Sheet';
import { Field, PrimaryButton } from '@/components/ui';
import { ask } from '@/lib/ask';
import { BackupError, stringifyBackup } from '@/lib/backup';
import { confirmAction } from '@/lib/confirm';
import { attachNoteImages } from '@/lib/noteImages';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

async function exportToFile(json: string): Promise<boolean> {
  try {
    const { File, Paths } = await import('expo-file-system');
    const Sharing = await import('expo-sharing');
    const file = new File(Paths.cache, `uniman-backup-${Date.now()}.json`);
    file.create({ overwrite: true });
    file.write(json);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'UniMan yedek',
      });
      return true;
    }
  } catch {
    // Native modül yok veya paylaşım başarısız
  }
  return false;
}

/** Yedeği paylaşma, dosyadan ya da metinden geri yükleme. */
export function BackupRows() {
  const pasteSheet = useSheet();
  const [paste, setPaste] = useState('');
  const importBackup = useAppStore((state) => state.importBackup);

  const openPaste = () => {
    setPaste('');
    pasteSheet.show();
  };

  const runImport = async (raw: string) => {
    try {
      await pasteSheet.form.whileSaving(() => importBackup(raw));
      setPaste('');
      pasteSheet.close();
      ask('Yedek yüklendi', 'Yedekteki dersler, program ve notlar artık bu telefonda.');
    } catch (error) {
      ask(
        'Yedek yüklenemedi',
        error instanceof BackupError
          ? error.message
          : 'Dosya eksik veya bozuk. Mevcut verilerin olduğu gibi duruyor. UniMan yedeğini dosyadan seç veya olduğu gibi yapıştır.'
      );
    }
  };

  const confirmWipeThenImport = (raw: string) => {
    confirmAction(
      'Mevcut veriler silinsin mi?',
      'Bu telefondaki bütün kayıtlar silinir, yerine yedektekiler gelir. Geri alınamaz.',
      () => runImport(raw),
      'Sil ve yükle'
    );
  };

  const run = useSaving();
  /** Yarıda kalan yedek sessiz geçilmez, sürerken ikincisi başlamaz. */
  const guarded = (work: () => Promise<unknown>) => () =>
    run(async () => {
      try {
        await work();
      } catch (error) {
        console.warn('Yedek alınamadı', error);
        ask('Yedek alınamadı', 'Kayıtların telefonda duruyor. Yeniden dene.');
      }
    });

  const onExport = guarded(async () => {
    const state = useAppStore.getState();
    const hasPhotos = state.notes.some((note) => note.imageUri);
    if (hasPhotos) useToast.getState().show('Yedek hazırlanıyor');
    const { notes, missing } = await attachNoteImages(state.notes);
    // Metin olarak paylaşımda fotoğraflar sığmaz.
    const shareText = () => Share.share({ message: stringifyBackup(state), title: 'UniMan yedek' });
    const share = async () => {
      if (await exportToFile(stringifyBackup({ ...state, notes }))) return;
      if (!hasPhotos) {
        await shareText();
        return;
      }
      ask('Yedek dosyası paylaşılamadı', 'Yazı olarak paylaşabilirsin ama not fotoğrafları içinde olmaz.', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Yazı olarak paylaş', onPress: guarded(shareText) },
      ]);
    };
    if (missing === 0) {
      await share();
      return;
    }
    ask(`${missing} fotoğraf okunamadı`, 'Yedeğe girmez. Diğer kayıtların hepsi girer.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Yedeği al', onPress: guarded(share) },
    ]);
  });

  const onImportPaste = () => {
    if (!paste.trim()) {
      ask('Metin boş', 'Yedeğin metnini alana yapıştır.');
      return;
    }
    confirmWipeThenImport(paste);
  };

  const onImportFile = async () => {
    try {
      const DocumentPicker = await import('expo-document-picker');
      const { File } = await import('expo-file-system');
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const file = new File(result.assets[0].uri);
      const raw = await file.text();
      confirmWipeThenImport(raw);
    } catch {
      ask(
        'Dosya açılamadı',
        'Başka bir dosya dene ya da yedeğin metnini yapıştır.'
      );
    }
  };

  return (
    <>
      <SettingsRow title="Yedek al" detail="Dosyayı paylaş ya da kaydet" onPress={onExport} />
      <SettingsRow title="Dosyadan geri yükle" detail="Bu telefondaki kayıtların yerine geçer" onPress={() => void onImportFile()} />
      <SettingsRow title="Metinden geri yükle" detail="Yedeği yazı olarak yapıştır" onPress={openPaste} />
      <Sheet sheet={pasteSheet} title="Metinden geri yükle">
        <Field
          label="Yedeğin metni"
          value={paste}
          onChangeText={setPaste}
          placeholder={'{ "version": …'}
          multiline
          style={{ maxHeight: 260 }}
        />
        <PrimaryButton label="Yedeği yükle" onPress={onImportPaste} />
      </Sheet>
    </>
  );
}
