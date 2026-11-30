import type { Locale } from "@/app/lib/i18n";

// Fun page: side projects, small apps and things made with AI.
// To add one: drop a short looping clip (mp4) + its first frame (jpg) in public/fun/ and add an entry here.
// `video` is optional — without it the poster image is shown as a still.
export type FunCategory = "ai" | "web" | "app";

export type FunItem = {
  id: string;
  categories: FunCategory[];
  poster: string;
  video?: string;
  href?: string; // external link; omit when there is no public page
  title: Record<Locale, string>;
  meta: Record<Locale, string>;
};

export const funCategories: { id: FunCategory | "all"; label: Record<Locale, string> }[] = [
  { id: "all", label: { ko: "전체", en: "All" } },
  { id: "ai", label: { ko: "AI 활용", en: "Made with AI" } },
  { id: "web", label: { ko: "웹", en: "Web" } },
  { id: "app", label: { ko: "앱", en: "App" } },
];

export const funItems: FunItem[] = [
  {
    id: "jiyeon-pt",
    categories: ["ai", "web"],
    poster: "/fun/jiyeon-pt.jpg",
    video: "/fun/jiyeon-pt.mp4",
    href: "/",
    title: { ko: "포트폴리오를 읽고 답하는 AI, 지연PT", en: "JiyeonPT, an AI that answers from my portfolio" },
    meta: { ko: "AI · 이 사이트 오른쪽 아래", en: "AI · Bottom right of this site" },
  },
  {
    id: "3d-icon-studio",
    categories: ["ai", "web"],
    poster: "/fun/3d-icon-studio.jpg",
    video: "/fun/3d-icon-studio.mp4",
    href: "https://ziikite.github.io/3d-icon-studio/",
    title: { ko: "3D 아이콘을 만들고 각도·색을 바꾸는 스튜디오", en: "A studio for making 3D icons and changing their angle and color" },
    meta: { ko: "AI · 웹 도구", en: "AI · Web tool" },
  },
  {
    id: "focus-diary",
    categories: ["web"],
    poster: "/fun/focus-diary.jpg",
    video: "/fun/focus-diary.mp4",
    href: "https://ziikite.github.io/focus-diary/",
    title: { ko: "세션마다 따로 도는 뽀모도로, 집중 일지", en: "Focus Diary, a Pomodoro timer for each session" },
    meta: { ko: "웹 앱 · 개인 프로젝트", en: "Web app · Personal project" },
  },
  {
    id: "china-trip-planner",
    categories: ["web"],
    poster: "/fun/china-trip-planner.jpg",
    video: "/fun/china-trip-planner.mp4",
    href: "https://travel-gray-two.vercel.app/",
    title: { ko: "함께 계획하는 중국 여행 플래너", en: "A shared planner for trips to China" },
    meta: { ko: "웹 앱 · 실시간 협업", en: "Web app · Real-time collaboration" },
  },
];
