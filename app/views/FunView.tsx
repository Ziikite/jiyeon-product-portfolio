import Header from "@/app/components/Header";
import FunGrid from "@/app/components/FunGrid";
import type { Locale } from "@/app/lib/i18n";

const COPY = {
  ko: { title: "Fun — 사이드 프로젝트와 AI로 만들어 본 것들" },
  en: { title: "Fun — side projects and things made with AI" },
};

export default function FunView({ locale }: { locale: Locale }) {
  return (
    <main>
      <Header locale={locale} />
      <section className="block fun-block" id="fun">
        <div className="wrap">
          <h1 className="sr-only">{COPY[locale].title}</h1>
          <FunGrid />
        </div>
      </section>
    </main>
  );
}
