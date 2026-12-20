import { api } from "../services/api";
import type { ExampleRow } from "../types/api";
import { useResource } from "./useResource";

export function useExamples(): ExampleRow[] {
  const { data } = useResource(api.examples);
  return data?.examples ?? [];
}
