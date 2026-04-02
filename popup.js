// popup.js - 弹出窗口脚本

const API_URL = 'https://api.microlink.io';

// 显示通知
function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 10px;
        right: 10px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 12px 16px;
        border-radius: 6px;
        font-size: 12px;
        z-index: 10000;
        box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 1500);
}

// 复制链接到剪贴板
function copyUrl() {
    const url = sessionStorage.getItem('currentUrl');
    console.log('复制URL:', url);
    if (url) {
        navigator.clipboard.writeText(url).then(() => {
            showNotification('✅ 链接已复制!');
        }).catch((err) => {
            console.error('复制失败:', err);
            showNotification('❌ 复制失败');
        });
    } else {
        showNotification('❌ 没有链接可复制');
    }
}

// 在新标签页打开
function openUrl() {
    const url = sessionStorage.getItem('currentUrl');
    console.log('打开URL:', url);
    if (url) {
        chrome.tabs.create({ url: url, active: false }, (tab) => {
            showNotification('✅ 已在新标签页打开');
            setTimeout(() => {
                window.close();
            }, 800);
        });
    } else {
        showNotification('❌ 没有链接可打开');
    }
}

// 分享链接
function shareUrl() {
    const url = sessionStorage.getItem('currentUrl');
    const title = document.querySelector('.preview-title')?.textContent || '分享链接';
    console.log('分享URL:', url);
    
    if (navigator.share) {
        navigator.share({
            title: title,
            url: url
        }).catch(err => {
            console.error('分享失败:', err);
            if (err.name !== 'AbortError') {
                copyUrl();
            }
        });
    } else {
        copyUrl();
    }
}

// 获取预览信息
async function getPreview(url) {
    try {
        const response = await fetch(`${API_URL}?url=${encodeURIComponent(url)}`);
        if (!response.ok) throw new Error('API 错误');
        
        const data = await response.json();
        if (data.status === 'success') {
            return data.data;
        }
        return null;
    } catch (error) {
        console.error('获取预览失败:', error);
        return null;
    }
}

// 显示加载状态
function showLoading() {
    const content = document.getElementById('content');
    content.innerHTML = `
        <div class="loading-state">
            <div class="spinner"></div>
            <p>正在加载预览...</p>
        </div>
    `;
}

// 渲染预览卡片
function renderPreview(data) {
    const content = document.getElementById('content');
    
    if (!data) {
        content.innerHTML = `
            <div class="error-state">
                <p>❌ 无法获取预览信息</p>
                <p class="small-text">请检查链接是否有效</p>
            </div>
        `;
        return;
    }

    const imageHtml = data.image ? 
        `<img src="${data.image.url}" alt="预览图片" class="preview-image">` : '';
    
    const logoHtml = data.logo ? 
        `<img src="${data.logo.url}" alt="Logo" class="publisher-logo">` : '';

    content.innerHTML = `
        <div class="preview-card">
            ${imageHtml}
            
            <div class="preview-content">
                <div class="publisher-info">
                    ${logoHtml}
                    <span class="publisher">${data.publisher || data.author || '未知'}</span>
                </div>

                <h2 class="preview-title">${data.title || '无标题'}</h2>
                
                ${data.description ? `<p class="preview-description">${data.description}</p>` : ''}
                
                <div class="preview-meta">
                    ${data.lang ? `<span class="meta-item">🌐 ${data.lang.toUpperCase()}</span>` : ''}
                    ${data.date ? `<span class="meta-item">📅 ${new Date(data.date).toLocaleDateString('zh-CN')}</span>` : ''}
                    ${data.image && data.image.width ? `<span class="meta-item">📐 ${data.image.width}×${data.image.height}</span>` : ''}
                </div>

                <div class="action-buttons">
                    <button class="btn btn-secondary" id="copyBtn" title="复制到剪贴板">📋 复制</button>
                    <button class="btn btn-secondary" id="shareBtn" title="分享链接">🔀 分享</button>
                    <button class="btn btn-primary" id="openBtn" title="在新标签页打开">🔗 打开</button>
                </div>
            </div>
        </div>
    `;
    
    // 绑定事件处理器
    document.getElementById('copyBtn')?.addEventListener('click', copyUrl);
    document.getElementById('shareBtn')?.addEventListener('click', shareUrl);
    document.getElementById('openBtn')?.addEventListener('click', openUrl);
}

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
    showLoading();

    // 从后台脚本获取 URL
    chrome.runtime.sendMessage({ action: 'getUrl' }, async (response) => {
        if (response && response.url) {
            const url = response.url;
            sessionStorage.setItem('currentUrl', url);

            // 获取并显示预览
            const preview = await getPreview(url);
            renderPreview(preview);
        } else {
            const content = document.getElementById('content');
            content.innerHTML = `
                <div class="error-state">
                    <p>⚠️ 未找到链接</p>
                    <p class="small-text">右键点击链接后打开此弹窗</p>
                </div>
            `;
        }
    });
});

// 设置按钮
document.getElementById('settingsBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    alert('⚙️ 更多设置敬请期待！');
});

// 窗口大小调节功能

// 竖直调节（高度）
const resizeVertical = document.getElementById('resizeVertical');
let isResizingVertical = false;
let startY = 0;
let startHeight = 0;

resizeVertical?.addEventListener('mousedown', (e) => {
    isResizingVertical = true;
    startY = e.clientY;
    startHeight = document.body.offsetHeight;
    document.body.style.userSelect = 'none';
    e.preventDefault();
});

// 水平调节（宽度）
const resizeHorizontal = document.getElementById('resizeHorizontal');
let isResizingHorizontal = false;
let startX = 0;
let startWidth = 0;

resizeHorizontal?.addEventListener('mousedown', (e) => {
    isResizingHorizontal = true;
    startX = e.clientX;
    startWidth = document.body.offsetWidth;
    document.body.style.userSelect = 'none';
    e.preventDefault();
});

document.addEventListener('mousemove', (e) => {
    if (isResizingVertical) {
        const deltaY = e.clientY - startY;
        const newHeight = Math.max(100, startHeight + deltaY);
        const maxHeight = 900;
        
        if (newHeight <= maxHeight) {
            document.body.style.height = newHeight + 'px';
            chrome.storage.local.set({ popupHeight: newHeight });
        }
    }
    
    if (isResizingHorizontal) {
        const deltaX = e.clientX - startX;
        const newWidth = Math.max(400, startWidth + deltaX);
        const maxWidth = 1000;
        
        if (newWidth <= maxWidth) {
            document.body.style.width = newWidth + 'px';
            chrome.storage.local.set({ popupWidth: newWidth });
        }
    }
});

document.addEventListener('mouseup', () => {
    isResizingVertical = false;
    isResizingHorizontal = false;
    document.body.style.userSelect = 'auto';
    // 拖拽完成后恢复自适应高度
    document.body.style.height = 'auto';
});

// 加载保存的窗口宽度
chrome.storage.local.get(['popupWidth'], (result) => {
    if (result.popupWidth) {
        const width = Math.min(result.popupWidth, 1000);
        document.body.style.width = width + 'px';
    }
});
