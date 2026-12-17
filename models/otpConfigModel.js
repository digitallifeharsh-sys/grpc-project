// Provider credentials are read from environment variables, not stored in source code.
export const getOtpProviderConfig = () => ({
  url: process.env.OTP_API_URL,
  apiKey: process.env.OTP_API_KEY,
  keyHeader: process.env.OTP_API_KEY_HEADER || 'Authorization',
  keyPrefix: process.env.OTP_API_KEY_PREFIX ?? 'Bearer'
});
