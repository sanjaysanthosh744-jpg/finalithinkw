import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.lovable.betweenus',
  appName: 'Between Us',
  webDir: 'dist',
  server: {
    url: 'https://5d162d42-a102-4276-a645-234defe744ba.lovableproject.com?forceHideBadge=true',
    cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#14b8a6',
    },
  },
};

export default config;
