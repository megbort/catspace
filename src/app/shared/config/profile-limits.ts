// Keep in step with isValidProfile() in firestore.rules.
export const PROFILE_LIMITS = {
  name: 100,
  handle: 50,
  description: 400,
} as const;
