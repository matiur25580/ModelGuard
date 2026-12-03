import {describe,expect,it} from "vitest";
import {summarizeEffectivenessOversight} from "./effectiveness-oversight.js";
describe("model corrective-action effectiveness oversight",()=>{
 it("reports human review outcomes and verified actions awaiting observation",()=>expect(summarizeEffectivenessOversight([{_id:"effective",count:4},{_id:"ineffective",count:1},{_id:"inconclusive",count:2}],3,new Date("2026-12-01T00:00:00Z"))).toEqual({asOf:"2026-12-01T00:00:00.000Z",total:7,effective:4,ineffective:1,inconclusive:2,verifiedActionsAwaitingReview:3}));
 it("never emits negative pending counts",()=>expect(summarizeEffectivenessOversight([], -2).verifiedActionsAwaitingReview).toBe(0));
});
