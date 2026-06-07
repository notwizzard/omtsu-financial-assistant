import { useQuery } from "@tanstack/react-query";

import { api } from "../api/client";

export function useUser() {
  return useQuery({ queryKey: ["me"], queryFn: api.getMe });
}
