/*
 * SETUP MODE LIVE (hanya untuk pemilik — pengguna publik cukup Mode Demo):
 * 1. Buat Google Sheet "Kalender_Konten" dengan header kolom:
 *    Timestamp | Tanggal Tayang | Platform | Produk | Harga | PIC | Caption | Link Poster | ID Jadwal
 * 2. Buat template Google Slides berisi placeholder:
 *    {{judul}} {{harga}} {{tanggal}} {{audiens}}
 * 3. Isi CONFIG di bawah (jangan commit API key asli ke repo publik —
 *    lebih aman simpan di Script Properties: Project Settings > Script properties).
 * 4. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone),
 *    lalu tempel URL /exec ke frontend lewat menu "Pengaturan Lanjutan".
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
    const action = payload.action || "generate";

    if (action === "delete") {
      const deleted = deleteCampaignFromCloud(payload);
      return jsonResponse({ status: "success", deleted: deleted });
    }

    // 1. Generate 3 Variasi Caption via Gemini API
    const geminiResult = generateGeminiCaptions(payload);

    // 2. Duplikasi Google Slides -> Replace Placeholder -> Ekspor PNG + Base64
    const posterResult = createPosterFromSlides(payload);

    // 3. Catat ke Kalender Konten (Google Sheets)
    const selectedCaption = geminiResult.captions[0]
      ? `${geminiResult.captions[0].teks}\n\n${geminiResult.captions[0].hashtags}`
      : "";
    appendToCalendarSheet(payload, selectedCaption, posterResult);

    return jsonResponse({
      status: "success",
      captions: geminiResult.captions,
      geminiError: geminiResult.error || "",
      posterDriveUrl: posterResult.pngUrl,
      posterBase64: posterResult.base64DataUrl,
      pngFileId: posterResult.pngFileId,
      slideFileId: posterResult.slideFileId
    });
  } catch (err) {
    return jsonResponse({
      status: "error",
      message: err.toString()
    });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function generateGeminiCaptions(data) {
  if (!CONFIG.GEMINI_API_KEY || CONFIG.GEMINI_API_KEY.startsWith("ISI_")) {
    return { captions: [], error: "GEMINI_API_KEY belum diisi di CONFIG." };
  }

  const prompt = [
    "Anda adalah copywriter profesional Telkom Indonesia / IndiHome.",
    "Buatkan 3 variasi caption promosi media sosial berbahasa Indonesia yang menarik, segar, dan berbeda satu sama lain.",
    `Produk/Promo: ${data.produk}`,
    `Harga/Penawaran: ${data.harga}`,
    `Periode: ${data.periode}`,
    `Target Audiens: ${data.audiens}`,
    `Platform: ${data.platform}`,
    `Nada Bahasa: ${data.nada}`,
    'Kembalikan HANYA JSON array berisi 3 objek dengan struktur persis: [{"opsi":"Opsi A","gaya":"...","teks":"...","hashtags":"..."},{"opsi":"Opsi B",...},{"opsi":"Opsi C",...}]. Tanpa teks pengantar atau markdown.'
  ].join("\n");

  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  let lastError = "";

  for (let i = 0; i < models.length; i++) {
    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${models[i]}:generateContent?key=` +
      encodeURIComponent(CONFIG.GEMINI_API_KEY);

    const res = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.85,
          responseMimeType: "application/json"
        }
      }),
      muteHttpExceptions: true
    });

    const code = res.getResponseCode();
    const bodyText = res.getContentText();

    if (code >= 200 && code < 300) {
      const json = JSON.parse(bodyText);
      let rawText = json.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
      rawText = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(rawText);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { captions: parsed, error: "" };
      }
    } else {
      lastError = `HTTP ${code} (${models[i]}): ${bodyText.slice(0, 180)}`;
    }
  }

  return { captions: [], error: lastError || "Gemini tidak mengembalikan data." };
}

function createPosterFromSlides(data) {
  if (!CONFIG.TEMPLATE_SLIDES_ID || CONFIG.TEMPLATE_SLIDES_ID.startsWith("ISI_")) {
    return { pngUrl: "", base64DataUrl: "", pngFileId: "", slideFileId: "" };
  }

  const folder = DriveApp.getFolderById(CONFIG.OUTPUT_DRIVE_FOLDER_ID);
  const templateFile = DriveApp.getFileById(CONFIG.TEMPLATE_SLIDES_ID);
  const copyFile = templateFile.makeCopy(`Slide_${data.produk}_${Date.now()}`, folder);

  const presentation = SlidesApp.openById(copyFile.getId());
  const slides = presentation.getSlides();

  slides.forEach((slide) => {
    slide.replaceAllText("{{judul}}", data.produk || "");
    slide.replaceAllText("{{harga}}", data.harga || "");
    slide.replaceAllText("{{tanggal}}", data.periode || data.tanggalTayang || "");
    slide.replaceAllText("{{audiens}}", data.audiens || "");
  });
  presentation.saveAndClose();

  const slideId = slides[0].getObjectId();
  const exportUrl = `https://docs.google.com/presentation/d/${copyFile.getId()}/export/png?pageid=${slideId}`;
  const blob = UrlFetchApp.fetch(exportUrl, {
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }
  })
    .getBlob()
    .setName(`Poster_${data.produk}_${Date.now()}.png`);

  const pngFile = folder.createFile(blob);
  pngFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const base64Str = Utilities.base64Encode(blob.getBytes());
  return {
    pngUrl: pngFile.getUrl(),
    base64DataUrl: "data:image/png;base64," + base64Str,
    pngFileId: pngFile.getId(),
    slideFileId: copyFile.getId()
  };
}

function appendToCalendarSheet(data, caption, posterResult) {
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
    posterResult.pngUrl || "",
    data.id || "Terjadwal"
  ]);
}

function deleteCampaignFromCloud(payload) {
  let deletedCount = 0;

  // 1. Hapus file PNG & Slide salinan di Google Drive (masukkan ke Sampah)
  [payload.pngFileId, payload.slideFileId].forEach((fileId) => {
    if (fileId) {
      try {
        DriveApp.getFileById(fileId).setTrashed(true);
        deletedCount++;
      } catch (_) {}
    }
  });

  // 2. Hapus baris terkait di Google Sheets berdasarkan ID Jadwal atau Link Poster
  if (CONFIG.SPREADSHEET_ID && !CONFIG.SPREADSHEET_ID.startsWith("ISI_")) {
    const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    const sheet = ss.getSheetByName(CONFIG.SHEET_NAME) || ss.getSheets()[0];
    const rows = sheet.getDataRange().getValues();
    for (let r = rows.length - 1; r >= 1; r--) {
      const rowLink = String(rows[r][7] || "");
      const rowId = String(rows[r][8] || "");
      const matchId = payload.id && rowId === String(payload.id);
      const matchLink = payload.posterDriveUrl && rowLink === String(payload.posterDriveUrl);
      if (matchId || matchLink) {
        sheet.deleteRow(r + 1);
        deletedCount++;
      }
    }
  }

  return deletedCount;
}
