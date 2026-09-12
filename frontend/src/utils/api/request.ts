import { AxiosError, type AxiosRequestConfig, type Method } from "axios";
import { axiosInstance } from "./axiosInstance";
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

// De-dupes identical in-flight requests (same method+url+params+data) so a
// component re-rendering mid-fetch doesn't fire the same call twice.
const inFlight = new Map<string, Promise<unknown>>();

function keyFor(method: Method, url: string, config?: AxiosRequestConfig) {
  return `${method}:${url}:${JSON.stringify(config?.params ?? {})}:${JSON.stringify(config?.data ?? {})}`;
}

export async function request<T>(method: Method, url: string, config?: AxiosRequestConfig): Promise<T> {
  const dedupeKey = keyFor(method, url, config);
  if (method.toUpperCase() === "GET" && inFlight.has(dedupeKey)) {
    return inFlight.get(dedupeKey) as Promise<T>;
  }

  const promise = axiosInstance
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
}
