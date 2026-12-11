// 張博喻的開發專案文章。Seeded once by the seedBlog action when the
// posts table is empty; afterwards it is a normal post the owner can
// edit or delete from the writing UI.

export interface SeedPost {
  title: string;
  excerpt: string;
  body: string;
  coverKey: string;
  category: string;
  tags: string[];
  pinned: boolean;
  publishedDate: string;
  updatedDate: string;
}

export const SEED_POSTS: SeedPost[] = [
  {
    title: "我的開發專案：車輛分割辨識",
    excerpt:
      "用 YOLO11n-seg 預訓練模型辨識圖片與影片中的汽車、機車、巴士和貨車，加上 ByteTrack 跨幀追蹤，同一輛車全程維持相同顏色與 ID，CPU 就能跑。",
    coverKey: "",
    category: "開發專案",
    tags: ["YOLO", "電腦視覺", "物件分割", "Python"],
    pinned: true,
    publishedDate: "2026-12-11",
    updatedDate: "2026-12-11",
    body: `## 專案在做什麼

這是一個車輛分割辨識專案：輸入一張照片或一段影片，程式會把畫面裡的**汽車（car）、機車（motorcycle）、巴士（bus）、貨車（truck）**一輛一輛框出來，畫上半透明彩色遮罩、輪廓線、類別與信心度標籤。影片的話還會做跨幀追蹤，同一輛車從進畫面到出畫面都維持相同的顏色與追蹤 ID，左上角同時顯示各車種的即時數量。

專案放在 GitHub：https://github.com/james941022/vehicle-detection

## 關鍵觀念：不用自己訓練模型

一般辨識車輛不需要從頭訓練。Ultralytics 官方的預訓練權重（預設 \`yolo11n-seg.pt\`）已經在 COCO 資料集上訓練過，本來就認得 car、motorcycle、bus、truck，第一次執行會自動下載權重，之後直接使用。只有在要辨識預訓練模型原本沒有分的東西（例如特定車款、救護車、工程車）時，才需要自己微調。

## 專案結構

- \`detect.py\`：推論主程式，支援圖片與影片，輸出帶遮罩與標籤的結果
- \`train.py\`：微調訓練，用自己的資料集訓練出 \`best.pt\`
- \`auto_label.py\`：用預訓練模型從影片自動抽幀、產生標註初稿，再拿去微調
- \`data.yaml\`：資料集設定範例（car、motorcycle 兩類）

追蹤用的是 ByteTrack：每一幀的偵測結果會跟上一幀的軌跡配對，ID 不會跳來跳去，數量統計才不會重複計算。

## 快速開始

環境需求是 Python 3.12，CPU 推論即可，不需要 GPU。\`ffmpeg\` 是選用的，裝了可以把輸出影片轉成相容性最好的 H.264 MP4 並保留原始音訊。

\`\`\`bash
# 1. 取得專案
git clone https://github.com/james941022/vehicle-detection.git
cd vehicle-detection

# 2. 建立虛擬環境並安裝相依套件
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 3. 圖片辨識
python detect.py --source street.jpg --output outputs/street_detected.jpg --headless

# 4. 影片辨識與跨幀追蹤
python detect.py --source traffic.mp4 --output outputs/traffic_detected.mp4 --headless

# 只辨識汽車與機車，先快速測試前 90 幀
python detect.py --source traffic.mp4 --classes car,motorcycle --max-frames 90 --headless
\`\`\`

常用參數：\`--model\` 可換成較精準的 \`yolo11s-seg.pt\` 或自己微調的 \`best.pt\`；\`--conf\` 預設 0.25 是信心度門檻；\`--width\` 預設 1080，設 0 維持原始解析度。

## 實測結果

在一張測試圖片上，模型辨識出 7 輛車（汽車 6、巴士 1），遮罩與標籤都正確；一段 180 幀的測試影片處理完成，輸出 1080x608 H.264 MP4，總共追蹤到 29 輛車（汽車 23、機車 2、巴士 2、貨車 2）。

## 老實說：機車辨識是弱點

在車流密集的胡志明市機車海影片上測試，畫面裡明明有很多機車，圖片測試卻一輛機車都沒抓到，影片裡也只追蹤到 2 輛。原因是機車目標小、速度快、畫面模糊，加上互相遮擋，預訓練模型在這種場景下很容易漏掉。

要改善的話有兩條路：

1. 換大一點的模型（例如 \`yolo11s-seg.pt\` 或 \`yolo11m-seg.pt\`），用精準度換速度
2. 用 \`auto_label.py\` 從這類影片自動產生標註，再用 \`train.py\` 微調一個專門認機車的權重

\`\`\`bash
# 步驟 1：自動抽幀與標註
python auto_label.py --source traffic.mp4 --output datasets/auto_labeled --classes car,motorcycle --interval 15

# 步驟 2：微調訓練
python train.py --data datasets/auto_labeled/data.yaml --model yolo11n-seg.pt --epochs 50 --imgsz 640

# 訓練完成後，用自己的權重再跑一次辨識
python detect.py --source traffic.mp4 --model runs/segment/train/weights/best.pt --classes car,motorcycle --headless
\`\`\`

## 小結

- 辨識車輛先用預訓練模型，不要一開始就想著自己訓練
- 分割（segmentation）比單純畫框多一層遮罩，視覺效果和後續應用都更好
- 跨幀追蹤的重點是 ID 穩定，數量統計才有意義
- 機車在擁擠場景是已知弱點，微調才是正解，不是調參數而已`,
  },
];
