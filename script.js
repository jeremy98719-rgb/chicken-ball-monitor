
// ========================================
// 雞隻豐富化球監測系統
// Firebase 即時資料 + 每日歷史紀錄
// ========================================

const FIREBASE_URL =
  "https://chicken-ball-monitor-default-rtdb.asia-southeast1.firebasedatabase.app";

// Firebase 資料位置
const DEVICE_PATH = "/devices/ball001";
const HISTORY_PATH = "/history/ball001";

// 更新間隔：3 秒
const UPDATE_INTERVAL = 3000;


// ========================================
// 時間格式轉換
// ========================================

function formatTime(totalSeconds) {

  let seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  const result = [];

  if (hours > 0) result.push(hours + " 小時");
  if (minutes > 0) result.push(minutes + " 分");
  if (remainingSeconds > 0) result.push(remainingSeconds + " 秒");

  return result.length === 0 ? "0 秒" : result.join(" ");

}


// ========================================
// 日期格式
// ========================================

function getDateKey(date) {

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;

}


// ========================================
// 更新連線狀態
// ========================================

function setConnectionStatus(connected) {

  const dot = document.getElementById("connectionDot");
  const text = document.getElementById("connectionText");

  if (!dot || !text) return;

  if (connected) {
    dot.style.background = "#35c98a";
    text.textContent = "Firebase 已連線";
  } else {
    dot.style.background = "#e76b6b";
    text.textContent = "連線中斷";
  }

}


// ========================================
// 更新即時資料
// ========================================

function updateDashboard(data) {

  document.getElementById("usage").textContent =
    Number(data.usage ?? 0);

  document.getElementById("playtime").textContent =
    formatTime(data.playtime);

  document.getElementById("lastuse").textContent =
    formatTime(data.lastuse);

  document.getElementById("active").textContent =
    Number(data.active) === 1 ? "活動中" : "目前休息";

}


// ========================================
// 七日圖表
// ========================================

let weeklyChart = null;
let weeklyDates = [];

function createWeeklyChart() {

  const canvas = document.getElementById("weeklyChart");

  if (!canvas || typeof Chart === "undefined") {
    console.error("找不到圖表或 Chart.js 尚未載入");
    return;
  }

  const labels = [];

  weeklyDates = [];

  for (let i = 6; i >= 0; i--) {

    const date = new Date();
    date.setDate(date.getDate() - i);

    weeklyDates.push(getDateKey(date));

    labels.push(
      (date.getMonth() + 1) + "/" + date.getDate()
    );

  }

  weeklyChart = new Chart(canvas, {

    type: "bar",

    data: {
      labels: labels,

      datasets: [{
        label: "遊玩時間（分鐘）",
        data: [0, 0, 0, 0, 0, 0, 0],
        borderRadius: 7,
        backgroundColor: "#39977c"
      }]
    },

    options: {

      responsive: true,
      maintainAspectRatio: false,

      scales: {

        y: {
          beginAtZero: true,

          title: {
            display: true,
            text: "遊玩時間（分鐘）"
          },

          ticks: {
            stepSize: 0.1
          }
        }

      },

      plugins: {
        legend: {
          display: true
        }
      }

    }

  });

}


// ========================================
// 從 Firebase 讀取即時資料
// ========================================

async function loadFirebaseData() {

  try {

    const response = await fetch(
      FIREBASE_URL + DEVICE_PATH + ".json"
    );

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const data = await response.json();

    if (!data) {
      throw new Error("Firebase 尚無即時資料");
    }

    updateDashboard(data);

    setConnectionStatus(true);

  } catch (error) {

    console.error("即時資料讀取失敗：", error);

    setConnectionStatus(false);

  }

}


// ========================================
// 從 Firebase 讀取每日歷史紀錄
// ========================================

async function loadWeeklyHistory() {

  try {

    const response = await fetch(
      FIREBASE_URL + HISTORY_PATH + ".json"
    );

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const history = await response.json();

    if (!weeklyChart) return;

    // 取得最近七天的遊玩時間
    const minutesData = weeklyDates.map(dateKey => {

      if (!history || !history[dateKey]) {
        return 0;
      }

      const seconds = Number(
        history[dateKey].playtime ?? 0
      );

      return seconds / 60;

    });

    // 找出七天中的最大值
    const maxValue = Math.max(...minutesData);

    // 動態調整縱軸，讓短時間也看得清楚
    const axisMax = maxValue === 0
      ? 1
      : Math.ceil(maxValue * 1.25 * 10) / 10;

    weeklyChart.data.datasets[0].data = minutesData;

    weeklyChart.options.scales.y.max = axisMax;

    weeklyChart.options.scales.y.ticks.stepSize =
      axisMax <= 1 ? 0.1 : undefined;

    weeklyChart.update();

    console.log("每日歷史紀錄讀取成功！");
    console.log("近七日遊玩分鐘：", minutesData);

  } catch (error) {

    console.error("每日歷史紀錄讀取失敗：", error);

  }

}


// ========================================
// 啟動網站
// ========================================

document.addEventListener("DOMContentLoaded", function () {

  createWeeklyChart();

  // 讀取即時資料
  loadFirebaseData();

  // 讀取每日歷史資料
  loadWeeklyHistory();

  // 每三秒更新一次
  setInterval(function () {

    loadFirebaseData();
    loadWeeklyHistory();

  }, UPDATE_INTERVAL);

});
