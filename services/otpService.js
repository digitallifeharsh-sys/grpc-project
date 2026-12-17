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

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ phone, purpose }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`OTP provider returned HTTP ${response.status}`);
    }

    return { accepted: true };
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('OTP provider request timed out.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
};
