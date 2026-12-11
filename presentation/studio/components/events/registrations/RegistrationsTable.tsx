"use client";

import { useMemo, useState, useTransition } from "react";
import { motion, useReducedMotion } from "motion/react";
import Link from "@/app/components/ui/navigation/IntentLink"
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  FileText,
  Loader2,
  ScanLine,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/app/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import { cn } from "@/app/lib/utils/cn";
import { notify } from "@/presentation/shared/lib/notify";
import { confirmAttendanceAction } from "@/app/actions/studio/confirm-attendance.action";
import { removeParticipantAction } from "@/app/actions/studio/remove-participant.action";
import { notifyIncomeChanged } from "@/presentation/events/components/EventIncomeCard";
import { AttendanceScannerDialog } from "./AttendanceScannerDialog";
import { toCsv, downloadCsv } from "../../../lib/csv";
import { EventsSearchInput } from "../EventsSearchInput";
import { filterRows } from "@/presentation/studio/lib/rowFilter";
import type { RegistrationRow } from "../../../view-models/StudioEventsViewModel";
import type { RegistrationSortBy } from "@/domain/entities/studio/Studio";
import type { TeamAction } from "@/domain/entities/events/teamAccess";

interface RegistrationsTableProps {
  eventId: string;
  /** Si viene, las inscripciones son de una sesión, no del evento padre. */
  sessionId?: string;
  rows: RegistrationRow[];
  /** Orden, límite y búsqueda actuales (vienen de los query params del slot). */
  sortBy: RegistrationSortBy;
  sortDir: "asc" | "desc";
  limit: number;
  query: string;
  /** Cursores de paginación; `null` si no hay página en esa dirección. */
  nextCursor: string | null;
  prevCursor: string | null;
  /** Si el evento lleva control de asistencia (check-in). Si es false, la
   * columna "Asistencia" no se gestiona y muestra "No se requiere". */
  requiresAttendance: boolean;
  withFormResponses?: boolean;
  /** Categorías cobrables (eventos externos de pago): al confirmar se elige cuál pagó. */
  tiers?: { name: string; amount: number }[];
  /** Permisos del rol de quien mira (la UI solo oculta; el servidor autoriza cada acción). */
  permissions: Record<TeamAction, boolean>;
}

const LIMIT_OPTIONS = [10, 25, 50, 100];

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

const formatCop = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);

const initials = (name: string) => name.slice(0, 2).toUpperCase();

