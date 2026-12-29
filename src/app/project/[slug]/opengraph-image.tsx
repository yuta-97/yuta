import { notFound } from "next/navigation";
import { CASE_STUDIES, getCaseStudy } from "@/data/case-studies";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgImage } from "../../_og/render";

type Props = {
  params: Promise<{ slug: string }>;
};

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export const generateStaticParams = () =>
  CASE_STUDIES.map(project => ({ slug: project.slug }));

const Image = async ({ params }: Props) => {
  const { slug } = await params;
  const project = getCaseStudy(slug);

  if (!project) notFound();

  return renderOgImage({
    eyebrow: project.eyebrow,
    title: project.title,
    description: project.summary,
    footer: "허강주 포트폴리오 · yuta-97.vercel.app",
  });
};

export default Image;
