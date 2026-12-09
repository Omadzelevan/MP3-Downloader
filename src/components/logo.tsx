import { AudioLines } from 'lucide-react';
import { Link } from '@/navigation';

export function Logo() {
  return (
    <Link
      href="/"
      className="group inline-flex items-center gap-2.5 rounded-xl focus-visible:ring-2 focus-visible:ring-cyan-500"
      aria-label="MP3 Downloader"
    >
      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-teal-600 text-white shadow-lg shadow-cyan-600/25">
        <AudioLines className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-lg font-extrabold tracking-tight text-slate-950 dark:text-white">
          Free<span className="bg-gradient-to-r from-cyan-600 to-teal-500 bg-clip-text text-transparent">Tune</span>
        </span>
        <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          Lawful audio
        </span>
      </span>
    </Link>
  );
}
