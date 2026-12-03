export type EffectivenessOutcomeCount={_id:string;count:number};
export function summarizeEffectivenessOversight(groups:EffectivenessOutcomeCount[],verifiedActionsAwaitingReview:number,asOf=new Date()){
 const counts=Object.fromEntries(groups.map(({_id,count})=>[_id,Math.max(0,Math.trunc(count))]));
 const effective=counts.effective||0,ineffective=counts.ineffective||0,inconclusive=counts.inconclusive||0;
 return {asOf:asOf.toISOString(),total:effective+ineffective+inconclusive,effective,ineffective,inconclusive,verifiedActionsAwaitingReview:Math.max(0,Math.trunc(verifiedActionsAwaitingReview))};
}
