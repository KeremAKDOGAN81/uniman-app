// expo-image-manipulator'ın kullanılan kısmı: küçültülen fotoğrafı ayrı bir adrese yazar.
let failure;
/** Fotoğraf küçültülemez; null ile düzelir. */
export function setShrinkError(error) {
  failure = error;
}
export const SaveFormat = { JPEG: 'jpeg' };
export const ImageManipulator = {
  manipulate: (uri, { maxWidth, maxHeight }) => ({
    async renderAsync() {
      if (failure) throw failure;
      return {
        saveAsync: async ({ format }) => ({ uri: `${uri}-${maxWidth}x${maxHeight}.${format}` }),
        release() {},
      };
    },
    release() {},
  }),
};
