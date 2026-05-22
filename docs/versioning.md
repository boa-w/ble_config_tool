# 版本管理

## Git 工作流

本项目使用 Git 管理版本。建议在每个可验证功能点后提交一次。

## 初始版本

`v0.1.0` 包含：

- Tauri v2 + React + TypeScript 项目骨架
- Rust btleplug BLE 后端
- BLE 扫描、连接、断开、GATT 浏览
- 特征读写、通知订阅
- 日志展示和导出
- 项目文档

## 提交信息建议

```text
feat: implement ble desktop debugger skeleton
fix: handle characteristic write payload parsing
docs: add development guide
chore: initialize tauri project
```

## 发布流程建议

1. 更新 `package.json` 和 `src-tauri/Cargo.toml` 版本。
2. 运行前端构建和 Rust 检查。
3. 创建 Git tag。
4. 使用 `npm run tauri:build` 生成安装包。
