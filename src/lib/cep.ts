import { createServerFn } from "@tanstack/react-start";
import { lookupCep } from "@/lib/brazil";

export const fetchCep = createServerFn({ method: "GET" })
  .validator((cep: string) => cep)
  .handler(async ({ data }) => lookupCep(data));
