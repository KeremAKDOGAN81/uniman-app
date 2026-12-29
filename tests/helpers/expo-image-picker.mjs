// expo-image-picker'ın kullanılan kısmı: telefonun kendi fotoğraf seçicisi.
let answer;
/** Seçilecek fotoğrafın adresi ve özellikleri; null ise vazgeçilir, hata ise seçici açılamaz. */
export function setPhoto(next, details = { width: 3000, height: 4000, mimeType: 'image/jpeg' }) {
  answer = typeof next === 'string' ? { uri: next, ...details } : next;
}
/** Galerinin tamamına erişimi kapatan kullanıcı. */
export async function requestMediaLibraryPermissionsAsync() {
  return { granted: false };
}
export async function launchImageLibraryAsync() {
  if (answer instanceof Error) throw answer;
  return answer ? { canceled: false, assets: [answer] } : { canceled: true, assets: null };
}
