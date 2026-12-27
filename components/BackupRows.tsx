import { useState } from 'react';
import { Share, Switch } from 'react-native';

import { SettingsRow } from '@/components/SettingsRow';
import { Sheet, useSaving, useSheet } from '@/components/Sheet';
import { Field, PrimaryButton, useColors } from '@/components/ui';
import { ask } from '@/lib/ask';
import { BackupError, stringifyBackup } from '@/lib/backup';
import { openBackupFile, writeBackupFile } from '@/lib/backupFile';
import { confirmAction } from '@/lib/confirm';
import { formatTurkishDay } from '@/lib/dates';
import {
  backUpNow,
  backupFileName,
  canBackUpToPhone,
  changeBackupFolder,
  folderName,
  turnOnAutoBackup,
} from '@/lib/phoneBackup';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

/** Yedeği telefona alma, paylaşma, dosyadan ya da metinden geri yükleme. */
export function BackupRows() {
  const c = useColors();
  const pasteSheet = useSheet();
  const [paste, setPaste] = useState('');
  const importBackup = useAppStore((state) => state.importBackup);
  const { folder, auto, next } = useAppStore((state) => state.backupPlan);
  const setBackupPlan = useAppStore((state) => state.setBackupPlan);
  const isAuto = auto && folder !== '';

  const openPaste = () => {
    setPaste('');
    pasteSheet.show();
  };

  const runImport = async (work: () => Promise<void>) => {
    try {
      await pasteSheet.form.whileSaving(work);
      setPaste('');
      pasteSheet.close();
      ask('Yedek yüklendi', 'Yedekteki dersler, program ve notlar artık bu telefonda.');
    } catch (error) {
      console.warn('Yedek yüklenemedi', error);
      ask(
        'Yedek yüklenemedi',
        error instanceof BackupError
          ? error.message
          : 'Yedek bozuk ya da telefonda yer kalmamış olabilir. Mevcut verilerin olduğu gibi duruyor.'
      );
    }
  };

  const confirmWipeThen = (work: () => Promise<void>) => {
    confirmAction(
      'Mevcut veriler silinsin mi?',
      'Bu telefondaki bütün kayıtlar silinir, yerine yedektekiler gelir. Geri alınamaz.',
      () => runImport(work),
      'Sil ve yükle'
    );
  };

  const run = useSaving();
  /** Yarıda kalan paylaşım sessiz geçilmez, sürerken ikincisi başlamaz. */
  const guarded = (work: () => Promise<unknown>) => () =>
    run(async () => {
      try {
        await work();
      } catch (error) {
        console.warn('Yedek paylaşılamadı', error);
        ask('Yedek paylaşılamadı', 'Kayıtların telefonda duruyor. Yeniden dene.');
      }
    });

  const onShare = guarded(async () => {
    const { File, Paths } = await import('expo-file-system');
    const Sharing = await import('expo-sharing');
    const state = useAppStore.getState();
    if (!(await Sharing.isAvailableAsync())) {
      // Yazıya fotoğraflar sığmaz.
      await Share.share({ message: stringifyBackup(state), title: 'UniMan yedek' });
      return;
    }
    if (state.notes.some((note) => note.imageUri)) useToast.getState().show('Yedek hazırlanıyor');
    const file = new File(Paths.cache, backupFileName('yedek'));
    const missing = await writeBackupFile(file, state);
    const share = () =>
      Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream', dialogTitle: 'UniMan yedek' });
    if (missing === 0) {
      await share();
      return;
    }
    ask(`${missing} fotoğraf okunamadı`, 'Yedeğe girmedi. Diğer kayıtların hepsi içinde.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Paylaş', onPress: guarded(share) },
    ]);
  });

  const onImportPaste = () => {
    if (!paste.trim()) {
      ask('Metin boş', 'Yedeğin metnini alana yapıştır.');
      return;
    }
    confirmWipeThen(() => importBackup(paste));
  };

  const onImportFile = async () => {
    try {
      const DocumentPicker = await import('expo-document-picker');
      const { File } = await import('expo-file-system');
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      confirmWipeThen(openBackupFile(new File(result.assets[0].uri)));
    } catch (error) {
      console.warn('Yedek dosyası açılamadı', error);
      ask('Dosya açılamadı', 'Başka bir dosya dene ya da yedeğin metnini yapıştır.');
    }
  };

  return (
    <>
      {canBackUpToPhone ? (
        <>
          <SettingsRow title="Yedek al" detail="Telefonda seçtiğin klasöre kaydedilir" onPress={() => void backUpNow()} />
          <SettingsRow
            title="Otomatik yedek"
            detail={isAuto ? `3 ayda bir, sıradaki ${formatTurkishDay(next)}` : '3 ayda bir telefona kaydedilir'}
            end={
              <Switch
                accessibilityLabel="Otomatik yedek"
                value={isAuto}
                onValueChange={(on) => void (on ? turnOnAutoBackup() : setBackupPlan({ auto: false }))}
                trackColor={{ true: c.accent, false: c.line }}
                thumbColor="#FFFFFF"
              />
            }
          />
          {folder ? <SettingsRow title="Yedek klasörü" detail={folderName(folder)} onPress={changeBackupFolder} /> : null}
          <SettingsRow title="Yedeği paylaş" detail="Başka telefona ya da bilgisayara gönder" onPress={onShare} />
        </>
      ) : (
        <SettingsRow title="Yedek al" detail="Dosyayı paylaş ya da kaydet" onPress={onShare} />
      )}
      <SettingsRow title="Dosyadan geri yükle" detail="Bu telefondaki kayıtların yerine geçer" onPress={() => void onImportFile()} />
      <SettingsRow title="Metinden geri yükle" detail="Yedeği yazı olarak yapıştır" onPress={openPaste} />
      <Sheet sheet={pasteSheet} title="Metinden geri yükle">
        <Field
          label="Yedeğin metni"
          value={paste}
          onChangeText={setPaste}
          placeholder={'{"version":2, …'}
          multiline
          style={{ maxHeight: 260 }}
        />
        <PrimaryButton label="Yedeği yükle" onPress={onImportPaste} />
      </Sheet>
    </>
  );
}
