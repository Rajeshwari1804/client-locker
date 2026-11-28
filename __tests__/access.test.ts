// __tests__/access.test.ts
// Run with: npm test

import { checkAccess, getAccessibleClientIds } from "../lib/access";

// ─── Mock supabaseAdmin ───────────────────────────────────────────────────────
jest.mock("../lib/supabase", () => ({
  supabase:      {},
  supabaseAdmin: { from: jest.fn() },
}));

import { supabaseAdmin } from "../lib/supabase";

// Helper to build a chainable Supabase query mock
function mockQuery(result: { data: unknown; error: unknown }) {
  const chain = {
    select: jest.fn().mockReturnThis(),
    eq:     jest.fn().mockReturnThis(),
    single: jest.fn().mockResolvedValue(result),
    order:  jest.fn().mockReturnThis(),
    limit:  jest.fn().mockReturnThis(),
  };
  return chain;
}

function mockListQuery(result: { data: unknown; error: unknown }) {
  const chain = {
    select: jest.fn().mockReturnThis(),
    eq:     jest.fn().mockResolvedValue(result),
    single: jest.fn().mockResolvedValue(result),
  };
  return chain;
}

const mockFrom = supabaseAdmin.from as jest.Mock;

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("checkAccess", () => {
  beforeEach(() => jest.clearAllMocks());

  it("1. Partner always gets access regardless of client_id", async () => {
    const result = await checkAccess("partner-user-id", "partner", "any-client-id");
    expect(result).toBe(true);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("2. Client role always returns false from checkAccess", async () => {
    const result = await checkAccess("client-user-id", "client", "some-client-id");
    expect(result).toBe(false);
  });

  it("3. Staff sees assigned client (active row in client_access)", async () => {
    mockFrom.mockReturnValue(
      mockQuery({ data: { id: "access-row-1", expires_at: null }, error: null })
    );
    const result = await checkAccess("staff-1", "staff", "client-1");
    expect(result).toBe(true);
  });

  it("4. Staff gets 403 for unassigned client (no row in client_access)", async () => {
    mockFrom.mockReturnValue(
      mockQuery({ data: null, error: { message: "No rows found" } })
    );
    const result = await checkAccess("staff-1", "staff", "client-unassigned");
    expect(result).toBe(false);
  });

  it("5. Auditor with expired access returns false", async () => {
    const expiredDate = new Date(Date.now() - 1000 * 60 * 60).toISOString(); // 1 hour ago
    mockFrom.mockReturnValue(
      mockQuery({ data: { id: "access-row-2", expires_at: expiredDate }, error: null })
    );
    const result = await checkAccess("auditor-1", "auditor", "client-1");
    expect(result).toBe(false);
  });

  it("6. Auditor with valid (non-expired) access returns true", async () => {
    const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(); // 1 day ahead
    mockFrom.mockReturnValue(
      mockQuery({ data: { id: "access-row-3", expires_at: futureDate }, error: null })
    );
    const result = await checkAccess("auditor-1", "auditor", "client-1");
    expect(result).toBe(true);
  });

  it("7. Staff with no access row returns false (database error)", async () => {
    mockFrom.mockReturnValue(
      mockQuery({ data: null, error: { code: "PGRST116", message: "not found" } })
    );
    const result = await checkAccess("staff-2", "staff", "client-99");
    expect(result).toBe(false);
  });
});

describe("getAccessibleClientIds", () => {
  beforeEach(() => jest.clearAllMocks());

  it("8. Partner gets 'all'", async () => {
    const result = await getAccessibleClientIds("partner-id", "partner");
    expect(result).toBe("all");
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("9. Staff with 2 assigned clients gets 2 IDs", async () => {
    mockFrom.mockReturnValue(
      mockListQuery({
        data: [
          { client_id: "c-1", expires_at: null },
          { client_id: "c-2", expires_at: null },
        ],
        error: null,
      })
    );
    const result = await getAccessibleClientIds("staff-1", "staff");
    expect(result).toEqual(["c-1", "c-2"]);
  });

  it("10. Staff with all expired access gets empty array", async () => {
    const past = new Date(Date.now() - 1000).toISOString();
    mockFrom.mockReturnValue(
      mockListQuery({
        data: [{ client_id: "c-3", expires_at: past }],
        error: null,
      })
    );
    const result = await getAccessibleClientIds("staff-1", "staff");
    expect(result).toEqual([]);
  });
});
