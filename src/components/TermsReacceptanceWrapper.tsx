import { ReactNode } from "react";
import { TermsReacceptanceDialog } from "./TermsReacceptanceDialog";
import { useTermsReacceptance } from "@/hooks/useTermsReacceptance";

interface TermsReacceptanceWrapperProps {
  children: ReactNode;
}

export function TermsReacceptanceWrapper({ children }: TermsReacceptanceWrapperProps) {
  const { userId, termsAcceptedAt, needsReacceptance, loading, refresh } = useTermsReacceptance();

  if (loading) {
    return <>{children}</>;
  }

  return (
    <>
      {children}
      {userId && needsReacceptance && (
        <TermsReacceptanceDialog
          userId={userId}
          termsAcceptedAt={termsAcceptedAt}
          onAccepted={refresh}
        />
      )}
    </>
  );
}
