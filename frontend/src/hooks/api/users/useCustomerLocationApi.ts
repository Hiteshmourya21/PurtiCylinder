import { useQuery } from "@tanstack/react-query";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { useApiMutation as useDeliveryApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import { request, type RequestError } from "@/utils/api/request";
import type { GeoPoint } from "@/types";

/** Where a short Google Maps link leads. */
export function useExpandMapsLinkApi() {
  return useApiMutation<{ url: string }, { url: string }>({ method: "POST", url: API_URLS.maps.expandLink() });
}

/** A link the customer opens to send their place, without signing in. */
export function useCreateLocationLinkApi() {
  return useApiMutation<{ token: string }, { customerId: string }>({
    method: "POST",
    url: ({ customerId }) => API_URLS.users.locationLink(customerId),
    body: () => ({}),
  });
}

export function useOpenLocationLinkApi(token: string | null) {
  return useQuery<{ agencyName: string }, RequestError>({
    queryKey: ["location-link", token],
    queryFn: () => request("POST", API_URLS.locationLinks.open(), { data: { token } }),
    enabled: !!token,
    // An old link stays old. Anything else is worth another try.
    retry: (count, error) => !error.statusCode && count < 1,
    staleTime: Infinity,
  });
}

export function useSaveLocationLinkApi() {
  return useApiMutation<{ saved: true }, { token: string } & GeoPoint>({
    method: "POST",
    url: API_URLS.locationLinks.save(),
  });
}

/** The agent, standing at the customer's door. */
export function useSaveDoorLocationApi() {
  return useDeliveryApiMutation<{ saved: true }, { orderId: string } & GeoPoint>({
    method: "POST",
    url: ({ orderId }) => API_URLS.orders.customerLocation(orderId),
    body: ({ lat, lng }) => ({ lat, lng }),
    invalidateKeys: [["delivery", "orders"]],
  });
}
