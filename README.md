# FunQuiz

基于 Next.js 16（App Router）+ TypeScript + SQLite（单文件）的轻量问答网站，适用于小规模部署场景。

## 技术栈

- TypeScript 语言
- Next.js 16 + React 19 框架
- Node 22 内置 `node:sqlite`，SQLite 单文件数据库

## 快速开始

1. 安装依赖

   ```bash
   pnpm install
   ```

2. 准备 YAML 配置

   默认配置文件为 `config/app.yaml`，按需修改其中参数。

3. 准备题库 CSV

   可以参考 `data/questions.csv.example` 和[CSV 格式说明](#csv-格式说明)来编写题库 CSV 文件。需保存为 `data/questions.csv`。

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

## 开发文档

- [设计文档](DESIGN.md)：包含功能设计、接口定义和数据存储设计等内容。
