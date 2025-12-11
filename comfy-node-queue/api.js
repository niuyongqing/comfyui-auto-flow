const express = require('express');
const Queue = require('bull');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors()); // 允许 Vue 前端访问

const path = require('path');

// 假设你的 ComfyUI 文件夹就在上一级目录
// 这样 Vue 访问 http://localhost:3888/outputs/xxx.png 就能看到了
app.use('/outputs', express.static(path.join(__dirname, '../ComfyUI/output')));


// 1. 连接 Redis 队列
// 'comfy-drawing' 是队列的名字
const imageQueue = new Queue('comfy-drawing', 'redis://127.0.0.1:6379');

// 2. 接收 Vue 的生成请求
app.post('/generate', async (req, res) => {
    const { prompt } = req.body;

    if (!prompt) return res.status(400).send('Prompt is required');

    // 把任务加入队列
    const job = await imageQueue.add({
        prompt: prompt,
        timestamp: Date.now()
    });

    console.log(`[API] 收到任务，已加入队列，Job ID: ${job.id}`);

    // 立即返回，不等待生成
    res.json({
        success: true,
        jobId: job.id,
        message: "任务已排队"
    });
});

// 3. 供 Vue 轮询查询状态
app.get('/status/:id', async (req, res) => {
    const { id } = req.params;
    const job = await imageQueue.getJob(id);

    if (!job) return res.status(404).json({ state: 'unknown' });

    // Bull 自动帮我们维护状态
    const state = await job.getState(); // waiting, active, completed, failed
    const result = job.returnvalue;     // 任务完成后的返回值

    res.json({ id, state, result });
});

app.listen(3888, () => {
    console.log('✅ API 服务已启动: http://localhost:3888');
});