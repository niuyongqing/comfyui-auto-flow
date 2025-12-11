<template>
  <div class="comfy-container">
    <h2>🎨 AI 绘图生成器</h2>

    <div class="input-group">
      <input 
        v-model="prompt" 
        type="text" 
        placeholder="输入提示词，例如: A cyberpunk cat, neon lights..."
        :disabled="isLoading"
        @keyup.enter="startGenerate"
      />
      <button @click="startGenerate" :disabled="isLoading">
        {{ isLoading ? '生成中...' : '开始生成' }}
      </button>
    </div>

    <div v-if="statusMessage" class="status-box" :class="statusType">
      <p>{{ statusMessage }}</p>
      <div v-if="isLoading" class="loader"></div>
    </div>

    <div v-if="imageUrl" class="result-box">
      <h3>生成结果：</h3>
      <img :src="imageUrl" alt="AI Generated Image" />
      <div class="actions">
        <a :href="imageUrl" download="image.png" target="_blank">下载原图</a>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onUnmounted } from 'vue';
import axios from 'axios';

// --- 状态变量 ---
const prompt = ref('');
const isLoading = ref(false);
const statusMessage = ref('');
const statusType = ref('info'); // info, success, error
const imageUrl = ref('');
let pollTimer = null; // 轮询定时器

// 后端 API 地址 (根据你实际的 Node.js 地址修改)
const API_BASE = 'http://localhost:3888';

// --- 核心逻辑 ---

// 1. 发起生成请求
const startGenerate = async () => {
  if (!prompt.value) return alert('请输入提示词！');
  
  // 重置状态
  isLoading.value = true;
  imageUrl.value = '';
  statusMessage.value = '正在提交任务...';
  statusType.value = 'info';

  try {
    const res = await axios.post(`${API_BASE}/generate`, {
      prompt: prompt.value
    });

    if (res.data.success) {
      statusMessage.value = '任务已排队，等待处理...';
      // 拿到任务 ID，开始轮询
      startPolling(res.data.jobId);
    }
  } catch (error) {
    handleError('提交失败', error);
  }
};

// 2. 轮询查状态 (每 1 秒查一次)
const startPolling = (jobId) => {
  pollTimer = setInterval(async () => {
    try {
      const res = await axios.get(`${API_BASE}/status/${jobId}`);
      const { state, result } = res.data;
      console.log(`任务状态: ${state}`);

      if (state === 'completed') {
        // 成功！
        finishPolling();
        statusMessage.value = '生成成功！';
        statusType.value = 'success';
        // 这里的 result.imageUrl 是你后端 worker 返回的
        imageUrl.value = result.imageUrl; 
      } else if (state === 'failed') {
        // 失败
        finishPolling();
        handleError('生成失败，后端报错');
      } else {
        // 还在跑 (waiting 或 active)
        statusMessage.value = `正在生成中... (状态: ${state})`;
      }
    } catch (error) {
      finishPolling();
      handleError('查询状态出错', error);
    }
  }, 1000); // 1000ms = 1秒
};

// 3. 停止轮询
const finishPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  isLoading.value = false;
};

// 错误处理
const handleError = (msg, error) => {
  console.error(error);
  statusMessage.value = `${msg}: ${error.message || '未知错误'}`;
  statusType.value = 'error';
  isLoading.value = false;
  if (pollTimer) clearInterval(pollTimer);
};

// 组件销毁时，一定要清除定时器，防止内存泄漏
onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer);
});
</script>

<style scoped>
/* 简单的样式，你可以随便改 */
.comfy-container {
  max-width: 600px;
  margin: 50px auto;
  font-family: sans-serif;
  text-align: center;
}

.input-group {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
}

input {
  flex: 1;
  padding: 10px;
  border: 1px solid #ccc;
  border-radius: 4px;
}

button {
  padding: 10px 20px;
  background-color: #42b883;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

button:disabled {
  background-color: #ccc;
  cursor: not-allowed;
}

.status-box {
  padding: 10px;
  border-radius: 4px;
  margin-bottom: 20px;
}

.status-box.info { background-color: #e6f7ff; color: #1890ff; }
.status-box.success { background-color: #f6ffed; color: #52c41a; }
.status-box.error { background-color: #fff1f0; color: #f5222d; }

.result-box img {
  max-width: 100%;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}

/* 简单的加载转圈动画 */
.loader {
  border: 4px solid #f3f3f3;
  border-top: 4px solid #3498db;
  border-radius: 50%;
  width: 20px;
  height: 20px;
  animation: spin 1s linear infinite;
  margin: 10px auto;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>