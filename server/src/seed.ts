// 張博喻's own starter articles, written for this blog. Seeded once by the
// seedBlog action when the posts table is empty; afterwards they are normal
// posts the owner can edit or delete from the writing UI.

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
    title: "排序演算法總整理：從泡沫排序到快速排序",
    excerpt: "把課堂上學過的六種排序放在一起比較：泡沫、選擇、插入、合併、快速與堆積排序，用同一個角度看懂它們的時間複雜度和穩定性。",
    coverKey: "sorting",
    category: "演算法",
    tags: ["排序", "時間複雜度", "Python"],
    pinned: true,
    publishedDate: "2026-11-28",
    updatedDate: "2026-12-05",
    body: `## 為什麼要學排序

排序是演算法課的第一個大主題，也是面試和程式競賽最常出現的基本功。同樣是把一串數字由小排到大，不同寫法的速度可以差到上千倍。這篇筆記把我學過的六種排序整理在一起，用同一個標準比較。

## 六種排序一次看懂

| 演算法 | 平均時間 | 最壞時間 | 額外空間 | 穩定 |
| --- | --- | --- | --- | --- |
| 泡沫排序 Bubble Sort | O(n²) | O(n²) | O(1) | 是 |
| 選擇排序 Selection Sort | O(n²) | O(n²) | O(1) | 否 |
| 插入排序 Insertion Sort | O(n²) | O(n²) | O(1) | 是 |
| 合併排序 Merge Sort | O(n log n) | O(n log n) | O(n) | 是 |
| 快速排序 Quick Sort | O(n log n) | O(n²) | O(log n) | 否 |
| 堆積排序 Heap Sort | O(n log n) | O(n log n) | O(1) | 否 |

我的記法很簡單：前三種是「直覺組」，邏輯好懂但慢；後三種是「分治組」，靠拆問題把複雜度壓到 O(n log n)。

## 插入排序：像整理撲克牌

插入排序的概念跟打牌時整理手牌一樣：每次從右邊拿一張牌，往左邊已排好的部分找到位置插進去。

\`\`\`python
def insertion_sort(arr):
    for i in range(1, len(arr)):
        key = arr[i]
        j = i - 1
        while j >= 0 and arr[j] > key:
            arr[j + 1] = arr[j]
            j -= 1
        arr[j + 1] = key
    return arr

print(insertion_sort([5, 2, 4, 6, 1, 3]))
# [1, 2, 3, 4, 5, 6]
\`\`\`

它在「幾乎已經排好」的資料上非常快，因為內層迴圈幾乎不用跑。這也是為什麼很多函式庫在小規模資料時會改用插入排序。

## 快速排序：選一個基準，左右分家

快速排序的核心是 pivot（基準值）：比 pivot 小的放左邊、大的放右邊，然後對左右兩邊遞迴做同樣的事。

\`\`\`python
def quick_sort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    mid = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    return quick_sort(left) + mid + quick_sort(right)
\`\`\`

要注意最壞情況：如果每次選到的 pivot 都是最大或最小值，複雜度會退化成 O(n²)。實務上常用「隨機選 pivot」或「三數中位數」來避免。

## 我的學習心得

- 先理解概念再背程式碼，面試時才寫得出來
- 時間複雜度不是死背，要能說得出「為什麼」
- 小資料用插入排序、大資料用分治法，是很多實作的混合策略

下一篇我會把這些排序做成互動小遊戲，用動畫看每一步的交換過程，學起來更有感覺。`,
  },
  {
    title: "CPE 一星題解題技巧：先求穩，再求快",
    excerpt: "準備 CPE 的心得整理：讀題、拆解輸入輸出、常見一星題型（質數、進位、字串處理）的應對方式，以及考試當下的時間分配。",
    coverKey: "cpe",
    category: "CPE",
    tags: ["CPE", "UVa", "解題技巧"],
    pinned: true,
    publishedDate: "2026-11-15",
    updatedDate: "2026-12-01",
    body: `## CPE 是什麼

CPE（Collegiate Programming Examination）是大學程式能力檢定，很多學校把它當畢業門檻或研究所推甄的參考。一星題是最基礎的等級，但「基礎」不等於「隨便寫都過」——我第一次練習時，光是輸入格式就卡了二十分鐘。

## 一星題的三大地雷

### 1. 輸入讀到 EOF

很多題目不會先告訴你有幾筆測資，而是讀到檔案結束（EOF）為止。用 Python 的話，最穩的寫法是把標準輸入一次讀完再處理：

\`\`\`python
import sys

def solve() -> None:
    data = sys.stdin.read().strip().split()
    nums = list(map(int, data))
    # 之後就只跟 nums 打交道，不再邊讀邊算
    print(len(nums))

if __name__ == "__main__":
    solve()
\`\`\`

### 2. 輸出格式差一個空白

PE（Presentation Error）是最冤的錯誤：答案對了，格式錯了。常見要求像是「每筆測資之間空一行，但最後一筆後面不要多空行」。我的做法是把每一組輸出先存成字串，最後用 "\\n\\n".join() 串起來，一次解決。

### 3. 浮點數誤差

需要印小數的題目，先確認題目要的是四捨五入還是無條件捨去。Python 的 round() 是銀行家捨入法，跟一般預期不同，該用格式化的時候就用 f"{x:.2f}" 並且先想清楚進位規則。

## 常見題型速記

- **質數判斷**：試除到 √n 就夠了；多筆查詢先用篩法建表
- **進位計算**：模擬國小加法，一位一位往上加，記得進位旗標
- **字串處理**：回文、字頻統計、大小寫轉換，先把字串正規化再判斷
- **大數運算**：Python 內建大整數直接算，C/C++ 要自己寫陣列模擬

## 考試當下的節奏

我自己的分配是：先花 5 分鐘把全部題目掃一遍，標出最有把握的兩題先寫。寫完一題不要馬上交，先用題目給的範例輸入自己跑一次，再想兩個邊界案例（最小值、最大值、空輸入）。一星求的是穩定通過，與其挑戰難題，不如把會寫的題目都拿滿。

> 解題像考試，考試像作戰：先拿下確定能贏的，再談挑戰。

下一篇會實際拆一題 UVa 一星題，從讀題到 AC 的完整過程。`,
  },
  {
    title: "動態網頁設計筆記：RWD、Flexbox 與一點 JavaScript",
    excerpt: "這學期動態網頁設計課的期中筆記：怎麼用 media query 做響應式版面、Flexbox 的對齊心法，以及用 JavaScript 讓頁面動起來的第一步。",
    coverKey: "web",
    category: "動態網頁設計",
    tags: ["HTML", "CSS", "JavaScript"],
    pinned: false,
    publishedDate: "2026-12-08",
    updatedDate: "2026-12-10",
    body: `## 從固定版面到響應式

以前寫網頁都假設螢幕是 1920px 寬，結果用手機一開版面全爆。RWD（Responsive Web Design）的核心觀念是：版面要跟著容器大小流動，而不是把每個元素釘死在固定位置。

第一步永遠是加上 viewport 設定，告訴手機瀏覽器用裝置寬度來渲染：

\`\`\`html
<meta name="viewport" content="width=device-width, initial-scale=1.0">
\`\`\`

## Media Query：版面的分岔點

\`\`\`css
.card-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

@media (min-width: 768px) {
  .card-list {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1200px) {
  .card-list {
    grid-template-columns: repeat(3, 1fr);
  }
}
\`\`\`

我的習慣是 mobile first：先把手機版寫好，再用 min-width 往上加。順序反過來會越寫越亂，因為你要一直「蓋掉」桌機的設定。

## Flexbox 對齊心法

Flexbox 是單方向排版：一排或一列。只要記住兩個軸——主軸由 flex-direction 決定，justify-content 管主軸對齊，align-items 管交叉軸對齊——九成的置中問題都能解。

\`\`\`css
.navbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
\`\`\`

導覽列左邊放 logo、右邊放選單，space-between 一行搞定，以前用 float 要寫十幾行。

## 讓頁面動起來

靜態頁面加上 JavaScript 就有了互動。這學期做的第一個互動功能是「回到頂部」按鈕和深色模式切換：

\`\`\`javascript
const toggle = document.querySelector("#theme-toggle");
toggle.addEventListener("click", () => {
  document.body.classList.toggle("dark");
});
\`\`\`

classList.toggle 是我最常用的方法之一：有就移除、沒有就加上，剛好就是開關的語意。

## 小結

- RWD 先寫手機版，再往大螢幕擴充
- Grid 管二維版面、Flexbox 管一維對齊，兩個一起用
- JavaScript 先從 class 切換和事件監聽開始，不要一開始就碰框架

這個部落格本身就是我把這些筆記實際用上的成果，邊寫文章邊改版面，學得最紮實。`,
  },
  {
    title: "Python 資料處理入門：list、dict 與好用的內建函式",
    excerpt: "寫解題和做小專案都離不開資料處理。這篇整理我最常用的 Python 手法：推導式、Counter、sorted 的 key 用法，還有讀檔的小陷阱。",
    coverKey: "python",
    category: "Python",
    tags: ["Python", "資料處理"],
    pinned: false,
    publishedDate: "2026-10-20",
    updatedDate: "2026-11-02",
    body: `## 先把容器用熟

Python 的強項是內建容器就很好用。list 管順序、dict 管對應關係、set 管去重和查存在，九成的小專案用這三個就夠了，不用急著裝套件。

## 推導式：少寫三行迴圈

\`\`\`python
scores = [88, 55, 92, 40, 76]
passed = [s for s in scores if s >= 60]
print(passed)  # [88, 92, 76]

squares = {n: n * n for n in range(1, 6)}
print(squares)  # {1: 1, 2: 4, 3: 9, 4: 16, 5: 25}
\`\`\`

推導式不是炫技，是讓意圖更清楚：「我要從 scores 裡挑出及格的分數」一眼就看懂。但也別把三層邏輯塞進一行，那只會讓下個月回來看的自己痛苦。

## Counter：數字頻的好朋友

統計字頻、票數、出現次數，collections.Counter 是標準答案：

\`\`\`python
from collections import Counter

votes = ["A", "B", "A", "C", "B", "A"]
count = Counter(votes)
print(count.most_common(2))  # [('A', 3), ('B', 2)]
\`\`\`

## sorted 的 key 是精髓

Python 的 sorted 本身是穩定排序，真正的功力在 key 怎麼給：

\`\`\`python
students = [
    {"name": "小明", "score": 82},
    {"name": "小華", "score": 95},
    {"name": "小美", "score": 95},
]
ranked = sorted(students, key=lambda s: (-s["score"], s["name"]))
\`\`\`

先比成績由高到低（負號反轉），同分再比名字，一個 lambda 解決多條件排序。

## 讀檔的小陷阱

- 用 with open(...) 開檔，離開區塊自動關閉，不要裸用 open
- 讀進來的每一行尾巴有換行符號 \\n，記得 strip()
- 編碼預設不一定是 utf-8，讀中文檔案時明確寫 encoding="utf-8"

這些都是我踩過坑才記下來的。工具用得順，解題和做專案的速度自然就快了。`,
  },
  {
    title: "Docker 入門：把開發環境裝進容器裡",
    excerpt: "在 Ubuntu 上裝 Docker、跑第一個容器、寫第一份 Dockerfile 的完整筆記。從此換電腦不用再重裝一次環境。",
    coverKey: "docker",
    category: "Linux",
    tags: ["Docker", "Linux", "Ubuntu"],
    pinned: false,
    publishedDate: "2026-09-18",
    updatedDate: "2026-10-05",
    body: `## 為什麼要用 Docker

「在我的電腦上可以跑啊」是工程師最常聽到的鬼故事。Docker 把程式和它需要的環境一起打包成 image，在哪台機器跑都長一樣。對我來說最大的好處是：想試一個新工具，跑個容器就好，玩壞了刪掉，不弄髒自己的系統。

## 在 Ubuntu 上安裝

\`\`\`bash
sudo apt update
sudo apt install docker.io -y
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
docker run hello-world
\`\`\`

把自己加進 docker 群組後，重新登入就能不用 sudo 跑 docker。hello-world 跑得起來，就代表安裝成功。

## 映像與容器：先分清楚

- **Image（映像）**：唯讀的模板，像是類別
- **Container（容器）**：image 跑起來的實例，像是物件

\`\`\`bash
docker images          # 看手邊有哪些映像
docker ps              # 正在跑的容器
docker ps -a           # 包含已停止的容器
docker stop <id>       # 停止容器
docker rm <id>         # 刪除容器
\`\`\`

## 第一份 Dockerfile

\`\`\`dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["python", "main.py"]
\`\`\`

順序有學問：先 COPY requirements.txt 再裝套件，最後才 COPY 全部程式碼。這樣只要程式碼改動、套件清單沒變，build 時就能用到快取，速度快很多。

\`\`\`bash
docker build -t my-app .
docker run --rm my-app
\`\`\`

## 心得

Docker 的概念不難，難的是第一次把名詞對上號。裝好之後，我把之前做的 Python 小專案都各包了一個 image，之後要展示或重跑，docker run 一行就起來，這種「環境自由」的感覺真的會上癮。`,
  },
  {
    title: "LeetCode 動態規劃入門：從爬樓梯到背包問題",
    excerpt: "DP 一直是我最怕的題型，直到我把它拆成五個固定步驟。這篇用爬樓梯和 House Robber 兩題，示範怎麼找狀態、寫轉移方程式。",
    coverKey: "dp",
    category: "LeetCode",
    tags: ["LeetCode", "動態規劃"],
    pinned: false,
    publishedDate: "2026-08-25",
    updatedDate: "2026-09-10",
    body: `## DP 到底在幹嘛

動態規劃（Dynamic Programming）說穿了就是：把大問題拆成小問題，把小問題的答案記下來，不要重複算。會怕 DP，通常是因為不知道「要記什麼」。我的解法是固定走五個步驟：

1. 定義狀態：dp[i] 代表什麼
2. 找轉移：dp[i] 可以從哪些 dp[?] 推過來
3. 定初始值：最小的那幾格先填好
4. 定遍歷順序：由小到大還是由大到小
5. 確認答案在哪一格

## 第一題：爬樓梯（LeetCode 70）

一次走 1 階或 2 階，走上第 i 階的方法數，就是「從 i-1 走一步」加「從 i-2 走兩步」：

\`\`\`python
def climb_stairs(n: int) -> int:
    if n <= 2:
        return n
    a, b = 1, 2
    for _ in range(3, n + 1):
        a, b = b, a + b
    return b
\`\`\`

認出來了嗎？這就是費氏數列。DP 的第一課：很多題目換個說法，骨子裡是同一題。

## 第二題：House Robber（LeetCode 198）

不能偷相鄰兩家，所以對第 i 家只有兩個選擇：偷（加上 dp[i-2]）或不偷（維持 dp[i-1]），取大的：

\`\`\`python
def rob(nums: list[int]) -> int:
    prev2, prev1 = 0, 0
    for x in nums:
        prev2, prev1 = prev1, max(prev1, prev2 + x)
    return prev1
\`\`\`

這裡我只留了兩個變數而不是整個陣列，因為轉移只用到前面兩格——這叫空間優化，等狀態定義清楚之後再做，不要一開始就想著省空間。

## 通往背包問題

背包問題是 DP 的第一座大山：容量有限、物品有重量和價值，求最大價值。它的狀態變成二維 dp[i][w]，轉移一樣是「拿或不拿」的選擇題。把 House Robber 的思路吃透，背包就只剩下維度變多而已。

我的練習順序：爬樓梯 → House Robber → Coin Change → 0/1 背包。一題一題來，DP 沒有想像中可怕。`,
  },
];
