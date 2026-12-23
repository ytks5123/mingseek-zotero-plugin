# 明识翻译 Zotero 7 ~ 10+ 插件 (`mingseek-zotero`)

在 Zotero 7 ~ 10+ 中右键任意论文条目或 PDF 附件，一键调用明识翻译（MingSeek）精翻，翻译完成后自动将译文 PDF / 双语对照 PDF 添加到原文献条目下方。

## 安装步骤
1. 从明识网页端（点击左下角头像 →「API 密钥与 Zotero」）下载 `mingseek-zotero.xpi`（或直接运行 `python3 scripts/build_xpi.py` 构建）。
2. 打开 Zotero 7 / 8 / 9 / 10+，点击顶部菜单 **工具 → 插件**（Tools → Plugins）。
3. 点击右上角齿轮图标 → **从文件安装插件…**（Install Plugin From File…），选择 `mingseek-zotero.xpi`。
4. 在明识网页端生成一个个人 API 密钥（`msk_...`）。
5. 打开 Zotero **设置 → 明识翻译**，粘贴 API 密钥并点击「测试连接并刷新模型/术语库」。

## 使用方式
- 选中 1 篇或多篇含 PDF 附件的文献 → 右键 → **明识翻译 (MingSeek)** → 选择「翻译为译文」「翻译为对照文」「翻译为译文 + 对照文」或「按默认设置翻译」。
- 翻译过程中右下角会实时展示进度；即使中途关闭重启 Zotero，插件也会自动恢复轮询并在完成后自动添加结果附件与标签。

## 本地打包与测试
```bash
python3 scripts/build_xpi.py
node --test tests/test_api.mjs
```
