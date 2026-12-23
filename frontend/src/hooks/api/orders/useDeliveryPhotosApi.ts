import { useApiQuery as useAdminQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation as useDeliveryMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { useApiQuery as useDeliveryQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiQuery as useUserQuery } from "@/hooks/utilities/user/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { DeliveryPhotos, OrderStatus } from "@/types";

// The links in it work for an hour.
const FRESH_MS = 30 * 60_000;
const AFTER_DELIVERY: OrderStatus[] = ["partial-delivery", "delivered", "completed"];

const optionsFor = (status: OrderStatus) => ({ staleTime: FRESH_MS, enabled: AFTER_DELIVERY.includes(status) });

export function useOrderPhotosApi(orderId: string, status: OrderStatus) {
  return useAdminQuery<DeliveryPhotos>(["orders", orderId, "photos"], API_URLS.orders.photos(orderId), optionsFor(status));
}

export function useUserOrderPhotosApi(orderId: string, status: OrderStatus) {
  return useUserQuery<DeliveryPhotos>(["user", "orders", orderId, "photos"], API_URLS.orders.photos(orderId), optionsFor(status));
}

export function useDeliveryOrderPhotosApi(orderId: string) {
  return useDeliveryQuery<DeliveryPhotos>(["delivery", "photos", orderId], API_URLS.orders.photos(orderId));
}

export function useAddDeliveryPhotoApi(orderId: string) {
  return useDeliveryMutation<{ saved: true }, Blob>({
    method: "POST",
    url: API_URLS.orders.photos(orderId),
    body: (photo) => {
      const data = new FormData();
      data.append("photo", photo, "photo.jpg");
      return data;
    },
    invalidateKeys: [["delivery", "photos", orderId]],
  });
}
