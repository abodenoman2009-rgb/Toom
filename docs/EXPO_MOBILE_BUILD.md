# Expo Mobile App & Honest Capabilities (`apps/mobile`)

## Running Locally with Expo Go
```bash
cd apps/mobile
npm install
EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_IP:3000 npx expo start
```
Scan the QR code with **Expo Go** on Android or iOS.

## Free Build via EAS
1. Install EAS CLI (`npm install -g eas-cli`) and sign into a free Expo account (`eas login`).
2. Configure `eas build:configure` inside `apps/mobile`.
3. Build an Android APK for direct testing:
   ```bash
   eas build -p android --profile preview
   ```
   - Free tier allows building Android APK/AAB and iOS builds within Expo's monthly free build limit (queued).
   - Publishing to the **Google Play Store** ($25 one-time fee) or **Apple App Store** ($99/year) requires external store developer accounts; direct Android APK sideloading is $0.

## Voice Feature Note on Mobile
- **Text-to-Speech (`expo-speech`)**: 100% free native device voice works offline/online out of the box in `apps/mobile/App.tsx`.
- **Speech-to-Text**: Standard **Expo Go** does not bundle continuous offline STT natively without adding a native speech-recognition module via an Expo Development Build (`expo prebuild`) or paid cloud STT. Therefore, the Expo app honestly falls back to **native OS keyboard dictation + text input** while still checking microphone permissions via `expo-av`.
