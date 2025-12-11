export const getDifficultyBadgeClass = (difficulty) => {
  switch (difficulty?.toLowerCase()) {
    case "easy":
      return "badge-success";
    case "medium":
      return "badge-warning";
    case "hard":
      return "badge-error";
    default:
      return "badge-ghost";
  }
};


/**
 * Generate an ID like "org_36SxAeHUVx9bRiksgghWiPYi5ue"
 * 
 * @param {number} rndLength - number of random characters after "org_"
 * @returns {string} - ID starting with "org_"
 */
export function generateOrgId(rndLength = 27) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"; // 62 chars
  const outPrefix = "org_";
  const alphaLen = alphabet.length;

  // browser secure random
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const arr = new Uint8Array(rndLength);
    crypto.getRandomValues(arr);
    let id = outPrefix;
    for (let i = 0; i < rndLength; i++) {
      id += alphabet[arr[i] % alphaLen];
    }
    return id;
  }

  // node.js fallback
  try {
    // eslint-disable-next-line no-undef
    const nodeCrypto = require("crypto");
    const buf = nodeCrypto.randomBytes(rndLength);
    let id = outPrefix;
    for (let i = 0; i < rndLength; i++) {
      id += alphabet[buf[i] % alphaLen];
    }
    return id;
  } catch (e) {
    // non-crypto fallback (least secure)
    let id = outPrefix;
    for (let i = 0; i < rndLength; i++) {
      id += alphabet[Math.floor(Math.random() * alphaLen)];
    }
    return id;
  }
}
