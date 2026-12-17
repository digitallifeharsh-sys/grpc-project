import { getOtpProviderConfig } from '../models/otpConfigModel.js';

export const sendOtp = async ({ phone, purpose = 'login' }) => {
  const config = getOtpProviderConfig();

  if (!config.url || !config.apiKey) {
    throw new Error('OTP provider is not configured. Set OTP_API_URL and OTP_API_KEY.');
  }

  const headers = { 'Content-Type': 'application/json' };
  headers[config.keyHeader] = config.keyPrefix
    ? `${config.keyPrefix} ${config.apiKey}`
    : config.apiKey;

  // Generic provider payload. Change this mapping to match your OTP provider's documentation.
  const response = await fetch(config.url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ phone, purpose })
  });

  if (!response.ok) {
    throw new Error(`OTP provider returned HTTP ${response.status}`);
  }

  return { accepted: true };
};
