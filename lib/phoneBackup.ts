import { Directory, File } from 'expo-file-system';
import { Platform } from 'react-native';

import { ask, askOnce, tellNotSaved } from '@/lib/ask';
import { writeBackupFile } from '@/lib/backupFile';
import { dayFromNow, toDateInput } from '@/lib/dates';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

/*
 * Yedeği telefonda kullanıcının seçtiği klasöre yazar. Uygulamanın kendi klasörü uygulamayla birlikte
 * silinir; dışarıdaki bir klasöre yazmak için Android bir kez seçtirmeyi şart koşuyor.
 */

/** iPhone'da seçilen klasörün izni uygulama kapanınca biter. */
export const canBackUpToPhone = Platform.OS === 'android';

const MONTHS_BETWEEN = 3;
const RETRY_DAYS = 7;
const KEPT = 3;
/** Telefonun belleği ve hafıza kartı; bulut uygulamalarının klasörleri başka adresle gelir. */
const PHONE_STORAGE = 'content://com.android.externalstorage.documents/';
const START_FOLDER = `${PHONE_STORAGE}document/primary%3ADocuments`;

const VOLUMES: Record<string, string> = { primary: 'Telefon belleği', home: 'Belgeler' };

export function backupFileName(kind: 'yedek' | 'otomatik'): string {
  return `uniman-${kind}-${toDateInput()}.uniman`;
}

/** ".../tree/primary%3ADocuments%2FOkul" → "Okul" */
export function folderName(uri: string): string {
  const [volume, path = ''] = decodeURIComponent(uri).split('/tree/').pop()!.split(':');
  return path.split('/').filter(Boolean).pop() ?? VOLUMES[volume] ?? 'Hafıza kartı';
}

const getPlan = () => useAppStore.getState().backupPlan;
const setPlan = useAppStore.getState().setBackupPlan;
/** Kullanıcının kendi seçimi; yazılamazsa söylenir ve `false` döner. */
async function choosePlan(patch: Parameters<typeof setPlan>[0]): Promise<boolean> {
  try {
    await setPlan(patch);
    return true;
  } catch (error) {
    console.warn('Yedek ayarı kaydedilemedi', error);
    tellNotSaved();
    return false;
  }
}
const afterMonths = () => dayFromNow({ months: MONTHS_BETWEEN });

let busy = false;
/** Klasör seçilirken ya da yedek yazılırken ikincisi başlamaz. */
async function alone(work: () => Promise<void>): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    await work();
  } finally {
    busy = false;
  }
}

/** Seçilmezse, seçilen klasör telefonda değilse ya da kaydedilemezse `false` döner. */
async function chooseFolder(): Promise<boolean> {
  let folder: string;
  try {
    folder = (await Directory.pickDirectoryAsync(START_FOLDER)).uri;
  } catch (error) {
    if ((error as { code?: string }).code !== 'ERR_PICKER_CANCELLED') {
      console.warn('Klasör seçilemedi', error);
      ask('Klasör seçilemedi', 'Telefonun klasör seçme ekranı açılamadı. Yedeği paylaşarak da alabilirsin.');
    }
    return false;
  }
  if (!folder.startsWith(PHONE_STORAGE)) {
    ask('Bu klasör kullanılamıyor', 'Telefonun belleğinden başka bir klasör seç.');
    return false;
  }
  return choosePlan({ folder });
}

const chooseFolderThen = (work: () => Promise<void>) => () =>
  void alone(async () => {
    if (await chooseFolder()) await work();
  });

function askForFolder(work: () => Promise<void>): void {
  ask(
    'Yedekler nereye kaydedilsin?',
    'Açılan ekranda "Bu klasörü kullan"a dokunup izin ver. İstersen önce başka bir klasöre geç.',
    [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Klasör seç', onPress: chooseFolderThen(work) },
    ]
  );
}

function removeFile(file: File): boolean {
  try {
    file.delete();
    return true;
  } catch (error) {
    // Kullanıcı silmiş ya da taşımış olabilir.
    console.warn('Yedek dosyası silinemedi', error);
    return false;
  }
}

