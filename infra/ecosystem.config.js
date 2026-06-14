module.exports = {
  apps: [
    {
      name: 'proyecto-backend',
      script: './dist/main.js',
      cwd: './backend',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        APP_PORT: 3000,
        DB_HOST: process.env.DB_HOST || 'localhost',
        DB_PORT: process.env.DB_PORT || 5433,
        DB_USERNAME: process.env.DB_USERNAME || 'atlas_admin',
        DB_PASSWORD: process.env.DB_PASSWORD || 'atlas_pass',
        DB_NAME: process.env.DB_NAME || 'proyecto_gestestion',
        JWT_SECRET: process.env.JWT_SECRET || 'change-me-in-production',
        CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost',
        STORAGE_DRIVER: process.env.STORAGE_DRIVER || 'local',
      },
      error_file: './logs/backend-error.log',
      out_file: './logs/backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
    },
  ],

  deploy: {
    production: {
      user: 'your-user',
      host: 'your-server.com',
      ref: 'origin/main',
      repo: 'your-git-repo-url',
      path: '/var/www/proyecto-gestestion',
      'post-deploy': 'npm install && npm run build && pm2 startOrRestart ecosystem.config.js --env production',
    },
  },
};
