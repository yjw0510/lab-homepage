import { overviewItems } from "@/components/multiscale/overview/overviewItems";
import { ScaleOverview } from "@/components/multiscale/overview/ScaleOverview";
import { PageContainer } from "@/components/ui/PageContainer";
import type { MultiscaleArea } from "@/types/multiscale";

export function MultiscaleHighlights({
  areas,
  lang,
  dict,
}: {
  areas: MultiscaleArea[];
  lang: string;
  dict: { multiscale: { title: string } };
}) {
  if (areas.length === 0) return null;

  return (
    <section>
      <PageContainer className="pt-16">
        <h2 className="text-section text-foreground">{dict.multiscale.title}</h2>
        <ScaleOverview items={overviewItems(lang === "ko" ? "ko" : "en")} />
      </PageContainer>
    </section>
  );
}
