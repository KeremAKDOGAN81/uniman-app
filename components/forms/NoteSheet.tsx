import { useState } from 'react';
import { Image } from 'react-native';

import { CourseField } from '@/components/forms/CourseField';
import { Sheet, type SheetHandle } from '@/components/Sheet';
import { Actions, Field, PrimaryButton, SoftButton, useColors } from '@/components/ui';
import { ask } from '@/lib/ask';
import { hapticSuccess } from '@/lib/haptics';
import { pickNoteImage } from '@/lib/pickNoteImage';
import { useToast } from '@/lib/toast';
import type { Note } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

export type NoteDraft = { courseName?: string; item?: Note };

export function NoteSheet({ sheet, onAdded }: { sheet: SheetHandle<NoteDraft>; onAdded?: (courseName: string) => void }) {
  return (
    <Sheet sheet={sheet} title={sheet.value?.item ? 'Notu düzenle' : 'Not yaz'}>
      <NoteForm draft={sheet.value ?? {}} close={sheet.close} onAdded={onAdded} />
    </Sheet>
  );
}

function NoteForm({
  draft: { courseName: startCourse, item },
  close,
  onAdded,
}: {
  draft: NoteDraft;
  close: SheetHandle<NoteDraft>['close'];
  onAdded?: (courseName: string) => void;
}) {
  const c = useColors();
  const addNote = useAppStore((state) => state.addNote);
  const updateNote = useAppStore((state) => state.updateNote);
  const toast = useToast((state) => state.show);
  const [courseName, setCourseName] = useState(item?.courseName ?? startCourse ?? '');
  const [title, setTitle] = useState(item?.title ?? '');
  const [body, setBody] = useState(item?.body ?? '');
  const [imageUri, setImageUri] = useState(item?.imageUri ?? '');

  const pick = async () => {
    const uri = await pickNoteImage();
    if (uri) setImageUri(uri);
  };

  const save = async () => {
    if (!title.trim()) {
      ask('Başlık boş', 'Nota bir başlık yaz.');
      return;
    }
    if (!courseName.trim()) {
      ask('Ders boş', 'Notun hangi derse ait olduğunu yaz ya da seç.');
      return;
    }
    const input = { title: title.trim(), body: body.trim(), courseName: courseName.trim(), imageUri };
    if (item) await updateNote(item.id, input);
    else await addNote(input);
    hapticSuccess();
    toast(item ? 'Not güncellendi' : 'Not eklendi');
    if (!item) onAdded?.(input.courseName);
    close();
  };

  return (
    <>
      <Field label="Başlık" value={title} onChangeText={setTitle} placeholder="Ağaçlar, özet" />
      <Field
        label="Not"
        value={body}
        onChangeText={setBody}
        placeholder={'## Başlık\n- madde\n**kalın** yazı'}
        multiline
      />
      <CourseField value={courseName} onChange={setCourseName} />
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          accessibilityLabel="Nota eklenen fotoğraf"
          style={{ width: '100%', height: 190, borderRadius: 14, backgroundColor: c.soft }}
          resizeMode="cover"
        />
      ) : null}
      <Actions>
        <SoftButton label={imageUri ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'} onPress={() => void pick()} />
        {imageUri ? <SoftButton label="Fotoğrafı kaldır" danger onPress={() => setImageUri('')} /> : null}
      </Actions>
      <PrimaryButton label={item ? 'Değişiklikleri kaydet' : 'Notu ekle'} onPress={() => void save()} />
    </>
  );
}
