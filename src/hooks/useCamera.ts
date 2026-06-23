import { useState } from 'react';
import { CameraView, useCameraPermissions } from 'expo-camera';

export function useCamera() {
  const [permission, requestPermission] = useCameraPermissions();
  const [photo, setPhoto] = useState<string | null>(null);

  const askPermission = async () => {
    if (!permission?.granted) {
      await requestPermission();
    }
  };

  return { permission, photo, setPhoto, askPermission };
}