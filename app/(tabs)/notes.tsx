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
import { useAppStore } from '@/store/useAppStore';

const ALL = '';
/** Türkçe küçük harf: "İ" ile "i", "I" ile "ı" eşleşir. */
const lower = (text: string) => text.toLocaleLowerCase('tr');

export default function NotesScreen() {
  const params = useLocalSearchParams<{ ders?: string; istek?: string }>();
  const notes = useAppStore((state) => state.notes);
  const now = useClock(60000);
  const sheet = useSheet<NoteDraft>();
  const { show } = sheet;
  const [query, setQuery] = useState('');
  const [course, setCourse] = useState(ALL);
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    const courseName = params.ders?.trim();
    if (courseName) show({ courseName });
  }, [params.ders, params.istek, show]);

  const tags = useMemo(
    () =>
      [...new Set(notes.map((note) => note.courseName.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')),
    [notes]
  );
  const selected = tags.includes(course) ? course : ALL;
  const shown = useMemo(() => {
    const wanted = lower(query.trim());
    return notes
      .filter((note) => selected === ALL || note.courseName.trim() === selected)
      .filter((note) => lower(`${note.title}\n${note.body}\n${note.courseName}`).includes(wanted))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
  }, [notes, query, selected]);

  return (
    <Page
      header={
        <PageHeader
          title="Notlar"
          actions={<RoundButton icon="add" filled={notes.length > 0} label="Not yaz" onPress={() => show()} />}>
          {notes.length > 0 ? (
            <View style={{ gap: 12, marginTop: 10, marginBottom: 6 }}>
              <SearchField value={query} onChangeText={setQuery} placeholder="Notlarda ara" />
              {tags.length > 1 ? (
                <ChipRow
                  options={[{ key: ALL, label: 'Tümü' }, ...tags.map((tag) => ({ key: tag, label: tag }))]}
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
          {notes.length === 0 ? (
            <Empty
              title="Not yok"
              body="Derste aldığın notu yaz ya da tahtanın fotoğrafını ekle."
              action="Not yaz"
              onAction={() => show()}
            />
          ) : (
            <Empty title="Eşleşen not yok" body="Başka bir kelime dene ya da başka bir ders seç." />
          )}
        </View>
      ) : (
        <LineBoard>
          {shown.map((note, index) => (
            <NoteRow
              key={note.id}
              note={note}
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
        onAdded={(courseName) => {
          // Yeni not, arama ya da ders süzgecinin arkasında kalmasın.
          setQuery('');
          if (selected !== ALL) setCourse(courseName);
        }}
      />
    </Page>
  );
}
