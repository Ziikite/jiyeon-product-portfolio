import type { Metadata } from "next";
import FunView from "@/app/views/FunView";

export const metadata: Metadata = {
  title: "Fun — Jiyeon Kim",
  alternates: { languages: { ko: "/fun", en: "/en/fun" } },
};

export default function FunPage() {
  return <FunView locale="en" />;
}
