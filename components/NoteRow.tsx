import { useState } from 'react';
import { Image, Text } from 'react-native';

import { LineItem } from '@/components/line/DayRows';
import { LineRow } from '@/components/line/LineBoard';
import { Markdown, plainText } from '@/components/Markdown';
import { Actions, SoftButton, useColors } from '@/components/ui';
import { confirmDelete } from '@/lib/confirm';
import { dayLabel } from '@/lib/dayLine';
import type { Note } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

const PREVIEW = 72;

/** Çizgi üzerinde bir not; açılınca tamamı, fotoğrafı ve işlemleri görünür. */
export function NoteRow({
  note,
  now,
  open,
  onToggle,
  onEdit,
  index,
  last,
  course,
}: {
  note: Note;
  now: Date;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  index: number;
  last: boolean;
  /** Dersin adı; ders sayfasında ve derssiz notta boş. */
  course?: string;
}) {
  const c = useColors();
  const toggleNotePinned = useAppStore((state) => state.toggleNotePinned);
  const removeNote = useAppStore((state) => state.removeNote);
  const text = plainText(note.body);
  const preview = text.length > PREVIEW ? `${text.slice(0, PREVIEW).replace(/[\s.,:;]*\S*$/, '')}…` : text;
  const facts = [
    note.pinned ? 'Sabit' : null,
    course,
    !open && note.imageUri ? 'fotoğraflı' : null,
  ].filter(Boolean);
  const detail = [facts.join(', '), open ? '' : preview].filter(Boolean).join('\n');

  return (
    <LineRow
      id={`not-${note.id}`}
      left={dayLabel(new Date(note.createdAt), now)}
      node={note.pinned ? 'filled' : 'open'}
      height={last ? 40 : 66}
      line={!last}
      index={index}>
      <LineItem title={note.title} detail={detail || undefined} open={open} onPress={onToggle}>
        {note.imageUri ? (
          <NotePhoto uri={note.imageUri} label={`${note.title} notunun fotoğrafı`} />
        ) : null}
        {note.body ? <Markdown body={note.body} /> : null}
        {!note.body && !note.imageUri ? <Text style={{ color: c.muted }}>Bu notun içi boş.</Text> : null}
        <Actions>
          <SoftButton label="Düzenle" onPress={onEdit} />
          <SoftButton label={note.pinned ? 'Sabiti kaldır' : 'Sabitle'} onPress={() => void toggleNotePinned(note.id)} />
          <SoftButton
            label="Sil"
            danger
            onPress={() => confirmDelete('Not silinsin mi?', note.title, () => removeNote(note.id))}
          />
        </Actions>
      </LineItem>
    </LineRow>
  );
}

/** Tahta fotoğrafı okunabilsin diye kırpılmadan, kendi oranıyla durur. */
function NotePhoto({ uri, label }: { uri: string; label: string }) {
  const c = useColors();
  const [ratio, setRatio] = useState(4 / 3);
  return (
    <Image
      source={{ uri }}
      accessibilityLabel={label}
      onLoad={({ nativeEvent: { source } }) => {
        if (source.width > 0 && source.height > 0) setRatio(source.width / source.height);
      }}
      style={{ width: '100%', aspectRatio: ratio, borderRadius: 14, backgroundColor: c.soft }}
    />
  );
}
