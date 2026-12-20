import { Workspace } from "@/components/navigation";
export const metadata = {
  title: "Study workspace",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Workspace>{children}</Workspace>;
}
