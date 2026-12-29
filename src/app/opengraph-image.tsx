import { OG_CONTENT_TYPE, OG_SIZE, renderOgImage } from "./_og/render";

export const alt = "프론트엔드 개발자 허강주";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

const Image = () =>
  renderOgImage({
    eyebrow: "FRONTEND ENGINEER",
    title: "허강주",
    description:
      "제품과 팀의 마찰을 줄이는 프론트엔드 개발자. 제품의 화면뿐 아니라 이를 만드는 구조와 흐름까지 개선합니다.",
    footer: "yuta-97.vercel.app",
  });

export default Image;
