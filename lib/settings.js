// Shop details shown on the site until the owner changes them in the admin panel.
const SETTINGS = {
  whatsapp: '', phone: '', email: '', hours: '', instagram: '', currency: '$',
  facebook: 'https://www.facebook.com/share/1AJw81aQBf/',
  address: 'الموصل – المجموعة الثقافية – مقابل متحف الجامعة',
  addressEn: 'Mosul, Al-Majmoua Al-Thaqafiya, opposite the University Museum',
  taglineAr: 'كل اختصاص وأله لابتوبه ... ولابتوبك تلگاه بقصر التقنيات',
  taglineEn: 'Every field has its laptop ... and yours is at Qasr Al-Taqaniyat',
  warrantyDays: '10',
};
// Settings saved before these details existed have blanks in their place. Once saved again, a blank is the owner's choice.
const complete = (s) => (s && 'warrantyDays' in s ? { ...SETTINGS, ...s } : { ...SETTINGS, ...Object.fromEntries(Object.entries(s || {}).filter(([, v]) => v)) });

module.exports = { SETTINGS, complete };
