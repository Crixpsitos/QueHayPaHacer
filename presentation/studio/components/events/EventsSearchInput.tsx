"use client";

import { Loader2, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Input } from "@/app/components/ui/input";
import { softNavigate } from "../../query/softNav";

const DEBOUNCE_MS = 350;

interface EventsSearchInputProps {
  /** Valor inicial del query param `q` (renderizado en el server). */
  query: string;
  placeholder?: string;
  /** Modo cliente: solo cambia la URL (sin pedir nada al servidor). */
  soft?: boolean;
}

export function EventsSearchInput({
  query,
  placeholder = "Buscar por nombre…",
  soft = false,
}: EventsSearchInputProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [value, setValue] = useState(query);
  const [isPending, startTransition] = useTransition();
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // Mantener el input en sync si la URL cambia por fuera (ej. navegación atrás).
  const [prevQuery, setPrevQuery] = useState(query);
  if (query !== prevQuery) {
    setPrevQuery(query);
    setValue(query);
  }

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const pushQuery = (next: string) => {
    const params = new URLSearchParams(searchParams);
    const trimmed = next.trim();

    if (trimmed) {
      params.set("q", trimmed);
    } else {
      params.delete("q");
    }
    // Cambiar la búsqueda invalida la posición del cursor: volvemos a la primera página.
    params.delete("cursor");
    params.delete("direction");

    const qs = params.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (soft) return softNavigate(url, true);
    startTransition(() => router.replace(url, { scroll: false }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setValue(next);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => pushQuery(next), DEBOUNCE_MS);
  };

  const handleClear = () => {
    setValue("");
    if (debounceRef.current) clearTimeout(debounceRef.current);
    pushQuery("");
  };

  return (
    <div className="group relative w-full sm:max-w-md">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-primary" aria-hidden />
      <Input
        type="text"
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        aria-label="Buscar eventos"
        className="h-11 rounded-full border-border bg-white pl-11 pr-10 text-[15px] shadow-none"
      />
      <div className="absolute right-3 top-1/2 -translate-y-1/2">
        {isPending ? (
          <Loader2 className="size-4 animate-spin text-zinc-500" aria-hidden />
        ) : (
          value && (
            <button type="button" onClick={handleClear} aria-label="Limpiar búsqueda" className="flex size-5 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800">
              <X className="size-3.5" aria-hidden />
            </button>
          )
        )}
      </div>
    </div>
  );
}
