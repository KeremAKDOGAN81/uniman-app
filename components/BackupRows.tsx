import { useState } from 'react';
import { Share } from 'react-native';

import { SettingsRow } from '@/components/SettingsRow';
import { Sheet, useSheet } from '@/components/Sheet';
import { Field, PrimaryButton } from '@/components/ui';
import { ask } from '@/lib/ask';
import { stringifyBackup } from '@/lib/backup';
import { confirmAction } from '@/lib/confirm';
import { attachNoteImages, type BackupNote } from '@/lib/noteImages';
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

  const runImport = async (raw: string) => {
    try {
      await importBackup(raw);
      setPaste('');
      pasteSheet.close();
      ask('Yedek yüklendi', 'Yedekteki dersler, program ve notlar artık bu telefonda.');
    } catch {
      ask(
        'Yedek yüklenemedi',
        'Dosya eksik veya bozuk. Mevcut verilerin olduğu gibi duruyor. UniMan yedeğini dosyadan seç veya olduğu gibi yapıştır.'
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

  const onExport = async () => {
    const state = useAppStore.getState();
    const toJson = (notes: BackupNote[]) =>
      stringifyBackup({
        theme: state.theme,
        profile: state.profile,
        activeSemester: state.activeSemester,
        morningSummaryEnabled: state.morningSummaryEnabled,
        letterScale: state.letterScale,
        courses: state.courses,
        schedule: state.schedule,
        reminders: state.reminders,
        examTargets: state.examTargets,
        attendance: state.attendance,
        notes,
      });
    const shared = await exportToFile(toJson(await attachNoteImages(state.notes)));
    if (!shared) {
      await Share.share({
        // Metin olarak paylaşımda fotoğraflar sığmaz.
        message: toJson(state.notes),
        title: 'UniMan yedek',
      });
    }
  };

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
      <SettingsRow title="Yedek al" detail="Dosyayı paylaş ya da kaydet" onPress={() => void onExport()} />
      <SettingsRow title="Dosyadan geri yükle" detail="Bu telefondaki kayıtların yerine geçer" onPress={() => void onImportFile()} />
      <SettingsRow title="Metinden geri yükle" detail="Yedeği yazı olarak yapıştır" onPress={() => pasteSheet.show()} />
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
