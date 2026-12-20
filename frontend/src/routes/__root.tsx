import { TanStackDevtools } from "@tanstack/react-devtools";
import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { ThemeProvider } from "next-themes";
import { RouteErrorBoundary } from "#/components/route-error-boundary.tsx";
import { Toaster } from "#/components/ui/sonner.tsx";
import { TooltipProvider } from "#/components/ui/tooltip.tsx";
import TanStackQueryDevtools from "#/integrations/tanstack-query/devtools.tsx";
import { TanstackQueryProvider } from "#/integrations/tanstack-query/root-provider.tsx";

interface MyRouterContext {
	queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
	component: RootLayout,
	errorComponent: RouteErrorBoundary,
});

function RootLayout() {
	const { queryClient } = Route.useRouteContext();
	return (
		<ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
			<TanstackQueryProvider queryClient={queryClient}>
				<TooltipProvider>
					<Outlet />
					<Toaster />
				</TooltipProvider>
				<TanStackDevtools
					config={{
						position: "bottom-right",
					}}
					plugins={[
						{
							name: "Tanstack Router",
							render: <TanStackRouterDevtoolsPanel />,
						},
						TanStackQueryDevtools,
					]}
				/>
			</TanstackQueryProvider>
		</ThemeProvider>
	);
}
