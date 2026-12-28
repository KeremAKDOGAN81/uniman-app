export function weeklySummaryLine(input: {
  scheduleCount: number;
  examCount: number;
  gpaLabel: string | null;
  attendanceWarnings: number;
}): string {
  if (input.scheduleCount === 0 && !input.gpaLabel && input.examCount === 0 && input.attendanceWarnings === 0) {
    return 'Program ve ders ekleyince haftalık özet dolacak';
  }
  const parts: string[] = [];
  if (input.scheduleCount > 0) {
    parts.push(`Haftada ${input.scheduleCount} ders`);
  } else {
    parts.push('Program boş');
  }
  if (input.examCount > 0) {
    parts.push(`7 gün içinde ${input.examCount} sınav`);
  }
  if (input.gpaLabel) {
    parts.push(`dönem ortalaması ${input.gpaLabel}`);
  }
  if (input.attendanceWarnings > 0) {
    parts.push(`${input.attendanceWarnings} ders devamsızlık limitinde`);
  }
  return parts.join(', ');
}
