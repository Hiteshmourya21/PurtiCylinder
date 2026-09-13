import { AxiosError, type Axios, type AxiosRequestConfig, type Method } from "axios";
import { axiosInstance, userApiClient, deliveryApiClient, utilityApiClient } from "./axiosInstance";
import type { ApiErrorBody } from "@/types";

export class RequestError extends Error {
  code: string;
  statusCode?: number;
  errors?: unknown[];

  constructor(body: Partial<ApiErrorBody>, statusCode?: number) {
    super(body.message ?? "Something went wrong. Please try again.");
    this.name = "RequestError";
    this.code = body.code ?? "UNKNOWN_ERROR";
    this.statusCode = statusCode;
    this.errors = body.errors;
  }
}

// De-dupes identical in-flight requests (same client+method+url+params+data)
// so a component re-rendering mid-fetch doesn't fire the same call twice.
const inFlight = new Map<string, Promise<unknown>>();

function keyFor(client: Axios, method: Method, url: string, config?: AxiosRequestConfig) {
  return `${client.defaults.baseURL}:${method}:${url}:${JSON.stringify(config?.params ?? {})}:${JSON.stringify(config?.data ?? {})}`;
}

function createRequest(client: Axios) {
  return async function request<T>(method: Method, url: string, config?: AxiosRequestConfig): Promise<T> {
    const dedupeKey = keyFor(client, method, url, config);
    if (method.toUpperCase() === "GET" && inFlight.has(dedupeKey)) {
      return inFlight.get(dedupeKey) as Promise<T>;
    }

    const promise = client
      .request<T>({ method, url, ...config })
      .then((response) => response.data)
      .catch((error: AxiosError<ApiErrorBody>) => {
        if (error.response) {
          throw new RequestError(error.response.data, error.response.status);
        }
        throw new RequestError({ code: "NETWORK_ERROR", message: "Could not reach the server." });
      })
      .finally(() => {
        inFlight.delete(dedupeKey);
      });

    if (method.toUpperCase() === "GET") {
      inFlight.set(dedupeKey, promise);
    }
    return promise;
  };
}

export const request = createRequest(axiosInstance);
export const userRequest = createRequest(userApiClient);
export const deliveryRequest = createRequest(deliveryApiClient);
export const utilityRequest = createRequest(utilityApiClient);
