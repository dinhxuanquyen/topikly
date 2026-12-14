import type { Metadata } from "next";
import { DEFAULT_PROGRAM } from "@/components/config/programs";
import { ProgressPageContent } from "@/components/progress/progress-page";
import { AccountPanel } from "@/components/auth/account-panel";

export const metadata: Metadata = { title: "Tài khoản và tiến bộ" };

export default function AccountPage() {
  return (
    <>
      <AccountPanel />
      <ProgressPageContent program={DEFAULT_PROGRAM} />
    </>
  );
}
