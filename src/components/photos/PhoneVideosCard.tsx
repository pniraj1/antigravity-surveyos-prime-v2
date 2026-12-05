'use client';

import { useClaimStore } from '@/stores/claim-store';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import type { PhoneVideo } from '@/types/claim';

const GROUPS: { kind: PhoneVideo['kind']; label: string }[] = [
  { kind: 'spot', label: 'Spot' },
  { kind: 'final', label: 'Final' },
  { kind: 'ri', label: 'RI' },
];

const num = (v: PhoneVideo): number => Number(/(\d+)\.mp4$/.exec(v.name)?.[1] ?? 0);

function length(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** `05 Dec 11:05` in IST. */
function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return `${p.day} ${p.month} ${p.hour}:${p.minute}`;
}

function Row({ v }: { v: PhoneVideo }) {
  const title = v.name.replace(/\.mp4$/, '');
  return (
    <li className="flex items-center gap-2 min-h-[44px] text-sm">
      {v.driveId ? (
        <a
          href={`https://drive.google.com/file/d/${encodeURIComponent(v.driveId)}/view`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Play ${title} on Google Drive`}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-primary"
        >
          ▶
        </a>
      ) : null}
      <span>{title} · {length(v.seconds)} · {when(v.takenAt)}{v.sound ? '' : ' · 🔇'}</span>
      {v.driveId ? null : <span className="text-xs text-muted-foreground">Not on Drive yet</span>}
    </li>
  );
}

export function PhoneVideosCard() {
  const videos = useClaimStore((s) => s.currentClaim?.phoneVideos);
  if (!videos?.length) return null;
  return (
    // Screen-only: the Photos tab is never printed (photo sheet is a separate PDF), so no print class needed.
    <Card className="border-border shadow-sm">
      <CardHeader className="bg-card/50 pb-3 border-b border-border">
        <CardTitle className="text-sm font-medium">Videos (from phone · not printed)</CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-3">
        {GROUPS.map(({ kind, label }) => {
          const rows = videos.filter((v) => v.kind === kind).sort((a, b) => num(a) - num(b));
          return rows.length ? (
            <div key={kind}>
              <h4 className="text-xs font-semibold text-muted-foreground">{label}</h4>
              <ul>{rows.map((v) => <Row key={v.name} v={v} />)}</ul>
            </div>
          ) : null;
        })}
      </CardContent>
    </Card>
  );
}
