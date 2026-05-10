import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export function getContext() {
  const queryClient = new QueryClient();

  return {
    queryClient,
  };
}

export type TanstackQueryProviderProps = {
  queryClient: QueryClient;
  children: ReactNode;
};

export function TanstackQueryProvider({
  queryClient,
  children,
}: TanstackQueryProviderProps) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
