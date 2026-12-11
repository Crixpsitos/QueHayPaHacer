import { conversion, rewardProgress, type AmbassadorProgress, type Reward } from "@/domain/entities/growth/ambassador"

export interface AmbInput { code: string; name: string; eventId: string; viewToken: string; reward: Reward; clicks: number; delivered: number; active: boolean }
export interface AmbEvent { name: string; regsBySource?: Record<string, number>; registrations: number }
export interface AmbRow extends AmbInput { eventName: string; regs: number; conv: number | null; progress: AmbassadorProgress }

/** Filas y KPIs del panel de embajadores, de los documentos y los archivos de sus eventos ya leídos. Pura. */
export function buildAmbassadors(docs: AmbInput[], events: Record<string, AmbEvent | undefined>) {
  const rows: AmbRow[] = docs.map((d) => {
    const ev = events[d.eventId]
    const regs = ev?.regsBySource?.[`amb:${d.code}`] ?? 0
    return { ...d, eventName: ev?.name ?? "Evento", regs, conv: conversion(d.clicks, regs), progress: rewardProgress(d.reward, regs, d.delivered) }
  }).sort((a, b) => b.regs - a.regs || b.clicks - a.clicks)
  const viaRegs = rows.reduce((s, r) => s + r.regs, 0)
  const involved = new Set(docs.map((d) => d.eventId))
  const totalRegs = [...involved].reduce((s, id) => s + (events[id]?.registrations ?? 0), 0)
  return {
    rows,
    kpis: {
      count: rows.length,
      activeCount: rows.filter((r) => r.active).length,
      viaRegs,
      sharePct: totalRegs > 0 ? Math.round((viaRegs / totalRegs) * 100) : null,
      best: rows[0] && rows[0].regs > 0 ? rows[0] : null,
      pending: rows.reduce((s, r) => s + (r.reward.kind === "courtesy" ? r.progress.pending : 0), 0),
    },
  }
}
