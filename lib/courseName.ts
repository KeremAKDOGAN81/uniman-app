/** Karşılaştırma için ders adı: büyük/küçük harf ve baştaki/sondaki boşluk fark sayılmaz. */
export function normalizeCourseName(name: string): string {
  return name.trim().toLocaleLowerCase('tr');
}
