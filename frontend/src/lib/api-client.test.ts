import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGINAL_ENV = { ...import.meta.env };

describe("apiFetch", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		Object.assign(import.meta.env, ORIGINAL_ENV);
		vi.resetModules();
	});

	it("attaches X-User-Id when VITE_DEV_USER_ID is set", async () => {
		import.meta.env.VITE_DEV_USER_ID = "00000000-0000-4000-8000-000000000003";
		const { apiFetch } = await import("#/lib/api-client.ts");

		await apiFetch("/api/v1/me", { method: "GET" });

		expect(fetch).toHaveBeenCalledOnce();
		const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
		expect(new Headers(init.headers).get("X-User-Id")).toBe(
			"00000000-0000-4000-8000-000000000003",
		);
	});

	it("omits X-User-Id when VITE_DEV_USER_ID is unset", async () => {
		delete import.meta.env.VITE_DEV_USER_ID;
		const { apiFetch } = await import("#/lib/api-client.ts");

		await apiFetch("/api/v1/threads", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
		});

		expect(fetch).toHaveBeenCalledOnce();
		const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
		expect(new Headers(init.headers).has("X-User-Id")).toBe(false);
	});

	it("sends PATCH /api/v1/threads/{threadId}/branches/layout with updates payload", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue(new Response("[]", { status: 200 })),
		);
		const { updateThreadBranchesLayout } = await import("#/lib/api-client.ts");

		await updateThreadBranchesLayout("thread-1", [
			{ branch_id: 1, pos_x: 100, pos_y: 200 },
			{ branch_id: 2, pos_x: 500, pos_y: 240, width: 400, height: 520 },
		]);

		expect(fetch).toHaveBeenCalledOnce();
		const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
		expect(url).toContain("/api/v1/threads/thread-1/branches/layout");
		expect(init.method).toBe("PATCH");
		expect(JSON.parse(String(init.body))).toEqual({
			updates: [
				{ branch_id: 1, pos_x: 100, pos_y: 200 },
				{ branch_id: 2, pos_x: 500, pos_y: 240, width: 400, height: 520 },
			],
		});
	});
});
