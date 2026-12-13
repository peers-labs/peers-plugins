---
name: vocab-example-sentences
description: 为 peers.vocab 卡片生成符合 CEFR 等级的例句与辨析。当用户在单词卡上请求例句、搭配或易混词辨析时触发。
---

# Vocab Example Sentences

为当前单词生成 1–2 个自然例句：

1. 例句贴合用户所选 CEFR 等级（A1–C2），避免超纲词。
2. 给出中文释义与一个常见搭配。
3. 若存在易混词，用一句话说明区别，不展开长文。
4. 不编造词源；不确定时明确说明。

输出可直接被 UI 写入卡片的 `example` 字段。
