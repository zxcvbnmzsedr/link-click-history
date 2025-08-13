// 配置页面脚本
class OptionsManager {
  constructor() {
    this.config = {
      rules: [
        { minClicks: 1, color: '#9966cc', label: '已点击' },
        { minClicks: 3, color: '#ff6b6b', label: '多次点击' },
        { minClicks: 5, color: '#4ecdc4', label: '频繁点击' }
      ]
    };
    this.init();
  }

  async init() {
    await this.loadConfig();
    this.renderRules();
    this.updatePreview();
    this.setupEventListeners();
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

  // 保存配置
  async saveConfig() {
    try {
      await chrome.storage.sync.set({ linkTrackerConfig: this.config });
      this.showSaveStatus('配置已保存！', 'success');
    } catch (error) {
      console.error('保存配置失败:', error);
      this.showSaveStatus('保存失败，请重试', 'error');
    }
  }

  // 设置事件监听器
  setupEventListeners() {
    // 添加规则
    document.getElementById('addRule').addEventListener('click', () => {
      this.addRule();
    });

    // 重置规则
    document.getElementById('resetRules').addEventListener('click', () => {
      if (confirm('确定要重置为默认配置吗？这将清除所有自定义规则。')) {
        this.resetToDefault();
      }
    });

    // 保存配置
    document.getElementById('saveConfig').addEventListener('click', () => {
      this.saveConfig();
    });

    // 导出数据
    document.getElementById('exportData').addEventListener('click', () => {
      this.exportData();
    });

    // 导入数据
    document.getElementById('importData').addEventListener('click', () => {
      document.getElementById('importFile').click();
    });

    document.getElementById('importFile').addEventListener('change', (event) => {
      this.importData(event.target.files[0]);
    });

    // 清除所有数据
    document.getElementById('clearAllData').addEventListener('click', () => {
      if (confirm('确定要清除所有点击数据吗？此操作不可恢复！')) {
        this.clearAllData();
      }
    });
  }

  // 渲染规则列表
  renderRules() {
    const container = document.getElementById('rulesContainer');
    
    // 按最小点击次数排序
    const sortedRules = [...this.config.rules].sort((a, b) => a.minClicks - b.minClicks);
    
    container.innerHTML = sortedRules.map((rule, index) => `
      <div class="rule-item" data-index="${index}">
        <div class="rule-header">
          <span class="rule-title">规则 ${index + 1}</span>
          <button class="rule-delete" onclick="optionsManager.deleteRule(${index})" title="删除规则">
            ✕
          </button>
        </div>
        <div class="rule-controls">
          <div class="control-group">
            <label>最小点击次数</label>
            <input type="number" min="1" value="${rule.minClicks}" 
                   onchange="optionsManager.updateRule(${index}, 'minClicks', parseInt(this.value))">
          </div>
          <div class="control-group">
            <label>颜色</label>
            <input type="color" class="color-input" value="${rule.color}" 
                   onchange="optionsManager.updateRule(${index}, 'color', this.value)">
          </div>
          <div class="control-group">
            <label>标签描述</label>
            <input type="text" value="${rule.label}" placeholder="例如：已点击" 
                   onchange="optionsManager.updateRule(${index}, 'label', this.value)">
          </div>
        </div>
      </div>
    `).join('');
  }

  // 添加规则
  addRule() {
    const maxClicks = Math.max(...this.config.rules.map(r => r.minClicks), 0);
    const newRule = {
      minClicks: maxClicks + 1,
      color: '#' + Math.floor(Math.random()*16777215).toString(16),
      label: `规则 ${this.config.rules.length + 1}`
    };
    
    this.config.rules.push(newRule);
    this.renderRules();
    this.updatePreview();
  }

  // 删除规则
  deleteRule(index) {
    if (this.config.rules.length <= 1) {
      alert('至少需要保留一个规则');
      return;
    }
    
    this.config.rules.splice(index, 1);
    this.renderRules();
    this.updatePreview();
  }

  // 更新规则
  updateRule(index, field, value) {
    if (this.config.rules[index]) {
      this.config.rules[index][field] = value;
      this.updatePreview();
    }
  }

  // 重置为默认配置
  resetToDefault() {
    this.config = {
      rules: [
        { minClicks: 1, color: '#9966cc', label: '已点击' },
        { minClicks: 3, color: '#ff6b6b', label: '多次点击' },
        { minClicks: 5, color: '#4ecdc4', label: '频繁点击' }
      ]
    };
    this.renderRules();
    this.updatePreview();
  }

  // 更新预览
  updatePreview() {
    const container = document.getElementById('previewLinks');
    const sortedRules = [...this.config.rules].sort((a, b) => a.minClicks - b.minClicks);
    
    const previewData = [
      { clicks: 0, text: '未点击的链接' },
      ...sortedRules.map(rule => ({ 
        clicks: rule.minClicks, 
        text: `${rule.label} (${rule.minClicks}次)` 
      }))
    ];

    container.innerHTML = previewData.map(item => {
      const color = this.getColorForClicks(item.clicks);
      return `
        <a href="#" class="preview-link" 
           style="color: ${color || '#0066cc'} !important;" 
           onclick="event.preventDefault()">
          ${item.text}
        </a>
      `;
    }).join('');
  }

  // 根据点击次数获取颜色
  getColorForClicks(clickCount) {
    const sortedRules = [...this.config.rules].sort((a, b) => b.minClicks - a.minClicks);
    
    for (const rule of sortedRules) {
      if (clickCount >= rule.minClicks) {
        return rule.color;
      }
    }
    
    return null;
  }

  // 显示保存状态
  showSaveStatus(message, type) {
    const statusElement = document.getElementById('saveStatus');
    statusElement.textContent = message;
    statusElement.className = `save-status ${type}`;
    
    setTimeout(() => {
      statusElement.textContent = '';
      statusElement.className = 'save-status';
    }, 3000);
  }

  // 导出数据
  async exportData() {
    try {
      const configResult = await chrome.storage.sync.get(['linkTrackerConfig']);
      const dataResult = await chrome.storage.local.get(['linkClickData']);
      
      const exportData = {
        config: configResult.linkTrackerConfig || this.config,
        clickData: dataResult.linkClickData || {},
        exportTime: new Date().toISOString(),
        version: '1.0.0'
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { 
        type: 'application/json' 
      });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `link-tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      this.showSaveStatus('数据导出成功！', 'success');
    } catch (error) {
      console.error('导出数据失败:', error);
      this.showSaveStatus('导出失败，请重试', 'error');
    }
  }

  // 导入数据
  async importData(file) {
    if (!file) return;
    
    try {
      const text = await file.text();
      const importData = JSON.parse(text);
      
      if (importData.config && importData.config.rules) {
        this.config = importData.config;
        await chrome.storage.sync.set({ linkTrackerConfig: this.config });
        this.renderRules();
        this.updatePreview();
      }
      
      if (importData.clickData) {
        await chrome.storage.local.set({ linkClickData: importData.clickData });
      }
      
      this.showSaveStatus('数据导入成功！', 'success');
    } catch (error) {
      console.error('导入数据失败:', error);
      this.showSaveStatus('导入失败，请检查文件格式', 'error');
    }
  }

  // 清除所有数据
  async clearAllData() {
    try {
      await chrome.storage.local.clear();
      this.showSaveStatus('所有数据已清除！', 'success');
    } catch (error) {
      console.error('清除数据失败:', error);
      this.showSaveStatus('清除失败，请重试', 'error');
    }
  }
}

// 全局实例
let optionsManager;

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  optionsManager = new OptionsManager();
});
