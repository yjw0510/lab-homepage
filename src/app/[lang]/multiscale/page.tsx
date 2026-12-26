import type { Metadata } from "next";
import { LEVELS } from "@/components/multiscale/scrollState";
import { siteConfig } from "../../../../data/site-config";
import MethodPage, { generateMetadata as methodMetadata } from "./[slug]/page";

type Props = { params: Promise<{ lang: string }> };

/** The tab opens on the first method. The four methods are one tab strip apart, and the home page
 *  has them side by side. */
const first = ({ params }: Props) => ({
  params: params.then(({ lang }) => ({ lang, slug: LEVELS[0].id })),
});

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { lang } = await props.params;
  return {
    ...(await methodMetadata(first(props))),
    alternates: { canonical: `${siteConfig.url}/${lang}/multiscale/${LEVELS[0].id}` },
  };
}

export default function MultiscalePage(props: Props) {
  return <MethodPage {...first(props)} />;
}
