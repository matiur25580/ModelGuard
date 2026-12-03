export const CHANGE_TYPES=["patch","minor","major","dataset","intended_use"] as const;
export const INTENDED_USE_CLASSES=["internal_support","decision_support","high_impact_decision","autonomous_action"] as const;
export const RISK_TIERS=["low","moderate","high","critical"] as const;
export const REVIEW_SECTIONS=["impact","dataset","evaluation","limitations","rollback","risk","security","human_oversight","privacy"] as const;
export type RiskTier=typeof RISK_TIERS[number];export type IntendedUse=typeof INTENDED_USE_CLASSES[number];export type ReviewSection=typeof REVIEW_SECTIONS[number];
const rank:Record<RiskTier,number>={low:1,moderate:2,high:3,critical:4};
export function deriveRiskTier(tiers:readonly RiskTier[]):RiskTier{if(!tiers.length)throw new Error("At least one versioned risk assessment is required.");return tiers.reduce((highest,current)=>rank[current]>rank[highest]?current:highest,"low" as RiskTier);}
export function requiredReviewSections(tier:RiskTier,intendedUse:IntendedUse):ReviewSection[]{const sections:ReviewSection[]=["impact","dataset","evaluation","limitations","rollback"];if(rank[tier]>=2)sections.push("risk");if(rank[tier]>=3||intendedUse==="high_impact_decision"||intendedUse==="autonomous_action")sections.push("security","human_oversight");if(tier==="critical"||intendedUse==="high_impact_decision"||intendedUse==="autonomous_action")sections.push("privacy");return sections;}
export type SectionResponses=Partial<Record<ReviewSection,string>>;
export function missingReviewSections(required:readonly ReviewSection[],responses:SectionResponses):ReviewSection[]{return required.filter(key=>typeof responses[key]!=="string"||responses[key]!.trim().length<20);}
export function deriveReadiness(decision:"approved"|"rejected"|null,required:readonly ReviewSection[],responses:SectionResponses):"ready"|"rejected"|"incomplete"|"awaiting_approval"{if(decision==="rejected")return"rejected";if(missingReviewSections(required,responses).length)return"incomplete";return decision==="approved"?"ready":"awaiting_approval";}
