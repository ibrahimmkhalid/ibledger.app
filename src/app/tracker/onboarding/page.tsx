"use client";

import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { HowToUseGuide } from "@/app/how-to-use/guide";
import { canLeave } from "@/app/tracker/lib/unsaved";
import { apiJson } from "@/app/tracker/lib/api";
import { checkBootstrapOrRedirect } from "@/app/tracker/lib/bootstrap";
import { OnboardingSkeleton } from "@/app/tracker/components/loading-skeletons";
import { UnavailableActionButton } from "@/app/tracker/components/unavailable-action-button";
import { SetupEditor } from "@/app/tracker/setup/setup-editor";

export default function OnboardingPage() {
  const router = useRouter();

  // A first run opens on the guide, a revisit on setup.
  const [step, setStep] = useState<"loading" | "guide" | "setup" | "error">(
    "loading",
  );
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    checkBootstrapOrRedirect(router, { skipOnboarding: true })
      .then((boot) => {
        if (boot) setStep(boot.onboarding?.required ? "guide" : "setup");
      })
      .catch((e: unknown) => {
        setStep("error");
        toast.error(
          e instanceof Error ? e.message : "Couldn't load onboarding",
        );
      });
  }, [router]);

  async function finishSetup() {
    if (!canLeave()) return;
    setFinishing(true);
    try {
      await apiJson("/api/onboard", {
        method: "POST",
        body: "{}",
      });
      router.push("/tracker");
    } catch (e) {
      setFinishing(false);
      toast.error(e instanceof Error ? e.message : "Couldn't finish setup");
    }
  }

  if (step === "loading") {
    return <OnboardingSkeleton />;
  }

  if (step === "error") {
    return (
      <Button variant="outline" onClick={() => window.location.reload()}>
        Retry setup
      </Button>
    );
  }

  if (step === "guide") {
    return (
      <div className="flex w-full flex-col gap-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-semibold">Welcome to ibLedger</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => setStep("setup")}>
              Set up my ledger
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </div>
        </div>

        <HowToUseGuide />

        <div className="border-border flex justify-end border-t pt-6">
          <Button onClick={() => setStep("setup")}>
            Set up my ledger
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SetupEditor
      title="Set up your ledger"
      onboarding
      actions={({ sharesDirty }) => (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              if (canLeave()) setStep("guide");
            }}
          >
            <ArrowLeftIcon data-icon="inline-start" />
            How to use
          </Button>
          {sharesDirty ? (
            <UnavailableActionButton
              variant="outline"
              size="default"
              label="Finish setup"
              reason="Income shares have unsaved changes"
            >
              Finish setup
              <ArrowRightIcon data-icon="inline-end" />
            </UnavailableActionButton>
          ) : (
            <Button onClick={() => void finishSetup()} disabled={finishing}>
              Finish setup
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          )}
        </div>
      )}
    />
  );
}
