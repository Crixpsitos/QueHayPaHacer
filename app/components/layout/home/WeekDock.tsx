"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CalendarHeart } from "lucide-react";
import Link from "@/app/components/ui/navigation/IntentLink";
import { useAuth } from "@/app/store/auth/AuthContext";
import { bogotaDateIso } from "@/domain/entities/activities/value-objects/occurrences";
import { readSnapshot, WEEK_EVENT, weekDots, type WeekSnapshot } from "@/presentation/plans/weekSnapshot";
import { showWeekDock } from "./navRoutes";

const letter = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { weekday: "narrow", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`)).toUpperCase();

/** «Tu semana»: recordatorio flotante para armar el plan, en todas las páginas públicas. */
export function WeekDock() {
  const path = usePathname();
  const { user, isHydrating } = useAuth();
  const [snap, setSnap] = useState<WeekSnapshot | null>(null);
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const load = () => setSnap(readSnapshot());
    const t = setTimeout(() => { setToday(bogotaDateIso(new Date())); load(); }, 0);
    window.addEventListener(WEEK_EVENT, load);
    window.addEventListener("storage", load);
    return () => { clearTimeout(t); window.removeEventListener(WEEK_EVENT, load); window.removeEventListener("storage", load); };
  }, []);

  if (!path || !showWeekDock(path) || isHydrating || !today) return null;

  const total = user ? snap?.total ?? 0 : 0;
  const dots = weekDots(user ? snap : null, today);
  const label = total > 0 ? `Tu semana · ${total} ${total === 1 ? "plan" : "planes"}` : "Arma tu plan de la semana";

  return (
    <Link
      prefetch={false}
      href="/mis-planes"
      aria-label={`${label}. Abrir mis planes`}
      className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 flex h-14 items-center gap-2.5 rounded-2xl bg-primary-dark pl-3 pr-2 text-white shadow-[0_10px_24px_rgba(155,10,38,0.35)] outline-none focus-visible:ring-3 focus-visible:ring-brand-gold lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-[360px]"
    >
      <CalendarHeart className="size-5 shrink-0" aria-hidden />
      <span className="flex min-w-0 grow flex-col gap-0.5">
        <span className="truncate text-[13px] font-bold">{label}</span>
        <span className="flex gap-2.5" aria-hidden>
          {dots.map((d, i) => (
            <span key={d.date} className={`flex flex-col items-center gap-px text-[10px] font-bold leading-none ${i === 0 ? "text-white" : "text-white/75"}`}>
              {letter(d.date)}
              <span className="flex h-1.5 gap-0.5">
                {Array.from({ length: Math.min(d.n, 3) }, (_, k) => <span key={k} className="size-1.5 rounded-full bg-brand-gold" />)}
              </span>
            </span>
          ))}
        </span>
      </span>
      <span className="flex h-9 shrink-0 items-center rounded-full bg-brand-gold px-3 text-[13px] font-bold text-[#4A0613]">Planear</span>
    </Link>
  );
}
