import { Auth } from "@/components/auth";
import { safeDestination } from "@/lib/utils";
export const metadata = {
  title: "Register",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <Auth
      register={true}
      next={safeDestination(typeof next === "string" ? next : null)}
    />
  );
}
