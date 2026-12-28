const phoneZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const zoneAtStart = phoneZone();

/** Uygulama açıldığından beri saat dilimi değişti mi? `Date` açılıştaki dilimde kalır; yalnızca yeniden yükleme düzeltir. */
export const timeZoneChanged = (): boolean => phoneZone() !== zoneAtStart;
