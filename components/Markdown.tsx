import { Text, View } from 'react-native';

import { useColors } from '@/components/ui';
import { type } from '@/constants/typography';

/** Notun işaretsiz, tek parça hali; satırda önizleme için. */
export function plainText(body: string): string {
  return body
    .split('\n')
    .map((line) => line.trim().replace(/^(## |- )/, '').replaceAll('**', ''))
    .filter(Boolean)
    .map((line) => (/[.,:;!?…]$/.test(line) ? line : `${line}.`))
    .join(' ');
}

function Inline({ text }: { text: string }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <Text key={index} style={type.smallBold}>
        {part.slice(2, -2)}
      </Text>
    ) : (
      part
    )
  );
}

/** Notlarda kullanılan sade biçim: **kalın**, ## başlık, - madde. */
export function Markdown({ body }: { body: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      {body.split('\n').map((line, index) => {
        const text = line.trim();
        if (!text) return <View key={index} style={{ height: 6 }} />;
        if (text.startsWith('## ')) {
          return (
            <Text key={index} style={[type.itemSmall, { color: c.text, marginTop: 4 }]}>
              {text.slice(3)}
            </Text>
          );
        }
        if (text.startsWith('- ')) {
          return (
            <View key={index} style={{ flexDirection: 'row', gap: 8 }}>
              <Text style={[type.small, { color: c.muted }]}>•</Text>
              <Text style={[type.small, { color: c.text, flex: 1 }]}>
                <Inline text={text.slice(2)} />
              </Text>
            </View>
          );
        }
        return (
          <Text key={index} style={[type.small, { color: c.text }]}>
            <Inline text={text} />
          </Text>
        );
      })}
    </View>
  );
}
