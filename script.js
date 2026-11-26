
// ===== 取得網站元素 =====

const usage = document.getElementById("usage");
const playtime = document.getElementById("playtime");
const lastuse = document.getElementById("lastuse");

const connection = document.getElementById("connection");
const connectionText = document.getElementById("connectionText");

const historyStatus = document.getElementById("historyStatus");
const chart = document.getElementById("usageChart");

const dataMode = document.getElementById("dataMode");
const connectButton = document.getElementById("connectButton");
const demoButton = document.getElementById("demoButton");
const clearDemoButton = document.getElementById("clearDemoButton");


// ===== 資料保存名稱 =====

const REAL_DATA_KEY = "chickenBallData";
const DEMO_DATA_KEY = "chickenBallDemoData";


// ===== ESP32 藍牙設定 =====

const BLE_SERVICE_UUID =
    "12345678-1234-5678-1234-56789abcdef0";

const BLE_CHARACTERISTIC_UUID =
    "12345678-1234-5678-1234-56789abcdef1";

let bleDevice = null;
let bleCharacteristic = null;


// ===== 時間換算：秒數轉時分秒 =====

function formatDuration(seconds) {

    seconds = Math.max(0, Math.floor(Number(seconds) || 0));

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    let result = [];

    if (hours > 0) {
        result.push(`${hours} 小時`);
    }

    if (minutes > 0) {
        result.push(`${minutes} 分`);
    }

    if (remainingSeconds > 0 || result.length === 0) {
        result.push(`${remainingSeconds} 秒`);
    }

    return result.join(" ");
}


// ===== 安全讀取資料 =====

function readStorage(key) {
    try {
        return JSON.parse(localStorage.getItem(key) || "{}");
    } catch (error) {
        console.error("資料讀取失敗：", error);
        return {};
    }
}

let realData = readStorage(REAL_DATA_KEY);
let demoData = readStorage(DEMO_DATA_KEY);


// ===== 取得日期 =====

function getDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// ===== 取得近七日日期 =====

function getLastSevenDays() {
    const result = [];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(today.getDate() - i);

        result.push({
            key: getDateKey(date),
            label: `${date.getMonth() + 1}/${date.getDate()}`
        });
    }

    return result;
}


// ===== 保存真實資料 =====

function saveRealData() {
    localStorage.setItem(
        REAL_DATA_KEY,
        JSON.stringify(realData)
    );
}


// ===== 繪製近七日遊玩時間圖表 =====

function drawChart(data, mode) {

    chart.innerHTML = "";

    const dates = getLastSevenDays();

    const chartData = dates.map(date => {

        const seconds = Number(data[date.key]?.playtime || 0);

        return {
            ...date,
            seconds: seconds,
            minutes: Math.round(seconds / 60 * 10) / 10
        };
    });

    const maxValue = Math.max(
        ...chartData.map(item => item.minutes),
        1
    );

    chartData.forEach(itemData => {

        const item = document.createElement("div");
        item.className = "chart-item";

        const number = document.createElement("div");
        number.className = "chart-value";
        number.textContent = `${itemData.minutes} 分`;

        const bar = document.createElement("div");
        bar.className = "chart-bar";

        bar.style.height =
            `${itemData.minutes / maxValue * 100}%`;

        const label = document.createElement("div");
        label.className = "chart-label";
        label.textContent = itemData.label;

        item.appendChild(number);
        item.appendChild(bar);
        item.appendChild(label);

        chart.appendChild(item);
    });

    const hasData = chartData.some(item => item.seconds > 0);

    if (mode === "demo") {
        historyStatus.textContent = "展示資料";
    } else if (hasData) {
        historyStatus.textContent = "真實紀錄";
    } else {
        historyStatus.textContent = "尚無資料";
    }
}


// ===== 更新監測畫面 =====

