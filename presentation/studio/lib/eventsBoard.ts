import { sortRows, type EventRow, type RowSort } from "@/domain/entities/studio/insights/eventRows"

export const BOARD_FILTERS = [
  { key: "active", label: "Activos" },
  { key: "draft", label: "Borradores" },
  { key: "done", label: "Finalizados" },
  { key: "all", label: "Todos" },
] as const
export type BoardFilter = (typeof BOARD_FILTERS)[number]["key"]

export const parseFilter = (raw: unknown): BoardFilter => (BOARD_FILTERS.some((f) => f.key === raw) ? (raw as BoardFilter) : "active")
export const parseSort = (raw: unknown): RowSort => (raw === "soonest" ? "soonest" : "opportunity")

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
const matches = (r: EventRow, f: BoardFilter) => f === "all" || (f === "draft" ? r.state === "draft" : f === "done" ? r.state === "done" : r.state !== "draft" && r.state !== "done")

/** Filtra por estado y por nombre (sin tildes ni mayúsculas) y ordena. Pura. */
export function boardRows(rows: EventRow[], filter: BoardFilter, q: string, sort: RowSort): EventRow[] {
  const needle = fold(q.trim())
  return sortRows(rows.filter((r) => matches(r, filter) && (!needle || fold(r.title).includes(needle))), sort)
}
export const countByFilter = (rows: EventRow[]) => Object.fromEntries(BOARD_FILTERS.map((f) => [f.key, rows.filter((r) => matches(r, f.key)).length])) as Record<BoardFilter, number>