async function writeToFolder(kind: 'yedek' | 'otomatik'): Promise<{ uri: string; missing: number }> {
  const { folder, writing } = getPlan();
  if (writing) removeFile(new File(writing));
  const file = new Directory(folder).createFile(backupFileName(kind), 'application/octet-stream');
  try {
    await setPlan({ writing: file.uri });
    const missing = await writeBackupFile(file);
    await setPlan({ writing: '' });
    return { uri: file.uri, missing };
  } catch (error) {
    // Silinemeyen yarım dosyanın adresi kalır, sonraki yedekte yeniden denenir.
    if (removeFile(file)) await setPlan({ writing: '' });
    throw error;
  }
}

function sayFailed(title: string, retry: () => Promise<void>, error: unknown): void {
  console.warn(title, error);
  askOnce(title, 'Klasör silinmiş ya da telefonda yer kalmamış olabilir. Kayıtların uygulamada duruyor.', [
    { text: 'Tamam', style: 'cancel' },
    { text: 'Klasör seç', onPress: chooseFolderThen(retry) },
  ]);
}

function saySaved(message: string, missing: number): void {
  if (missing === 0) useToast.getState().show(message);
  else ask(message, `${missing} fotoğraf okunamadığı için yedeğe girmedi. Diğer kayıtların hepsi içinde.`);
}

async function writeOwn(): Promise<void> {
  try {
    if (useAppStore.getState().notes.some((note) => note.imageUri)) useToast.getState().show('Yedek hazırlanıyor');
    const { missing } = await writeToFolder('yedek');
    await setPlan({ next: afterMonths() });
    saySaved('Yedek telefona kaydedildi', missing);
  } catch (error) {
    sayFailed('Yedek alınamadı', writeOwn, error);
  }
}

async function writeAuto(): Promise<void> {
  try {
    // Uygulama yazarken kapanırsa her açılışta baştan denemesin.
    await setPlan({ next: dayFromNow({ days: RETRY_DAYS }) });
    const { uri, missing } = await writeToFolder('otomatik');
    // Aynı gün silinip yeniden alınan yedeğin adresi aynıdır.
    const files = [...getPlan().files.filter((old) => old !== uri), uri];
    for (const old of files.splice(0, files.length - KEPT)) removeFile(new File(old));
    await setPlan({ next: afterMonths(), files });
    saySaved('Otomatik yedek alındı', missing);
  } catch (error) {
    sayFailed('Otomatik yedek alınamadı', writeAuto, error);
  }
}

/** Kullanıcının kendi yedeği; kendiliğinden silinmez. */
export async function backUpNow(): Promise<void> {
  if (getPlan().folder) await alone(writeOwn);
  else askForFolder(writeOwn);
}

export async function turnOffAutoBackup(): Promise<void> {
  await choosePlan({ auto: false });
}

export async function turnOnAutoBackup(): Promise<void> {
  if (!(await choosePlan({ auto: true }))) return;
  if (getPlan().folder) await runAutoBackup();
  else askForFolder(writeAuto);
}

export function changeBackupFolder(): void {
  chooseFolderThen(async () => {
    if (getPlan().auto) await writeAuto();
  })();
}

/** Uygulama açılınca ve öne gelince çağrılır; günü geldiyse yedek alır. */
export async function runAutoBackup(): Promise<void> {
  const { profileComplete, backupPlan, courses, reminders, notes } = useAppStore.getState();
  // Kayıtlar okunamadıysa profil de boştur; boş yedek eskilerin yerine geçmesin.
  if (!canBackUpToPhone || !profileComplete || !backupPlan.auto || backupPlan.next > toDateInput()) return;
  if (backupPlan.folder) {
    await alone(writeAuto);
    return;
  }
  if (courses.length + reminders.length + notes.length === 0) return;
  await alone(async () => {
    await setPlan({ next: afterMonths() });
    ask(
      'Kayıtların yedeklensin mi?',
      'Uygulamayı silersen kayıtların da gider. Açılan ekranda "Bu klasörü kullan"a dokunursan 3 ayda bir telefona yedeklenir.',
      [
        { text: 'Şimdi değil', style: 'cancel' },
        { text: 'Klasör seç', onPress: chooseFolderThen(writeAuto) },
      ]
    );
  });
}
