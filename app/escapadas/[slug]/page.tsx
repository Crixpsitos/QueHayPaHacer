import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { EscapadaDetail } from "@/presentation/escapadas/components/EscapadaDetail";
import { fetchEscapadaPage } from "@/presentation/escapadas/data/fetchEscapada";
import { SITE_NAME } from "@/app/lib/site";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const d = await fetchEscapadaPage(slug);
  if (!d) return { robots: { index: false, follow: false } };
  const title = `Escapada a ${d.name}: eventos y cómo llegar`;
  const description = d.blurb ?? `Eventos en ${d.name}, ${d.far.toLowerCase()} de Ibagué.`;
  const url = `/escapadas/${d.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", siteName: SITE_NAME, locale: "es_CO", ...(d.cover ? { images: [{ url: d.cover, alt: d.name }] } : {}) },
  };
}

// Sin generateStaticParams y con `params` dentro de Suspense: notFound() en una página prerrenderizada revienta en prod (E22).
export default function EscapadaPage({ params }: PageProps) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-muted" aria-hidden />}>
      <Escapada params={params} />
    </Suspense>
  );
}

async function Escapada({ params }: PageProps) {
  const { slug } = await params;
  const d = await fetchEscapadaPage(slug);
  if (!d) notFound();
  return <EscapadaDetail d={d} />;
}
