/**
 * Backend album pernikahan (Google Apps Script).
 * Foto disimpan di folder Google Drive milik akun yang men-deploy script ini.
 *
 * Persiapan:
 *  1. Services (ikon +) > tambahkan "Drive API" (v3).
 *  2. Project Settings > Script properties > tambah ADMIN_KEY = kata sandi rahasia Anda.
 *  3. Jalankan fungsi setup() sekali, lalu setujui izin yang diminta.
 *  4. Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
 */
const FOLDER_NAME = "Wedding Album";
const MAX_BYTES = 8 * 1024 * 1024;

function setup() {
  const f = getFolder_();
  Logger.log("Folder siap: " + f.getUrl());
}

function getFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("FOLDER_ID");
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) {}
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const again = props.getProperty("FOLDER_ID");
    if (again) { try { return DriveApp.getFolderById(again); } catch (e) {} }
    const f = DriveApp.createFolder(FOLDER_NAME);
    f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    props.setProperty("FOLDER_ID", f.getId());
    return f;
  } finally {
    lock.releaseLock();
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Daftar foto
function doGet() {
  try {
    const cache = CacheService.getScriptCache();
    const hit = cache.get("list");
    if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);

    const folderId = getFolder_().getId();
    const photos = [];
    let pageToken;
    do {
      const r = Drive.Files.list({
        q: "'" + folderId + "' in parents and trashed = false and mimeType contains 'image/'",
        fields: "nextPageToken, files(id, createdTime, description)",
        orderBy: "createdTime desc",
        pageSize: 1000,
        pageToken: pageToken,
      });
      (r.files || []).forEach(function (f) {
        photos.push({ id: f.id, name: f.description || "", ts: Date.parse(f.createdTime) });
      });
      pageToken = r.nextPageToken;
    } while (pageToken && photos.length < 3000);

    const out = JSON.stringify({ photos: photos });
    if (out.length < 90000) cache.put("list", out, 8);
    return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return json_({ error: String(err) });
  }
}

// Unggah / hapus foto
function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const cache = CacheService.getScriptCache();

    if (d.action === "upload") {
      const bytes = Utilities.base64Decode(d.image);
      if (bytes.length > MAX_BYTES) return json_({ error: "Foto terlalu besar" });
      const mime = /^image\/(jpeg|png|webp|gif)$/.test(d.mime) ? d.mime : "image/jpeg";
      const blob = Utilities.newBlob(bytes, mime, Date.now() + ".jpg");
      const file = getFolder_().createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      const guest = String(d.name || "").replace(/[\r\n]/g, " ").trim().slice(0, 40);
      if (guest) file.setDescription(guest);
      cache.remove("list");
      return json_({ id: file.getId() });
    }

    if (d.action === "delete") {
      const key = PropertiesService.getScriptProperties().getProperty("ADMIN_KEY");
      if (!key || d.key !== key) return json_({ error: "Kunci admin salah" });
      const file = DriveApp.getFileById(d.id);
      const folderId = getFolder_().getId();
      const parents = file.getParents();
      let inside = false;
      while (parents.hasNext()) { if (parents.next().getId() === folderId) inside = true; }
      if (!inside) return json_({ error: "File bukan bagian album" });
      file.setTrashed(true);
      cache.remove("list");
      return json_({ ok: true });
    }

    return json_({ error: "Aksi tidak dikenal" });
  } catch (err) {
    return json_({ error: String(err) });
  }
}
