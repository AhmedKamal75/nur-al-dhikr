// A real ES module, served from app assets. If modules or fetch were broken in
// the WebView, this file would never run and the page would stay on "جارٍ التحميل…".
export function describe(data) {
  return `وحدات ES تعمل، والجلب المحلي يعمل: ${data.surahs} سور، ${data.hadith} حديثًا، ${data.tafsir} تفسيرًا.`;
}
