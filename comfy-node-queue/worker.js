const Queue = require('bull');
const axios = require('axios');
const fs = require('fs');

// 连接同一个 Redis 队列
const imageQueue = new Queue('comfy-drawing', 'redis://127.0.0.1:6379');

// ComfyUI 地址
const COMFY_URL = 'http://127.0.0.1:8188/prompt';

// 读取上面的模板文件
const template = JSON.parse(fs.readFileSync('./workflow_template.json', 'utf8'));

console.log("🚀 Worker 已启动，正在等待任务...");

// process(1) 表示每次只处理 1 个任务 (串行)，保护显卡
imageQueue.process(1, async (job) => {
    const { prompt } = job.data;
    console.log(`⚙️ [Worker] 开始处理 Job ${job.id}，提示词: ${prompt}`);

    try {
        // 1. 深度克隆模板，防止修改原对象
        let workflow = JSON.parse(JSON.stringify(template));

        // 2. 动态修改 JSON 参数
        // 假设模板里 ID 为 "6" 的是正向提示词节点 (根据你的实际 JSON 修改 ID)
        if (workflow["6"]) {
            workflow["6"].inputs.text = prompt; 
        }
        
        // 随机种子 (防止生成的图都一样)
        if (workflow["3"]) {
            workflow["3"].inputs.seed = Math.floor(Math.random() * 1000000000);
        }

        // 3. 发送给 ComfyUI
        // 真实调用 (确保 ComfyUI 打开了)
        const response = await axios.post(COMFY_URL, { prompt: workflow });
        const comfyPromptId = response.data.prompt_id;
        
        console.log(`   -> 已发送至 ComfyUI, 内部 ID: ${comfyPromptId}`);

        // 4. 等待生成完成 (模拟)
        // 在真实项目中，这里应该轮询 ComfyUI 的 /history 接口，或者使用 WebSocket
        // 这里为了演示简单，我们强制等待 5 秒
        await new Promise(resolve => setTimeout(resolve, 5000));

        // 5. 任务结束
        console.log(`✅ Job ${job.id} 完成`);
        
        // 返回给 API 的结果 (Vue 可以通过 /status 查到这个)
        return {
            imageUrl: `http://你的服务器ip/output/${comfyPromptId}.png`,
            comfyId: comfyPromptId
        };

    } catch (error) {
        console.error(`❌ Job ${job.id} 失败:`, error.message);
        // 如果连接不上 ComfyUI，抛出错误，Bull 会标记为 failed
        throw new Error("无法连接 ComfyUI 或生成失败");
    }
});