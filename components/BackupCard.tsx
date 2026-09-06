import { useCallback, useState } from 'react';
import { Alert, Share, Text, TextInput, View } from 'react-native';

import { Card, GhostButton, Muted, PrimaryButton, useColors } from '@/components/ui';
import { stringifyBackup } from '@/lib/backup';
import { confirmAction } from '@/lib/confirm';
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

export function BackupCard() {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [paste, setPaste] = useState('');
  const importBackup = useAppStore((state) => state.importBackup);

  const runImport = async (raw: string) => {
    try {
      await importBackup(raw);
      setPaste('');
      setOpen(false);
      Alert.alert('İçe aktarıldı', 'Yedekteki dersler, program ve notlar yüklendi.');
    } catch {
      Alert.alert('Yedek okunamadı', 'UniMan JSON yedeğini olduğu gibi yapıştır veya dosyadan seç.');
    }
  };

  const confirmWipeThenImport = (raw: string) => {
    confirmAction(
      'Mevcut veriler silinsin mi?',
      'İçe aktarma tüm mevcut ders, program, hatırlatma, not ve hesap kayıtlarını siler ve yedekle değiştirir. Bu işlem geri alınamaz.',
      () => runImport(raw),
      'Sil ve yükle'
    );
  };

  const onExport = async () => {
    const state = useAppStore.getState();
    const json = stringifyBackup({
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
      notes: state.notes,
    });
    const shared = await exportToFile(json);
    if (!shared) {
      await Share.share({
        message: json,
        title: 'UniMan yedek',
      });
    }
  };

  const onImportPaste = () => {
    if (!paste.trim()) {
      Alert.alert('Boş yedek', 'Önce JSON yapıştır veya dosyadan seç.');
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
      Alert.alert(
        'Dosya seçici yok',
        'Bu geliştirme sürümünde dosya modülü yüklü değil. JSON yedeği yapıştırarak içe aktarabilirsin.'
      );
    }
  };

  return (
    <Card style={{ gap: 8 }}>
      <Text style={{ color: c.text, fontWeight: '800' }}>Yedek</Text>
      <Muted>Telefon değişince notların kaybolmasın. Dosya olarak paylaş veya JSON yapıştır.</Muted>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <GhostButton label="Dışa aktar" onPress={onExport} />
        <GhostButton label="Dosyadan içe aktar" onPress={onImportFile} />
        <GhostButton label={open ? 'Vazgeç' : 'Yapıştır'} onPress={() => setOpen((value) => !value)} />
      </View>
      {open ? (
        <View style={{ gap: 8 }}>
          <TextInput
            value={paste}
            onChangeText={setPaste}
            placeholder="Yedek JSON yapıştır"
            placeholderTextColor={c.muted}
            multiline
            style={{
              minHeight: 90,
              borderWidth: 1,
              borderColor: c.line,
              borderRadius: 12,
              padding: 12,
              color: c.text,
              backgroundColor: c.bgElevated,
              textAlignVertical: 'top',
            }}
          />
          <PrimaryButton label="Yedeği yükle" onPress={onImportPaste} />
        </View>
      ) : null}
    </Card>
  );
}
