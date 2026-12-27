import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { NoteSheet, type NoteDraft } from '@/components/forms/NoteSheet';
import { LineBoard } from '@/components/line/LineBoard';
import { NoteRow } from '@/components/NoteRow';
import { Page, PageHeader } from '@/components/Page';
import { useSheet } from '@/components/Sheet';
import { ChipRow, Empty, PAGE_PADDING, RoundButton, SearchField } from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import { useTermCourses } from '@/hooks/useTermData';
import { courseLabel, visibleNotes } from '@/lib/termScope';
import { useAppStore } from '@/store/useAppStore';

const ALL = 0;

export default function NotesScreen() {
  const params = useLocalSearchParams<{ ders?: string; istek?: string }>();
  const notes = useAppStore((state) => state.notes);
  const courses = useAppStore((state) => state.courses);
  const terms = useAppStore((state) => state.terms);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const termCourses = useTermCourses();
  const now = useClock(60000);
  const sheet = useSheet<NoteDraft>();
  const { show } = sheet;
  const [query, setQuery] = useState('');
  const [course, setCourse] = useState(ALL);
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    if (params.ders) show({ courseId: Number(params.ders) });
  }, [params.ders, params.istek, show]);

  // Arama bütün dönemlere bakar; ders süzgeci yalnızca bu dönemin listesi içindir.
  const searching = query.trim() !== '';
  const tags = useMemo(() => {
    const noted = new Set(notes.map((note) => note.courseId));
    return termCourses.filter((item) => noted.has(item.id)).sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }, [notes, termCourses]);
  const selected = !searching && tags.some((item) => item.id === course) ? course : ALL;
  const shown = useMemo(
    () =>
      visibleNotes(notes, courses, activeTermId, query)
        .filter((note) => selected === ALL || note.courseId === selected)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt)),
    [notes, courses, activeTermId, query, selected]
  );
  const none = shown.length === 0 && !searching;

  return (
    <Page
      header={
        <PageHeader
          title="Notlar"
          actions={<RoundButton icon="add" filled={!none} label="Not yaz" onPress={() => show()} />}>
          {notes.length > 0 ? (
            <View style={{ gap: 12, marginTop: 10, marginBottom: 6 }}>
              <SearchField value={query} onChangeText={setQuery} placeholder="Notlarda ara" />
              {tags.length > 1 && !searching ? (
                <ChipRow
                  options={[{ key: ALL, label: 'Tümü' }, ...tags.map((item) => ({ key: item.id, label: item.name }))]}
                  value={selected}
                  onChange={setCourse}
                />
              ) : null}
            </View>
          ) : null}
        </PageHeader>
      }>
      {shown.length === 0 ? (
        <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 22 }}>
          {none ? (
            <Empty
              title="Not yok"
              body={
                notes.length === 0
                  ? 'Derste aldığın notu yaz ya da tahtanın fotoğrafını ekle.'
                  : 'Bu dönem not yazmadın. Eski dönemlerin notlarını arayarak bulursun.'
              }
              action="Not yaz"
              onAction={() => show()}
            />
          ) : (
            <Empty title="Eşleşen not yok" body="Başka bir kelime dene." />
          )}
        </View>
      ) : (
        <LineBoard>
          {shown.map((note, index) => (
            <NoteRow
              key={note.id}
              note={note}
              course={courseLabel(note.courseId, courses, terms, activeTermId)}
              now={now}
              index={index}
              last={index === shown.length - 1}
              open={openId === note.id}
              onToggle={() => setOpenId((last) => (last === note.id ? null : note.id))}
              onEdit={() => show({ item: note })}
            />
          ))}
        </LineBoard>
      )}
      <NoteSheet
        sheet={sheet}
        onAdded={(courseId) => {
          // Yeni not, arama ya da ders süzgecinin arkasında kalmasın.
          setQuery('');
          if (course !== ALL) setCourse(courseId ?? ALL);
        }}
      />
    </Page>
  );
}
