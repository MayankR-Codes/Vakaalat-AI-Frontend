import { Workspace } from "@/components/navigation";
import { cookies } from "next/headers";
export const metadata = {
  title: "Study workspace",
  robots: { index: false, follow: false },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const collapsed =
    (await cookies()).get("vakalat-sidebar")?.value === "collapsed";
  return <Workspace initialCollapsed={collapsed}>{children}</Workspace>;
}
