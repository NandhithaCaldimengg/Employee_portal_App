// src/services/navigationService.ts
import { createRef } from 'react';

export const navigationRef = createRef<any>();

export function navigate(name: string, params?: any) {
  navigationRef.current?.navigate(name, params);
}

export function resetAndNavigate(name: string) {
  navigationRef.current?.reset({
    index: 0,
    routes: [{ name }],
  });
}