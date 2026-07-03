import type { OtpChannel } from '../api/types';

export type RootStackParamList = {
  Welcome: undefined;
  PhoneAuth: undefined;
  EmailAuth: undefined;
  OtpVerify: { channel: OtpChannel; identifier: string };
  CompleteProfile: undefined;
  CommunityGuidelines: undefined;
  Home: undefined;
};
