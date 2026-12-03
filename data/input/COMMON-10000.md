# 传统蒙古文高频词库

本文件说明 `common-10000.mjs` 的数据来源。词表包含 10,000 个不同的语料词形，另有独立维护的原有词表。带词尾的形式和保留控制符的异文可以分别计为词形。这个计数对应输入法里实际可以选择的 Unicode 原码。

## 来源和授权

上游为 [CMLI-NLP Mongolian Pretraining Dataset](https://huggingface.co/datasets/CMLI-NLP/Mongolian-pretrain-dataset)、修订 `7c2eca2414f4b39c02af0affd173ce856563c870`，按数据卡的 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 分发词形及派生数据。归属 Wenhao Zhuang、Yuan Sun、Xiaobing Zhao 及 CMLI-NLP。参见 [ACL 2025 论文](https://aclanthology.org/2025.acl-long.795/)。

Mongol AI 从原数据的 12 个字节区间取样，对词形进行过滤、去重、排名和键入别名生成，发布产物只含词形、拉丁键序和样本行频。原篇章未存入本仓库。字节区间、SHA-256 和实际统计见 [来源清单](common-10000.sources.json)。

## 筛选与边界

取传统蒙古文连续片段，保留 FVS、MVS 和 NNBSP 原码，排除混入其他蒙古文字区、错误控制符结构和不符合当前字母范围的片段。每个词形在同一采样行内最多计一次，至少跨两个采样区间出现才入选。随后按出现行数排序，略过原词表已经能输入的词形，并为每个新增词形保留至少一个可用的普通键盘键序。同一键序有多种原码时，按样本行频排序，再由用户确认。

这是来源可查的高频输入候选，覆盖词根、屈折形式及一部分专名。采样覆盖多个文件区间，频率仍会受到原语料题材偏差影响。暂未用真人结果验证口语频率、正字法和日常覆盖率。内蒙古大学蒙古语文研究所的词典资料和北大 MC² 可用作后续对照，本版未导入。

## 重建

按来源清单下载固定版本的 12 个区间。每个区间分别保存响应体为 `cmli-N.txt`，响应头为 `cmli-N.headers`。核对范围、样本哈希及 npm 包版本，再使用与 Gege 词表相同的 `@gege-mn/mongol-bichig@0.5.0` 转写模块。

```sh
node scripts/build_common_input_lexicon.mjs SAMPLE_DIRECTORY ROMANIZER_PACKAGE/dist/index.js
```
