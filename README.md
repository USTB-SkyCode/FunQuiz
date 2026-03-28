# FunQuiz

基于 Next.js 16（App Router）+ TypeScript + SQLite（单文件）的轻量问答网站，适用于小规模部署场景。

## 技术栈

- TypeScript 语言
- Next.js 16 + React 19 框架
- Node 22 内置 `node:sqlite`，SQLite 单文件数据库

## 测验规则

- 每次测验抽取 `rules.total_questions` 道题。
- streak 达到 `rules.streak_for_success` 时，即判定本次挑战成功。
- 每次测验最多可使用 `rules.max_skips` 次跳过，跳过不会打断连续答对计数。
- 结算结果在 `rules.result_effective_minutes` 分钟内有效，过期后需重新开始测验。

## 快速开始

1. 安装依赖

   ```bash
   pnpm install
   ```

2. 准备 YAML 配置

   默认配置文件为 `config/app.yaml`，按需修改其中参数。
   其中 `external` 列表可配置外部资源（二维码或链接），会显示在开始页和结算页主卡片下方。

3. 准备题库 CSV

   可以参考 [CSV 格式说明](#csv-格式说明)来编写题库 CSV 文件。需保存为 `data/questions.csv`。

4. 导入题库

   以下命令用于读取题库 CSV 文件并写入 SQLite 数据库，需在每次更新题库后执行：

   ```bash
   pnpm import:questions -- --file ./data/questions.csv
   ```

5. 启动开发环境

   ```bash
   pnpm dev
   ```

   访问 `http://localhost:3000`。

### CSV 格式说明

CSV 无表头，字段顺序：

1. 题干文本
2. 附件图片 URL（可选）
3. 答后附言（可选）
4. 正确选项文本
5. 错误选项文本 1
6. 错误选项文本 2
7. 错误选项文本 3
8. 错误选项文本 4（可选）
9. 错误选项文本 5（可选）

说明：

- 每题至少需要 1 个正确选项 + 3 个错误选项。
- 若错误选项超过 3 个，测验时会随机抽取 3 个。

<details>
<summary>示例 CSV</summary>

```csv
光纤通信中的 WDM 技术主要作用是什么？,https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=1200,通过不同波长复用提升链路带宽,在同一光纤上传输多路不同波长信号,仅用于模拟信号放大,降低光速以减少损耗,将电信号直接转为无线信号
以下哪项最符合零信任安全模型？,,,始终验证并最小授权,仅在内网中默认信任,只关注终端杀毒软件,所有用户共享最高权限
在关系型数据库中，事务的 ACID 中 I 指什么？,,I 代表 Isolation，用于避免并发事务互相干扰,隔离性,一致性,持久性,原子性
边缘计算相比集中式云计算的核心优势是？,,,更低时延与就近处理,无限扩展存储,完全不需要网络,硬件成本必然更低
```

</details>

## 开发文档

- [设计文档](DESIGN.md)：包含功能设计、接口定义和数据存储设计等内容。
