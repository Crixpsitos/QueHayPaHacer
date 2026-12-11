import type { Metadata } from "next";
import { fetchEventDetailById } from "@/presentation/events/data/eventDetailFetchers";

// Panel privado por usuario (cookies + chequeo de dueño): nunca prerenderizable, puede bloquear.
export const instant = false;

export async function generateMetadata({
  params,
}: LayoutProps<"/studio/events/[id]">): Promise<Metadata> {
  const { id } = await params;
  // Mismo fetcher cacheado que usa la página: no suma lecturas.
  const event = await fetchEventDetailById(id);
  return { title: event?.title ?? "Evento" };
}

/** Marco común del evento y de sus fechas (`/session/[sessionId]`). Cada página decide qué pinta. */
export default function EventDetailLayout({ children }: LayoutProps<"/studio/events/[id]">) {
  return <div className="space-y-6">{children}</div>;
}
