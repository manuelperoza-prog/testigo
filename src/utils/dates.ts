export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayWeekday(date: Date = new Date()): number {
  return date.getDay(); // 0=Dom..6=Sáb
}

export function formatShortTime(timeStr: string): string {
  // '08:30:00' or '08:30' -> '08:30'
  return timeStr.slice(0, 5);
}

export function buildScheduledAndDeadlineIso(
  logDate: string,
  scheduledTime: string
): { scheduledAt: string; deadlineAt: string } {
  const [y, m, d] = logDate.split('-').map(Number);
  const [hh, mm] = scheduledTime.split(':').map(Number);
  const scheduled = new Date(y, m - 1, d, hh, mm, 0, 0);
  const deadline = new Date(scheduled.getTime() + 120 * 60 * 1000);
  return {
    scheduledAt: scheduled.toISOString(),
    deadlineAt: deadline.toISOString(),
  };
}

export function getLast56Dates(endDate: Date = new Date()): string[] {
  const dates: string[] = [];
  for (let i = 55; i >= 0; i--) {
    const dt = new Date(endDate);
    dt.setDate(endDate.getDate() - i);
    dates.push(getLocalDateString(dt));
  }
  return dates;
}

export function formatTodayHeader(date: Date = new Date()): string {
  const days = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
  const months = [
    'ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN',
    'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC',
  ];
  return `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]}`;
}

export function computeDelayMinutes(scheduledAtIso: string, now: Date = new Date()): number {
  const diffMs = now.getTime() - new Date(scheduledAtIso).getTime();
  return Math.max(0, Math.floor(diffMs / 60000));
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TST-${suffix}`;
}

export function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'AHORA';
  if (diffMin < 60) return `HACE ${diffMin}M`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `HACE ${diffHrs}H`;
  const diffDays = Math.floor(diffHrs / 24);
  return `HACE ${diffDays}D`;
}
