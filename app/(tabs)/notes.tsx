import { useEffect, useMemo, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { CourseChipRow } from '@/components/CourseChipRow';
import { SwipeTabShell } from '@/components/SwipeTabShell';
import {
  EduColorCard,
  EduFormCard,
  EduPageHeader,
  EduSearchBar,
  EduSectionTitle,
} from '@/components/edu';
import {
  Chip,
  EmptyState,
  Field,
  GhostButton,
  Muted,
  PrimaryButton,
  Screen,
  useColors,
} from '@/components/ui';
import { confirmDelete } from '@/lib/confirm';
import { collectCourseNames } from '@/lib/courseCatalog';
import { colorForCourseName, emojiForCourse } from '@/lib/courseColor';
import { formatDateTime } from '@/lib/dates';
import { renderMarkdownPreview } from '@/lib/markdownPreview';
import { pickNoteImage } from '@/lib/pickNoteImage';
import { hapticSuccess } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';

export default function NotesScreen() {
  const c = useColors();
  const params = useLocalSearchParams<{ ders?: string | string[] }>();
  const courseParam = Array.isArray(params.ders) ? params.ders[0] : params.ders;
  const notes = useAppStore((state) => state.notes);
  const courses = useAppStore((state) => state.courses);
  const schedule = useAppStore((state) => state.schedule);
  const attendance = useAppStore((state) => state.attendance);
  const examTargets = useAppStore((state) => state.examTargets);
  const reminders = useAppStore((state) => state.reminders);
  const addNote = useAppStore((state) => state.addNote);
  const updateNote = useAppStore((state) => state.updateNote);
  const removeNote = useAppStore((state) => state.removeNote);
  const toggleNotePinned = useAppStore((state) => state.toggleNotePinned);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [courseName, setCourseName] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [query, setQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState<string | null>(null);

  const courseSuggestions = useMemo(
    () => collectCourseNames({ courses, schedule, attendance, examTargets, notes, reminders }),
    [courses, schedule, attendance, examTargets, notes, reminders]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((note) => {
      if (courseFilter && note.courseName.trim() !== courseFilter) return false;
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.body.toLowerCase().includes(q) ||
        note.courseName.toLowerCase().includes(q)
      );
    }).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.id - a.id);
  }, [notes, query, courseFilter]);

  useEffect(() => {
    if (courseParam?.trim() && editingId === null) {
      setCourseName(courseParam.trim());
      setFormOpen(true);
    }
  }, [courseParam, editingId]);

  const resetForm = () => {
    setEditingId(null);
    setNoteTitle('');
    setNoteBody('');
    setImageUri('');
    setCourseName(courseParam?.trim() ?? '');
    setFormOpen(false);
  };

  const pickImage = async () => {
    const uri = await pickNoteImage();
    if (uri) setImageUri(uri);
  };

  const onSave = async () => {
    const heading = noteTitle.trim();
    const tag = courseName.trim();
    if (!heading) {
      Alert.alert('Eksik bilgi', 'Not başlığını yaz.');
      return;
    }
    if (!tag) {
      Alert.alert('Eksik bilgi', 'Hangi derse ait olduğunu seç veya yaz.');
      return;
    }
    if (editingId !== null) {
      await updateNote(editingId, { title: heading, body: noteBody.trim(), courseName: tag, imageUri });
    } else {
      await addNote({ title: heading, body: noteBody.trim(), courseName: tag, imageUri: imageUri || undefined });
    }
    hapticSuccess();
    resetForm();
  };

  const filterOptions = useMemo(() => {
    const tags = new Set<string>();
    for (const note of notes) {
      const tag = note.courseName.trim();
      if (tag) tags.add(tag);
    }
    return [...tags].sort((a, b) => a.localeCompare(b, 'tr'));
  }, [notes]);

  const formAccent = courseName.trim()
    ? colorForCourseName(courseName, schedule)
    : c.pink;

  return (
    <SwipeTabShell tab="notes">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Screen>
          <ScrollView contentContainerStyle={{ paddingBottom: 36, gap: 14 }} showsVerticalScrollIndicator={false}>
            <EduPageHeader
              badge="Notlar"
              title="Ders defterin"
              subtitle="Derslerine etiketli notlar yaz, ara ve sabitle. Programdan bir derse dokunarak da buraya gelebilirsin."
              accentColor={c.accent}
            />

            <EduFormCard
              title={editingId !== null ? 'Notu düzenle' : 'Hızlı not'}
              accent={formAccent}
              emoji={courseName.trim() ? emojiForCourse(courseName) : '📝'}
              collapsible
              open={formOpen || editingId !== null}
              onOpenChange={setFormOpen}
              collapsedHint="Dokunarak not formunu aç">
              <Field label="Ders etiketi" value={courseName} onChangeText={setCourseName} placeholder="Veri Yapıları" />
              <CourseChipRow names={courseSuggestions} selected={courseName} onSelect={setCourseName} />
              <Field label="Başlık" value={noteTitle} onChangeText={setNoteTitle} placeholder="Ağaçlar — özet" />
              <Field
                label="İçerik"
                value={noteBody}
                onChangeText={setNoteBody}
                placeholder={'## Özet\n- madde\n**kalın** vurgu'}
                multiline
              />
              <Muted>**kalın**, ## başlık ve - madde desteklenir.</Muted>
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={{ width: '100%', height: 180, borderRadius: 16, backgroundColor: c.line }}
                  resizeMode="cover"
                />
              ) : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <GhostButton label={imageUri ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'} onPress={() => void pickImage()} />
                {imageUri ? <GhostButton label="Fotoğrafı kaldır" danger onPress={() => setImageUri('')} /> : null}
              </View>
              <PrimaryButton label={editingId !== null ? 'Güncelle' : 'Notu kaydet'} onPress={onSave} />
              {editingId !== null ? <GhostButton label="Vazgeç" onPress={resetForm} /> : null}
            </EduFormCard>

            {notes.length > 0 ? (
              <>
                <EduSearchBar placeholder="Notlarda ara…" value={query} onChangeText={setQuery} />
                {filterOptions.length > 0 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    <Chip label="Tümü" selected={courseFilter === null} color={c.pink} onPress={() => setCourseFilter(null)} />
                    {filterOptions.map((tag) => (
                      <Chip
                        key={tag}
                        label={tag}
                        selected={courseFilter === tag}
                        color={colorForCourseName(tag, schedule)}
                        onPress={() => setCourseFilter(tag)}
                      />
                    ))}
                  </ScrollView>
                ) : null}
                <EduSectionTitle title="Kayıtlı notlar" />
              </>
            ) : null}

            {notes.length === 0 ? (
              <EmptyState
                emoji="📝"
                title="Henüz not yok"
                body="Yukarıdaki formu açıp ders etiketi, başlık ve içerik yaz. Programdan derse dokunarak da not açabilirsin."
              />
            ) : filtered.length === 0 ? (
              <EmptyState emoji="🔎" title="Eşleşen not yok" body="Başka bir kelime dene veya aramayı sil." />
            ) : (
              filtered.map((note) => {
                const accent = note.courseName.trim()
                  ? colorForCourseName(note.courseName, schedule)
                  : c.pink;
                return (
                  <EduColorCard
                    key={note.id}
                    accent={accent}
                    emoji={note.pinned ? '📌' : emojiForCourse(note.courseName || note.title)}
                    badge={note.pinned ? 'Sabitlendi' : note.courseName.trim() || 'NOT'}
                    title={note.title}
                    subtitle={formatDateTime(note.createdAt)}>
                    {note.imageUri ? (
                      <Image
                        source={{ uri: note.imageUri }}
                        style={{ width: '100%', height: 180, borderRadius: 16, backgroundColor: c.line }}
                        resizeMode="cover"
                      />
                    ) : null}
                    {note.body ? (
                      <View style={{ gap: 2 }}>
                        {renderMarkdownPreview(note.body, { color: c.text, fontSize: 15 }, { color: c.muted, fontSize: 15, lineHeight: 21 })}
                      </View>
                    ) : null}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                      <GhostButton label={note.pinned ? 'Sabiti kaldır' : 'Sabitle'} onPress={() => toggleNotePinned(note.id)} />
                      <GhostButton
                        label="Düzenle"
                        onPress={() => {
                          setEditingId(note.id);
                          setNoteTitle(note.title);
                          setNoteBody(note.body);
                          setCourseName(note.courseName);
                          setImageUri(note.imageUri ?? '');
                          setFormOpen(true);
                        }}
                      />
                      <GhostButton
                        label="Sil"
                        danger
                        onPress={() =>
                          confirmDelete('Not silinsin mi?', note.title, () => removeNote(note.id))
                        }
                      />
                    </View>
                  </EduColorCard>
                );
              })
            )}
          </ScrollView>
        </Screen>
      </KeyboardAvoidingView>
    </SwipeTabShell>
  );
}
