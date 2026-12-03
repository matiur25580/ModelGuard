import {describe,expect,it} from "vitest";
import {EffectivenessReview} from "./EffectivenessReview.js";
const base={organization:"507f1f77bcf86cd799439011",governanceModel:"507f1f77bcf86cd799439012",incident:"507f1f77bcf86cd799439013",action:"507f1f77bcf86cd799439014",reviewedBy:"507f1f77bcf86cd799439015",outcome:"effective",observationWindowStart:new Date("2027-01-02T00:00:00Z"),observationWindowEnd:new Date("2027-01-09T00:00:00Z"),summary:"Observed model operations after verification and found the documented corrective action effective within the stated observation window.",evidenceReferences:["vault://model-risk/evidence-001"]};
describe("Corrective action effectiveness review",()=>{
 it("accepts a valid immutable effectiveness review",async()=>{await expect(new EffectivenessReview(base).validate()).resolves.toBeUndefined();});
 it("rejects an inverted observation window",async()=>{await expect(new EffectivenessReview({...base,observationWindowEnd:new Date("2027-01-01T00:00:00Z")}).validate()).rejects.toThrow();});
 it("rejects unsafe evidence URLs",async()=>{await expect(new EffectivenessReview({...base,evidenceReferences:["https://example.test/evidence"]}).validate()).rejects.toThrow();});
 it("allows only one effectiveness review per tenant action",()=>{expect(EffectivenessReview.schema.indexes().some(([keys,opts]:any)=>keys.organization===1&&keys.action===1&&opts.unique===true)).toBe(true);});
});
