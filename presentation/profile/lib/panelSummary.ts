import type { UserEvent, UserSite } from "@/domain/repository/profile/IProfileRepository";
import { eventKind } from "../components/my-events/myEvents";

export interface PendingItem { key: string; title: string; hint: string; href: string; cta: string }

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Lo que espera a la persona en el Resumen: solo lo que se puede deducir sin consultas extra. */
export function panelPending({ invitations, events, sites }: { invitations: number; events: UserEvent[]; sites: UserSite[] }): PendingItem[] {
  const count = (k: string) => events.filter((e) => eventKind(e) === k).length;
  const drafts = count("draft"), rejected = count("rejected"), review = count("review");
  const sitesReview = sites.filter((s) => s.publicationStatus === "published" && s.moderationStatus === "pending").length;
  const out: PendingItem[] = [];
  if (invitations > 0) out.push({ key: "invitations", title: plural(invitations, "Te invitaron a colaborar en un evento", `Tienes ${invitations} invitaciones para colaborar`), hint: "Responde para unirte al equipo", href: "/mis-invitaciones", cta: "Responder" });
  if (drafts > 0) out.push({ key: "drafts", title: plural(drafts, "Tienes 1 borrador de evento", `Tienes ${drafts} borradores de evento`), hint: "Termínalo y envíalo para que la gente lo encuentre", href: "/mis-eventos", cta: "Retomar" });
  if (rejected > 0) out.push({ key: "rejected", title: plural(rejected, "Un evento fue rechazado", `${rejected} eventos fueron rechazados`), hint: "Revisa el motivo y corrígelo", href: "/mis-eventos", cta: "Ver" });
  if (review > 0) out.push({ key: "review", title: plural(review, "Un evento está en revisión", `${review} eventos están en revisión`), hint: "Te avisamos apenas lo aprueben", href: "/mis-eventos", cta: "Ver" });
  if (sitesReview > 0) out.push({ key: "sites-review", title: plural(sitesReview, "Un sitio está en revisión", `${sitesReview} sitios están en revisión`), hint: "Te avisamos apenas lo aprueben", href: "/mis-sitios", cta: "Ver" });
  return out;
}

/** Cifras de «Lo que organizas». Visitas = eventos + sitios. */
export function organizerNumbers(events: UserEvent[], sites: UserSite[]) {
  return {
    published: events.filter((e) => eventKind(e) === "published").length,
    drafts: events.filter((e) => eventKind(e) === "draft").length,
    registrations: events.reduce((a, e) => a + (e.analytics?.registrations ?? 0), 0),
    views: events.reduce((a, e) => a + (e.analytics?.views ?? 0), 0) + sites.reduce((a, s) => a + (s.analytics?.views ?? 0), 0),
  };
}
