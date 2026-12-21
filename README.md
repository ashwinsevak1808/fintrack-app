# FinTrack

Personal finance tracker for Android: monthly buckets, fiscal-year and lifetime views, lending, cards and a fingerprint-locked vault. Everything is stored on the phone.

## Get the APK

Every push to `main` builds an APK with GitHub Actions and attaches it to the **latest** release. Open the repository's Releases page on your phone, download `FinTrack-<n>.apk`, and install it. Android will ask you to allow installs from your browser the first time.

Builds are signed with the standard debug key, so each new APK installs over the previous one and keeps your data.

## Run locally

```bash
npm ci
npx expo start --web
```
