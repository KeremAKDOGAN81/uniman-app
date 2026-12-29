// Uygulamanın gerçek kodunu Node'da çalıştırır: "@/" yolunu çözer, telefon modüllerinin yerine sahtelerini koyar.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';

const root = new URL('../../', import.meta.url);
const fakes = {
  'react-native': './react-native.mjs',
  'expo-notifications': './expo-notifications.mjs',
  'expo-sqlite': './expo-sqlite.mjs',
  'expo-file-system': './expo-file-system.mjs',
  'expo-image-picker': './expo-image-picker.mjs',
  'expo-image-manipulator': './expo-image-manipulator.mjs',
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (fakes[specifier]) {
      return { url: new URL(fakes[specifier], import.meta.url).href, shortCircuit: true };
    }
    if (specifier.startsWith('@/')) {
      const url = new URL(`${specifier.slice(2)}.ts`, root);
      if (existsSync(url)) return { url: url.href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
