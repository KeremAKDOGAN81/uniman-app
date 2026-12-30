import { useContext, useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';

import { CourseField } from '@/components/forms/CourseField';
import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { SheetFormContext } from '@/components/sheetForm';
import { Actions, Field, SoftButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useCourse } from '@/hooks/useTermData';
import { useUnsavedNote } from '@/hooks/useUnsavedNote';
import { ask } from '@/lib/ask';
import { chosenCourse, courseToSave, offerRepeat, openedCourse, type CourseChoice } from '@/lib/courseChoice';
import { hapticSuccess } from '@/lib/haptics';
import { pickNoteImage } from '@/lib/pickNoteImage';
import { useToast } from '@/lib/toast';
import type { Note, UnsavedNote } from '@/lib/types';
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
  const blank: UnsavedNote = {
    itemId: item?.id ?? null,
    courseId: course?.id ?? null,
    courseName: course?.name ?? '',
    title: item?.title ?? '',
    body: item?.body ?? '',
    imageUri: item?.imageUri ?? '',
  };
  const [unsaved, setUnsaved] = useState(
    () => useAppStore.getState().unsavedNotes.find(({ itemId }) => itemId === blank.itemId) ?? null
  );
  const [note, setNote] = useState(unsaved ?? blank);
  const { title, body, imageUri } = note;
  const choice: CourseChoice = { courseId: note.courseId, name: note.courseName };
  const change = (part: Partial<UnsavedNote>) => setNote((last) => ({ ...last, ...part }));
  const isBlank = JSON.stringify(note) === JSON.stringify(blank);
  const forget = useUnsavedNote(blank.itemId, isBlank ? null : note, unsaved !== null);

  const { markEdited } = useContext(SheetFormContext);
  useEffect(() => {
    if (unsaved) markEdited();
  }, [markEdited, unsaved]);
  const startOver = () => {
    setUnsaved(null);
    setNote(blank);
  };
  const changeImage = (uri: string) => {
    markEdited();
    change({ imageUri: uri });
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
    const courseId = courseToSave(choice);
    const input = { courseId, title: title.trim(), body: body.trim(), imageUri };
    if (item) await updateNote(item.id, input);
    else await addNote(input);
    forget();
    hapticSuccess();
    toast(item ? 'Not güncellendi' : 'Not eklendi');
    if (!item) onAdded?.(chosenCourse(choice)?.id ?? null);
    close(() => offerRepeat(openedCourse(courseId)));
  };

  return (
    <>
      {unsaved ? (
        <View style={{ gap: 10 }}>
          <Text style={[type.body, { color: c.muted }]}>Bu not kaydedilmeden kalmıştı, kaldığın yerden sürdürebilirsin.</Text>
          <Actions>
            <SoftButton label={item ? 'Kayıtlı hâline dön' : 'Boş nota başla'} onPress={startOver} />
          </Actions>
        </View>
      ) : null}
      <Field label="Başlık" value={title} onChangeText={(text) => change({ title: text })} placeholder="Ağaçlar, özet" />
      <Field
        label="Not"
        value={body}
        onChangeText={(text) => change({ body: text })}
        placeholder={'## Başlık\n- madde\n**kalın** yazı'}
        multiline
      />
      <CourseField
        label="Ders (isteğe bağlı)"
        value={choice}
        onChange={(next) => change({ courseId: next.courseId, courseName: next.name })}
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
