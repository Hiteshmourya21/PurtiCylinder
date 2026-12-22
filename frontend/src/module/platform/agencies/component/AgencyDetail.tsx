"use client";

import { toast } from "sonner";
import { Ban, CheckCircle2, Archive } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LoadError } from "@/components/LoadError";
import { PageHeader } from "@/components/PageHeader";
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
import { MaintenanceCard } from "@/module/platform/maintenance/component/MaintenanceCard";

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
  const { data: detail, isLoading, error, refetch } = usePlatformAgencyDetailApi(agencyId);
  const suspend = useSuspendAgencyApi();
  const reactivate = useReactivateAgencyApi();
  const deleteAgency = useDeleteAgencyApi();

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!detail) return <LoadError error={error} notFound={t("Agency not found.")} onRetry={refetch} />;

  const isSuspended = detail.agency.subscriptionStatus === "suspended";

  return (
    <div className="space-y-4">
      <PageHeader
        back={{ href: "/utility/agencies", label: t("Back to agencies") }}
        title={detail.agency.name}
        description={`${detail.owner.name} · ${detail.owner.email} · ${t("Created")} ${formatDate(detail.agency.createdAt)}`}
        actions={
          <>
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
              <ConfirmDialog
                trigger={
                  <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                    <Ban className="mr-1 h-4 w-4" /> {t("Suspend")}
                  </Button>
                }
                title={t("Suspend {{name}}?", { name: detail.agency.name })}
                description={t(
                  "Nobody at this agency can sign in until you reactivate it. Their data is kept.",
                )}
                confirmLabel={t("Suspend")}
                isPending={suspend.isPending}
                onConfirm={(close) =>
                  suspend.mutate(
                    { agencyId },
                    {
                      onSuccess: () => {
                        toast.success(t("Agency suspended."));
                        close();
                      },
                    },
                  )
                }
              />
            )}
            {!detail.agency.isArchived && (
              <ConfirmDialog
                trigger={
                  <Button variant="outline" size="sm" className="text-destructive hover:text-destructive">
                    <Archive className="mr-1 h-4 w-4" /> {t("Archive")}
                  </Button>
                }
                title={t("Archive {{name}}?", { name: detail.agency.name })}
                description={t(
                  "Its data is kept and nothing is deleted, but it's hidden from the default list and its users stay suspended.",
                )}
                confirmLabel={t("Archive")}
                isPending={deleteAgency.isPending}
                onConfirm={(close) =>
                  deleteAgency.mutate(
                    { agencyId },
                    {
                      onSuccess: () => {
                        toast.success(t("Agency archived."));
                        close();
                      },
                    },
                  )
                }
              />
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <PlanAssignmentCard agencyId={agencyId} currentPlanId={detail.plan?.id ?? null} />
        <div className="space-y-4">
          {!!detail.plan?.maintenancePrice && (
            <MaintenanceCard
              agencyId={agencyId}
              agencyName={detail.agency.name}
              amount={detail.plan.maintenancePrice}
              dueAt={detail.agency.maintenanceDueAt ?? null}
            />
          )}
          <AddOnsAssignmentCard agencyId={agencyId} activeAddOns={detail.activeAddOns} />
        </div>
      </div>
    </div>
  );
}
