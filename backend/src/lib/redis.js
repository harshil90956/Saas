const IORedis = require('ioredis');
const config = require('../config');

const redis = new IORedis(config.redis.url);

module.exports = redis;
