import { useContext, useState } from 'react';
import { Image } from 'react-native';

import { CourseField } from '@/components/forms/CourseField';
import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { SheetFormContext } from '@/components/sheetForm';
import { Actions, Field, SoftButton, useColors } from '@/components/ui';
import { useCourse } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import { offerRepeat, resolveCourse, type CourseChoice } from '@/lib/courseChoice';
import { hapticSuccess } from '@/lib/haptics';
import { pickNoteImage } from '@/lib/pickNoteImage';
import { useToast } from '@/lib/toast';
import type { Note } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

export type NoteDraft = { courseId?: number; item?: Note };

export function NoteSheet({ sheet, onAdded }: { sheet: SheetHandle<NoteDraft>; onAdded?: (courseId: number | null) => void }) {
  return (
    <Sheet sheet={sheet} title={sheet.value?.item ? 'Notu düzenle' : 'Not yaz'}>
      <NoteForm draft={sheet.value ?? {}} close={sheet.close} onAdded={onAdded} />
    </Sheet>
  );
}

function NoteForm({
  draft: { courseId: startCourseId, item },
  close,
  onAdded,
}: {
  draft: NoteDraft;
  close: SheetHandle<NoteDraft>['close'];
  onAdded?: (courseId: number | null) => void;
}) {
  const c = useColors();
  const addNote = useAppStore((state) => state.addNote);
  const updateNote = useAppStore((state) => state.updateNote);
  const toast = useToast((state) => state.show);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const course = useCourse(item ? item.courseId : startCourseId);
  const [choice, setChoice] = useState<CourseChoice>({ courseId: course?.id ?? null, name: course?.name ?? '' });
  const [title, setTitle] = useState(item?.title ?? '');
  const [body, setBody] = useState(item?.body ?? '');
  const [imageUri, setImageUri] = useState(item?.imageUri ?? '');

  const { markEdited } = useContext(SheetFormContext);
  const changeImage = (uri: string) => {
    markEdited();
    setImageUri(uri);
  };
  const pick = async () => {
    const uri = await pickNoteImage();
    if (uri) changeImage(uri);
  };

  const save = async () => {
    if (!title.trim()) {
      ask('Başlık boş', 'Nota bir başlık yaz.');
      return;
    }
    const { courseId, repeats } = await resolveCourse(choice);
    const input = { courseId, title: title.trim(), body: body.trim(), imageUri };
    if (item) await updateNote(item.id, input);
    else await addNote(input);
    hapticSuccess();
    toast(item ? 'Not güncellendi' : 'Not eklendi');
    if (!item) onAdded?.(courseId);
    close(() => offerRepeat(courseId, repeats));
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
      <CourseField
        label="Ders (isteğe bağlı)"
        value={choice}
        onChange={setChoice}
        termId={course?.termId ?? activeTermId}
        allowNew={!item}
        optional
      />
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
        {imageUri ? <SoftButton label="Fotoğrafı kaldır" danger onPress={() => changeImage('')} /> : null}
      </Actions>
      <SaveButton label={item ? 'Değişiklikleri kaydet' : 'Notu ekle'} onSave={save} />
    </>
  );
}
