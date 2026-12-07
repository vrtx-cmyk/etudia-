export const authConfig = {
  siteUrl: ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '')
    .trim()
    .replace(/\/+$/, ''),
};

export const paymentConfig = {
  adminWhatsapp: ((import.meta.env.VITE_ADMIN_WHATSAPP as string | undefined) ?? '').replace(
    /\D/g,
    '',
  ),
  priceLabel: ((import.meta.env.VITE_PRICE_LABEL as string | undefined) ?? '').trim(),
  schoolYearEnd: ((import.meta.env.VITE_SCHOOL_YEAR_END as string | undefined) ?? '').trim(),
};

export const pushConfig = {
  vapidPublicKey: ((import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? '').trim(),
};
