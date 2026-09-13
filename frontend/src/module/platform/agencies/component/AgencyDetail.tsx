"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Ban, CheckCircle2, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  usePlatformAgencyDetailApi,
  useSuspendAgencyApi,
  useReactivateAgencyApi,
  useDeleteAgencyApi,
} from "@/hooks/api/platform/usePlatformAgenciesApi";
import { formatDate } from "@/utils/format";
import { PlanAssignmentCard } from "./PlanAssignmentCard";
import { AddOnsAssignmentCard } from "./AddOnsAssignmentCard";

// Suspend/reactivate/delete here are all soft: suspend blocks the agency's
// users from logging in (see AuthService.login/refresh); delete archives
// (isArchived + suspended) and never destroys data — see
// AgenciesService.suspend/reactivate/archive on the backend.
//
// A future `/admin`-portal page will let agency admins see their own plan's
// perks read-only (data already available via GET /agency/configuration) —
// deliberately not built here, per the deferred scope for this pass.
export function AgencyDetail({ agencyId }: { agencyId: string }) {
  const { t } = useTranslation();
  const { data: detail, isLoading } = usePlatformAgencyDetailApi(agencyId);
  const suspend = useSuspendAgencyApi();
  const reactivate = useReactivateAgencyApi();
  const deleteAgency = useDeleteAgencyApi();

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!detail) return <p className="text-muted-foreground">{t("Agency not found.")}</p>;

  const isSuspended = detail.agency.subscriptionStatus === "suspended";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/utility/agencies"
          className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {t("Back to agencies")}
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">{detail.agency.name}</h1>
            <p className="text-sm text-muted-foreground">
              {detail.owner.name} · {detail.owner.email}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("Created")} {formatDate(detail.agency.createdAt)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {detail.agency.isArchived && <Badge variant="secondary">{t("Archived")}</Badge>}
            <Badge variant={isSuspended ? "destructive" : "default"}>
              {isSuspended ? t("Suspended") : t("Active")}
            </Badge>
            {isSuspended ? (
              <Button
                size="sm"
                disabled={reactivate.isPending}
                onClick={() =>
                  reactivate.mutate({ agencyId }, { onSuccess: () => toast.success(t("Agency reactivated.")) })
                }
              >
                <CheckCircle2 className="mr-1 h-4 w-4" /> {t("Reactivate")}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                disabled={suspend.isPending}
                onClick={() =>
                  suspend.mutate({ agencyId }, { onSuccess: () => toast.success(t("Agency suspended.")) })
                }
              >
                <Ban className="mr-1 h-4 w-4" /> {t("Suspend")}
              </Button>
            )}
            {!detail.agency.isArchived && (
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                disabled={deleteAgency.isPending}
                onClick={() => {
                  if (
                    !window.confirm(
                      t(
                        "Archive this agency? Its data is kept and nothing is deleted, but it's hidden from the default list and its users stay suspended.",
                      ),
                    )
                  ) {
                    return;
                  }
                  deleteAgency.mutate({ agencyId }, { onSuccess: () => toast.success(t("Agency archived.")) });
                }}
              >
                <Trash2 className="mr-1 h-4 w-4" /> {t("Delete")}
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PlanAssignmentCard agencyId={agencyId} currentPlanId={detail.plan?.id ?? null} />
        <AddOnsAssignmentCard agencyId={agencyId} activeAddOns={detail.activeAddOns} />
      </div>
    </div>
  );
}
