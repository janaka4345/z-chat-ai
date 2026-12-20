import { useQueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
	getContext,
	TanstackQueryProvider,
} from "#/integrations/tanstack-query/root-provider.tsx";

function QueryClientProbe() {
	const client = useQueryClient();
	return <div data-testid="qc-ready">{client ? "ready" : "missing"}</div>;
}

describe("QueryClient shell", () => {
	it("provides the QueryClient built by getContext()", () => {
		const { queryClient } = getContext();
		render(
			<TanstackQueryProvider queryClient={queryClient}>
				<QueryClientProbe />
			</TanstackQueryProvider>,
		);
		expect(screen.getByTestId("qc-ready").textContent).toBe("ready");
	});
});
