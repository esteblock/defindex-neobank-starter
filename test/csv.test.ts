import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";

describe("toCsv", () => {
  it("quotes only what needs quoting", () => {
    expect(toCsv(["a", "b"], [["x", 1], ['say "hi"', "1,2"], [null, undefined]])).toBe(
      'a,b\r\nx,1\r\n"say ""hi""","1,2"\r\n,\r\n',
    );
  });
});
