import { keepPreviousData } from "@tanstack/react-query";
import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { SearchResults } from "@/types";

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 60;

export function useSearchApi(term: string) {
  return useApiQuery<SearchResults>(["search", term], `${API_URLS.search()}${buildQuery({ q: term })}`, {
    enabled: term.length >= SEARCH_MIN_LENGTH,
    // Old results stay while the next letter loads, so the list doesn't flash.
    placeholderData: keepPreviousData,
  });
}
