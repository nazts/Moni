import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.moni',
  appName: 'Moni Finanzas',
  webDir: 'dist',
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      backgroundColor: '#00000000',
    },
  },
};

export default config;
