/* Öffentliche Verbindungsdaten zu Supabase. Der Schlüssel ist der „publishable key“:
   Er darf im Code stehen, ohne Anmeldung sieht man damit nichts (Row Level Security). */
window.BACKEND_CONFIG = {
  url: "https://ilozkxfqiqdyeejcddes.supabase.co",
  key: "sb_publishable_n8_Wqz5NlyJW1nTVW_6Vbw_dpiGmWIu",
  bucket: "bilder",
  /* Öffentlicher VAPID-Schlüssel für Web Push (der private liegt nur als Edge-Function-Secret). */
  vapid: "BOATtdXGngwMeq7hB1swg5JhQzweBZKx-GXUeToLQNQRUUfRheUEfrtIMJEufMPcOlvO83K32d5SHiBSsq2TYWA"
};
