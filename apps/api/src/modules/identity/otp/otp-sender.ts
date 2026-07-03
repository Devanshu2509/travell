/** The contact channels supported for OTP authentication. */
export const OTP_CHANNELS = ['PHONE', 'EMAIL'] as const;
export type OtpChannel = (typeof OTP_CHANNELS)[number];

/**
 * Port for delivering an OTP. Swappable with a real provider (Twilio, MSG91,
 * AWS SNS, Resend, …) by binding a different implementation to OTP_SENDER.
 */
export interface OtpSender {
  send(channel: OtpChannel, identifier: string, code: string): Promise<void>;
}

export const OTP_SENDER = Symbol('OTP_SENDER');
