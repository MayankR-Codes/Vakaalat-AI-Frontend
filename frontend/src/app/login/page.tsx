import { Auth } from "@/components/auth";
import { PublicHeader } from "@/components/navigation";
import { safeDestination } from "@/lib/utils";
export const metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <>
      <PublicHeader />
      <Auth
        register={false}
        next={safeDestination(typeof next === "string" ? next : null)}
      />
    </>
  );
}
