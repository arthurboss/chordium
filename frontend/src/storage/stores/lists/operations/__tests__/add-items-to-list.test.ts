import { describe, it, expect, vi, beforeEach } from "vitest";
import addItemsToList from "../add-items-to-list";
import { executeReadTransaction, executeWriteTransaction } from "@/storage/core/transactions";

vi.mock("@/storage/core/transactions", () => ({
  executeReadTransaction: vi.fn(),
  executeWriteTransaction: vi.fn(),
}));

const mockedRead = executeReadTransaction as unknown as ReturnType<typeof vi.fn>;
const mockedWrite = executeWriteTransaction as unknown as ReturnType<typeof vi.fn>;

function mockExistingItems(items: object[]) {
  mockedRead.mockImplementation(async (_storeName, operation) =>
    operation({ index: () => ({ getAll: () => items }) })
  );
}

function mockPuts() {
  const put = vi.fn();
  mockedWrite.mockImplementation(async (_storeName, operation) => operation({ put }));
  return put;
}

describe("addItemsToList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("adds only the paths that are not already in the list", async () => {
    mockExistingItems([{ id: "list-1::a", listId: "list-1", path: "a", order: 0 }]);
    const put = mockPuts();

    const added = await addItemsToList("list-1", ["a", "b", "c"]);

    expect(added).toBe(2);
    expect(put).toHaveBeenCalledTimes(2);
    expect(put).toHaveBeenNthCalledWith(1, {
      id: "list-1::b",
      listId: "list-1",
      path: "b",
      order: 1,
    });
    expect(put).toHaveBeenNthCalledWith(2, {
      id: "list-1::c",
      listId: "list-1",
      path: "c",
      order: 2,
    });
  });

  it("adds nothing when every selected path is already in the list", async () => {
    mockExistingItems([{ id: "list-1::a", listId: "list-1", path: "a", order: 0 }]);
    const put = mockPuts();

    const added = await addItemsToList("list-1", ["a"]);

    expect(added).toBe(0);
    expect(put).not.toHaveBeenCalled();
  });

  it("ignores duplicate paths in the selection", async () => {
    mockExistingItems([]);
    const put = mockPuts();

    const added = await addItemsToList("list-1", ["a", "a"]);

    expect(added).toBe(1);
    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith({ id: "list-1::a", listId: "list-1", path: "a", order: 0 });
  });

  it("does not touch storage when no paths are selected", async () => {
    const added = await addItemsToList("list-1", []);

    expect(added).toBe(0);
    expect(mockedRead).not.toHaveBeenCalled();
    expect(mockedWrite).not.toHaveBeenCalled();
  });
});
