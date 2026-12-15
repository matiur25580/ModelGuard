import {describe,expect,it} from "vitest";
import {decryptTotpSecret,encryptTotpSecret,generateRecoveryCodes,generateTotpCode,generateTotpSecret,hashRecoveryCode,verifyTotpCode} from "./mfa.js";
describe("MFA primitives",()=>{
 it("encrypts and decrypts TOTP secrets",()=>{const secret=generateTotpSecret();expect(decryptTotpSecret(encryptTotpSecret(secret))).toBe(secret);});
 it("matches the RFC 6238 SHA-1 six-digit test vector",()=>{const secret="GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";expect(generateTotpCode(secret,59000)).toBe("287082");});
 it("verifies the current time-based code and rejects malformed or incorrect codes",()=>{const secret=generateTotpSecret(),now=1710000000000,code=generateTotpCode(secret,now);expect(verifyTotpCode(secret,code,now)).toBe(true);expect(verifyTotpCode(secret,"000000",now)).toBe(false);expect(verifyTotpCode(secret,"abc",now)).toBe(false);});
 it("accepts a one-step clock drift",()=>{const secret=generateTotpSecret(),now=1710000000000,code=generateTotpCode(secret,now+30000);expect(verifyTotpCode(secret,code,now)).toBe(true);});
 it("creates ten unique recovery codes and stores only deterministic digests",()=>{const codes=generateRecoveryCodes();expect(codes).toHaveLength(10);expect(new Set(codes).size).toBe(10);expect(hashRecoveryCode(codes[0]!)).toBe(hashRecoveryCode(codes[0]!));expect(hashRecoveryCode(codes[0]!)).not.toBe(codes[0]);});
});
