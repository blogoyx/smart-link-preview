# 🏗️ Smart Link Preview - 架构文档

## 系统架构

```
┌─────────────────────────────────────────────────────────┐
│                    Chrome 浏览器                        │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────────────┐         ┌──────────────────┐   │
│  │  User Context    │         │  Popup Window    │   │
│  │ (Web Page)       │         │ (UI Component)   │   │
│  │                  │         │                  │   │
│  │ Right Click ────────────→  │ Show Loading     │   │
│  │   Link URL       │         │ Fetch Preview    │   │
│  │                  │         │ Render Card      │   │
│  └──────────────────┘         └────────┬─────────┘   │
│                                        │              │
│  ┌──────────────────┐                  │              │
│  │ background.js    │◄─────────────────┘              │
│  │                  │                                 │
│  │ • Menu Manager   │                                 │
│  │ • URL Storage    │                                 │
│  │ • Message Pass   │                                 │
│  └──────────────────┘                                 │
│         │                                             │
└─────────┼─────────────────────────────────────────────┘
          │ HTTPS 请求
          ▼
┌─────────────────────────────────────────────────────────┐
│           Microlink.io API                             │
│   (网页元数据提取服务)                                  │
│                                                         │
│  输入: URL                                              │
│  输出: {                                                │
│    title, description, image,                          │
│    logo, publisher, author, date,                      │
│    lang, ...                                            │
│  }                                                      │
└─────────────────────────────────────────────────────────┘
```

## 文件说明

### 1. manifest.json
**职责**: 扩展配置和权限声明

```json
{
  "manifest_version": 3,           // Chrome 最新标准
  "permissions": ["contextMenus"], // 右键菜单权限
  "host_permissions": ["<all_urls>"] // 访问所有网站
}
```

**关键权限:**
- `contextMenus` - 创建右键菜单
- `scripting` - 脚本注入
- `activeTab` - 访问活跃标签页
- `<all_urls>` - 访问所有网站

### 2. background.js
**职责**: 后台服务，管理扩展生命周期

**主要功能:**
```
┌─────────────────────────────┐
│    background.js            │
├─────────────────────────────┤
│                             │
│ onInstalled()              │ → 创建菜单
│     │                      │
│     └─→ contextMenus.      │
│          create()          │
│                             │
│ onClicked()                │ → 处理菜单点击
│     │                      │
│     └─→ openPopup()        │
│     └─→ store URL          │
│                             │
│ onMessage()                │ → 和 popup 通信
│     │                      │
│     └─→ send URL to popup  │
│                             │
└─────────────────────────────┘
```

**数据流:**
```
用户右键 → onClicked → 保存 URL → openPopup
   ↓
popup 启动 → sendMessage → background.js
   ↓
background.js 返回 URL → popup 显示
```

### 3. popup.js
**职责**: 弹窗逻辑和 UI 交互

**执行流程:**
```
DOMContentLoaded
    │
    ├─→ showLoading()     // 显示加载动画
    │
    ├─→ chrome.runtime.   // 从后台获取 URL
    │   sendMessage()
    │
    ├─→ getPreview(url)   // 调用 Microlink API
    │   │
    │   └─→ fetch()
    │       │
    │       ├─ Success → 解析 JSON
    │       │
    │       └─ Error → 返回 null
    │
    └─→ renderPreview()   // 渲染 UI
        │
        ├─ 有数据 → 显示卡片
        │
        └─ 无数据 → 显示错误
```

**关键函数:**
| 函数 | 功能 | 返回 |
|------|------|------|
| `getPreview(url)` | 从 API 获取数据 | Promise<Object> |
| `renderPreview(data)` | 渲染 HTML | void |
| `showLoading()` | 显示加载状态 | void |
| `copyUrl()` | 复制到剪贴板 | void |
| `openUrl()` | 新标签打开 | void |

### 4. popup.html
**职责**: 弹窗 UI 结构

**DOM 层级:**
```
html
├── head
│   └── <meta>, <link stylesheet>
└── body
    └── .container
        ├── .header
        │   ├── h1 "Link Preview"
        │   └── p "Instructions"
        ├── .content
        │   └── #content (动态内容)
        │       ├── .empty-state (初始)
        │       ├── .loading-state (加载中)
        │       ├── .preview-card (成功)
        │       └── .error-state (失败)
        └── .footer
            ├── a "Settings"
            └── a "Help"
```

### 5. styles.css
**职责**: 视觉设计和响应式布局

**设计系统:**
```
颜色方案:
  Primary: #667eea (紫色)
  Secondary: #764ba2 (深紫色)
  Background: white
  Text: #333
  Muted: #999

字体: System fonts (-apple-system, BlinkMacSystemFont...)
间距: 4px, 8px, 12px, 15px, 20px
圆角: 4px, 6px, 12px
阴影: 0 2px 10px rgba(0,0,0,0.1)
动画: 300ms ease transitions
```