export function RegistrationsTable({
  eventId,
  sessionId,
  rows,
  sortBy,
  sortDir,
  limit,
  query,
  nextCursor,
  prevCursor,
  requiresAttendance,
  withFormResponses = false,
  tiers = [],
  permissions,
}: RegistrationsTableProps) {
  const canScan = permissions.scan_attendance;
  const canConfirm = permissions.confirm_attendance;
  const canRemove = permissions.remove_participant;
  const canExport = permissions.export_registrations;
  // Sin contacto el servidor ya manda las respuestas vacías: no mostramos acciones que no llevan a nada.
  const showResponses = withFormResponses && permissions.view_attendee_contact;
  const hasRowActions = showResponses || canConfirm || canRemove;
  const selectable = canConfirm || canRemove;
  const colCount = 3 + (hasRowActions ? 1 : 0) + (selectable ? 1 : 0);
  const [local, setLocal] = useState("");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [data, setData] = useState<RegistrationRow[]>(rows);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [responsesRow, setResponsesRow] = useState<RegistrationRow | null>(null);
  const [scanOpen, setScanOpen] = useState(false);

  // El servidor manda orden/límite/búsqueda/página; cuando cambian, el slot
  // re-fetchea y llegan filas nuevas por props → resincronizamos lo local.
  const [prevRows, setPrevRows] = useState(rows);
  if (rows !== prevRows) {
    setPrevRows(rows);
    setData(rows);
    setSelected(new Set());
  }

  // Construye una URL con overrides; `null` elimina el param.
  const buildHref = (overrides: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(overrides).forEach(([key, value]) => {
      if (value === null) params.delete(key);
      else params.set(key, value);
    });
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  // Cambiar orden o límite invalida la posición del cursor → vuelve a página 1.
  const replaceResettingCursor = (overrides: Record<string, string>) => {
    const href = buildHref({ ...overrides, cursor: null, direction: null });
    startTransition(() => router.replace(href, { scroll: false }));
  };

  const toggleSort = (key: RegistrationSortBy) => {
    // Mismo campo → invierte dirección; campo nuevo → arranca ascendente.
    const nextDir = key === sortBy && sortDir === "asc" ? "desc" : "asc";
    replaceResettingCursor({ sort: key, dir: nextDir });
  };

  const changeLimit = (n: number) => replaceResettingCursor({ limit: String(n) });

  const formColumns = useMemo(
    () => (withFormResponses ? data[0]?.formResponses?.map((r) => r.label) ?? [] : []),
    [withFormResponses, data],
  );

  // filtro local (sin consultas): sobre las filas ya cargadas, también por correo y teléfono
  const visible = filterRows(data, permissions.view_attendee_contact ? local : "");
  const allFilteredSelected = data.length > 0 && data.every((r) => selected.has(r.userId));

  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) data.forEach((r) => next.delete(r.userId));
      else data.forEach((r) => next.add(r.userId));
      return next;
    });

  const toggleOne = (userId: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });

  const tierAmount = (name?: string) => tiers.find((t) => t.name === name)?.amount;
  const defaultTier = (r: RegistrationRow) => (tiers.length ? (tiers.find((t) => t.name === r.tier) ?? [...tiers].sort((a, b) => a.amount - b.amount)[0]).name : undefined);

  const confirmOne = async (userId: string, tier?: string) => {
    setData((prev) => prev.map((r) => (r.userId === userId ? { ...r, attendanceConfirmed: true, ...(tier ? { tier, paidAmount: tierAmount(tier) } : {}) } : r)));
    const res = await confirmAttendanceAction(eventId, userId, sessionId, tier);
    if (!res.success) {
      notify.error(res.error ?? "Error al confirmar.");
      router.refresh(); // revierte el optimista con la verdad del servidor
    } else {
      const t = tier ?? tiers[0]?.name;
      notifyIncomeChanged(res.paid ?? (t && tierAmount(t) ? { tier: t, amount: tierAmount(t)! } : undefined));
    }
  };

  const removeOne = async (userId: string) => {
    if (!confirm("¿Quitar a este participante? Esta acción no se puede deshacer.")) return;
    setData((prev) => prev.filter((r) => r.userId !== userId));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
    const res = await removeParticipantAction(eventId, userId, sessionId);
    if (!res.success) notify.error(res.error ?? "Error al quitar participante.");
    // Refresca los Server Components de la ruta (pestaña Rendimiento: card "Registros" y
    // gráficas) para que reflejen el contador actualizado. En éxito muestra el
    // valor decrementado; en error restaura la fila desde la verdad del servidor.
    router.refresh();
  };

  const bulkConfirm = async () => {
    const ids = [...selected];
    setData((prev) => prev.map((r) => (selected.has(r.userId) ? { ...r, attendanceConfirmed: true } : r)));
    setSelected(new Set());
    const results = await Promise.all(ids.map((id) => confirmAttendanceAction(eventId, id, sessionId, defaultTier(data.find((r) => r.userId === id) as RegistrationRow))));
    const failed = results.filter((r) => !r.success).length;
    if (failed) {
      notify.error(`No se pudieron confirmar ${failed} de ${ids.length}.`);
      router.refresh();
    } else notify.success(`${ids.length} asistencia(s) confirmada(s).`);
    notifyIncomeChanged();
  };

  const bulkRemove = async () => {
    const ids = [...selected];
    if (!confirm(`¿Quitar a ${ids.length} participante(s)? Esta acción no se puede deshacer.`)) return;
    setData((prev) => prev.filter((r) => !selected.has(r.userId)));
    setSelected(new Set());
    const results = await Promise.all(ids.map((id) => removeParticipantAction(eventId, id, sessionId)));
    const failed = results.filter((r) => !r.success).length;
    if (failed) notify.error(`No se pudieron quitar ${failed} de ${ids.length}.`);
    else notify.success(`${ids.length} participante(s) removido(s).`);
    // Sincroniza la pestaña Rendimiento (contador "Registros" y gráficas) con el servidor.
    router.refresh();
  };

  const exportCsv = () => {
    const withContact = data.some((r) => r.email || r.phone);
    const headers = ["Nombre", ...(withContact ? ["Correo", "Teléfono"] : []), "Registrado", ...(tiers.length ? ["Categoría"] : []), "Asistencia", ...formColumns];
    const seatText = (r: RegistrationRow) => (r.seat === "interested" ? "Interesado" : r.seat === "expired" ? "Vencido" : r.seat === "waitlist" ? "En espera" : r.seat === "offered" ? "Con oferta" : "");
    const csvRows = data.map((r) => [
      r.name,
      ...(withContact ? [r.email ?? "", r.phone ?? ""] : []),
      formatDateTime(r.registeredAt),
      ...(tiers.length ? [r.tier ?? ""] : []),
      requiresAttendance
        ? r.attendanceConfirmed
          ? "Confirmada"
          : seatText(r) || "Pendiente"
        : "No se requiere asistencia",
      ...formColumns.map((label) => r.formResponses?.find((f) => f.label === label)?.value ?? ""),
    ]);
    downloadCsv(`registros-${eventId}.csv`, toCsv(headers, csvRows));
  };

  const hasPagination = Boolean(nextCursor || prevCursor);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Registros <span className="font-normal text-slate-400">({data.length})</span>
        </h2>
        <div className="flex items-center gap-2">
        {requiresAttendance && canScan && (
          <button
            type="button"
            onClick={() => setScanOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#9B0A26] px-3 text-xs font-medium text-white transition-colors hover:bg-[#7E0820]"
          >
            <ScanLine className="h-3.5 w-3.5" />
            Escanear asistencia
          </button>
        )}
        {canExport && (
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-gray-50"
        >
          <Download className="h-3.5 w-3.5" />
          Exportar CSV
        </button>
        )}
        </div>
      </div>
      {requiresAttendance && canScan && (
        <AttendanceScannerDialog eventId={eventId} sessionId={sessionId} open={scanOpen} onOpenChange={setScanOpen} />
      )}

      {showResponses && (
        <div className="flex items-start gap-2.5 rounded-lg border border-primary/25 bg-primary-light px-3 py-2.5">
          <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs text-zinc-800">
            Este evento usa <strong>registro por formulario</strong>. Pulsa{" "}
            <span className="font-semibold">&quot;Ver respuestas&quot;</span> en cada fila para ver lo
            que respondió la persona. El CSV exportado incluye todas las respuestas.
          </p>
        </div>
      )}

      {/* Toolbar: búsqueda (server-side, escribe ?q= y resetea el cursor) + límite */}
      <div className="flex flex-wrap items-center gap-2">
        <EventsSearchInput query={query} placeholder="Buscar por nombre…" />
        {permissions.view_attendee_contact && data.length > 0 ? (
          <input type="search" value={local} onChange={(e) => setLocal(e.target.value)} placeholder="Filtrar esta página por teléfono o correo…" aria-label="Filtrar esta página por teléfono o correo" className="h-9 w-64 rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-zinc-400" />
        ) : null}
        {isPending && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
        <label className="flex items-center gap-1.5 text-xs text-slate-500">
          Mostrar
          <select
            value={limit}
            onChange={(e) => changeLimit(Number(e.target.value))}
            disabled={isPending}
            className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-sm outline-none focus:border-zinc-400 disabled:opacity-50"
          >
            {LIMIT_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      {query && (
        <p className="-mt-1 text-xs text-slate-500">
          Mostrando resultados para{" "}
          <span className="font-medium text-slate-700">«{query}»</span>
        </p>
      )}

      {/* Toolbar de acciones masivas */}
      {selectable && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/25 bg-primary-light px-3 py-2">
          <span className="text-xs font-semibold text-primary">{selected.size} seleccionado(s)</span>
          <div className="ml-auto flex items-center gap-2">
            {requiresAttendance && canConfirm && (
              <button
                type="button"
                onClick={() => void bulkConfirm()}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[#9B0A26] px-2.5 text-xs font-medium text-white hover:bg-[#7E0820]"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Confirmar asistencia
              </button>
            )}
            {canRemove && (
            <button
              type="button"
              onClick={() => void bulkRemove()}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-red-200 bg-white px-2.5 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Quitar
            </button>
            )}
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-primary hover:bg-primary-light"
              aria-label="Limpiar selección"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-white/85 backdrop-blur">
              <tr className="border-b border-gray-200 text-left text-xs font-semibold text-slate-400">
                {selectable && <th className="w-10 px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleAll}
                    className="h-4 w-4 cursor-pointer accent-primary"
                    aria-label="Seleccionar todos"
                  />
                </th>}
                <th className="px-3 py-2.5">
                  <SortHeader
                    label="Participante"
                    columnKey="name"
                    activeKey={sortBy}
                    dir={sortDir}
                    disabled={isPending}
                    onClick={() => toggleSort("name")}
                  />
                </th>
                <th className="px-3 py-2.5">
                  <SortHeader
                    label="Registrado"
                    columnKey="registeredAt"
                    activeKey={sortBy}
                    dir={sortDir}
                    disabled={isPending}
                    onClick={() => toggleSort("registeredAt")}
                  />
                </th>
                <th className="px-3 py-2.5">Asistencia</th>
                {hasRowActions && <th className="px-3 py-2.5 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody className={cn(isPending && "opacity-60 transition-opacity")}>
              {visible.map((row, i) => (
                <RegistrationRowItem
                  key={row.userId}
                  row={row}
                  zebra={i % 2 === 1}
                  selected={selected.has(row.userId)}
                  requiresAttendance={requiresAttendance}
                  showResponses={showResponses}
                  selectable={selectable}
                  canConfirm={canConfirm}
                  canRemove={canRemove}
                  hasRowActions={hasRowActions}
                  onToggleSelect={() => toggleOne(row.userId)}
                  onViewResponses={() => setResponsesRow(row)}
                  tiers={tiers}
                  onConfirm={(tier) => void confirmOne(row.userId, tier)}
                  onRemove={() => void removeOne(row.userId)}
                />
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={colCount} className="px-3 py-10 text-center text-sm text-slate-400">
                    {query ? "Sin resultados para tu búsqueda." : "No hay registros."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pie: paginación por cursor (Anterior / Siguiente), como "Mis eventos". */}
        {(data.length > 0 || hasPagination) && (
          <div className="flex items-center justify-between gap-2 border-t border-gray-200 px-3 py-2.5">
            <span className="text-xs tabular-nums text-slate-500">
              {data.length} en esta página
            </span>
            <div className="flex items-center gap-1.5">
              <PaginationLink
                href={prevCursor ? buildHref({ cursor: prevCursor, direction: "prev" }) : null}
                direction="prev"
              />
              <PaginationLink
                href={nextCursor ? buildHref({ cursor: nextCursor, direction: "next" }) : null}
                direction="next"
              />
            </div>
          </div>
        )}
      </div>

      {/* Modal de respuestas del formulario */}
      <Dialog open={responsesRow !== null} onOpenChange={(open) => !open && setResponsesRow(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-primary" />
              Respuestas del formulario
            </DialogTitle>
            <DialogDescription>Lo que respondió esta persona al inscribirse.</DialogDescription>
          </DialogHeader>

          {responsesRow && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-slate-50 p-3">
                <Avatar className="h-9 w-9 border border-gray-200">
                  <AvatarImage src={responsesRow.photoURL} alt={responsesRow.name} />
                  <AvatarFallback className="bg-zinc-100 text-xs font-semibold text-zinc-700">
                    {initials(responsesRow.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="flex items-center gap-1 truncate text-sm font-semibold text-slate-900">
                    <span className="truncate">{responsesRow.name}</span>
                    {responsesRow.isCreator && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                        <Award className="h-3.5 w-3.5" aria-hidden />
                        Creador
                      </span>
                    )}
                    {responsesRow.handle && (
                      <span className="text-xs font-normal text-slate-400">
                        @{responsesRow.handle}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-400" suppressHydrationWarning>
                    Registrado el {formatDateTime(responsesRow.registeredAt)}
                  </p>
                </div>
              </div>

              <dl className="space-y-3">
                {(responsesRow.formResponses ?? []).map((f) => (
                  <div key={f.label} className="rounded-lg border border-gray-100 bg-white p-3">
                    <dt className="text-[11px] font-semibold text-slate-400">
                      {f.label}
                    </dt>
                    <dd className="mt-1 text-sm text-slate-800">{f.value}</dd>
                  </div>
                ))}
                {(responsesRow.formResponses ?? []).length === 0 && (
                  <p className="text-sm text-slate-400">Sin respuestas registradas.</p>
                )}
              </dl>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PaginationLink({
  href,
  direction,
}: {
  href: string | null;
  direction: "prev" | "next";
}) {
  const label = direction === "prev" ? "Anterior" : "Siguiente";
  const className = cn(
    "inline-flex h-7 items-center gap-1 rounded-md border border-gray-200 px-2 text-xs font-medium text-slate-600 transition-colors",
    href ? "hover:bg-gray-50" : "cursor-not-allowed opacity-40",
  );

  if (!href) {
    return (
      <span className={className} aria-disabled="true">
        {direction === "prev" && <ChevronLeft className="h-3.5 w-3.5" />}
        {label}
        {direction === "next" && <ChevronRight className="h-3.5 w-3.5" />}
      </span>
    );
  }

  return (
    <Link href={href} scroll={false} className={className}>
      {direction === "prev" && <ChevronLeft className="h-3.5 w-3.5" />}
      {label}
      {direction === "next" && <ChevronRight className="h-3.5 w-3.5" />}
    </Link>
  );
}

function SortHeader({
  label,
  columnKey,
  activeKey,
  dir,
  disabled,
  onClick,
}: {
  label: string;
  columnKey: RegistrationSortBy;
  activeKey: RegistrationSortBy;
  dir: "asc" | "desc";
  disabled: boolean;
  onClick: () => void;
}) {
  const active = columnKey === activeKey;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-1 transition-colors hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50",
        active && "text-slate-700",
      )}
    >
      {label}
      {active && <span className="sr-only">{dir === "asc" ? " (orden ascendente)" : " (orden descendente)"}</span>}
      {active ? (
        dir === "asc" ? (
          <ArrowUp className="h-3 w-3" />
        ) : (
          <ArrowDown className="h-3 w-3" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 opacity-50" />
      )}
    </button>
  );
}

function RegistrationRowItem({
  row,
  zebra,
  selected,
  requiresAttendance,
  showResponses,
  selectable,
  canConfirm,
  canRemove,
  hasRowActions,
  onToggleSelect,
  onViewResponses,
  tiers,
  onConfirm,
  onRemove,
}: {
  row: RegistrationRow;
  zebra: boolean;
  selected: boolean;
  requiresAttendance: boolean;
  showResponses: boolean;
  selectable: boolean;
  canConfirm: boolean;
  canRemove: boolean;
  hasRowActions: boolean;
  onToggleSelect: () => void;
  onViewResponses: () => void;
  tiers: { name: string; amount: number }[];
  onConfirm: (tier?: string) => void;
  onRemove: () => void;
}) {
  const [pickedTier, setPickedTier] = useState(row.tier ?? [...tiers].sort((a, b) => a.amount - b.amount)[0]?.name);
  // Al pasar a "confirmada" (escáner o botón) la fila destella un tinte esmeralda.
  const still = useReducedMotion();
  const [prevConfirmed, setPrevConfirmed] = useState(row.attendanceConfirmed);
  const [flash, setFlash] = useState(false);
  if (prevConfirmed !== row.attendanceConfirmed) {
    setPrevConfirmed(row.attendanceConfirmed);
    setFlash(row.attendanceConfirmed);
  }
  const animateFlash = flash && !still;
  return (
    <motion.tr
      initial={false}
      animate={animateFlash ? { backgroundColor: ["rgba(16,185,129,0.22)", "rgba(16,185,129,0)"] } : undefined}
      transition={{ duration: 1.2, ease: "easeOut" }}
      className={cn(
        "border-b border-gray-100 transition-colors hover:bg-slate-100/70",
        zebra && "bg-slate-50/50",
        selected && "bg-primary-light",
      )}
    >
      {selectable && <td className="px-3 py-2.5">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelect}
          className="h-4 w-4 cursor-pointer accent-primary"
          aria-label={`Seleccionar ${row.name}`}
        />
      </td>}
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <Avatar className="h-7 w-7 border border-gray-200">
            <AvatarImage src={row.photoURL} alt={row.name} />
            <AvatarFallback className="bg-zinc-100 text-[10px] font-semibold text-zinc-700">
              {initials(row.name)}
            </AvatarFallback>
          </Avatar>
          <span className="flex min-w-0 items-center gap-1">
            <span className="truncate font-medium text-slate-800">{row.name}</span>
            {row.isCreator && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                <Award className="h-3.5 w-3.5" aria-hidden />
                Creador
              </span>
            )}
            {row.handle && (
              <span className="shrink-0 text-xs font-normal text-slate-400">
                @{row.handle}
              </span>
            )}
          </span>
        </div>
        {(row.email || row.phone) && (
          <p className="mt-0.5 truncate pl-[2.375rem] text-[11px] text-slate-500">{[row.email, row.phone].filter(Boolean).join(" · ")}</p>
        )}
      </td>
      <td className="px-3 py-2.5 text-slate-500" suppressHydrationWarning>
        {formatDateTime(row.registeredAt)}
      </td>
      <td className="px-3 py-2.5">
        {!requiresAttendance ? (
          <span className="text-[11px] text-slate-400">No se requiere</span>
        ) : row.attendanceConfirmed ? (
          <motion.span
            initial={animateFlash ? { opacity: 0, scale: 0.8 } : false}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
          >
            <Check className="h-3 w-3" />
            Confirmada{row.paidAmount ? ` · ${row.tier ? `${row.tier} ` : ""}${formatCop(row.paidAmount)}` : ""}
          </motion.span>
        ) : row.seat === "interested" ? (
          <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
            Interesado · {row.seatHoursLeft === 0 ? "vence ya" : `vence en ${row.seatHoursLeft} h`}
          </span>
        ) : row.seat === "expired" ? (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500" title="Pasaron 24 h sin confirmarse: su cupo ya no cuenta, pero puedes confirmarlo.">
            Vencido
          </span>
        ) : row.seat === "offered" ? (
          <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800" title="Se le ofreció un cupo: tiene hasta el plazo para confirmarlo.">
            Con oferta
          </span>
        ) : row.seat === "waitlist" ? (
          <span className="inline-flex items-center rounded-full bg-primary-light px-2 py-0.5 text-[11px] font-semibold text-primary-dark" title="Cupos completos: entra solo si se libera uno.">
            En espera
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
            Pendiente
          </span>
        )}
      </td>
      {hasRowActions && <td className="px-3 py-2.5">
        <div className="flex items-center justify-end gap-1 whitespace-nowrap">
          {showResponses && (
            <button
              type="button"
              onClick={onViewResponses}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <FileText className="h-3.5 w-3.5" />
              Respuestas
            </button>
          )}
          {requiresAttendance && canConfirm && !row.attendanceConfirmed && tiers.length > 1 && (
            <select
              value={pickedTier}
              onChange={(e) => setPickedTier(e.target.value)}
              aria-label={`Categoría que pagó ${row.name}`}
              className="h-7 max-w-[9rem] rounded-md border border-gray-200 bg-white px-1.5 text-xs text-slate-700"
            >
              {tiers.map((t) => (
                <option key={t.name} value={t.name}>{t.name} · {formatCop(t.amount)}</option>
              ))}
            </select>
          )}
          {requiresAttendance && canConfirm && !row.attendanceConfirmed && (
            <button
              type="button"
              onClick={() => onConfirm(tiers.length ? pickedTier : undefined)}
              title="Confirmar asistencia"
              aria-label={`Confirmar asistencia de ${row.name}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
            >
              <UserCheck className="h-3.5 w-3.5" />
            </button>
          )}
          {canRemove && <button
            type="button"
            onClick={onRemove}
            title="Quitar del evento"
            aria-label={`Quitar a ${row.name}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-slate-400 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>}
        </div>
      </td>}
    </motion.tr>
  );
}
