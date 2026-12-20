import { History } from "@/components/history";
import { Gate } from "@/components/session";
import { PageTitle } from "@/components/navigation";
export default function Page() {
  return (
    <>
      <PageTitle
        title="Quiz history"
        desc="Up to 50 recent attempts. Individual file submissions and partial quizzes have their own totals."
      />
      <Gate>
        <History />
      </Gate>
    </>
  );
}