## 数据流详解

### 场景 1: 用户右键点击链接

```
用户右键点击链接
    │
    ▼
浏览器触发 contextmenu 事件
    │
    ▼
background.js 监听 contextMenus.onClicked
    │
    ├─ linkUrl = "https://example.com" (从事件获取)
    │
    ├─ selectedUrl = linkUrl (保存到变量)
    │
    └─ chrome.action.openPopup() (打开弹窗)
        │
        ▼
    popup.html 加载
        │
        ▼
    popup.js DOMContentLoaded 触发
        │
        ├─ chrome.runtime.sendMessage({ action: 'getUrl' })
        │   │
        │   ▼
        │ background.js 处理 onMessage
        │   │
        │   └─ sendResponse({ url: selectedUrl })
        │       │
        │       ▼
        │     返回 URL 到 popup
        │
        ├─ sessionStorage.setItem('currentUrl', url)
        │
        ├─ getPreview(url) → fetch API
        │   │
        │   ▼
        │ Microlink.io API 返回数据
        │   │
        │   ▼
        │ 提取: title, description, image, logo, publisher, etc.
        │
        └─ renderPreview(data)
            │
            ▼
        生成 HTML 并插入 DOM
            │
            ▼
        用户看到精美的预览卡片 ✨
```

### 场景 2: 用户点击"复制链接"

```
用户点击 [复制链接] 按钮
    │
    ▼
onclick 事件触发 copyUrl()
    │
    ├─ url = sessionStorage.getItem('currentUrl')
    │
    ├─ navigator.clipboard.writeText(url)
    │
    └─ alert('✅ 链接已复制!')
        │
        ▼
    URL 复制到系统剪贴板
    用户可以粘贴到任何地方
```

## API 集成

### Microlink.io API

**端点**: `https://api.microlink.io`

**请求**:
```javascript
GET https://api.microlink.io?url=https://github.com

参数:
  url: 要预览的网址 (URL encoded)
```

**响应**:
```json
{
  "status": "success",
  "data": {
    "title": "GitHub · Change is constant",
    "description": "Join the world's most...",
    "url": "https://github.com/",
    "publisher": "GitHub",
    "author": "GitHub",
    "image": {
      "url": "https://...",
      "type": "png",
      "width": 1200,
      "height": 630,
      "size": 618778
    },
    "logo": {
      "url": "https://github.com/fluidicon.png",
      "type": "png",
      "width": 512,
      "height": 512
    },
    "lang": "en",
    "date": "2026-04-01T07:37:40.000Z"
  }
}
```

## 性能优化

### 1. 缓存策略
```javascript
// 可添加本地缓存
const cache = new Map();

function getCachedPreview(url) {
    if (cache.has(url)) {
        return Promise.resolve(cache.get(url));
    }
    return getPreview(url).then(data => {
        cache.set(url, data);
        return data;
    });
}
```

### 2. 防抖处理
```javascript
// 防止重复请求
let requestTimer;
function debouncedGetPreview(url) {
    clearTimeout(requestTimer);
    requestTimer = setTimeout(() => {
        getPreview(url);
    }, 300);
}
```

### 3. 错误恢复
```javascript
// 带重试的获取
async function getPreviewWithRetry(url, retries = 3) {
    try {
        return await getPreview(url);
    } catch (error) {
        if (retries > 0) {
            await new Promise(r => setTimeout(r, 1000));
            return getPreviewWithRetry(url, retries - 1);
        }
        throw error;
    }
}
```

## 安全考虑

### 1. 内容安全政策 (CSP)
manifest.json 应添加:
```json
"content_security_policy": {
  "extension_pages": "script-src 'self'; img-src * data: blob:"
}
```

### 2. XSS 防护
```javascript
// 不要使用 innerHTML 处理用户数据
// ❌ content.innerHTML = userInput;

// ✅ 使用 textContent
content.textContent = userInput;

// ✅ 或使用 createElement
const el = document.createElement('p');
el.textContent = userInput;
```

### 3. CORS 问题
API 已处理 CORS，直接调用即可。

## 扩展建议

### 1. 添加历史记录
```javascript
// background.js
let previewHistory = [];

function addToHistory(url, preview) {
    previewHistory.unshift({ url, preview, time: Date.now() });
    if (previewHistory.length > 100) {
        previewHistory.pop();
    }
}
```

### 2. 添加收藏功能
```javascript
// background.js
let savedLinks = [];

function saveLink(url, title) {
    savedLinks.push({ url, title, saved_at: Date.now() });
    chrome.storage.sync.set({ savedLinks });
}
```

### 3. 添加主题切换
```javascript
// popup.js
document.body.classList.add('theme-dark'); // or 'theme-light'
```

---

**这就是完整的架构设计！现在你可以自信地修改和扩展这个扩展了！** 🚀
