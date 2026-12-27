/** Karşılaştırma ve arama için: büyük/küçük harf ve ı/i farkı sayılmaz ("LINUX" ile "Linux", "API" ile "api"). */
export function foldCase(text: string): string {
  return text.toLocaleLowerCase('tr').replace(/ı/g, 'i');
}

/** Karşılaştırma için ders adı; baştaki ve sondaki boşluk da fark sayılmaz. */
export function normalizeCourseName(name: string): string {
  return foldCase(name.trim());
}
