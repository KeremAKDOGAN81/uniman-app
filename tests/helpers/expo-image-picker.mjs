// expo-image-picker'ın kullanılan kısmı: telefonun kendi fotoğraf seçicisi.
let answer;
/** Seçilecek fotoğrafın adresi; null ise vazgeçilir, hata ise seçici açılamaz. */
export function setPhoto(next) {
  answer = next;
}
/** Galerinin tamamına erişimi kapatan kullanıcı. */
export async function requestMediaLibraryPermissionsAsync() {
  return { granted: false };
}
export async function launchImageLibraryAsync() {
  if (answer instanceof Error) throw answer;
  return answer ? { canceled: false, assets: [{ uri: answer }] } : { canceled: true, assets: null };
}
