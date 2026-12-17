import type { PanelVM } from "@/presentation/studio/lib/panelModel";
import type { GrowthVM } from "@/presentation/studio/lib/growthModel";
import { PanelBody, PanelNavProvider, type SoftNav } from "./PanelNav";
import { FichaChips } from "./FichaChips";
import { PeriodTabs } from "./PeriodTabs";
import { TypeFilter } from "./TypeFilter";
import { KpiRow } from "./KpiRow";
import { ChannelLinksCard } from "./ChannelLinksCard";
import { KitCard } from "./KitCard";
import { ChannelBarsCard } from "./ChannelBarsCard";
import { NamedLinksCard } from "./NamedLinksCard";

/** «Visitas y enlaces»: de dónde llega tu gente y un enlace por cada lugar donde compartes. */
export function PanelView({ panel, baseUrl, growth, soft }: { panel: PanelVM; baseUrl: string; growth: GrowthVM; soft?: SoftNav }) {
  const { detail } = panel;
  const selectedKey = panel.fichas.find((f) => f.selected)?.key ?? null;
  const options = panel.fichas.map((f) => ({ key: f.key, type: f.type, views30: f.views30 }));
  return (
    <PanelNavProvider f={selectedKey} d={panel.period} t={panel.typeFilter} options={options} soft={soft}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-heading text-[34px] font-extrabold leading-tight text-foreground">Visitas y enlaces</h1>
            <p className="mt-1 text-[15px] text-muted-foreground">Mide de dónde llega la gente y comparte con un enlace que cuente</p>
          </div>
          {panel.fichas.length > 0 && <PeriodTabs />}
        </div>

        <KpiRow detail={detail} growth={growth} period={panel.period} />

        {panel.fichas.length === 0 ? (
          <div role="status" className="rounded-3xl border border-dashed border-border bg-white p-8 text-center">
            <p className="text-sm font-semibold text-foreground">Aún no tienes nada publicado</p>
            <p className="mt-1 text-sm text-muted-foreground">Cuando publiques un evento o un sitio, aquí verás sus visitas y tendrás tus enlaces listos para compartir.</p>
          </div>
        ) : (
          <>
            <TypeFilter counts={panel.counts} />
            <FichaChips fichas={panel.fichas} />
            <PanelBody>
              {detail ? (
                <>
                  <ChannelLinksCard detail={detail} baseUrl={baseUrl} />
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <KitCard detail={detail} baseUrl={baseUrl} />
                    <ChannelBarsCard g={growth} />
                  </div>
                </>
              ) : (
                <div role="status" className="rounded-3xl border border-dashed border-border bg-white p-8 text-center">
                  <p className="text-sm font-semibold text-foreground">No tienes {panel.typeFilter === "site" ? "sitios" : panel.typeFilter === "activity" ? "actividades" : "eventos"} publicados</p>
                </div>
              )}
            </PanelBody>
          </>
        )}
        <NamedLinksCard rows={growth.named} baseUrl={baseUrl} />
        <p className="text-xs text-muted-foreground">Cifras mínimas: una misma persona cuenta una vez al día. Muestra tus 25 eventos y 25 sitios publicados más recientes.</p>
      </div>
    </PanelNavProvider>
  );
}
