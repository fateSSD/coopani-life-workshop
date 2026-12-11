# 黔中山城风物包（sample_guiyang_pack v1.0.0）

照着 `sample_chengdu_pack` 的结构做的贵州包，主城是**贵阳**。没有安装，只做了文件，放在：

```
packs\sample_guiyang_pack\                 ← 目录版（改内容改这里）
packs\sample_guiyang_pack-1.0.0.zip        ← 可安装/上传的 zip
```

## 包里有什么

| 文件 | 内容 |
|---|---|
| `manifest.json` | modId `sample_guiyang_pack`，「黔中山城风物包」，minCoreVersion 2.1.13 |
| `cities.json` | 1 座城：贵阳（`mountain` 山地 / `subtropical` 亚热带） |
| `jobs.json` | 3 个职业 |
| `recipes.json` | 2 个菜谱 |
| `furniture.json` | 2 件家具 |
| `photos.json` | 2 张手记照片 |

### 贵阳

- **四条街**：青岩古镇（娱乐/见识）、黔灵山公园（体质/见识）、二七路小吃街（饱腹/娱乐/社交）、甲秀楼·南明河畔（社交/娱乐/见识）
- **四样特产**：凯里红酸汤底料、都匀毛尖茶包、苗族蜡染方巾、青岩玫瑰糖
- **三条规矩**：出门带伞 / 酸汤要滚蘸水要辣 / 来了就是客先喝茶

### 职业

- 酸汤鱼灶台厨工（烹饪·零工，128/天）
- 蜡染坊助教（手作·熟练，195/天，要手艺 ≥20）
- 茶园采茶帮工（体力·零工，108/天）

### 菜谱

- **凯里酸汤鱼**：红酸汤 + 鲜鱼，饱腹 36 / 惬意 6 / 自豪 2，摊价 52
- **黔茶便携茶包**（茶饮焙香台）：都匀毛尖 → 便携茶包，带 24 小时 Buff「高山毛尖清香：通识 +5%、负荷 -5%」

### 家具 / 照片

- 苗家蜡染挂布（卧室装饰，心情恢复 +6%）
- 侗族杉木矮桌（客厅家具，居家衰减 -4%）
- 甲秀楼入夜、青岩古镇的雨天（两张手记照片）

## 校验结果

用游戏自己的校验器（`src/workshop-schema.ts` 的 `verifyPackDir` / `verifyPackZip`）跑过：

```
status: ok
errors: 0
warnings: 0
cities 1 / jobs 3 / recipes 2 / furniture 2 / photos 2
zip: 4.2 KB, 6 个文件
```

## 以后想装的时候

把 `sample_guiyang_pack` 目录（或 zip 解出来的同名目录）放进：

```
<Coopanion>\data\home\companion\data\mods\sample_guiyang_pack\
```

然后重启 Coopanion，在「扩展 → 创意工坊」里启用。要是通过工坊安装，还需要 `.workshop-meta.json`，本地手动放目录不需要。

## 想改的话

- 加城市：`cities.json` 的 `cities` 数组最多 3 个城，id 不能与 `lanzhou / beijing / own / default` 冲突
- 加职业：`jobs.json`，`dailyPay`、`minutes`、`load`（数字）照格式写
- 加菜：`recipes.json`，`ingredients` 里的 id 要么是本包特产（如 `gz_sour_soup`），要么是游戏自带食材（如 `fresh_fish`、`soybean`）
- 加地产：`furniture.json`，`room` 只能是 `living_room / kitchen / bathroom / bedroom / balcony`，`slot` 是 `furniture / appliance / decor`
- 改完重跑一次校验：

```powershell
$env:ELECTRON_RUN_AS_NODE='1'
& D:\Coopanion\Coopanion.exe --import file:///D:/Coopanion/resources/app/node_modules/tsx/dist/loader.mjs `
  D:\Backup\Documents\deepseek-harness\default-workspace\verify-guiyang.mjs
```
