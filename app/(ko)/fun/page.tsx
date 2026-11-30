import type { Metadata } from "next";
import FunView from "@/app/views/FunView";

export const metadata: Metadata = {
  title: "Fun — 김지연",
  alternates: { languages: { ko: "/fun", en: "/en/fun" } },
};

export default function FunPage() {
  return <FunView locale="ko" />;
}
