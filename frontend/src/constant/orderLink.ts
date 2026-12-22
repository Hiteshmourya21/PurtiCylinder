export const ORDER_LINK_PATH = "/order";

/** The order page with the customer's last order already filled in. */
export const ORDER_AGAIN_PATH = "/user/order?again=1";

/** Names, not addresses, so a link can't send someone to another site after they sign in. */
export const AFTER_LOGIN = { order: "order" } as const;

export function orderLink(): string {
  return `${window.location.origin}${ORDER_LINK_PATH}`;
}
