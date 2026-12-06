# coopani-life-workshop

「模拟鱼生」(coopani-world-life) 创意工坊的**在线索引仓**。

面板「扩展 → 创意工坊 → 工坊市场」点击刷新时，请求的就是这里的 `catalog.json`（默认地址）：

```
https://raw.githubusercontent.com/fateSSD/coopani-life-workshop/main/catalog.json
```

## 目录

| 路径 | 内容 |
|---|---|
| `catalog.json` | 市场索引：每个风物包的元数据、大小、sha256、下载地址 |
| `packs/<modId>-<version>.zip` | 风物包本体（zip 平铺，`manifest.json` 在根） |

## catalog.json 结构

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-06T15:20:00.000Z",
  "packs": [
    {
      "modId": "sample_chengdu_pack",
      "name": "锦城茶馆风物包",
      "version": "1.0.0",
      "author": "fateSSD",
      "description": "……",
      "minCoreVersion": "2.1.13",
      "tags": ["city", "job", "recipe", "furniture", "photo"],
      "summary": { "cities": 1, "jobs": 2, "recipes": 2, "furniture": 2, "photos": 1 },
      "sizeBytes": 3826,
      "sha256": "af1a80…",
      "downloadUrl": "https://raw.githubusercontent.com/…/packs/xxx.zip",
      "updatedAt": "2026-12-06T15:20:00.000Z"
    }
  ]
}
```

客户端侧约束（`src/workshop.ts` 实际校验的）：

- `modId` 必须匹配 `MOD_ID_RE`，`name` / `version` / `downloadUrl` 不能为空
- `downloadUrl` 必须 **https**、不带内嵌凭据、不指向内网/回环；否则该条被静默丢弃
- `sha256` 用于下载后校验，对不上会拒绝安装
- 索引本身超过 2 MB 会被截断拒收

## 打包要求

zip 必须**平铺**（`manifest.json` 直接位于根，不要套一层目录），字段校验见 `coopani-world-life` 的 `src/workshop-schema.ts`。

生成方式（推荐用官方辅助函数，保证布局一致）：

```js
import { createZipBuffer } from 'coopani-world-life/src/workshop-schema.ts';
```

## 新增一个风物包的步骤

1. 把包内容放进某目录（`manifest.json` + 五类 JSON + 可选 `assets/`）
2. 用 `createZipBuffer` 打包，产物放到 `packs/<modId>-<version>.zip`
3. 算 `sha256` 与 `sizeBytes`，在 `catalog.json` 的 `packs` 里追加一条
4. 提交并推送；客户端**下一次点刷新**即生效（有本地缓存，不会自动拉）
