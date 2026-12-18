/**
 * 답사 사진 받기 (구글 드라이브 저장용 Apps Script)
 *
 * 설정 순서
 * 1) https://script.google.com 에서 '새 프로젝트'를 만들고 이 파일 내용을 통째로 붙여 넣습니다.
 * 2) 왼쪽 '프로젝트 설정(톱니바퀴)' > '스크립트 속성' > 속성 추가
 *      속성: PASSCODE   값: 학생들에게 알려 줄 업로드 암호(예: 숫자 6자리)
 *    (선택) 사진을 모을 폴더를 직접 정하려면 속성 하나를 더 추가합니다.
 *      속성: FOLDER_ID  값: 드라이브에서 그 폴더를 열었을 때 주소 끝부분
 *            https://drive.google.com/drive/folders/여기_이_부분  ← 이 ID만 붙여 넣기
 *      (폴더는 내 드라이브에 있거나, 내 계정에 '편집자'로 공유된 폴더여야 합니다. 비워 두면 새 폴더를 자동으로 만듭니다.)
 * 3) 오른쪽 위 '배포' > '새 배포' > 유형 '웹 앱'
 *      다음 사용자로 실행: 나    /    액세스 권한이 있는 사용자: 모든 사용자
 *    처음 한 번 드라이브 접근 권한 승인 창이 뜨면 승인합니다.
 * 4) 배포 후 나오는 '웹 앱 URL'(…/exec)을 data.js 맨 위 window.UPLOAD 의 url 에 붙여 넣고 GitHub에 올립니다.
 * 5) 사진은 지정한 폴더(없으면 자동 생성되는 '오사카·교토·나라 답사 사진' 폴더) 아래 일차/장소별 폴더에 쌓입니다.
 *
 * 코드를 고친 뒤에는 '배포 관리'에서 새 버전으로 다시 배포해야 반영됩니다(URL은 그대로).
 * 암호는 학생들이 입력할 때만 쓰이며 공개 페이지(data.js)에는 들어 있지 않습니다.
 */

const FOLDER_NAME = "오사카·교토·나라 답사 사진";
const MAX_BYTES = 12 * 1024 * 1024;

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    const pass = PropertiesService.getScriptProperties().getProperty("PASSCODE");
    if (!pass || String(d.pass) !== pass) return out({ ok: false, error: "passcode" });
    if (!/^image\//.test(d.mime || "")) return out({ ok: false, error: "type" });
    const bytes = Utilities.base64Decode(d.data || "");
    if (!bytes.length || bytes.length > MAX_BYTES) return out({ ok: false, error: "size" });

    lock.waitLock(20000); // 여러 명이 동시에 올릴 때 폴더가 중복 생성되지 않게 합니다
    const folder = sub(sub(root(), clean(d.day, "일차미상")), clean(d.place, "장소미상"));
    lock.releaseLock();

    const stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyyMMdd_HHmmss");
    const name = stamp + "_" + clean(d.name, "익명") + "_" + Math.floor(Math.random() * 900 + 100) + ".jpg";
    const file = folder.createFile(Utilities.newBlob(bytes, d.mime, name));
    if (d.note) file.setDescription(String(d.note).slice(0, 300));
    return out({ ok: true });
  } catch (err) {
    try { lock.releaseLock(); } catch (x) {}
    return out({ ok: false, error: String(err).slice(0, 200) });
  }
}

function doGet() { return out({ ok: true, hello: "photo upload endpoint" }); }

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function clean(s, fallback) {
  const v = String(s || "").replace(/[\\/:*?"<>|\r\n]/g, " ").trim().slice(0, 40);
  return v || fallback;
}
function root() {
  const props = PropertiesService.getScriptProperties();
  const want = (props.getProperty("FOLDER_ID") || "").trim();
  if (want) return DriveApp.getFolderById(want); // 잘못된 ID면 오류가 나므로 조용히 다른 폴더로 빠지지 않습니다
  const id = props.getProperty("ROOT_ID");
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty("ROOT_ID", f.getId());
  return f;
}
function sub(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
