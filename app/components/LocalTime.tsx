import { useEffect, useState } from 'react';
import { relativeTime } from '~/lib/text';

/**
 * Server renders a stable UTC date (no hydration mismatch); after hydration it
 * switches to the reader's own clock: "5 min ago", "yesterday", "3 Dec".
 */
export function LocalTime({ value, prefix = '' }: { value: string | Date; prefix?: string }) {
  const date = typeof value === 'string' ? new Date(value) : value;
  const [label, setLabel] = useState(() =>
    date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
  );
  const time = date.getTime();
  useEffect(() => {
    const update = () => setLabel(relativeTime(new Date(time), new Date()));
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, [time]);
  return (
    <time dateTime={date.toISOString()}>
      {prefix}
      {label}
    </time>
  );
}
