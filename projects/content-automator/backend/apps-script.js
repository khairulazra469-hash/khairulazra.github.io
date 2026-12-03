/**
 * Backend Serverless untuk Automated Social Media & Campaign Generator
 * Menggabungkan Modul 3.2 (Google Slides Poster), 3.3 (Gemini Caption), & 3.4 (Google Sheets Calendar)
 */

const CONFIG = {
  GEMINI_API_KEY: "ISI_GEMINI_API_KEY_ANDA",
  TEMPLATE_SLIDES_ID: "ISI_ID_GOOGLE_SLIDES_TEMPLATE",
  OUTPUT_DRIVE_FOLDER_ID: "ISI_ID_FOLDER_GOOGLE_DRIVE",
  SPREADSHEET_ID: "ISI_ID_GOOGLE_SHEETS_KALENDER",
  SHEET_NAME: "Kalender_Konten"
};

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents || "{}");

    // 1. Modul 3.3: Generate 3 Variasi Caption via Gemini API
    const captions = generateGeminiCaptions(payload);

    // 2. Modul 3.2: Duplikasi Template Google Slides -> Replace Placeholder -> Ekspor PNG ke Drive
    const posterDriveUrl = createPosterFromSlides(payload);

    // 3. Modul 3.4: Catat ke Kalender Konten (Google Sheets)
    const selectedCaption = captions[0] ? `${captions[0].teks}\n\n${captions[0].hashtags}` : "";
    appendToCalendarSheet(payload, selectedCaption, posterDriveUrl);

    return ContentService.createTextOutput(
      JSON.stringify({
        status: "success",
        captions: captions,
        posterDriveUrl: posterDriveUrl
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({
        status: "error",
        message: err.toString()
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function generateGeminiCaptions(data) {
  if (!CONFIG.GEMINI_API_KEY || CONFIG.GEMINI_API_KEY.startsWith("ISI_")) {
    return [];
  }

  const prompt = [
    "Buatkan 3 variasi caption promosi media sosial berbahasa Indonesia dalam format JSON murni.",
    `Produk/Promo: ${data.produk}`,
    `Harga/Penawaran: ${data.harga}`,
    `Periode: ${data.periode}`,
    `Target Audiens: ${data.audiens}`,
    `Platform: ${data.platform}`,
    `Nada Bahasa: ${data.nada}`,
    'Kembalikan HANYA array JSON berisi 3 objek dengan key persis: "opsi" ("Opsi A", "Opsi B", "Opsi C"), "gaya", "teks", dan "hashtags".'
  ].join("\n");

  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
    CONFIG.GEMINI_API_KEY;

  const res = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" }
    }),
    muteHttpExceptions: true
  });

  const json = JSON.parse(res.getContentText());
  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
  return JSON.parse(rawText);
}

function createPosterFromSlides(data) {
  if (!CONFIG.TEMPLATE_SLIDES_ID || CONFIG.TEMPLATE_SLIDES_ID.startsWith("ISI_")) {
    return "";
  }

  const folder = DriveApp.getFolderById(CONFIG.OUTPUT_DRIVE_FOLDER_ID);
  const templateFile = DriveApp.getFileById(CONFIG.TEMPLATE_SLIDES_ID);
  const copyFile = templateFile.makeCopy(`Poster_${data.produk}_${Date.now()}`, folder);

  const presentation = SlidesApp.openById(copyFile.getId());
  const slides = presentation.getSlides();

  slides.forEach((slide) => {
    slide.replaceAllText("{{judul}}", data.produk || "");
    slide.replaceAllText("{{harga}}", data.harga || "");
    slide.replaceAllText("{{tanggal}}", data.periode || data.tanggalTayang || "");
    slide.replaceAllText("{{audiens}}", data.audiens || "");
  });
  presentation.saveAndClose();

  // Ekspor slide pertama menjadi gambar PNG di Google Drive
  const slideId = slides[0].getObjectId();
  const exportUrl = `https://docs.google.com/presentation/d/${copyFile.getId()}/export/png?pageid=${slideId}`;
  const blob = UrlFetchApp.fetch(exportUrl, {
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }
  }).getBlob().setName(`Poster_${data.produk}.png`);

  const pngFile = folder.createFile(blob);
  pngFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return pngFile.getUrl();
}

function appendToCalendarSheet(data, caption, posterUrl) {
  if (!CONFIG.SPREADSHEET_ID || CONFIG.SPREADSHEET_ID.startsWith("ISI_")) return;
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.getSheets()[0];
  sheet.appendRow([
    new Date(),
    data.tanggalTayang,
    data.platform,
    data.produk,
    data.harga,
    data.pic,
    caption,
    posterUrl,
    "Terjadwal"
  ]);
}
