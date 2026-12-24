const e = process.env;
export const wallets = {
  apple: !!(
    e.APPLE_TEAM_ID &&
    e.APPLE_PASS_ID &&
    e.APPLE_WWDR &&
    e.APPLE_CERT &&
    e.APPLE_KEY
  ),
  google: !!(
    e.GOOGLE_WALLET_CLASS &&
    e.GOOGLE_WALLET_EMAIL &&
    e.GOOGLE_WALLET_KEY
  ),
};
