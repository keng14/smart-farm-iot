// Preview only: the browser bundle never hashes keys, but lib/devices.js imports these.
export const randomBytes = () => { throw new Error('not in preview'); };
export const createHash = randomBytes;
export const scryptSync = randomBytes;
export const timingSafeEqual = randomBytes;
