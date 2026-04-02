// background.js - 后台脚本

let selectedUrl = '';

// 创建右键菜单
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: 'preview-link',
        title: '🔗 预览此链接',
        contexts: ['link']
    });

    chrome.contextMenus.create({
        id: 'preview-page',
        title: '🔗 预览此页面',
        contexts: ['page']
    });
});

// 处理右键菜单点击
chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'preview-link') {
        selectedUrl = info.linkUrl;
        chrome.action.openPopup();
    } else if (info.menuItemId === 'preview-page') {
        selectedUrl = tab.url;
        chrome.action.openPopup();
    }
});

// 从弹窗获取 URL
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getUrl') {
        sendResponse({ url: selectedUrl });
        selectedUrl = ''; // 清空
    }
});
