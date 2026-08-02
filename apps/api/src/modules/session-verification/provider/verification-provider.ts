import type { VerificationMethod, VerificationPurpose } from '../session-verification.schema';

/** DI token for the active verification method. Swap the binding, not the call sites. */
export const VERIFICATION_PROVIDER = Symbol('VERIFICATION_PROVIDER');

/** What the provider needs in order to mint and present a challenge. */
export interface IssueChallengeInput {
  bookingReference: string;
  sessionReference: string;
  purpose: VerificationPurpose;
  /** The traveller the challenge belongs to — never the host. */
  travellerId: string;
  expiresAt: Date;
}

/**
 * A minted challenge.
 *
 * `secret` is the value the traveller presents and the host captures; only its
 * hash is ever stored. For OTP it is six digits; for QR it would be the nonce
 * encoded in the image; for NFC/BLE the tag or beacon payload. The domain never
 * inspects it — it only hashes and compares.
 */
export interface IssuedChallenge {
  method: VerificationMethod;
  secret: string;
}

/**
 * A way of proving that a host and traveller are physically together.
 *
 * Every method — OTP, QR, NFC, BLE — is the same four-step ceremony: issue a
 * short-lived secret, present it to one party, capture it from the other, verify
 * it. This port is that ceremony, so adding a method is a new implementation and
 * a new enum value: the session lifecycle, the guards, the events and the
 * booking state machine are all untouched.
 *
 * `deliver` exists because the secret must reach the traveller *out of band* —
 * if the host could read it, they could complete a session alone and every
 * downstream guarantee (duration, reviews) would be worthless.
 */
export interface VerificationProvider {
  /** Which method this implementation represents; recorded on the verification. */
  readonly method: VerificationMethod;

  /** Mint a challenge. Pure generation — no persistence, no delivery. */
  issue(input: IssueChallengeInput): IssuedChallenge;

  /** Get the challenge to the traveller (SMS/push today; in-app display for QR). */
  deliver(input: IssueChallengeInput, challenge: IssuedChallenge): Promise<void>;
}
