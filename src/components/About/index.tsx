import Section from "@/components/common/Section";
import ValueCard from "./ValueCards";
import { VALUES } from "./data";

const About = () => {
  return (
    <Section
      id="about"
      eyebrow="About"
      title="기능을 만드는 사람에서, 제품이 성장할 조건을 만드는 사람으로"
      subtitle="백엔드로 커리어를 시작했지만 사용자와 직접 맞닿는 화면의 매력 때문에 프론트엔드를 선택했습니다. 그 경험 덕분에 UI와 서버 사이를 나누기보다 하나의 제품 흐름으로 바라보고, 기술적 선택이 사용자와 동료, 그리고 다음 변경에 어떤 영향을 남기는지까지 생각합니다."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        {VALUES.map((value, index) => (
          <ValueCard key={value.title} value={value} index={index} />
        ))}
      </div>
    </Section>
  );
};

export default About;
