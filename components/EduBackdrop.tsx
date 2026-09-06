import { View } from 'react-native';

import { useColors } from '@/components/ui';

/** Quiet paper backdrop — no purple Edu blobs */
export function EduBackdrop() {
  const c = useColors();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <View
        style={{
          position: 'absolute',
          top: -80,
          right: -50,
          width: 180,
          height: 180,
          borderRadius: 999,
          backgroundColor: `${c.accent}08`,
        }}
      />
    </View>
  );
}
