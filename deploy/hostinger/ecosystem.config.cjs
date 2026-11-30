// PM2 process file. Copy to project root on the server, then:
//   pm2 start ecosystem.config.cjs
//   pm2 save && pm2 startup
module.exports = {
  apps: [
    {
      name: "defentra",
      script: ".output/server/index.mjs",
      instances: 1,
      exec_mode: "fork",
      env_file: ".env",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
        SITE_URL: "https://defentra.ai",
      },
      max_memory_restart: "512M",
    },
  ],
};
