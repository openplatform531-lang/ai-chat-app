import type { Metadata } from "next";

import { MeScreen } from "@/components/me/me-screen";

export const metadata: Metadata = {
  title: "마이페이지",
  description: "계정 프로필과 비밀번호를 관리합니다.",
};

export default function MePage() {
  return <MeScreen />;
}
