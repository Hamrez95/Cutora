import { describe, expect, it } from "vitest";
import { emptyProductionInput, type Production } from "../src/shared/production";
import { productionCalendarFile } from "../src/shared/production-calendar";
import { productionFolderName } from "../src/main/production-service";

describe("production workspace interchange",()=>{
  it("creates readable Windows-safe stable names",()=>{
    const id="12345678-1234-1234-1234-123456789012";
    expect(productionFolderName("خرید کاشی",id)).toBe("خرید کاشی--"+id);
    expect(productionFolderName("CON",id)).toBe("Cutora edit--"+id);
    expect(productionFolderName("../a:b/c",id)).not.toMatch(/[/:]/);
  });
  it("exports escaped, folded calendar events without publishing",()=>{
    const doc={id:"test",packageVersion:2,updatedAt:"2027-01-01T00:00:00Z",
      input:{...emptyProductionInput("reel"),title:"کاشی، نور; تست",caption:"خط اول\nخط دوم".repeat(12)},
      schedule:{at:"2027-01-02T14:30:00Z",packageVersion:2}} as Production;
    const ics=productionCalendarFile(doc);
    expect(ics).toContain("DTSTART:20270102T143000Z");
    expect(ics).toContain("\\;");
    expect(ics.split("\r\n").every(l=>Buffer.byteLength(l)<=75)).toBe(true);
    expect(()=>productionCalendarFile({...doc,packageVersion:3})).toThrow();
  });
});
