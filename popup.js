// 弹出窗口脚本
class PopupManager {
  constructor() {
    this.init();
  }

  async init() {
    await this.loadStats();
    this.setupEventListeners();
  }

  // 设置事件监听器
  setupEventListeners() {
    // 清除当前页面数据
    document.getElementById('clearCurrentPage').addEventListener('click', async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        await this.clearPageData(tab.url);
        await this.loadStats();
      }
    });

    // 打开配置页面
    document.getElementById('openOptions').addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
  }

  // 加载统计数据
  async loadStats() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) return;

      // 获取点击数据
      const result = await chrome.storage.local.get(['linkClickData']);
      const clickData = result.linkClickData || {};

      // 注入脚本获取当前页面链接信息
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: this.getPageLinkStats
      });

      const pageStats = results[0]?.result || { totalLinks: 0, links: [] };
      
      // 计算统计数据
      let clickedLinks = 0;
      let totalClicks = 0;
      const recentLinks = [];

      pageStats.links.forEach(linkUrl => {
        const normalizedUrl = this.normalizeUrl(linkUrl);
        const clickCount = clickData[normalizedUrl] || 0;
        
        if (clickCount > 0) {
          clickedLinks++;
          totalClicks += clickCount;
          recentLinks.push({ url: linkUrl, count: clickCount });
        }
      });

      // 更新UI
      document.getElementById('totalLinks').textContent = pageStats.totalLinks;
      document.getElementById('clickedLinks').textContent = clickedLinks;
      document.getElementById('totalClicks').textContent = totalClicks;

      // 显示最近点击的链接
      this.displayRecentLinks(recentLinks.sort((a, b) => b.count - a.count).slice(0, 5));

    } catch (error) {
      console.error('加载统计数据失败:', error);
    }
  }

  // 获取页面链接统计（注入到页面中执行）
  getPageLinkStats() {
    const links = document.querySelectorAll('a[href]');
    const linkUrls = Array.from(links).map(link => link.href).filter(href => href);
    
    return {
      totalLinks: linkUrls.length,
      links: linkUrls
    };
  }

  // 显示最近点击的链接
  displayRecentLinks(recentLinks) {
    const container = document.getElementById('recentLinks');
    
    if (recentLinks.length === 0) {
      container.innerHTML = '<p class="no-data">暂无数据</p>';
      return;
    }

    container.innerHTML = recentLinks.map(link => `
      <div class="recent-link">
        <a href="${link.url}" class="link-url" target="_blank" title="${link.url}">
          ${this.truncateUrl(link.url)}
        </a>
        <span class="link-count">${link.count}</span>
      </div>
    `).join('');
  }

  // 截断URL显示
  truncateUrl(url) {
    try {
      const urlObj = new URL(url);
      const path = urlObj.pathname + urlObj.search;
      const maxLength = 30;
      
      if (path.length > maxLength) {
        return urlObj.hostname + path.substring(0, maxLength - urlObj.hostname.length - 3) + '...';
      }
      
      return urlObj.hostname + path;
    } catch (error) {
      return url.length > 30 ? url.substring(0, 27) + '...' : url;
    }
  }

  // 标准化URL
  normalizeUrl(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.origin + urlObj.pathname + urlObj.search;
    } catch (error) {
      return url;
    }
  }

  // 清除页面数据
  async clearPageData(pageUrl) {
    try {
      const result = await chrome.storage.local.get(['linkClickData']);
      const clickData = result.linkClickData || {};
      
      const pageOrigin = new URL(pageUrl).origin;
      
      // 删除同源的所有链接数据
      Object.keys(clickData).forEach(url => {
        try {
          if (new URL(url).origin === pageOrigin) {
            delete clickData[url];
          }
        } catch (error) {
          // 忽略无效URL
        }
      });
      
      await chrome.storage.local.set({ linkClickData: clickData });
      
      // 通知content script刷新
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        chrome.tabs.reload(tab.id);
      }
      
    } catch (error) {
      console.error('清除页面数据失败:', error);
    }
  }
}

// 初始化弹出窗口
document.addEventListener('DOMContentLoaded', () => {
  new PopupManager();
});
