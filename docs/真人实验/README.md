# 第 3、12 周真人协作补证操作指南

本指南是待执行的实验计划，不是完成记录。原始课程作业和 V3.1 产品保持冻结；所有参与者自行真实操作、记录事实，再由维护者整理证据。不得使用模拟身份、共享密码/Token 或编造截图。

## 第 3 周：两人推送冲突

原记录已验证 Git 冲突机制，但使用两个克隆模拟结对。本次补充真实两人操作。课程记录提到校内 GitLab；若老师要求使用校内远程服务器，应选择真实临时 GitLab 仓库。下面的本机 bare 仓库仅作低风险准备与练习，两个人实际操作可以证明人际协作，但不会冒充校内 GitLab 网络实验。

### 方式 A：本机隔离练习（可两人轮流实际操作）

1. 下载 [初始化脚本](prepare-week3.ps1) 至 D 盘新位置，查看脚本内容，再在 PowerShell 运行。默认建立 `D:\Ailab-PeerLab`，如存在则停止，不覆盖旧资料。脚本仅建立公共基线和 A/B 两个克隆，不替参与者操作或制造实验结果。若本机禁止脚本执行，按学校设备规则选择方式 B 或使用 Git 手工初始化，不修改全局安全策略。
2. 完成后分别进入 `D:\Ailab-PeerLab\Week3\A`、`D:\Ailab-PeerLab\Week3\B`。双方各自执行以下步骤；可在同一电脑两个终端由不同真实人员操作，记录实际环境。账号仅用于本地提交标识，使用真实参与者同意的代号和本地非个人邮箱，勿改全局 Git 配置。
3. 各自确认共同基线并配置自己的身份。

```powershell
# A 在自己的终端；B 改为自己的 B 路径
cd D:\Ailab-PeerLab\Week3\A
git rev-parse HEAD
git status
git config --local user.name "A-实际参与者代号"
git config --local user.email "a@example.invalid"
```

B 使用自己的目录及代号（例如 B 的本地邮箱 b@example.invalid）。双方先分别改同一行，A 用 blue，B 用 orange；先各自提交，**不要提前 pull**。

```powershell
# A 只在 A 目录执行
Set-Content -LiteralPath decision.txt -Value 'theme=blue' -Encoding ascii
git add decision.txt
git commit -m 'A: propose blue theme'
```

```powershell
# B 只在 B 目录执行
Set-Content -LiteralPath decision.txt -Value 'theme=orange' -Encoding ascii
git add decision.txt
git commit -m 'B: propose orange theme'
```

4. A 先执行 `git push origin main`。记录实际结果。
5. B 再执行 `git push origin main`。预期可能出现 rejected / fetch first / non-fast-forward；以实际输出为准。
6. B 排查并合并（不强推）：

```powershell
git fetch origin
git status
git log --oneline --graph --all -8
git pull --no-rebase origin main
git status --short
Get-Content -LiteralPath decision.txt
```

7. 两人讨论选哪个主题、为什么。B 在自己目录中打开 decision.txt，删除冲突标记，保留实际商定的结果，保存后执行：

```powershell
git add decision.txt
git commit -m 'Resolve theme conflict by agreement'
git push origin main
git log --oneline --graph --all -8
```

8. A 执行 `git pull --ff-only origin main`，双方分别查看 `git rev-parse HEAD` 与 `Get-Content -LiteralPath decision.txt`，记录是否一致。若操作和预期不同，保留实际结果，先停止，不强推、不删除正式仓库。

### 方式 B：两台电脑/校内 GitLab（推荐正式补证）

由有权限的人在校内 GitLab 创建**单独**的临时实验仓库，邀请真实同学，以同一初始 main 中的一行 decision.txt（theme=green）为基线。两人各自克隆该临时仓库，随后按方式 A 的第 3–8 步自行操作（替换为实际克隆路径）。允许 main 普通推送的实验权限应按学校要求设定；不要关闭正式仓库的保护规则，不共享账户或 Token。若使用 GitHub 临时仓库，也应如实记录平台区别。

### 需保留的真实证据

- 两人参与日期、环境、实际代号与公开同意范围。
- 两个共同基线、各自提交、A 的成功推送和 B 的实际拒绝输出。
- fetch 后分叉图、合并冲突、最终解决内容与双方最终提交。
- 双方真实选择的理由及各自一句收获。
- 所有截图先检查个人信息、账户地址、Token 等，不需要拍摄真人面部。

## 第 12 周：双向交换仓库与外部贡献

原始作业已经有隔离副本复现及模拟 Issue/MR；本次只补真实同学的独立理解与反馈。

### 1. 同学测试本项目

只将 [项目仓库](../../README.md) 的 GitHub 地址发给对方，其他操作说明由对方自行阅读仓库 README。请对方在新目录从零获取作品；不口头告诉启动路径、不提前替其配置环境。对方可按文档使用 clone 或 ZIP，记录实际环境、过程、是否成功、实际用时和发现的问题。指标不是必须找出 Bug；即使顺利也如实写明。

对方可体验计划功能、小窝交互以及其他真实想测试的流程。只用测试数据，不提供个人健康记录。

### 2. 真实反馈

对方使用自己的 GitHub 账号提交 Issue 或文档改进 PR。若无法使用 GitHub，可保存经同意的书面真实反馈并注明这一限制，不能冒充已有的 Issue/PR。

Issue 建议字段：环境、复现步骤、预期、实际、建议、可公开的脱敏截图。若只是改善文档，说明阅读中卡在哪里。维护者逐项选择接受/拒绝/延期并说明实际理由；可接受的小改进只限文档，不改冻结 V3.1 产品。

### 3. 你测试对方仓库

向同学获取其有权共享的仓库地址。仅按对方 README 从零运行，记录操作、用时、卡点、实际结果；向对方提交一份真实 Issue 或文档改进 PR/MR。没有真实问题时，可以记录顺利复现和可核验的改进建议，不编造缺陷。

### 4. 回传证据

将双方实际截图或脱敏链接、Issue/PR URL、两人实际反馈及处理理由交给整理者。原始历史作业不覆盖。可以使用 [空白模板](../贡献与盲测模板.md)；这些模板填写前均不是已完成的证据。

## 完成条件

- 第 3 周：两人真实参与，保留推送/冲突/合并证据并明确使用的平台。
- 第 12 周：真实双向复现，实际反馈与贡献记录，清楚区分 Issue、PR/MR 和书面反馈。
- 不将本机脚本的初始化或 AI 提供的步骤误写为真人实验完成。
