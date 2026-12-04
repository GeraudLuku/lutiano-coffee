import { randomBytes } from "node:crypto";

/** Simulated WAMID, e.g. wamid.SIM3f9a... (format mirrors Meta's `wamid.` prefix). */
export const newWamid = () => `wamid.SIM${randomBytes(16).toString("hex").toUpperCase()}`;

/** Simulated media ID: numeric string like Meta's media IDs. */
export const newMediaId = () => String(BigInt("0x" + randomBytes(7).toString("hex")));

/** Simulated phone-number ID: numeric string, globally unique. */
export const newPhoneNumberId = () => String(10_000_000_000_000n + BigInt("0x" + randomBytes(5).toString("hex")) % 89_999_999_999_999n);

export const newWabaId = () => String(BigInt("0x" + randomBytes(7).toString("hex")));

/** Simulated access token: looks like a Meta token, prefix marks it as simulated. */
export const newAccessToken = () => `SIMEAA${randomBytes(48).toString("base64url")}`;

export const newAppSecret = () => randomBytes(16).toString("hex");

export const newVerifyToken = () => `sim_verify_${randomBytes(12).toString("hex")}`;
