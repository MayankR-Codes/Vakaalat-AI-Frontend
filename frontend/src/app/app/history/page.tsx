import { History } from "@/components/history";
import { PageTitle } from "@/components/navigation";
import { Gate } from "@/components/session";

export default function Page() {
  return (
    <>
      <PageTitle
        title="History"
        desc="Review your searches, quiz scores and IRAC feedback."
      />
      <Gate account signedOutMessage="Sign in to see your saved activity.">
        <History />
      </Gate>
    </>
  );
}
