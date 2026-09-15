"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShoppingCart } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserSelfApi } from "@/hooks/api/users/useUserSelfApi";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import { useUserPlaceOrderApi } from "@/hooks/api/orders/useUserOrdersApi";
import { formatMoney } from "@/utils/format";
import { DeliveryLocationNotice } from "./DeliveryLocationNotice";

export function OrderCylindersForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: self, isLoading: isSelfLoading } = useUserSelfApi();
  const { data: agencyConfig, isLoading: isConfigLoading } = useUserAgencyConfigurationApi();
  const [quantity, setQuantity] = useState<Record<string, number>>({});
  const placeOrder = useUserPlaceOrderApi();

  const cylinderTypes = agencyConfig?.businessConfig.cylinderTypes ?? [];
  const priceFor = (type: string) =>
    self?.cylinderPrices?.[type] ?? agencyConfig?.businessConfig.defaultCylinderPrices[type] ?? 0;
  const total = Object.entries(quantity).reduce((sum, [type, qty]) => sum + qty * priceFor(type), 0);
  const totalQty = Object.values(quantity).reduce((sum, n) => sum + n, 0);

  function handleSubmit() {
    if (totalQty <= 0) {
      toast.error(t("Enter at least one cylinder quantity."));
      return;
    }
    placeOrder.mutate(
      { quantity },
      {
        onSuccess: (order) => {
          toast.success(t("Order placed."));
          router.push(`/user/orders/${order._id}`);
        },
      },
    );
  }

  const isLoading = isSelfLoading || isConfigLoading;

  return (
    <div className="space-y-6">
      <PageHeader title={t("Order Cylinders")} description={t("Choose the cylinders you need and place your order.")} />

      {!isSelfLoading && <DeliveryLocationNotice location={self?.location} />}

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : cylinderTypes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("No cylinder types are configured yet.")}</p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Available cylinders")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {cylinderTypes.map((type) => (
              <div key={type} className="flex items-center justify-between gap-4 border-b pb-4 last:border-b-0">
                <div>
                  <p className="font-medium">{type}kg</p>
                  <p className="text-sm text-muted-foreground">{formatMoney(priceFor(type))} / {t("cylinder")}</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`qty-${type}`} className="sr-only">
                    {t("Quantity")}
                  </Label>
                  <Input
                    id={`qty-${type}`}
                    type="number"
                    min={0}
                    className="w-24"
                    value={quantity[type] ?? ""}
                    onChange={(e) => setQuantity({ ...quantity, [type]: Number(e.target.value) || 0 })}
                  />
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-muted-foreground">{t("Estimated total")}</p>
              <p className="text-xl font-semibold">{formatMoney(total)}</p>
            </div>

            <Button className="w-full" onClick={handleSubmit} disabled={placeOrder.isPending || totalQty <= 0}>
              <ShoppingCart className="mr-1 h-4 w-4" /> {t("Place Order")}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