function renderDashboard() {

    demoData = readStorage(DEMO_DATA_KEY);
    realData = readStorage(REAL_DATA_KEY);

    const todayKey = getDateKey(new Date());

    const hasDemo = Object.keys(demoData).length > 0;

    const data = hasDemo ? demoData : realData;
    const mode = hasDemo ? "demo" : "real";

    const todayData = data[todayKey];

    if (todayData) {

        usage.textContent = `${todayData.usage ?? "--"} 次`;

        playtime.textContent =
            formatDuration(todayData.playtime);

        lastuse.textContent =
            formatDuration(todayData.lastuse);

    } else {

        usage.textContent = "--";
        playtime.textContent = "--";
        lastuse.textContent = "--";
    }

    if (mode === "demo") {
        connection.textContent = "展示模式";
        connectionText.textContent = "目前使用模擬資料";
        dataMode.textContent = "目前顯示：展示資料";
    } else {
        connection.textContent = bleDevice?.gatt?.connected
            ? "已連線"
            : "尚未連線";

        connectionText.textContent = bleDevice?.gatt?.connected
            ? "ESP32 藍牙連線中"
            : "等待 ESP32";

        if (Object.keys(realData).length > 0) {
            dataMode.textContent = "目前顯示：已保存的真實資料";
        } else {
            dataMode.textContent = "目前尚無真實監測資料";
        }
    }

    drawChart(data, mode);
}


// ===== 載入展示資料 =====

demoButton.addEventListener("click", function () {

    const dates = getLastSevenDays();

    const demoValues = [5, 8, 6, 10, 7, 9, 25];

    // 展示用遊玩時間，單位為分鐘
    const demoPlaytimeMinutes = [18, 32, 25, 48, 36, 55, 72];

    demoData = {};

    dates.forEach((date, index) => {

        demoData[date.key] = {
            usage: demoValues[index],
            playtime: demoPlaytimeMinutes[index] * 60,
            lastuse: 5
        };

    });

    localStorage.setItem(
        DEMO_DATA_KEY,
        JSON.stringify(demoData)
    );

    renderDashboard();

});


// ===== 清除展示資料 =====

clearDemoButton.addEventListener("click", function () {

    localStorage.removeItem(DEMO_DATA_KEY);

    demoData = {};

    renderDashboard();

});


// ===== 更新真實監測資料 =====

function updateLiveData(payload) {

    const todayKey = getDateKey(new Date());

    realData = readStorage(REAL_DATA_KEY);

    realData[todayKey] = {
        usage: Number(payload.usage),
        playtime: Number(payload.playtime),
        lastuse: Number(payload.lastuse)
    };

    saveRealData();

    localStorage.removeItem(DEMO_DATA_KEY);
    demoData = {};

    renderDashboard();
}

window.updateLiveData = updateLiveData;


// ===== ESP32 藍牙連線 =====

connectButton.addEventListener("click", async function () {

    if (!navigator.bluetooth) {
        connection.textContent = "不支援藍牙";
        connectionText.textContent = "請使用支援 BLE 的瀏覽器";
        return;
    }

    try {

        connection.textContent = "搜尋中";
        connectionText.textContent = "正在尋找 ESP32";

        bleDevice = await navigator.bluetooth.requestDevice({
            filters: [
                { namePrefix: "ChickenBall" }
            ],
            optionalServices: [BLE_SERVICE_UUID]
        });

        connection.textContent = "連線中";
        connectionText.textContent = bleDevice.name;

        const server = await bleDevice.gatt.connect();

        const service = await server.getPrimaryService(
            BLE_SERVICE_UUID
        );

        bleCharacteristic = await service.getCharacteristic(
            BLE_CHARACTERISTIC_UUID
        );

        await bleCharacteristic.startNotifications();

        bleCharacteristic.addEventListener(
            "characteristicvaluechanged",
            function (event) {

                const rawData = new TextDecoder().decode(
                    event.target.value
                ).trim();

                try {

                    const payload = JSON.parse(rawData);

                    if (
                        !["usage", "playtime", "lastuse"].every(
                            key => Number.isFinite(Number(payload[key]))
                        )
                    ) {
                        throw new Error("資料格式不正確");
                    }

                    updateLiveData(payload);

                    connection.textContent = "已連線";
                    connectionText.textContent = "正在接收 ESP32 資料";

                } catch (error) {
                    console.error("資料解析失敗：", error);
                }

            }
        );

        connection.textContent = "已連線";
        connectionText.textContent = "等待監測資料";

        bleDevice.addEventListener(
            "gattserverdisconnected",
            function () {
                connection.textContent = "已斷線";
                connectionText.textContent = "ESP32 連線中斷";
                bleCharacteristic = null;
            }
        );

    } catch (error) {

        console.error("藍牙連線失敗：", error);

        connection.textContent = "尚未連線";
        connectionText.textContent = "搜尋取消或連線失敗";

    }

});


// ===== 網站開啟時自動讀取 =====

renderDashboard();
