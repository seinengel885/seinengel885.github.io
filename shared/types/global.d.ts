export {};

declare global {
  interface Window {
    BACKEND_CONFIG: { url: string; key: string; bucket: string; vapid?: string };
    supabase: any;
    DEMO?: boolean;
  }
  var supabase: any;
  var DEMO: boolean | undefined;
}
