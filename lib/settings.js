// Shop details shown on the site until the owner changes them in the admin panel.
const SETTINGS = {
  whatsapp: '9647774089981', phone: '', email: '', hours: '', instagram: '', currency: '$',
  facebook: 'https://www.facebook.com/share/1AJw81aQBf/',
  address: 'الموصل – المجموعة الثقافية – مقابل متحف الجامعة',
  addressEn: 'Mosul, Al-Majmoua Al-Thaqafiya, opposite the University Museum',
  taglineAr: 'كل اختصاص وأله لابتوبه ... ولابتوبك تلگاه بقصر التقنيات',
  taglineEn: 'Every field has its laptop ... and yours is at Qasr Al-Taqaniyat',
  warrantyDays: '10',
  rev: 2,
};
// Saved settings from before a detail was added have a blank in its place, filled once here. After that, a blank is the owner's choice.
// No warrantyDays: from before any of these details. No rev: from before the WhatsApp number.
function complete(s) {
  if (s && s.rev >= 2) return { ...SETTINGS, ...s };
  if (s && 'warrantyDays' in s) return { ...SETTINGS, ...s, whatsapp: s.whatsapp || SETTINGS.whatsapp };
  return { ...SETTINGS, ...Object.fromEntries(Object.entries(s || {}).filter(([, v]) => v)) };
}

module.exports = { SETTINGS, complete };
