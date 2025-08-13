// 链接点击追踪器 - Content Script
class LinkClickTracker {
  constructor() {
    this.config = {
      rules: [
        { minClicks: 1, color: '#9966cc', label: '已点击' },
        { minClicks: 3, color: '#ff6b6b', label: '多次点击' },
        { minClicks: 5, color: '#4ecdc4', label: '频繁点击' }
      ]
    };
    this.clickData = {};
    this.init();
  }

  async init() {
    await this.loadConfig();
    await this.loadClickData();
    this.setupEventListeners();
    this.updateAllLinks();
  }

  // 加载配置
  async loadConfig() {
    try {
      const result = await chrome.storage.sync.get(['linkTrackerConfig']);
      if (result.linkTrackerConfig) {
        this.config = result.linkTrackerConfig;
      }
    } catch (error) {
      console.error('加载配置失败:', error);
    }
  }

  // 加载点击数据
  async loadClickData() {
    try {
      const result = await chrome.storage.local.get(['linkClickData']);
      if (result.linkClickData) {
        this.clickData = result.linkClickData;
      }
    } catch (error) {
      console.error('加载点击数据失败:', error);
    }
  }

  // 保存点击数据
  async saveClickData() {
    try {
      await chrome.storage.local.set({ linkClickData: this.clickData });
    } catch (error) {
      console.error('保存点击数据失败:', error);
    }
  }

  // 设置事件监听器
  setupEventListeners() {
    // 监听链接点击
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[href]');
      if (link && link.href) {
        this.recordClick(link.href);
        this.updateLinkStyle(link);
      }
    });

    // 监听DOM变化，处理动态加载的链接
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const links = node.querySelectorAll ? node.querySelectorAll('a[href]') : [];
              links.forEach(link => this.updateLinkStyle(link));
              
              // 如果添加的节点本身就是链接
              if (node.tagName === 'A' && node.href) {
                this.updateLinkStyle(node);
              }
            }
          });
        }
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    // 监听配置变化
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === 'sync' && changes.linkTrackerConfig) {
        this.config = changes.linkTrackerConfig.newValue;
        this.updateAllLinks();
      }
    });
  }

  // 记录点击
  recordClick(url) {
    const normalizedUrl = this.normalizeUrl(url);
    this.clickData[normalizedUrl] = (this.clickData[normalizedUrl] || 0) + 1;
    this.saveClickData();
  }

  // 标准化URL（去除锚点和查询参数的某些部分）
  normalizeUrl(url) {
    try {
      const urlObj = new URL(url);
      // 保留主要的URL部分，去除fragment
      return urlObj.origin + urlObj.pathname + urlObj.search;
    } catch (error) {
      return url;
    }
  }

  // 获取链接点击次数
  getClickCount(url) {
    const normalizedUrl = this.normalizeUrl(url);
    return this.clickData[normalizedUrl] || 0;
  }

  // 根据点击次数获取应用的颜色
  getColorForClicks(clickCount) {
    // 按点击次数从高到低排序规则
    const sortedRules = [...this.config.rules].sort((a, b) => b.minClicks - a.minClicks);
    
    for (const rule of sortedRules) {
      if (clickCount >= rule.minClicks) {
        return rule.color;
      }
    }
    
    return null; // 未达到任何规则的最小点击次数
  }

  // 更新单个链接样式
  updateLinkStyle(link) {
    if (!link.href) return;
    
    const clickCount = this.getClickCount(link.href);
    const color = this.getColorForClicks(clickCount);
    
    if (color) {
      link.style.setProperty('color', color, 'important');
      link.setAttribute('data-click-count', clickCount);
      link.setAttribute('title', `已点击 ${clickCount} 次`);
    } else {
      link.style.removeProperty('color');
      link.removeAttribute('data-click-count');
      link.removeAttribute('title');
    }
  }

  // 更新页面所有链接
  updateAllLinks() {
    const links = document.querySelectorAll('a[href]');
    links.forEach(link => this.updateLinkStyle(link));
  }
}

// 初始化追踪器
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new LinkClickTracker();
  });
} else {
  new LinkClickTracker();
}
