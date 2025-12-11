const Redis = require('ioredis');

// 尝试连接
const redis = new Redis({
    host: '127.0.0.1', // 如果用 Docker 可能是 localhost
    port: 6379,
    maxRetriesPerRequest: null // 关键：这就是导致您之前报错的参数，这里设为 null 试试
});

redis.on('connect', () => {
    console.log('✅ Redis 连接成功！');
    redis.quit(); // 测试成功后退出
});

redis.on('error', (err) => {
    console.error('❌ Redis 连接失败:', err.message);
    process.exit(1);
});