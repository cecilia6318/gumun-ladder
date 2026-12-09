// ───────────── 구문 사다리 설정 파일 ─────────────
// 1) 구글 Apps Script를 '웹 앱'으로 배포한 뒤 받은 주소를 아래 따옴표 안에 붙여 넣으세요.
//    예: "https://script.google.com/macros/s/AKfy.../exec"
//    비워 두면 학습 기록이 각 태블릿에만 저장되고, 교사용 화면에서 볼 수 없습니다.
// 2) 단계 수를 바꾸려면 LEVELS 값을 바꾸고 data 폴더에 levelNN.json 파일을 추가하세요.
window.CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbyh6rCVNYNbLt7nmpnAad4PLxuZhMMbZ34HDkUmxzWWw4HfpZ5Ahzw07VufdePU74kI/exec",
  SERVERS: {
    "105": "https://script.google.com/macros/s/AKfycbxk0g6tvTvlUo2grTKyVE-0m5047P6CrAwA50CCtyDULsbm8wH7dd4Dpt9OM1n-chaU/exec",
    "106": "https://script.google.com/macros/s/AKfycbxk0g6tvTvlUo2grTKyVE-0m5047P6CrAwA50CCtyDULsbm8wH7dd4Dpt9OM1n-chaU/exec",
    "110": "https://script.google.com/macros/s/AKfycbxk0g6tvTvlUo2grTKyVE-0m5047P6CrAwA50CCtyDULsbm8wH7dd4Dpt9OM1n-chaU/exec",
    "111": "https://script.google.com/macros/s/AKfycbxk0g6tvTvlUo2grTKyVE-0m5047P6CrAwA50CCtyDULsbm8wH7dd4Dpt9OM1n-chaU/exec"
  },
  LEVELS: 10,
  SCHOOL: "구문 사다리"
};
